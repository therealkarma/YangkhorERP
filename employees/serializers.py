from rest_framework import serializers
from .models import Document, Project, SubProject, Task, MeetingMinute, LeaveApplication

class DocumentSerializer(serializers.ModelSerializer):
    children = serializers.SerializerMethodField()
    url = serializers.SerializerMethodField()

    class Meta:
        model = Document
        fields = ['id', 'name', 'type', 'file', 'uploaded_by', 'uploaded_at', 'children', 'url']

    def get_children(self, obj):
        if obj.type == 'FOLDER':
            children = Document.objects.filter(parent=obj)
            return DocumentSerializer(children, many=True).data
        return None

    def get_url(self, obj):
        if obj.type == 'FILE' and obj.file:
            request = self.context.get('request')
            if request:
                return request.build_absolute_uri(obj.file.url)
        return None

# --- Add This Serializer for Projects ---
class ProjectSerializer(serializers.ModelSerializer):
    class Meta:
        model = Project
        fields = ['id', 'name', 'description', 'status', 'start_date', 'end_date', 'created_by', 'created_at', 'updated_at']
        read_only_fields = ['created_by', 'created_at', 'updated_at']

class SubProjectSerializer(serializers.ModelSerializer):
    class Meta:
        model = SubProject
        fields = ['id', 'project', 'name', 'description', 'status', 'start_date', 'end_date', 'created_at', 'updated_at']
        read_only_fields = ['created_at', 'updated_at']

class TaskSerializer(serializers.ModelSerializer):
    project_info = serializers.SerializerMethodField()
    sub_project_info = serializers.SerializerMethodField()
    # Assignee Names
    assigned_to_head_name = serializers.StringRelatedField(source='assigned_to_head.username', read_only=True)
    assigned_to_lead_name = serializers.StringRelatedField(source='assigned_to_lead.username', read_only=True)
    assigned_to_dev_name = serializers.StringRelatedField(source='assigned_to_dev.username', read_only=True)
    assigned_to_tester_name = serializers.StringRelatedField(source='assigned_to_tester.username', read_only=True) # NEW

    class Meta:
        model = Task
        fields = '__all__'
        read_only_fields = ['created_by', 'created_at', 'updated_at', 'assigned_date',
                            'project_info', 'sub_project_info', 'assigned_to_head_name',
                            'assigned_to_lead_name', 'assigned_to_dev_name', 'assigned_to_tester_name']

    def get_project_info(self, obj):
        if obj.project:
            return {
                'name': obj.project.name,
                'start_date': obj.project.start_date,
                'end_date': obj.project.end_date
            }
        return None

    def get_sub_project_info(self, obj):
        if obj.sub_project:
            return {
                'name': obj.sub_project.name,
                'status': obj.sub_project.status
            }
        return None

class MeetingMinuteSerializer(serializers.ModelSerializer):
    project_name = serializers.StringRelatedField(source='project.name', read_only=True)
    attendee_names = serializers.SerializerMethodField()

    class Meta:
        model = MeetingMinute
        fields = '__all__'
        read_only_fields = ['created_by', 'created_at', 'docx_file', 'project_name', 'attendee_names']

    def get_attendee_names(self, obj):
        return [user.username for user in obj.attendees.all()]

def person_summary(user):
    """Name, designation and signature of a user, for leave forms."""
    if not user:
        return None
    profile = getattr(user, 'profile', None)
    sig = getattr(profile, 'e_signature', None)
    return {
        'id': user.id,
        'username': user.username,
        'name': f"{user.first_name} {user.last_name}".strip() or user.username,
        'designation': profile.get_role_display() if profile else '',
        'e_signature': sig.url if sig else None,
        # avatar: photo, or the default picture for the person's gender
        'gender': profile.gender if profile else '',
        'profile_picture': profile.profile_picture.url if profile and profile.profile_picture else None,
    }


class LeaveApplicationSerializer(serializers.ModelSerializer):
    employee_name = serializers.StringRelatedField(source='employee.username', read_only=True)
    employee_email = serializers.EmailField(source='employee.email', read_only=True)
    leave_type_label = serializers.CharField(source='get_leave_type_display', read_only=True)
    applicant = serializers.SerializerMethodField()
    handover_to_detail = serializers.SerializerMethodField()
    # approval workflow: names of the HR and CEO reviewers for the progress tracker
    stage_label = serializers.CharField(source='get_stage_display', read_only=True)
    hr_by_name = serializers.SerializerMethodField()
    ceo_by_name = serializers.SerializerMethodField()

    class Meta:
        model = LeaveApplication
        fields = '__all__'
        read_only_fields = ['employee', 'created_at', 'updated_at', 'employee_name', 'employee_email']

    def get_applicant(self, obj):
        return person_summary(obj.employee)

    def get_handover_to_detail(self, obj):
        return person_summary(obj.handover_to)

    # approval workflow: reviewer display names (empty until that stage is decided)
    def get_hr_by_name(self, obj):
        u = obj.hr_by
        return (f"{u.first_name} {u.last_name}".strip() or u.username) if u else ''

    def get_ceo_by_name(self, obj):
        u = obj.ceo_by
        return (f"{u.first_name} {u.last_name}".strip() or u.username) if u else ''