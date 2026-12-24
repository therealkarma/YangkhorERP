"""
Leave approval workflow.

    Employee applies (picks a task handler, who is notified)
        -> HR reviews: approve or reject, with a comment
             rejected -> finished, straight back to the employee
             approved -> CEO reviews: approve or reject, with a comment
                 -> finished, back to the employee

`LeaveApplication.status` stays PENDING until the last decision, so leave balances
only count a leave once the CEO has approved it. `stage` says who acts next.
ADMIN can act at either stage as a fallback (for example while no CEO account exists).
"""
from django.contrib.auth.models import User
from django.db import transaction
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import LeaveApplication
from .serializers import LeaveApplicationSerializer
from .views import notify, log_audit, _person_name, _leave_label, _leave_span

# Who reviews at each stage. ADMIN may stand in at any stage.
STAGE_ROLES = {
    'HR': ['HR_HEAD', 'HRO'],
    'CEO': ['CEO'],
}
FALLBACK_ROLE = 'ADMIN'
COMMENT_MAX = 1000


def _role(user):
    profile = getattr(user, 'profile', None)
    return getattr(profile, 'role', '') or ''


def can_review(user, leave):
    """True if this user may decide the leave at its current stage."""
    if leave.status != 'PENDING' or leave.stage not in STAGE_ROLES:
        return False
    if leave.employee_id == user.pk:  # nobody reviews their own request
        return False
    role = _role(user)
    return role == FALLBACK_ROLE or role in STAGE_ROLES[leave.stage]


def reviewers_for(stage, exclude=None):
    """Active users who review this stage; falls back to admins if nobody holds the role."""
    qs = User.objects.filter(is_active=True, profile__role__in=STAGE_ROLES[stage])
    if exclude is not None:
        qs = qs.exclude(pk=exclude.pk)
    people = list(qs)
    if not people:
        qs = User.objects.filter(is_active=True, profile__role=FALLBACK_ROLE)
        if exclude is not None:
            qs = qs.exclude(pk=exclude.pk)
        people = list(qs)
    return people


def notify_reviewers(leave, stage, actor=None):
    """Tell everyone who reviews `stage` that this leave is waiting for them."""
    who = 'HR' if stage == 'HR' else 'CEO'
    applicant = _person_name(leave.employee)
    label, span = _leave_label(leave), _leave_span(leave)
    extra = '' if stage == 'HR' else ' HR has approved it.'
    for person in reviewers_for(stage, exclude=leave.employee):
        notify(person, 'LEAVE_REVIEW', f"{applicant}'s {label.lower()} needs {who} review",
               f"{span}.{extra} Please approve or reject it with a comment.",
               leave=leave, actor=actor)


class LeaveDecisionView(APIView):
    """POST /api/leaves/<pk>/decide/  {"decision": "APPROVE" | "REJECT", "comment": "..."}"""
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        user = request.user
        decision = str(request.data.get('decision', '')).upper()
        comment = str(request.data.get('comment', '') or '').strip()
        if decision not in ('APPROVE', 'REJECT'):
            return Response({"error": "Choose approve or reject."}, status=status.HTTP_400_BAD_REQUEST)
        if not comment:
            return Response({"error": "Please add a comment with your decision."}, status=status.HTTP_400_BAD_REQUEST)
        if len(comment) > COMMENT_MAX:
            return Response({"error": f"Keep the comment under {COMMENT_MAX} characters."}, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            try:
                leave = (LeaveApplication.objects.select_for_update()
                         .select_related('employee', 'handover_to', 'hr_by').get(pk=pk))
            except LeaveApplication.DoesNotExist:
                return Response({"error": "Leave not found."}, status=status.HTTP_404_NOT_FOUND)

            if leave.status != 'PENDING' or leave.stage not in STAGE_ROLES:
                return Response({"error": "This leave request has already been decided."}, status=status.HTTP_409_CONFLICT)
            if leave.employee_id == user.pk:
                return Response({"error": "You cannot review your own leave request."}, status=status.HTTP_403_FORBIDDEN)
            if not can_review(user, leave):
                who = 'HR' if leave.stage == 'HR' else 'the CEO'
                return Response({"error": f"This request is waiting for {who}."}, status=status.HTTP_403_FORBIDDEN)

            stage = leave.stage
            approved = decision == 'APPROVE'
            word = 'APPROVED' if approved else 'REJECTED'
            now = timezone.now()
            if stage == 'HR':
                leave.hr_decision, leave.hr_comment, leave.hr_by, leave.hr_at = word, comment, user, now
                if approved:
                    leave.stage = 'CEO'              # on to the CEO
                else:
                    leave.stage, leave.status = 'DONE', 'REJECTED'   # stops here
            else:
                leave.ceo_decision, leave.ceo_comment, leave.ceo_by, leave.ceo_at = word, comment, user, now
                leave.stage, leave.status = 'DONE', word
            leave.save()

            log_audit(
                user=user, action=word, model_name='LeaveApplication', object_id=leave.id,
                changes={'stage': stage, 'decision': word, 'comment': comment},
                description=f"Leave application #{leave.id}: {stage} review {word.lower()} by {user.username}",
                request=request,
            )

        self._send_notifications(leave, stage, approved, comment, user)
        return Response(LeaveApplicationSerializer(leave).data)

    @staticmethod
    def _send_notifications(leave, stage, approved, comment, actor):
        label, span = _leave_label(leave), _leave_span(leave)
        applicant = _person_name(leave.employee)
        by = _person_name(actor)
        who = 'HR' if stage == 'HR' else 'the CEO'

        if stage == 'HR' and approved:
            # still in progress: tell the employee, then hand it to the CEO
            notify(leave.employee, 'LEAVE_FORWARDED', f"HR approved your {label.lower()}, now with the CEO",
                   f"{span}. {by} (HR) said: \u201c{comment}\u201d The CEO will make the final decision.",
                   leave=leave, actor=actor)
            notify_reviewers(leave, 'CEO', actor=actor)
            return

        # final decision (HR rejection or CEO decision): back to the employee and everyone involved
        kind = 'LEAVE_APPROVED' if approved else 'LEAVE_REJECTED'
        word = 'approved' if approved else 'not approved'
        notify(leave.employee, kind, f"Your {label.lower()} was {word}",
               f"{span}. Decision by {by} ({who}): \u201c{comment}\u201d", leave=leave, actor=actor)

        if leave.handover_to_id and leave.handover_to_id != actor.pk:
            msg = (f"You will take over {applicant}'s tasks, {span}." if approved else
                   f"{applicant}'s {label.lower()} ({span}) was not approved, so no handover is needed.")
            notify(leave.handover_to, kind, f"{applicant}'s leave was {word}", msg, leave=leave, actor=actor)

        # the CEO's decision also goes back to the HR reviewer who sent it up
        if stage == 'CEO' and leave.hr_by_id and leave.hr_by_id not in (actor.pk, leave.employee_id):
            verb = 'approved' if approved else 'rejected'
            notify(leave.hr_by, kind, f"The CEO {verb} {applicant}'s {label.lower()}",
                   f"{span}. {by}: \u201c{comment}\u201d", leave=leave, actor=actor)
