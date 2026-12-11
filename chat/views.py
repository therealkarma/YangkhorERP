from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from .models import ChatGroup, Message
from .serializers import ChatGroupSerializer, MessageSerializer
from django.contrib.auth.models import User
from django.db import IntegrityError
from .serializers import UserSerializer

class ChatGroupListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        groups = ChatGroup.objects.filter(members=request.user).order_by('-created_at')
        serializer = ChatGroupSerializer(groups, many=True)
        return Response(serializer.data)

    def post(self, request):
        member_ids = request.data.get('member_ids', [])
        try:
            # Create the group
            group = ChatGroup.objects.create(name=request.data['name'])
            # Add members
            if member_ids:
                if request.user.id not in member_ids:
                    member_ids.append(request.user.id)
                users = User.objects.filter(id__in=member_ids)
                group.members.set(users)
            else:
                group.members.add(request.user)
            serializer = ChatGroupSerializer(group)
            return Response(serializer.data, status=201)
        except IntegrityError:
            return Response(
                {"error": "A group with this name already exists."},
                status=400
            )

class ChatGroupDetailView(APIView):
    permission_classes = [IsAuthenticated]
    def put(self, request, pk):
        try:
            group = ChatGroup.objects.get(pk=pk)
            if request.user not in group.members.all():
                return Response({"error": "You are not a member of this group"}, status=403)

            if 'name' in request.data:
                group.name = request.data['name']

            if 'member_ids' in request.data:
                new_member_ids = request.data['member_ids']

                if request.user.id not in new_member_ids:
                    return Response({"error": "You cannot remove yourself from the group"}, status=400)

                users = User.objects.filter(id__in=new_member_ids)
                group.members.set(users)

            group.save()
            serializer = ChatGroupSerializer(group)
            return Response(serializer.data)

        except ChatGroup.DoesNotExist:
            return Response({"error": "Group not found"}, status=404)
        except IntegrityError:
            return Response(
                {"error": "A group with this name already exists."},
                status=400
            )

class MessageListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, group_id):
        try:
            group = ChatGroup.objects.get(id=group_id)
            # Security Check: Ensure user is a member
            if request.user not in group.members.all():
                return Response({"error": "Access denied"}, status=403)
            messages = Message.objects.filter(group_id=group_id).order_by('timestamp')
            serializer = MessageSerializer(messages, many=True)
            return Response(serializer.data)
        except ChatGroup.DoesNotExist:
            return Response({"error": "Group not found"}, status=404)

class UserListView(APIView):
    permission_classes = [IsAuthenticated]
    def get(self, request):
        users = User.objects.all()
        serializer = UserSerializer(users, many=True)
        return Response(serializer.data)

class DeleteMessageView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, message_id):
        try:
            msg = Message.objects.get(id=message_id)
            if msg.sender != request.user:
                return Response({"error": "Unauthorized"}, status=403)

            delete_for_all = request.data.get('delete_for_all', False)

            if delete_for_all:
                if msg.attachment:
                    if os.path.isfile(msg.attachment.path):
                        os.remove(msg.attachment.path)
                msg.delete()
            else:
                msg.delete()

            return Response({"status": "deleted"})
        except Message.DoesNotExist:
            return Response({"error": "Message not found"}, status=404)