"""WhatsApp-style messaging for Team Chat.

One-to-one chats are ChatGroups with is_direct=True and exactly two members, so
the existing group chats keep working beside them. Sending goes over plain HTTP
(the page polls for new messages), and ChatReadState records how far each
person has read, which gives unread counts and "seen" ticks.
"""
import os

from django.contrib.auth.models import User
from django.db import transaction
from django.db.models import Max, Q
from rest_framework import status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import ChatGroup, ChatReadState, Message

MAX_ATTACHMENT = 10 * 1024 * 1024
IMAGE_EXT = ('.jpg', '.jpeg', '.png', '.gif', '.webp')
ALLOWED_EXT = IMAGE_EXT + ('.pdf', '.doc', '.docx', '.xls', '.xlsx', '.csv', '.ppt', '.pptx', '.txt', '.zip')
MAX_TEXT = 4000


def person(user):
    """Name, avatar and role of a user for the chat screens."""
    profile = getattr(user, 'profile', None)
    pic = getattr(profile, 'profile_picture', None)
    return {
        'id': user.id,
        'username': user.username,
        'name': f"{user.first_name} {user.last_name}".strip() or user.username,
        'designation': profile.get_role_display() if profile else '',
        'gender': (profile.gender or '') if profile else '',
        'profile_picture': pic.url if pic else None,
    }


def _my_group(user, pk):
    return (ChatGroup.objects.filter(pk=pk, members=user)
            .prefetch_related('members__profile').first())


def _last_read(group, user):
    state = ChatReadState.objects.filter(group=group, user=user).first()
    return state.last_read_id if state else 0


def _mark_read(group, user, upto):
    state, _ = ChatReadState.objects.get_or_create(group=group, user=user)
    if upto > state.last_read_id:
        state.last_read_id = upto
        state.save(update_fields=['last_read_id', 'updated_at'])
    return state.last_read_id


def _message_json(m, me_id, request=None):
    deleted = m.is_deleted_for_all
    att = None
    if m.attachment and not deleted:
        att = {
            'url': m.attachment.url,
            'name': os.path.basename(m.attachment.name),
            'is_image': m.attachment.name.lower().endswith(IMAGE_EXT),
        }
    return {
        'id': m.id,
        'sender_id': m.sender_id,
        'sender_name': f"{m.sender.first_name} {m.sender.last_name}".strip() or m.sender.username,
        'is_mine': m.sender_id == me_id,
        'type': m.message_type,
        'content': '' if deleted else (m.content or ''),
        'attachment': att,
        'deleted': deleted,
        'timestamp': m.timestamp.isoformat(),
    }


def _preview(m, me_id):
    if not m:
        return None
    if m.is_deleted_for_all:
        text = 'This message was deleted'
    elif m.content:
        text = m.content
    elif m.message_type == 'image':
        text = 'Photo'
    else:
        text = 'Attachment'
    return {'id': m.id, 'text': text[:120], 'type': m.message_type, 'is_mine': m.sender_id == me_id,
            'sender_name': (m.sender.first_name or m.sender.username), 'timestamp': m.timestamp.isoformat(),
            'deleted': m.is_deleted_for_all}


def conversation_json(group, me, last_reads=None, last_msg=None, unread=None):
    members = list(group.members.all())
    others = [u for u in members if u.id != me.id]
    if last_reads is None:
        last_reads = {s.user_id: s.last_read_id for s in ChatReadState.objects.filter(group=group)}
    if last_msg is None:
        last_msg = group.messages.select_related('sender').order_by('-id').first()
    if unread is None:
        unread = group.messages.filter(id__gt=last_reads.get(me.id, 0)).exclude(sender=me).count()
    peer = person(others[0]) if group.is_direct and others else None
    other_reads = [last_reads.get(u.id, 0) for u in others]
    return {
        'id': group.id,
        'is_direct': group.is_direct,
        'name': peer['name'] if peer else group.name,
        'peer': peer,
        'members': [person(u) for u in members],
        'last_message': _preview(last_msg, me.id),
        'unread': unread,
        # highest message id every other member has read -> "seen" ticks
        'seen_upto': min(other_reads) if other_reads else 0,
        'activity': (last_msg.timestamp if last_msg else group.created_at).isoformat(),
    }


class ChatUserSearchView(APIView):
    """GET ?q= : people you can message (everyone active except you)."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        q = (request.query_params.get('q') or '').strip()
        users = (User.objects.filter(is_active=True).exclude(id=request.user.id)
                 .select_related('profile').order_by('first_name', 'last_name', 'username'))
        if q:
            users = users.filter(Q(first_name__icontains=q) | Q(last_name__icontains=q)
                                 | Q(username__icontains=q) | Q(email__icontains=q))
        return Response([person(u) for u in users[:200]])


class ConversationListView(APIView):
    """GET: my chats (direct and group) with last message, unread count and seen state."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        me = request.user
        groups = list(ChatGroup.objects.filter(members=me).prefetch_related('members__profile'))
        ids = [g.id for g in groups]
        reads = {}
        for s in ChatReadState.objects.filter(group_id__in=ids):
            reads.setdefault(s.group_id, {})[s.user_id] = s.last_read_id
        last_ids = dict(Message.objects.filter(group_id__in=ids).values('group_id')
                        .annotate(m=Max('id')).values_list('group_id', 'm'))
        last_msgs = {m.group_id: m for m in Message.objects.filter(id__in=last_ids.values()).select_related('sender')}

        out, total = [], 0
        for g in groups:
            gr = reads.get(g.id, {})
            mine = gr.get(me.id, 0)
            unread = (Message.objects.filter(group=g, id__gt=mine).exclude(sender=me).count()
                      if last_ids.get(g.id, 0) > mine else 0)
            total += unread
            # an empty direct chat that I did not start stays hidden until a message arrives
            if g.is_direct and g.id not in last_msgs and me.id not in gr:
                continue
            out.append(conversation_json(g, me, gr, last_msgs.get(g.id), unread))
        out.sort(key=lambda c: c['activity'], reverse=True)
        return Response({'total_unread': total, 'results': out})


class DirectChatView(APIView):
    """POST {user_id}: open (or create) my one-to-one chat with that person."""
    permission_classes = [IsAuthenticated]

    def post(self, request):
        me = request.user
        try:
            other = User.objects.get(id=int(request.data.get('user_id')), is_active=True)
        except (TypeError, ValueError, User.DoesNotExist):
            return Response({'error': 'User not found'}, status=404)
        if other.id == me.id:
            return Response({'error': 'You cannot start a chat with yourself'}, status=400)
        with transaction.atomic():
            group = (ChatGroup.objects.filter(is_direct=True, members=me).filter(members=other).first())
            if not group:
                a, b = sorted([me.id, other.id])
                group = ChatGroup.objects.create(name=f"dm:{a}:{b}", is_direct=True)
                group.members.set([me, other])
            # opening a chat counts as having read it (and keeps it in my list)
            _mark_read(group, me, group.messages.aggregate(m=Max('id'))['m'] or 0)
        return Response(conversation_json(group, me))


class ConversationMessagesView(APIView):
    """GET ?after=<id>: messages (all recent, or only newer than <id>) plus seen state.
    POST content and/or file: send a message."""
    permission_classes = [IsAuthenticated]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get(self, request, pk):
        me = request.user
        group = _my_group(me, pk)
        if not group:
            return Response({'error': 'Chat not found'}, status=404)
        qs = group.messages.select_related('sender')
        after = request.query_params.get('after')
        if after and str(after).isdigit():
            msgs = list(qs.filter(id__gt=int(after)).order_by('id')[:500])
        else:
            msgs = list(qs.order_by('-id')[:300])[::-1]
        reads = {s.user_id: s.last_read_id for s in ChatReadState.objects.filter(group=group)}
        others = [u for u in group.members.all() if u.id != me.id]
        return Response({
            'messages': [_message_json(m, me.id) for m in msgs],
            'seen_upto': min([reads.get(u.id, 0) for u in others]) if others else 0,
            # for groups: how far each member has read (to show "seen by")
            'reads': [{'user_id': u.id, 'name': u.first_name or u.username, 'last_read_id': reads.get(u.id, 0)}
                      for u in others],
            # ids deleted for everyone recently, so open screens can update them
            'deleted_ids': list(qs.filter(is_deleted_for_all=True).order_by('-id').values_list('id', flat=True)[:100]),
        })

    def post(self, request, pk):
        me = request.user
        group = _my_group(me, pk)
        if not group:
            return Response({'error': 'Chat not found'}, status=404)
        content = (request.data.get('content') or '').strip()
        upload = request.FILES.get('file')
        if not content and not upload:
            return Response({'error': 'Type a message or attach a file'}, status=400)
        if len(content) > MAX_TEXT:
            return Response({'error': f'Messages can be up to {MAX_TEXT} characters'}, status=400)
        kind = 'text'
        if upload:
            name = upload.name.lower()
            if upload.size > MAX_ATTACHMENT:
                return Response({'error': 'Files can be up to 10 MB'}, status=400)
            if not name.endswith(ALLOWED_EXT):
                return Response({'error': 'This file type is not allowed'}, status=400)
            kind = 'image' if name.endswith(IMAGE_EXT) else 'file'
        msg = Message.objects.create(group=group, sender=me, content=content or None,
                                     message_type=kind, attachment=upload)
        _mark_read(group, me, msg.id)
        return Response(_message_json(Message.objects.select_related('sender').get(id=msg.id), me.id), status=201)


class ConversationReadView(APIView):
    """POST: I have read everything in this chat up to now."""
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        group = _my_group(request.user, pk)
        if not group:
            return Response({'error': 'Chat not found'}, status=404)
        upto = group.messages.aggregate(m=Max('id'))['m'] or 0
        return Response({'last_read_id': _mark_read(group, request.user, upto)})


class UnsendMessageView(APIView):
    """POST: delete my own message for everyone (it shows as "This message was deleted")."""
    permission_classes = [IsAuthenticated]

    def post(self, request, message_id):
        msg = Message.objects.filter(id=message_id, sender=request.user, group__members=request.user).first()
        if not msg:
            return Response({'error': 'Message not found'}, status=404)
        if msg.attachment:
            msg.attachment.delete(save=False)
        msg.content = None
        msg.is_deleted_for_all = True
        msg.save(update_fields=['content', 'attachment', 'is_deleted_for_all'])
        return Response({'status': 'deleted', 'id': msg.id})


class ChatUnreadCountView(APIView):
    """GET: total unread messages, for the red badge on the Team Chat menu."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        me = request.user
        reads = dict(ChatReadState.objects.filter(user=me).values_list('group_id', 'last_read_id'))
        total = 0
        for gid in ChatGroup.objects.filter(members=me).values_list('id', flat=True):
            total += Message.objects.filter(group_id=gid, id__gt=reads.get(gid, 0)).exclude(sender=me).count()
        return Response({'total_unread': total}, status=status.HTTP_200_OK)
