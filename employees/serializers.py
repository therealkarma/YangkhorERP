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

class LeaveApplicationSerializer(serializers.ModelSerializer):
    employee_name = serializers.StringRelatedField(source='employee.username', read_only=True)
    employee_email = serializers.EmailField(source='employee.email', read_only=True)
    class Meta:
        model = LeaveApplication
        fields = '__all__'
        read_only_fields = ['employee', 'created_at', 'updated_at', 'employee_name', 'employee_email']