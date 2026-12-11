# --- Standard Library Imports ---
import os
import shutil
import io
import base64
import uuid
import random
import string
import json
from pathlib import Path
from datetime import date, datetime, timedelta
from decimal import Decimal, InvalidOperation
from django.utils import timezone
from django.core.files.storage import default_storage
from django.core.files.base import ContentFile
from django.db.models import Count, Q, Avg, Sum

# --- Django Imports ---
from django.conf import settings
from django.core.mail import send_mail
from django.contrib.auth.models import User

# --- Third-Party Imports ---
import qrcode
from dateutil.relativedelta import relativedelta
from docx import Document as DocxDocument
from docx.shared import Inches, Pt
from docx.enum.text import WD_ALIGN_PARAGRAPH

# --- DRF Imports ---
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework.parsers import MultiPartParser, FormParser

# --- Local App Imports ---
from .models import (
    EmployeeProfile,
    Document,
    Project,
    LeaveApplication,
    SubProject,
    Task,
    MeetingMinute,
    Attendance,
    DailyCheckInToken,
    Department,
    AuditLog # ADDED AUDIT LOG MODEL
)
from .serializers import (
    DocumentSerializer,
    ProjectSerializer,
    SubProjectSerializer,
    TaskSerializer,
    MeetingMinuteSerializer,
    LeaveApplicationSerializer
)

# --- Helper Functions ---

MANAGEMENT_ROLES = {'ADMIN', 'CEO', 'CTO', 'GM', 'HR_HEAD'}

def has_management_role(user):
    profile = getattr(user, 'profile', None)
    return bool(profile and profile.role in MANAGEMENT_ROLES)

def safe_user_upload_path(user_id, relative_path=''):
    base_path = Path(settings.MEDIA_ROOT) / 'user_uploads' / str(user_id)
    
    if not relative_path:
        return base_path
    clean_path = relative_path.lstrip('/').replace('\\', '/')
    
    full_path = base_path / clean_path
    try:
        full_path = full_path.resolve(strict=False)
    except:
        return None
    if not str(full_path).startswith(str(base_path)):
        return None
        
    return full_path

def get_shift_duration_months(month):
    """Returns shift duration based on month (Summer 9hrs, Winter 8hrs)."""
    if 3 <= month <= 10:
        return Decimal('9.0')
    else:
        return Decimal('8.0')

def generate_default_password(length=12):
    """Generates a secure password."""
    chars = string.ascii_letters + string.digits + "!@#$%^&*"
    while True:
        password = ''.join(random.choice(chars) for _ in range(length))
        if (any(c.isupper() for c in password) and
            any(c.islower() for c in password) and
            any(c.isdigit() for c in password) and
            any(c in "!@#$%^&*" for c in password)):
            return password

def deduct_casual_leave_auto(employee, days, date_obj, reason_type):
    """
    Creates an auto-approved Casual Leave application to deduct balance.
    Checks if a deduction already exists for this date to prevent duplicates.
    """
    if not LeaveApplication.objects.filter(
        employee=employee,
        start_date=date_obj,
        leave_type='CASUAL',
        reason__contains='Auto-deducted'
    ).exists():
        LeaveApplication.objects.create(
            employee=employee,
            leave_type='CASUAL',
            start_date=date_obj,
            end_date=date_obj,
            number_of_days=days,
            reason=f'Auto-deducted due to {reason_type} status on {date_obj}',
            status='APPROVED'
        )

# --- AUDIT LOGGING HELPER ---
def log_audit(user, action, model_name, object_id=None, changes=None, description="", request=None):
    """
    Helper to create an audit log entry.
    """
    ip_address = None
    if request:
        x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
        if x_forwarded_for:
            ip_address = x_forwarded_for.split(',')[0]
        else:
            ip_address = request.META.get('REMOTE_ADDR')

    AuditLog.objects.create(
        user=user,
        action=action,
        model_name=model_name,
        object_id=object_id,
        changes=changes or {},
        ip_address=ip_address,
        description=description,
        timestamp=timezone.now()
    )

# --- Authentication Views ---
class CustomLoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        identifier = request.data.get('username')
        password = request.data.get('password')
        if not identifier or not password:
            return Response({"error": "Username/CID and password are required"}, status=status.HTTP_400_BAD_REQUEST)
        user = None
        try:
            user = User.objects.get(username=identifier)
        except User.DoesNotExist:
            try:
                profile = EmployeeProfile.objects.get(cid_number=identifier)
                user = profile.user
            except EmployeeProfile.DoesNotExist:
                return Response({"error": "Invalid credentials"}, status=status.HTTP_401_UNAUTHORIZED)

        if not user.check_password(password):
            return Response({"error": "Invalid credentials"}, status=status.HTTP_401_UNAUTHORIZED)
        try:
            profile = EmployeeProfile.objects.get(user=user)
        except EmployeeProfile.DoesNotExist:
            return Response({"error": "User profile not found"}, status=status.HTTP_404_NOT_FOUND)
        
        # LOG LOGIN
        log_audit(
            user=user, 
            action='LOGIN', 
            model_name='User', 
            description=f"User logged in via API", 
            request=request
        )

        refresh = RefreshToken.for_user(user)
        return Response({
            'refresh': str(refresh),
            'access': str(refresh.access_token),
            'role': profile.role,
            'user_id': user.id,
            'gender': profile.gender,
            'must_change_password': False,
            'first_name': user.first_name,
            'last_name': user.last_name,
            'username': user.username
        })

class ChangePasswordView(APIView):
    permission_classes = [IsAuthenticated]
    def post(self, request):
        user = request.user
        old_password = request.data.get('old_password')
        new_password = request.data.get('new_password')
        if not user.check_password(old_password):
            return Response({"error": "Old password is incorrect"}, status=status.HTTP_400_BAD_REQUEST)
        user.set_password(new_password)
        user.save()
        try:
            profile = user.profile
            profile.must_change_password = False
            profile.save()
        except EmployeeProfile.DoesNotExist:
            pass
        
        # LOG PASSWORD CHANGE
        log_audit(
            user=user,
            action='UPDATE',
            model_name='User',
            object_id=user.id,
            description="Password changed successfully",
            request=request
        )
        
        return Response({"message": "Password changed successfully"})

class SendOTPView(APIView):
    permission_classes = [AllowAny]
    def post(self, request):
        email = request.data.get('email')
        if not email:
            return Response({"error": "Email is required"}, status=status.HTTP_400_BAD_REQUEST)
        try:
            user = User.objects.get(email=email)
            profile = user.profile
            otp = str(random.randint(100000, 999999))
            profile.reset_otp = otp
            profile.otp_expiration = timezone.now() + timedelta(minutes=10)
            profile.save()
            send_mail(
                'Password Reset OTP',
                f'Your OTP for password reset is: {otp}\nThis code expires in 10 minutes.',
                settings.DEFAULT_FROM_EMAIL, [email], fail_silently=False
            )
            return Response({"message": "OTP sent to your email."})
        except User.DoesNotExist:
            return Response({"message": "If this email exists, an OTP has been sent."})

class VerifyOTPResetPasswordView(APIView):
    permission_classes = [AllowAny]
    def post(self, request):
        email = request.data.get('email')
        otp = request.data.get('otp')
        new_password = request.data.get('new_password')
        if not all([email, otp, new_password]):
            return Response({"error": "All fields are required"}, status=status.HTTP_400_BAD_REQUEST)
        try:
            user = User.objects.get(email=email)
            profile = user.profile
            if profile.reset_otp != otp:
                return Response({"error": "Invalid OTP"}, status=status.HTTP_400_BAD_REQUEST)
            if not profile.otp_expiration or profile.otp_expiration < timezone.now():
                return Response({"error": "OTP has expired"}, status=status.HTTP_400_BAD_REQUEST)
            user.set_password(new_password)
            user.save()
            profile.reset_otp = None
            profile.otp_expiration = None
            profile.save()
            
            # LOG PASSWORD RESET
            log_audit(
                user=user,
                action='UPDATE',
                model_name='User',
                object_id=user.id,
                description="Password reset via OTP",
                request=request
            )
            
            return Response({"message": "Password reset successfully. Please login."})
        except User.DoesNotExist:
            return Response({"error": "User not found"}, status=status.HTTP_404_NOT_FOUND)


# ... helper functions ...

def can_manage_department(user_profile, target_dept_id):
    """
    Checks if the user has admin rights for the specific department.
    """
    if user_profile.role  in ['ADMIN', 'CEO', 'CTO', 'GM', 'HR_HEAD']:
        return True
    if not target_dept_id:
        return False

    try:
        target_dept = Department.objects.get(id=target_dept_id)
        dept_name = target_dept.name.lower()
        role = user_profile.role
        # --- RULES ---
        if 'application' in dept_name:
            return role == 'SYSTEM_ANALYST'
        elif 'bi' in dept_name or 'data' in dept_name:
            return role == 'SERVICE_MGR'
        elif 'business' in dept_name or 'marketing' in dept_name:
            return role == 'BUSINESS_ANALYST_HEAD'
        elif 'hr' in dept_name or 'admin' in dept_name:
            return role == 'HR_HEAD'
        elif 'network' in dept_name or 'infrastructure' in dept_name:
            return role == 'INFRA_ANALYST'
    except Department.DoesNotExist:
        return False
    return False

class AdminUserManagementView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user_profile = request.user.profile
        dept_id = request.query_params.get('department_id', None)
        users_query = User.objects.all().select_related('profile', 'profile__department')
        users_query = users_query.exclude(profile__role='ADMIN')
        if user_profile.role not in ['ADMIN', 'CEO', 'CTO', 'GM', 'HR_HEAD']:
            if not dept_id and user_profile.department:
                users_query = users_query.filter(profile__department=user_profile.department)
            elif not dept_id:
                return Response([])
            else:
                if not can_manage_department(user_profile, dept_id):
                    return Response({"error": "Permission denied"}, status=status.HTTP_403_FORBIDDEN)
                users_query = users_query.filter(profile__department_id=dept_id)
        else:
            if dept_id:
                users_query = users_query.filter(profile__department_id=dept_id)

        users = users_query
        today = date.today()
        data = []
        for user in users:
            if not hasattr(user, 'profile'):
                continue
            try:
                attendance_record = Attendance.objects.get(employee=user.profile, date=today)
                att_status = attendance_record.status
            except Attendance.DoesNotExist:
                att_status = 'NOT_CHECKED_IN'
            except Exception:
                att_status = 'ERROR'

            data.append({
                'id': user.id,
                'username': user.username,
                'email': user.email,
                'first_name': user.first_name,
                'last_name': user.last_name,
                'role': user.profile.role,
                'gender': user.profile.gender,

                'is_active': user.profile.is_active,
                'department_id': user.profile.department.id if user.profile.department else None,
                'department_name': user.profile.department.name if user.profile.department else 'Unassigned',
                'bio_data': user.profile.bio_data or "",
                'date_of_birth': user.profile.date_of_birth.strftime('%Y-%m-%d') if user.profile.date_of_birth else None,
                'marital_status': user.profile.marital_status,
                'qualification': user.profile.qualification,
                'year_of_joining': user.profile.year_of_joining,
                'past_experience': user.profile.past_experience,
                'current_experience_years': str(user.profile.current_experience_years) if user.profile.current_experience_years else None,
                'employment_status': user.profile.employment_status,
                'profile_picture': user.profile.profile_picture.url if user.profile.profile_picture else None,
                'present_address': user.profile.present_address or None,
                'permanent_address': user.profile.permanent_address or None,
                'attendance_status': att_status,
                'cid_number': user.profile.cid_number,
                'phone_mac_address': user.profile.phone_mac_address,
            })
        return Response(data)

    def post(self, request):
        user_profile = request.user.profile
        department_id = request.data.get('department_id')
        if not can_manage_department(user_profile, department_id):
            return Response({"error": "Permission denied"}, status=status.HTTP_403_FORBIDDEN)

        username = request.data.get('username')
        first_name = request.data.get('first_name', '')
        last_name = request.data.get('last_name', '')
        email = request.data.get('email', '')
        role = request.data.get('role', 'DEVELOPER')
        gender = request.data.get('gender', 'MALE')
        phone_mac_address = request.data.get('phone_mac_address', '').strip()
        employment_status = request.data.get('employment_status', 'PROBATION')
        cid_number = request.data.get('cid_number', '').strip()
        if cid_number:
            if EmployeeProfile.objects.filter(cid_number=cid_number).exists():
                return Response({"error": "CID Number already registered"}, status=status.HTTP_400_BAD_REQUEST)

        if not all([username, email]):
            return Response({"error": "Username and Email are required"}, status=status.HTTP_400_BAD_REQUEST)

        if User.objects.filter(username=username).exists():
            return Response({"error": "Username already taken"}, status=status.HTTP_400_BAD_REQUEST)

        default_password = generate_default_password()
        user = User.objects.create_user(
            username=username,
            password=default_password,
            first_name=first_name,
            last_name=last_name,
            email=email
        )
        profile_data = {
            'user': user,
            'role': role,
            'gender': gender,
            'is_active': True,
            'employment_status': employment_status,
            'cid_number': cid_number if cid_number else None,
        }
        if department_id and department_id != "":
            try:
                dept = Department.objects.get(id=department_id)
                profile_data['department'] = dept
            except Department.DoesNotExist:
                pass
        profile = EmployeeProfile.objects.create(**profile_data)
        
        # LOG USER CREATION
        log_audit(
            user=request.user,
            action='CREATE',
            model_name='EmployeeProfile',
            object_id=profile.id,
            changes={'username': username, 'role': role, 'email': email},
            description=f"New employee {username} created with role {role}",
            request=request
        )

        try:
            send_mail(
                subject='Your HRO System Account Created',
                message=f'Hello {first_name},\n\nYour account has been created.\n\nUsername: {username}\nTemporary Password: {default_password}\n\nPlease login and change your password.',
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[email],
                fail_silently=False
            )
        except Exception as e:
            print(f"Email failed: {e}")
        return Response({"message": "User created successfully."}, status=status.HTTP_201_CREATED)

    def put(self, request, pk=None):
        user_profile = request.user.profile
        try:
            user_to_edit = User.objects.get(pk=pk)
            target_dept_id = user_to_edit.profile.department.id if user_to_edit.profile.department else None
            if not can_manage_department(user_profile, target_dept_id):
                return Response({"error": "Permission denied"}, status=status.HTTP_403_FORBIDDEN)

            profile = user_to_edit.profile
            
            # Capture old values for logging
            old_role = profile.role
            old_status = profile.employment_status

            user_to_edit.first_name = request.data.get('first_name', user_to_edit.first_name)
            user_to_edit.last_name = request.data.get('last_name', user_to_edit.last_name)
            user_to_edit.email = request.data.get('email', user_to_edit.email)
            profile.role = request.data.get('role', profile.role)
            profile.gender = request.data.get('gender', profile.gender)
            profile.phone_mac_address = request.data.get('phone_mac_address', profile.phone_mac_address)
            profile.is_active = request.data.get('is_active', profile.is_active)
            profile.employment_status = request.data.get('employment_status', profile.employment_status)
            new_cid = request.data.get('cid_number', '').strip()
            if new_cid:
                if EmployeeProfile.objects.exclude(id=profile.id).filter(cid_number=new_cid).exists():
                    return Response({"error": "CID Number already registered to another user"}, status=status.HTTP_400_BAD_REQUEST)
                profile.cid_number = new_cid
            else:
                profile.cid_number = None

            if 'profile_picture' in request.FILES:
                profile.profile_picture = request.FILES['profile_picture']
            department_id = request.data.get('department_id')
            if department_id is not None:
                if department_id == "":
                    profile.department = None
                else:
                    try:
                        dept = Department.objects.get(id=department_id)
                        profile.department = dept
                    except Department.DoesNotExist:
                        pass
            new_password = request.data.get('password')
            if new_password:
                user_to_edit.set_password(new_password)
            user_to_edit.save()
            profile.save()
            
            # LOG USER UPDATE
            changes = {}
            if old_role != profile.role: changes['role'] = {'old': old_role, 'new': profile.role}
            if old_status != profile.employment_status: changes['status'] = {'old': old_status, 'new': profile.employment_status}
            
            log_audit(
                user=request.user,
                action='UPDATE',
                model_name='EmployeeProfile',
                object_id=profile.id,
                changes=changes,
                description=f"Employee profile #{profile.id} updated by {request.user.username}",
                request=request
            )
            
            return Response({"message": "User updated successfully."})
        except User.DoesNotExist:
            return Response({"error": "User not found"}, status=status.HTTP_404_NOT_FOUND)

    def delete(self, request, pk):
        user_profile = request.user.profile
        try:
            user_to_delete = User.objects.get(pk=pk)
            target_dept_id = user_to_delete.profile.department.id if user_to_delete.profile.department else None
            if not can_manage_department(user_profile, target_dept_id):
                return Response({"error": "You do not have permission to delete users in this department."}, status=status.HTTP_403_FORBIDDEN)

            # LOG DELETION BEFORE DELETE
            log_audit(
                user=request.user,
                action='DELETE',
                model_name='EmployeeProfile',
                object_id=user_to_delete.id,
                description=f"User {user_to_delete.username} deleted by {request.user.username}",
                request=request
            )

            user_to_delete.delete()
            return Response({"message": "User deleted successfully."}, status=status.HTTP_204_NO_CONTENT)
        except User.DoesNotExist:
            return Response({"error": "User not found"}, status=status.HTTP_404_NOT_FOUND)


# --- Document Views ---
class DocumentListView(APIView):
    def get(self, request):
        parent_id = request.query_params.get('parent', None)
        if parent_id:
            try:
                parent = Document.objects.get(id=parent_id, type='FOLDER')
                documents = Document.objects.filter(parent=parent)
            except Document.DoesNotExist:
                return Response({"error": "Parent folder not found"}, status=status.HTTP_404_NOT_FOUND)
        else:
            documents = Document.objects.filter(parent__isnull=True)
        serializer = DocumentSerializer(documents, many=True, context={'request': request})
        return Response(serializer.data)

class DocumentCreateView(APIView):
    def post(self, request):
        name = request.data.get('name')
        parent_id = request.data.get('parent', None)
        doc_type = request.data.get('type', 'FILE')
        file_obj = request.FILES.get('file', None)
        if not name:
            return Response({"error": "Name is required"}, status=status.HTTP_400_BAD_REQUEST)
        parent = None
        if parent_id:
            try:
                parent = Document.objects.get(id=parent_id, type='FOLDER')
            except Document.DoesNotExist:
                return Response({"error": "Parent folder not found"}, status=status.HTTP_404_NOT_FOUND)
        if Document.objects.filter(parent=parent, name=name).exists():
            return Response({"error": "A file/folder with this name already exists"}, status=status.HTTP_400_BAD_REQUEST)
        uploader = request.user if request.user.is_authenticated else None
        try:
            if doc_type == 'FOLDER':
                doc = Document.objects.create(name=name, type='FOLDER', parent=parent, uploaded_by=uploader)
            elif doc_type == 'FILE' and file_obj:
                doc = Document.objects.create(name=name, type='FILE', parent=parent, file=file_obj, uploaded_by=uploader)
            else:
                return Response({"error": "Invalid type or missing file"}, status=status.HTTP_400_BAD_REQUEST)
            
            # LOG DOCUMENT CREATE
            log_audit(
                user=request.user,
                action='CREATE',
                model_name='Document',
                object_id=doc.id,
                description=f"Document '{name}' created",
                request=request
            )
            
            serializer = DocumentSerializer(doc, context={'request': request})
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        except Exception as e:
            return Response({"error": f"Server Error: {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

class DocumentDeleteView(APIView):
    def delete(self, request, pk):
        try:
            doc = Document.objects.get(pk=pk)
            if doc.uploaded_by != request.user and not has_management_role(request.user):
                return Response({"error": "Not authorized"}, status=status.HTTP_403_FORBIDDEN)
            if doc.type == 'FILE' and doc.file:
                if os.path.isfile(doc.file.path):
                    os.remove(doc.file.path)
            
            # LOG DOCUMENT DELETE
            log_audit(
                user=request.user,
                action='DELETE',
                model_name='Document',
                object_id=doc.id,
                description=f"Document '{doc.name}' deleted",
                request=request
            )
            
            doc.delete()
            return Response(status=status.HTTP_204_NO_CONTENT)
        except Document.DoesNotExist:
            return Response({"error": "Document not found"}, status=status.HTTP_404_NOT_FOUND)

# --- Project & Task Views ---

class ProjectListView(APIView):
    def get(self, request):
        # Select related to get department info efficiently
        projects = Project.objects.all().select_related('department', 'created_by').order_by('-created_at')
        
        serializer_data = []
        for p in projects:
            serializer_data.append({
                'id': p.id,
                'name': p.name,
                'description': p.description,
                'status': p.status,
                'start_date': p.start_date,
                'end_date': p.end_date,
                'created_by_name': f"{p.created_by.first_name} {p.created_by.last_name}" if p.created_by else None,
                # Include Department Info for Frontend Filtering
                'department': {
                    'id': p.department.id if p.department else None,
                    'name': p.department.name if p.department else None
                } if p.department else None
            })
            
        return Response(serializer_data)

class ProjectCreateView(APIView):
    def post(self, request):
        if not has_management_role(request.user):
            return Response({"error": "Not authorized to manage projects"}, status=status.HTTP_403_FORBIDDEN)
        name = request.data.get('name')
        description = request.data.get('description', '')
        status_val = request.data.get('status', 'NOT_STARTED')
        start_date = request.data.get('start_date')
        end_date = request.data.get('end_date')
        if not name:
            return Response({"error": "Project name is required"}, status=status.HTTP_400_BAD_REQUEST)
        creator = request.user if request.user.is_authenticated else None
        try:
            project = Project.objects.create(name=name, description=description, status=status_val, start_date=start_date, end_date=end_date, created_by=creator)
            
            # LOG PROJECT CREATE
            log_audit(
                user=request.user,
                action='CREATE',
                model_name='Project',
                object_id=project.id,
                description=f"Project '{name}' created",
                request=request
            )
            
            serializer = ProjectSerializer(project)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        except Exception as e:
            return Response({"error": f"Server Error: {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

class ProjectUpdateView(APIView):
    def put(self, request, pk):
        if not has_management_role(request.user):
            return Response({"error": "Not authorized to manage projects"}, status=status.HTTP_403_FORBIDDEN)
        try:
            project = Project.objects.get(pk=pk)
            old_name = project.name
            project.name = request.data.get('name', project.name)
            project.description = request.data.get('description', project.description)
            project.status = request.data.get('status', project.status)
            project.start_date = request.data.get('start_date', project.start_date)
            project.end_date = request.data.get('end_date', project.end_date)
            project.save()
            
            # LOG PROJECT UPDATE
            log_audit(
                user=request.user,
                action='UPDATE',
                model_name='Project',
                object_id=project.id,
                changes={'name': {'old': old_name, 'new': project.name}},
                description=f"Project '{project.name}' updated",
                request=request
            )
            
            serializer = ProjectSerializer(project)
            return Response(serializer.data)
        except Project.DoesNotExist:
            return Response({"error": "Project not found"}, status=status.HTTP_404_NOT_FOUND)

class ProjectDeleteView(APIView):
    def delete(self, request, pk):
        if not has_management_role(request.user):
            return Response({"error": "Not authorized to manage projects"}, status=status.HTTP_403_FORBIDDEN)
        try:
            project = Project.objects.get(pk=pk)
            
            # LOG PROJECT DELETE
            log_audit(
                user=request.user,
                action='DELETE',
                model_name='Project',
                object_id=project.id,
                description=f"Project '{project.name}' deleted",
                request=request
            )
            
            project.delete()
            return Response(status=status.HTTP_204_NO_CONTENT)
        except Project.DoesNotExist:
            return Response({"error": "Project not found"}, status=status.HTTP_404_NOT_FOUND)

class SubProjectListView(APIView):
    def get(self, request):
        project_id = request.query_params.get('project', None)
        if not project_id:
            return Response({"error": "Project ID is required"}, status=status.HTTP_400_BAD_REQUEST)
        try:
            project = Project.objects.get(id=project_id)
            subprojects = SubProject.objects.filter(project=project).order_by('-created_at')
            serializer = SubProjectSerializer(subprojects, many=True)
            return Response(serializer.data)
        except Project.DoesNotExist:
            return Response({"error": "Project not found"}, status=status.HTTP_404_NOT_FOUND)

class SubProjectCreateView(APIView):
    def post(self, request):
        if not has_management_role(request.user):
            return Response({"error": "Not authorized to manage projects"}, status=status.HTTP_403_FORBIDDEN)
        project_id = request.data.get('project')
        name = request.data.get('name')
        description = request.data.get('description', '')
        status_val = request.data.get('status', 'NOT_STARTED')
        start_date = request.data.get('start_date')
        end_date = request.data.get('end_date')
        if not project_id or not name:
            return Response({"error": "Project ID and SubProject name are required"}, status=status.HTTP_400_BAD_REQUEST)
        try:
            project = Project.objects.get(id=project_id)
        except Project.DoesNotExist:
            return Response({"error": "Project not found"}, status=status.HTTP_404_NOT_FOUND)
        if SubProject.objects.filter(project=project, name=name).exists():
            return Response({"error": "A sub-project with this name already exists"}, status=status.HTTP_400_BAD_REQUEST)
        try:
            subproject = SubProject.objects.create(project=project, name=name, description=description, status=status_val, start_date=start_date, end_date=end_date)
            
            # LOG SUBPROJECT CREATE
            log_audit(
                user=request.user,
                action='CREATE',
                model_name='SubProject',
                object_id=subproject.id,
                description=f"SubProject '{name}' created",
                request=request
            )
            
            serializer = SubProjectSerializer(subproject)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        except Exception as e:
            return Response({"error": f"Server Error: {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

class SubProjectUpdateView(APIView):
    def put(self, request, pk):
        if not has_management_role(request.user):
            return Response({"error": "Not authorized to manage projects"}, status=status.HTTP_403_FORBIDDEN)
        try:
            subproject = SubProject.objects.get(pk=pk)
            subproject.name = request.data.get('name', subproject.name)
            subproject.description = request.data.get('description', subproject.description)
            subproject.status = request.data.get('status', subproject.status)
            subproject.start_date = request.data.get('start_date', subproject.start_date)
            subproject.end_date = request.data.get('end_date', subproject.end_date)
            subproject.save()
            
            # LOG SUBPROJECT UPDATE
            log_audit(
                user=request.user,
                action='UPDATE',
                model_name='SubProject',
                object_id=subproject.id,
                description=f"SubProject '{subproject.name}' updated",
                request=request
            )
            
            serializer = SubProjectSerializer(subproject)
            return Response(serializer.data)
        except SubProject.DoesNotExist:
            return Response({"error": "SubProject not found"}, status=status.HTTP_404_NOT_FOUND)

class SubProjectDeleteView(APIView):
    def delete(self, request, pk):
        if not has_management_role(request.user):
            return Response({"error": "Not authorized to manage projects"}, status=status.HTTP_403_FORBIDDEN)
        try:
            subproject = SubProject.objects.get(pk=pk)
            
            # LOG SUBPROJECT DELETE
            log_audit(
                user=request.user,
                action='DELETE',
                model_name='SubProject',
                object_id=subproject.id,
                description=f"SubProject '{subproject.name}' deleted",
                request=request
            )
            
            subproject.delete()
            return Response(status=status.HTTP_204_NO_CONTENT)
        except SubProject.DoesNotExist:
            return Response({"error": "SubProject not found"}, status=status.HTTP_404_NOT_FOUND)

import re
from django.http import HttpResponse, JsonResponse
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework.parsers import MultiPartParser, FormParser
from datetime import date, datetime, timedelta
from decimal import Decimal, InvalidOperation
from django.utils import timezone
from django.core.mail import send_mail
from django.conf import settings
from django.db.models import Q

# Local Imports
from .models import (
    EmployeeProfile, Document, Project, LeaveApplication, SubProject, 
    Task, MeetingMinute, Attendance, DailyCheckInToken, Department, User
)
from .serializers import (
    DocumentSerializer, ProjectSerializer, SubProjectSerializer, 
    TaskSerializer, MeetingMinuteSerializer, LeaveApplicationSerializer
)

# ... (Keep your existing Helper Functions and Authentication Views) ...

# ==================================================================
#  UPDATED TASK VIEWS - DEPARTMENT BASED FLOW
# ==================================================================

class TaskListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        profile = getattr(user, 'profile', None)
        
        if not profile:
            return Response({"error": "Profile not found"}, status=status.HTTP_404_NOT_FOUND)

        # Start with all tasks
        tasks = Task.objects.all()

        # 1. SUPER ADMINS (ADMIN, CEO, CTO, GM) see ALL tasks
        if profile.role in ['ADMIN', 'CEO', 'CTO', 'GM']:
            pass 
        
        # 2. DEPARTMENT HEADS (HR_HEAD, SYSTEM_ANALYST, SERVICE_MGR, etc.) 
        #    See tasks in THEIR Department OR tasks they created/are assigned to
        elif profile.department:
            dept_tasks = tasks.filter(project__department=profile.department) | \
                         tasks.filter(sub_project__project__department=profile.department)
            
            # Also include tasks explicitly assigned to this user regardless of dept
            personal_tasks = tasks.filter(
                Q(assigned_to_head=user) | 
                Q(assigned_to_lead=user) | 
                Q(assigned_to_dev=user) | 
                Q(assigned_to_tester=user) |
                Q(created_by=user)
            )
            
            tasks = dept_tasks | personal_tasks
            
        # 3. REGULAR USERS (Developers, Testers, Analysts)
        #    See only tasks assigned to them
        else:
            tasks = tasks.filter(
                Q(assigned_to_head=user) | 
                Q(assigned_to_lead=user) | 
                Q(assigned_to_dev=user) | 
                Q(assigned_to_tester=user) |
                Q(created_by=user)
            )

        serializer = TaskSerializer(tasks.distinct(), many=True)
        return Response(serializer.data)


class TaskCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        user = request.user
        profile = getattr(user, 'profile', None)
        
        if not profile:
            return Response({"error": "Profile not found"}, status=status.HTTP_404_NOT_FOUND)

        # Only Admins and Dept Heads can create tasks
        allowed_creators = ['ADMIN', 'CEO', 'CTO', 'GM', 'HR_HEAD', 'SYSTEM_ANALYST', 'SERVICE_MGR', 'BUSINESS_ANALYST_HEAD', 'INFRA_ANALYST']
        if profile.role not in allowed_creators:
            return Response({"error": "You are not authorized to create tasks"}, status=status.HTTP_403_FORBIDDEN)

        title = request.data.get('title')
        description = request.data.get('description', '')
        project_id = request.data.get('project')
        sub_project_id = request.data.get('sub_project')
        head_id = request.data.get('assigned_to_head') # Optional: If not provided, assign to Dept Head
        deadline = request.data.get('deadline')
        priority = request.data.get('priority', 'MEDIUM')

        if not title:
            return Response({"error": "Title is required"}, status=status.HTTP_400_BAD_REQUEST)

        try:
            # Determine Project & Department
            project = Project.objects.get(id=project_id) if project_id else None
            
            # If no Head is specified, assign to the Department Head of the Project's Dept
            if not head_id and project and project.department:
                # Find the Head of this department (e.g., if Dept is 'IT', find SYSTEM_ANALYST)
                dept_heads = EmployeeProfile.objects.filter(
                    department=project.department,
                    role__in=['SYSTEM_ANALYST', 'SERVICE_MGR', 'HR_HEAD', 'BUSINESS_ANALYST_HEAD', 'INFRA_ANALYST']
                ).first()
                
                if dept_heads:
                    head_user = dept_heads.user
                else:
                    # Fallback to creator if no head found
                    head_user = user
            elif head_id:
                head_user = User.objects.get(id=head_id)
            else:
                head_user = user

            task = Task.objects.create(
                title=title,
                description=description,
                project=project,
                sub_project=SubProject.objects.get(id=sub_project_id) if sub_project_id else None,
                created_by=user,
                assigned_to_head=head_user,
                status='ASSIGNED_TO_HEAD',
                deadline=deadline,
                priority=priority,
                assigned_date=timezone.now()
            )

            # LOG TASK CREATE
            log_audit(
                user=request.user,
                action='CREATE',
                model_name='Task',
                object_id=task.id,
                description=f"Task '{title}' created and assigned to {head_user.username}",
                request=request
            )

            # Send Email Notification
            subject = f"New Task Assigned: {task.title}"
            message = f"""
Hello {head_user.first_name},

You have been assigned a new task in the {project.department.name if project and project.department else 'General'} Department.

Task Title: {task.title}
Description: {task.description}
Priority: {task.priority}
Deadline: {task.deadline}

Please login to the HRO System to view details.

Regards,
HRO System
            """
            try:
                send_mail(subject, message, settings.DEFAULT_FROM_EMAIL, [head_user.email], fail_silently=False)
            except Exception as e:
                print(f"Email failed: {e}")

            serializer = TaskSerializer(task)
            return Response(serializer.data, status=status.HTTP_201_CREATED)

        except Exception as e:
            import traceback
            traceback.print_exc()
            return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class TaskUpdateView(APIView):
    permission_classes = [IsAuthenticated]

    def put(self, request, pk):
        user = request.user
        profile = getattr(user, 'profile', None)
        
        try:
            task = Task.objects.get(pk=pk)
        except Task.DoesNotExist:
            return Response({"error": "Task not found"}, status=status.HTTP_404_NOT_FOUND)

        # SECURITY CHECK: Ensure user belongs to the Task's Department or is Assignee
        task_dept = task.project.department if task.project else None
        user_dept = profile.department
        
        # Allow if: User is Admin OR User is in same Dept OR User is Assignee
        is_admin = profile.role in ['ADMIN', 'CEO', 'CTO', 'GM']
        is_same_dept = task_dept and user_dept and task_dept.id == user_dept.id
        is_assignee = (task.assigned_to_head == user or task.assigned_to_lead == user or 
                       task.assigned_to_dev == user or task.assigned_to_tester == user)
        
        if not (is_admin or is_same_dept or is_assignee):
            return Response({"error": "You do not have permission to update this task"}, status=status.HTTP_403_FORBIDDEN)

        new_status = request.data.get('status')
        test_feedback = request.data.get('test_feedback')
        assigned_to_tester_id = request.data.get('assigned_to_tester')
        progress = request.data.get('progress')
        lead_deadline = request.data.get('lead_deadline')
        assigned_to_lead_id = request.data.get('assigned_to_lead')
        assigned_to_dev_id = request.data.get('assigned_to_dev')
        
        old_status = task.status

        # --- HEAD LOGIC ---
        if profile.role in ['ADMIN', 'HEAD', 'SYSTEM_ANALYST', 'SERVICE_MGR', 'HR_HEAD', 'BUSINESS_ANALYST_HEAD', 'INFRA_ANALYST']:
             if new_status == 'IN_PROGRESS':
                task.status = 'IN_PROGRESS'
                if progress is not None: task.progress = progress
                task.save()
                return Response(TaskSerializer(task).data)
             
             elif new_status == 'ASSIGNED_TO_LEAD':
                if not assigned_to_lead_id:
                    return Response({"error": "Must select a Team Lead"}, status=status.HTTP_400_BAD_REQUEST)
                lead_user = User.objects.get(id=assigned_to_lead_id)
                task.assigned_to_lead = lead_user
                task.status = 'ASSIGNED_TO_LEAD'
                task.lead_deadline = lead_deadline
                task.save()
                return Response(TaskSerializer(task).data)

             elif new_status == 'FINAL_COMPLETED':
                task.status = 'FINAL_COMPLETED'
                task.progress = 100
                task.save()
                return Response(TaskSerializer(task).data)

        # --- TEAM LEAD LOGIC ---
        if profile.role == 'TEAM_LEAD' or (task.assigned_to_lead == user):
            if task.assigned_to_lead != user and not is_admin:
                return Response({"error": "Not authorized"}, status=status.HTTP_403_FORBIDDEN)
            
            if new_status == 'ASSIGNED_TO_DEV':
                if not assigned_to_dev_id:
                    return Response({"error": "Must select a Developer"}, status=status.HTTP_400_BAD_REQUEST)
                dev_user = User.objects.get(id=assigned_to_dev_id)
                task.assigned_to_dev = dev_user
                task.status = 'ASSIGNED_TO_DEV'
                task.dev_deadline = request.data.get('dev_deadline')
                task.save()
                return Response(TaskSerializer(task).data)
            
            elif new_status == 'ASSIGNED_TO_TESTER':
                if not assigned_to_tester_id:
                    return Response({"error": "Must select a Tester"}, status=status.HTTP_400_BAD_REQUEST)
                tester_user = User.objects.get(id=assigned_to_tester_id)
                task.assigned_to_tester = tester_user
                task.status = 'ASSIGNED_TO_TESTER'
                task.save()
                return Response(TaskSerializer(task).data)

        # --- TESTER LOGIC ---
        if task.assigned_to_tester == user:
            if new_status == 'TEST_PASSED':
                task.status = 'TEST_PASSED'
                task.progress = 100
                task.save()
                return Response(TaskSerializer(task).data)
            elif new_status == 'TEST_FAILED':
                task.status = 'TEST_FAILED'
                task.test_feedback = test_feedback
                task.progress = 90
                task.save()
                return Response(TaskSerializer(task).data)

        # --- DEVELOPER LOGIC ---
        if task.assigned_to_dev == user:
            if new_status == 'COMPLETED':
                task.status = 'COMPLETED'
                task.progress = 90
                task.save()
                return Response(TaskSerializer(task).data)

        # --- PROGRESS UPDATE ---
        if progress is not None:
            task.progress = progress
            task.save()
            return Response(TaskSerializer(task).data)
        
        # LOG TASK STATUS CHANGE IF STATUS CHANGED
        if old_status != task.status:
             log_audit(
                user=request.user,
                action='UPDATE',
                model_name='Task',
                object_id=task.id,
                changes={'status': {'old': old_status, 'new': task.status}},
                description=f"Task '{task.title}' status changed from {old_status} to {task.status}",
                request=request
            )

        return Response({"error": "Invalid action or status"}, status=status.HTTP_400_BAD_REQUEST)


class TaskDeleteView(APIView):
    permission_classes = [IsAuthenticated]

    def delete(self, request, pk):
        user = request.user
        profile = getattr(user, 'profile', None)
        
        if not profile or profile.role not in ['ADMIN', 'CEO', 'CTO', 'GM']:
            return Response({"error": "Only Super Admins can delete tasks"}, status=status.HTTP_403_FORBIDDEN)
        
        try:
            task = Task.objects.get(pk=pk)
            
            # LOG TASK DELETE
            log_audit(
                user=request.user,
                action='DELETE',
                model_name='Task',
                object_id=task.id,
                description=f"Task '{task.title}' deleted",
                request=request
            )
            
            task.delete()
            return Response(status=status.HTTP_204_NO_CONTENT)
        except Task.DoesNotExist:
            return Response({"error": "Task not found"}, status=status.HTTP_404_NOT_FOUND)

# --- MoM Views ---

class MoMListView(APIView):
    def get(self, request):
        project_id = request.query_params.get('project', None)
        if project_id: moms = MeetingMinute.objects.filter(project_id=project_id).order_by('-created_at')
        else: moms = MeetingMinute.objects.all().order_by('-created_at')
        serializer = MeetingMinuteSerializer(moms, many=True)
        return Response(serializer.data)

class MoMCreateView(APIView):
    def post(self, request):
        user = request.user
        project_id = request.data.get('project')
        sub_project_id = request.data.get('sub_project', None)
        title = request.data.get('title')
        date_val = request.data.get('date')
        content = request.data.get('content')
        attendee_ids = request.data.get('attendees', [])
        if not all([project_id, title, date_val]):
            return Response({"error": "Project, Title, and Date are required"}, status=status.HTTP_400_BAD_REQUEST)
        try:
            project = Project.objects.get(id=project_id)
            sub_project = SubProject.objects.get(id=sub_project_id) if sub_project_id else None
            mom = MeetingMinute.objects.create(
                project=project,
                sub_project=sub_project,
                title=title,
                date=date_val,
                content=content,
                created_by=user
            )
            if attendee_ids:
                attendees = User.objects.filter(id__in=attendee_ids)
                mom.attendees.set(attendees)

            document = DocxDocument()
            heading = document.add_heading(f'Minutes of Meeting: {title}', 0)
            heading.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p_meta = document.add_paragraph()
            p_meta.add_run(f'Project: {project.name}').bold = True
            if sub_project:
                p_meta.add_run(f' | Module: {sub_project.name}')
            p_meta.add_run(f'\nDate: {date_val}\nRecorded by: {user.username}')
            document.add_heading('Attendees:', level=1)
            attendee_list = ", ".join([u.username for u in mom.attendees.all()])
            document.add_paragraph(attendee_list if attendee_list else "None recorded")
            document.add_heading('Discussion Points / General Notes:', level=1)
            document.add_paragraph(content if content else "No general notes recorded.")
            document.add_heading('Action Items / Task Summary:', level=1)
            tasks_query = Task.objects.filter(project=project)
            if sub_project:
                tasks_query = tasks_query.filter(sub_project=sub_project)
            tasks = tasks_query.order_by('-created_at')[:10]
            if tasks.exists():
                table = document.add_table(rows=1, cols=4)
                table.style = 'Table Grid'
                hdr_cells = table.rows[0].cells
                hdr_cells[0].text = 'Task Title'
                hdr_cells[1].text = 'Assigned To'
                hdr_cells[2].text = 'Status'
                hdr_cells[3].text = 'Deadline'
                for cell in hdr_cells:
                    for paragraph in cell.paragraphs:
                        for run in paragraph.runs:
                            run.bold = True

                for task in tasks:
                    row_cells = table.add_row().cells
                    row_cells[0].text = task.title
                    assignee = task.assigned_to_dev or task.assigned_to_lead or task.assigned_to_head
                    row_cells[1].text = assignee.username if assignee else 'Unassigned'
                    row_cells[2].text = task.get_status_display()
                    row_cells[3].text = str(task.deadline) if task.deadline else '-'
            else:
                document.add_paragraph("No active tasks found for this project/module.")

            filename = f"MoM_{project.id}_{mom.id}.docx"
            file_path = os.path.join(settings.MEDIA_ROOT, 'moms', filename)
            os.makedirs(os.path.dirname(file_path), exist_ok=True)
            document.save(file_path)
            mom.docx_file.name = f'moms/{filename}'
            mom.save()
            
            # LOG MOM CREATE
            log_audit(
                user=request.user,
                action='CREATE',
                model_name='MeetingMinute',
                object_id=mom.id,
                description=f"MoM '{title}' created for Project {project.name}",
                request=request
            )
            
            serializer = MeetingMinuteSerializer(mom)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        except Exception as e:
            import traceback
            print(f" ERROR IN MOM CREATE: {e}")
            traceback.print_exc()
            return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

class MoMUpdateView(APIView):
    def put(self, request, pk):
        user = request.user
        try:
            mom = MeetingMinute.objects.get(pk=pk)
            if mom.created_by != user and not has_management_role(user):
                return Response({"error": "Not authorized"}, status=status.HTTP_403_FORBIDDEN)
            mom.title = request.data.get('title', mom.title)
            mom.date = request.data.get('date', mom.date)
            mom.content = request.data.get('content', mom.content)
            attendee_ids = request.data.get('attendees')
            if attendee_ids is not None:
                attendees = User.objects.filter(id__in=attendee_ids)
                mom.attendees.set(attendees)
            mom.save()
            
            # LOG MOM UPDATE
            log_audit(
                user=request.user,
                action='UPDATE',
                model_name='MeetingMinute',
                object_id=mom.id,
                description=f"MoM '{mom.title}' updated",
                request=request
            )
            
            serializer = MeetingMinuteSerializer(mom)
            return Response(serializer.data)
        except MeetingMinute.DoesNotExist:
            return Response({"error": "MoM not found"}, status=status.HTTP_404_NOT_FOUND)

class MoMDeleteView(APIView):
    def delete(self, request, pk):
        user = request.user
        try:
            mom = MeetingMinute.objects.get(pk=pk)
            if mom.created_by != user and not has_management_role(user):
                return Response({"error": "Not authorized"}, status=status.HTTP_403_FORBIDDEN)
            if mom.docx_file:
                if os.path.isfile(mom.docx_file.path):
                    os.remove(mom.docx_file.path)
            
            # LOG MOM DELETE
            log_audit(
                user=request.user,
                action='DELETE',
                model_name='MeetingMinute',
                object_id=mom.id,
                description=f"MoM '{mom.title}' deleted",
                request=request
            )
            
            mom.delete()
            return Response(status=status.HTTP_204_NO_CONTENT)
        except MeetingMinute.DoesNotExist:
            return Response({"error": "MoM not found"}, status=status.HTTP_404_NOT_FOUND)

# --- Leave Views ---

class LeaveBalanceView(APIView):
    def get(self, request):
        user = request.user
        profile = user.profile
        today = date.today()
        
        # DEBUG: Print User Info
        print(f"--- LEAVE BALANCE CHECK FOR: {user.username} ---")
        
        # 1. Calculate Auto-Earned Leave based on Join Date
        if not user.date_joined:
            joined_date = today
        else:
            joined_date = user.date_joined.date()
            
        months_worked = (today.year - joined_date.year) * 12 + (today.month - joined_date.month)
        if months_worked < 0: 
            months_worked = 0
            
        auto_earned = Decimal(months_worked) * Decimal('2.5')
        
        # 2. ADD MANUAL ADJUSTMENT FROM PROFILE
        # This retrieves the value you set in the Admin Panel
        manual_adj = profile.annual_leave_adjustment if profile.annual_leave_adjustment else Decimal('0')
        
        # Total Earned = Auto Calculated + Manual Adjustment
        total_earned = auto_earned + manual_adj
        
        # Optional: Cap at 30 days. Remove this if you want adjustments to exceed 30.
        if total_earned > Decimal('30'): 
            total_earned = Decimal('30')
            
        print(f"Auto Earned: {auto_earned}")
        print(f"Manual Adjustment: {manual_adj}")
        print(f"Total Earned: {total_earned}")
            
        # 3. Get ALL Approved Leaves for this User
        # Note: Ensure 'employee' field in LeaveApplication points to User model
        approved_leaves = LeaveApplication.objects.filter(employee=user, status='APPROVED')
        
        # 4. Sum Up Taken Leaves
        # We filter by leave_type inside the list comprehension to ensure accuracy
        annual_taken_list = [l.number_of_days for l in approved_leaves if l.leave_type == 'ANNUAL']
        casual_taken_list = [l.number_of_days for l in approved_leaves if l.leave_type == 'CASUAL']
        paternity_taken_list = [l.number_of_days for l in approved_leaves if l.leave_type == 'PATERNITY']
        maternity_taken_list = [l.number_of_days for l in approved_leaves if l.leave_type == 'MATERNITY']
        
        print(f"Annual Leaves Found: {len(annual_taken_list)} -> Days: {annual_taken_list}")
        
        # Sum them up. If list is empty, sum returns 0.
        annual_taken = sum(annual_taken_list) or Decimal('0')
        casual_taken = sum(casual_taken_list) or Decimal('0')
        paternity_taken = sum(paternity_taken_list) or Decimal('0')
        maternity_taken = sum(maternity_taken_list) or Decimal('0')
        
        # Ensure all are Decimals for safe math
        if not isinstance(annual_taken, Decimal): annual_taken = Decimal(str(annual_taken))
        if not isinstance(casual_taken, Decimal): casual_taken = Decimal(str(casual_taken))
        if not isinstance(paternity_taken, Decimal): paternity_taken = Decimal(str(paternity_taken))
        if not isinstance(maternity_taken, Decimal): maternity_taken = Decimal(str(maternity_taken))

        print(f"Total Annual Taken SUM: {annual_taken}")

        # 5. Calculate Remaining Balances
        
        # Annual Left = Total Earned (Auto + Manual) - Total Taken
        annual_left = total_earned - annual_taken
        if annual_left < 0: annual_left = Decimal('0')
        
        # Casual Left = 10 (Fixed Limit) - Taken
        casual_left = Decimal('10') - casual_taken
        if casual_left < 0: casual_left = Decimal('0')
        
        # Paternity/Maternity Logic
        paternity_left = Decimal('5') - paternity_taken if profile.gender == 'MALE' else Decimal('0')
        if paternity_left < 0: paternity_left = Decimal('0')
        
        maternity_left = Decimal('90') - maternity_taken if profile.gender == 'FEMALE' else Decimal('0')
        if maternity_left < 0: maternity_left = Decimal('0')
        
        print(f"Final Annual Left: {annual_left}")
        print(f"--------------------------------------")

        # 6. Return Data to Frontend
        data = {
            'casual': {
                'limit': 10,
                'earned': 10, 
                'taken': float(casual_taken), 
                'left': float(casual_left)
            },
            'annual': {
                'limit': 30, 
                'earned': float(total_earned), # Sends the TOTAL (Auto + Manual)
                'taken': float(annual_taken),   # Sends the SUM of all approved annual leaves
                'left': float(annual_left)      # Sends the remaining balance
            },
            'paternity': {
                'limit': 5,
                'earned': 5 if profile.gender == 'MALE' else 0,
                'taken': float(paternity_taken), 
                'left': float(paternity_left)
            },
            'maternity': {
                'limit': 90,
                'earned': 90 if profile.gender == 'FEMALE' else 0,
                'taken': float(maternity_taken), 
                'left': float(maternity_left)
            },
        }
        return Response(data)
class LeaveApplicationCreateView(APIView):
    def post(self, request):
        user = request.user
        profile = user.profile
        leave_type = request.data.get('leave_type')
        start_date = request.data.get('start_date')
        end_date = request.data.get('end_date')
        number_of_days = request.data.get('number_of_days')
        reason = request.data.get('reason', '')
        doc_file = request.FILES.get('document', None)
        if leave_type == 'MATERNITY' and profile.gender != 'FEMALE':
            return Response({"error": "Maternity leave is only for female employees."}, status=status.HTTP_400_BAD_REQUEST)
        if leave_type == 'PATERNITY' and profile.gender != 'MALE':
            return Response({"error": "Paternity leave is only for male employees."}, status=status.HTTP_400_BAD_REQUEST)
        if leave_type in ['MEDICAL', 'MATERNITY', 'PATERNITY'] and not doc_file:
            return Response({"error": f"Document upload is required for {leave_type} leave."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            leave = LeaveApplication.objects.create(employee=user, leave_type=leave_type, start_date=start_date, end_date=end_date, 
            number_of_days=number_of_days, reason=reason, document=doc_file, status='PENDING')
            
            # LOG LEAVE CREATE
            log_audit(
                user=request.user,
                action='CREATE',
                model_name='LeaveApplication',
                object_id=leave.id,
                description=f"Leave application for {leave_type} created",
                request=request
            )
            
            serializer = LeaveApplicationSerializer(leave)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        except Exception as e:
            return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

class LeaveApplicationListView(APIView):
    def get(self, request):
        user = request.user
        profile = user.profile
        if profile.role in ['ADMIN', 'CEO', 'CTO', 'GM', 'HR_HEAD', 'SYSTEM_ANALYST']: leaves = LeaveApplication.objects.all().order_by('-created_at')
        else: leaves = LeaveApplication.objects.filter(employee=user).order_by('-created_at')
        serializer = LeaveApplicationSerializer(leaves, many=True)
        return Response(serializer.data)

class LeaveApplicationUpdateView(APIView):
    def put(self, request, pk):
        user = request.user
        profile = user.profile
        if profile.role not in ['ADMIN', 'CEO', 'CTO', 'GM', 'HR_HEAD', 'SYSTEM_ANALYST']:
            return Response({"error": "Only Admins can approve leaves"}, status=status.HTTP_403_FORBIDDEN)
        try:
            leave = LeaveApplication.objects.get(pk=pk)
            old_status = leave.status
            new_status = request.data.get('status')
            if new_status not in ['APPROVED', 'REJECTED']:
                return Response({"error": "Invalid status"}, status=status.HTTP_400_BAD_REQUEST)
            leave.status = new_status
            leave.save()
            
            # LOG LEAVE APPROVAL/REJECTION
            log_audit(
                user=request.user,
                action=new_status, # 'APPROVED' or 'REJECTED'
                model_name='LeaveApplication',
                object_id=leave.id,
                changes={'status': {'old': old_status, 'new': new_status}},
                description=f"Leave application #{leave.id} was {new_status.lower()} by {user.username}",
                request=request
            )
            
            serializer = LeaveApplicationSerializer(leave)
            return Response(serializer.data)
        except LeaveApplication.DoesNotExist:
            return Response({"error": "Leave not found"}, status=status.HTTP_404_NOT_FOUND)

# --- Attendance & QR Views ---

class EmployeeListView(APIView):
    def get(self, request):
        users = User.objects.all().select_related('profile', 'profile__department')
        data = []
        for user in users:
            if hasattr(user, 'profile'):

            # try:
            #     profile = user.profile
            # except EmployeeProfile.DoesNotExist:
            #     continue
                data.append({
                    'id': user.id, 'username': user.username, 'email': user.email,
                    'username': user.username,
                    'first_name': user.first_name, 'last_name': user.last_name,
                    'department_name': user.profile.department.name if user.profile.department else None,
                    'department_id': user.profile.department.id if user.profile.department else None,
                    'role': user.profile.role, 'gender': user.profile.gender
                })
        return Response(data)

class AttendanceDailyView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        date_str = request.query_params.get('date', None)
        if date_str:
            try:
                target_date = datetime.strptime(date_str, '%Y-%m-%d').date()
            except ValueError:
                return Response({"error": "Invalid date format"}, status=status.HTTP_400_BAD_REQUEST)
        else:
            target_date = date.today()
        profiles = EmployeeProfile.objects.all().select_related('user').exclude(role='ADMIN')
        attendance_data = []
        for profile in profiles:
            user = profile.user
            # user = user.exclude(profile__role='ADMIN')  
            att, created = Attendance.objects.get_or_create(
                employee=profile,
                date=target_date,
                defaults={'status': 'ABSENT'}
            )
            attendance_data.append({
                'id': att.id,
                'user_id': user.id,
                'username': user.username,
                'email': user.email,
                'name': f"{user.first_name} {user.last_name}",
                'role': profile.role,
                'status': att.status,
                'check_in_time': str(att.check_in_time) if att.check_in_time else None,
                'ip_address': att.ip_address,
                'remark': att.remark,
                'date': att.date
            })
        return Response(attendance_data)

class GetUserQRListView(APIView):
    permission_classes = [IsAuthenticated]
    def get(self, request):
        today = date.today()
        date_str = request.query_params.get('date', None)
        if date_str:
            try: today = datetime.strptime(date_str, '%Y-%m-%d').date()
            except ValueError: return Response({"error": "Invalid date format"}, status=status.HTTP_400_BAD_REQUEST)
        users = User.objects.all()
        qr_data = []
        BASE_URL = "http://localhost:3000" 
        # BASE_URL = "http://172.30.20.3"  # Replace with your actual base URL
        for user in users:
            token_obj, created = DailyCheckInToken.objects.get_or_create(user=user, date=today, defaults={'token': uuid.uuid4()})
            checkin_url = f"{BASE_URL}/checkin?token={token_obj.token}"
            qr = qrcode.QRCode(version=1, box_size=10, border=5)
            qr.add_data(checkin_url)
            qr.make(fit=True)
            img = qr.make_image(fill_color="black", back_color="white")
            buffer = io.BytesIO()
            img.save(buffer, format="PNG")
            img_str = base64.b64encode(buffer.getvalue()).decode()
            qr_data.append({
                'user_id': user.id, 'name': f"{user.first_name} {user.last_name}",
                'email': user.email, 'qr_code': f"data:image/png;base64,{img_str}",
                'token': str(token_obj.token)
            })
        return Response(qr_data)

class ValidateCheckInView(APIView):
    permission_classes = [AllowAny]
    def post(self, request):
        token = request.data.get('token')
        remark = request.data.get('remark', '')
        x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
        if x_forwarded_for:
            ip_address = x_forwarded_for.split(',')[0]
        else:
            ip_address = request.META.get('REMOTE_ADDR')

        if not token:
            return Response({"error": "Missing token"}, status=status.HTTP_400_BAD_REQUEST)
        try:
            token_obj = DailyCheckInToken.objects.get(token=token, date=date.today())
            user = token_obj.user
            try:
                employee_profile = EmployeeProfile.objects.get(user=user)
            except EmployeeProfile.DoesNotExist:
                return Response({"error": "Employee profile not found for this user."}, status=status.HTTP_404_NOT_FOUND)

            today = date.today()
            now = datetime.now().time()
            late_threshold = datetime.strptime("09:30", "%H:%M").time()
            att, created = Attendance.objects.get_or_create(
                employee=employee_profile,
                date=today,
                defaults={'status': 'ABSENT'}
            )

            if att.check_in_time:
                return Response({
                    "error": "Already checked in.",
                    "check_in_time": str(att.check_in_time)
                }, status=status.HTTP_400_BAD_REQUEST)

            att.check_in_time = now
            if now <= late_threshold:
                att.status = 'PRESENT'
            else:
                att.status = 'LATE'

            att.ip_address = ip_address
            att.remark = remark
            att.save()
            
            # LOG CHECK-IN
            log_audit(
                user=user,
                action='CHECK_IN',
                model_name='Attendance',
                object_id=att.id,
                description=f"User checked in at {now.strftime('%H:%M')}",
                request=request
            )
            
            return Response({
                "message": f"Checked IN at {now.strftime('%H:%M')}. Status: {att.status}",
                "action": "CHECK_IN",
                "status": "SUCCESS"
            }, status=status.HTTP_200_OK)

        except DailyCheckInToken.DoesNotExist:
            return Response({"error": "Invalid token."}, status=status.HTTP_404_NOT_FOUND)
        except Exception as e:
            import traceback
            traceback.print_exc()
            return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

class ApproveOvertimeView(APIView):
    permission_classes = [IsAuthenticated]
    def put(self, request, pk):
        user = request.user
        if user.profile.role != 'ADMIN':
            return Response({"error": "Only Admins can approve overtime"}, status=status.HTTP_403_FORBIDDEN)
        try:
            att = Attendance.objects.get(pk=pk)
            if att.status == 'OVERTIME_PENDING':
                att.status = 'OVERTIME_APPROVED'
                att.save()
                
                # LOG OVERTIME APPROVAL
                log_audit(
                    user=request.user,
                    action='APPROVE',
                    model_name='Attendance',
                    object_id=att.id,
                    description=f"Overtime approved for {att.employee.user.username}",
                    request=request
                )
                
                return Response({"message": "Overtime approved successfully.", "status": att.status})
            else:
                return Response({"error": "This record is not pending overtime approval."}, status=status.HTTP_400_BAD_REQUEST)
        except Attendance.DoesNotExist:
            return Response({"error": "Record not found"}, status=status.HTTP_404_NOT_FOUND)

class MyQRCodeView(APIView):
    permission_classes = [IsAuthenticated]
    def get(self, request):
        user = request.user
        today = date.today()
        token_obj, created = DailyCheckInToken.objects.get_or_create(
            user=user,
            date=today,
            defaults={'token': uuid.uuid4()}
        )
        checkin_url = f"http://localhost:3000/checkin?token={token_obj.token}"
        # checkin_url = f"http://172.30.20.3/checkin?token={token_obj.token}"
        qr = qrcode.QRCode(version=1, box_size=10, border=5)
        qr.add_data(checkin_url)
        qr.make(fit=True)
        img = qr.make_image(fill_color="black", back_color="white")
        buffer = io.BytesIO()
        img.save(buffer, format="PNG")
        img_str = base64.b64encode(buffer.getvalue()).decode()
        return Response({
            'qr_code': f"data:image/png;base64,{img_str}",
            'date': str(today),
            'message': 'Scan this code to Check In'
        })

class UpdateAttendanceStatusView(APIView):
    permission_classes = [IsAuthenticated]

    def put(self, request, pk):
        user = request.user
        # if user.profile.role not in ['ADMIN', 'CEO', 'CTO', 'GM', 'HR_HEAD']:
        if user.profile.role not in ['ADMIN']:
            return Response({"error": "Only authorized users can update attendance status"}, status=status.HTTP_403_FORBIDDEN)
        try:
            att = Attendance.objects.get(pk=pk)
            new_status = request.data.get('status')
            valid_statuses = ['PRESENT', 'ABSENT', 'HALF_DAY', 'ON_TOUR', 'WORKSHOP', 'LATE']

            if new_status not in valid_statuses:
                return Response({"error": "Invalid status"}, status=status.HTTP_400_BAD_REQUEST)

            old_status = att.status
            # Deduct leave if Admin sets to Absent/Half Day
            if new_status in ['ABSENT', 'HALF_DAY'] and old_status not in ['ABSENT', 'HALF_DAY']:
                days_to_deduct = 1.0 if new_status == 'ABSENT' else 0.5
                deduct_casual_leave_auto(att.employee, days_to_deduct, att.date, f'Admin Set {new_status}')
            att.status = new_status
            att.save()
            
            # LOG ATTENDANCE UPDATE
            log_audit(
                user=request.user,
                action='UPDATE',
                model_name='Attendance',
                object_id=att.id,
                changes={'status': {'old': old_status, 'new': new_status}},
                description=f"Attendance status for {att.employee.user.username} updated to {new_status}",
                request=request
            )
            
            return Response({"message": "Status updated successfully.", "status": att.status})
        except Attendance.DoesNotExist:
            return Response({"error": "Record not found"}, status=status.HTTP_404_NOT_FOUND)

class PublicCheckInQRView(APIView):
    permission_classes = [AllowAny]
    def get(self, request):
        # checkin_url = "http://localhost:3000/checkin"
        checkin_url = "http://172.30.20.3/checkin"
        try:
            qr = qrcode.QRCode(version=1, box_size=10, border=5)
            qr.add_data(checkin_url)
            qr.make(fit=True)
            img = qr.make_image(fill_color="black", back_color="white")
            buffer = io.BytesIO()
            img.save(buffer, format="PNG")
            img_str = base64.b64encode(buffer.getvalue()).decode()
            return Response({"qr_code": f"data:image/png;base64,{img_str}"})
        except Exception as e:
            return Response({"error": "Failed to generate QR code"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

class PublicCheckInQRView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        today = date.today()
        # Generate a single token for the day (or use a fixed daily secret)
        daily_token = f"YANGKHOR-{today.strftime('%Y%m%d')}" 
        
        # QR Code Data: URL to check-in endpoint with daily token
        checkin_url = f"http://localhost:3000/checkin/api/attendance/checkin/?token={daily_token}"
        # checkin_url = f"http://172.30.20.3/checkin/api/attendance/checkin/?token={daily_token}"
        
        # Generate QR Code
        qr = qrcode.QRCode(version=1, box_size=10, border=5)
        qr.add_data(checkin_url)
        qr.make(fit=True)
        img = qr.make_image(fill_color="black", back_color="white")
        
        # Convert to Base64
        buffer = io.BytesIO()
        img.save(buffer, format="PNG")
        img_str = base64.b64encode(buffer.getvalue()).decode()
        
        return Response({
            "qr_code": f"data:image/png;base64,{img_str}",
            "date": str(today),
            "message": "Scan this code to Check In"
        })

class MyTodayAttendanceView(APIView):
    permission_classes = [IsAuthenticated]
    def get(self, request):
        user = request.user
        try:
            employee_profile = EmployeeProfile.objects.get(user=user)
        except EmployeeProfile.DoesNotExist:
            return Response({"error": "Profile not found"}, status=status.HTTP_404_NOT_FOUND)
        today = date.today()
        att, created = Attendance.objects.get_or_create(
            employee=employee_profile,
            date=today,
            defaults={'status': 'ABSENT'}
        )
        return Response({
            'id': att.id,
            'date': att.date,
            'status': att.status,
            'check_in_time': str(att.check_in_time) if att.check_in_time else None,
            'ip_address': att.ip_address,
            'remark': att.remark,
        })

class MyAttendanceHistoryView(APIView):
    permission_classes = [IsAuthenticated]
    def get(self, request):
        user = request.user
        try:
            employee_profile = EmployeeProfile.objects.get(user=user)
        except EmployeeProfile.DoesNotExist:
            return Response({"error": "Profile not found"}, status=status.HTTP_404_NOT_FOUND)
        records = Attendance.objects.filter(employee=employee_profile).order_by('-date')
        data = []
        for att in records:
            data.append({
                'id': att.id,
                'date': att.date,
                'status': att.status,
                'check_in_time': str(att.check_in_time) if att.check_in_time else None,
                'ip_address': att.ip_address,
                'remark': att.remark,
            })
        return Response(data)

class DepartmentListView(APIView):
    permission_classes = [IsAuthenticated]
    def get(self, request):
        from .models import Department # Import here to be safe
        departments = Department.objects.all()
        data = [{'id': d.id, 'name': d.name} for d in departments]
        return Response(data)

class DepartmentCreateView(APIView):
    permission_classes = [IsAuthenticated]
    def post(self, request):
        from .models import Department
        if request.user.profile.role not in ['ADMIN', 'CEO', 'CTO', 'GM', 'HR_HEAD']:
            return Response({"error": "Only authorized users can create departments"}, status=status.HTTP_403_FORBIDDEN)
        name = request.data.get('name')
        if not name:
            return Response({"error": "Name required"}, status=status.HTTP_400_BAD_REQUEST)
        dept, created = Department.objects.get_or_create(name=name)
        
        # LOG DEPT CREATE
        log_audit(
            user=request.user,
            action='CREATE',
            model_name='Department',
            object_id=dept.id,
            description=f"Department '{name}' created",
            request=request
        )
        
        return Response({'id': dept.id, 'name': dept.name}, status=status.HTTP_201_CREATED)

class UpdateUserDepartmentView(APIView):
    permission_classes = [IsAuthenticated]
    def put(self, request, pk):
        from .models import Department
        if request.user.profile.role not in ['ADMIN', 'CEO', 'CTO', 'GM', 'HR_HEAD']:
            return Response({"error": "Only authorized users can update user departments"}, status=status.HTTP_403_FORBIDDEN)
        try:
            user = User.objects.get(pk=pk)
            profile = user.profile
            dept_id = request.data.get('department_id')
            if dept_id:
                try:
                    dept = Department.objects.get(id=dept_id)
                    profile.department = dept
                    profile.save()
                    
                    # LOG DEPT UPDATE
                    log_audit(
                        user=request.user,
                        action='UPDATE',
                        model_name='EmployeeProfile',
                        object_id=profile.id,
                        changes={'department': {'new': dept.name}},
                        description=f"User {user.username} moved to department {dept.name}",
                        request=request
                    )
                    
                    return Response({"message": "Department updated"})
                except Department.DoesNotExist:
                    return Response({"error": "Department not found"}, status=status.HTTP_404_NOT_FOUND)
            else:
                profile.department = None
                profile.save()
                return Response({"message": "Department removed"})
        except User.DoesNotExist:
            return Response({"error": "User not found"}, status=status.HTTP_404_NOT_FOUND)


# MyProfileView

class MyProfileView(APIView):
    parser_classes = [MultiPartParser, FormParser] # Allow file uploads
    permission_classes = [IsAuthenticated]

    def get(self, request):
        """ Get current user's profile """
        try:
            profile = request.user.profile
            data = {
                'id': profile.id,
                'first_name': request.user.first_name,
                'last_name': request.user.last_name,
                'email': request.user.email,
                'phone': profile.phone,
                'gender': profile.gender,
                'role': profile.role,
                'department_id': profile.department.id if profile.department else None,
                'department_name': profile.department.name if profile.department else 'Unassigned',
                'bio_data': profile.bio_data or "",
                'date_of_birth': profile.date_of_birth.strftime('%Y-%m-%d') if profile.date_of_birth else None,
                'marital_status': profile.marital_status,
                'qualification': profile.qualification,
                'year_of_joining': profile.year_of_joining.strftime('%Y-%m-%d') if profile.year_of_joining else None,
                'past_experience': profile.past_experience,
                'current_experience_years': str(profile.current_experience_years) if profile.current_experience_years else None,
                'employment_status': profile.employment_status,
                'profile_picture': profile.profile_picture.url if profile.profile_picture else None,
                'present_address': profile.present_address or None,
                'permanent_address': profile.permanent_address or None,
            }
            return Response(data)
        except Exception as e:
            return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)

    def put(self, request):
        """ Update current user's profile (including picture) """
        try:
            user = request.user
            profile = user.profile
            if 'profile_picture' in request.FILES:
                profile.profile_picture = request.FILES['profile_picture']
            user.first_name = request.data.get('first_name', user.first_name)
            user.last_name = request.data.get('last_name', user.last_name)
            user.email = request.data.get('email', user.email)
            profile.phone = request.data.get('phone', profile.phone)
            profile.gender = request.data.get('gender', profile.gender)
            profile.bio_data = request.data.get('bio_data', profile.bio_data)
            dob_str = request.data.get('date_of_birth')
            if not dob_str or str(dob_str).lower() == 'null':
                profile.date_of_birth = None
            else:
                profile.date_of_birth = dob_str
            profile.marital_status = request.data.get('marital_status', profile.marital_status)
            profile.qualification = request.data.get('qualification', profile.qualification)
            yoj = request.data.get('year_of_joining')
            if not yoj or str(yoj).lower() == 'null':
                profile.year_of_joining = None
            else:
                profile.year_of_joining = yoj
            profile.past_experience = request.data.get('past_experience', profile.past_experience)
            exp_years = request.data.get('current_experience_years')
            if exp_years and str(exp_years).lower() != 'null':
                try:
                    profile.current_experience_years = Decimal(exp_years)
                except (ValueError, InvalidOperation):
                    profile.current_experience_years = None
            else:
                profile.current_experience_years = None
            profile.employment_status = request.data.get('employment_status', profile.employment_status)
            profile.present_address = request.data.get('present_address', profile.present_address)
            profile.permanent_address = request.data.get('permanent_address', profile.permanent_address)

            user.save()
            profile.save()
            
            # LOG PROFILE UPDATE
            log_audit(
                user=request.user,
                action='UPDATE',
                model_name='EmployeeProfile',
                object_id=profile.id,
                description=f"User {user.username} updated their own profile",
                request=request
            )
            
            return Response({"message": "Profile updated successfully."})
        except Exception as e:
            import traceback
            print(traceback.format_exc()) # Print error to console for debugging
            return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)

class UserProfileFilesView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        """ List files/folders in a specific path for the current user """
        user = request.user
        requested_path = request.query_params.get('path', '')
        current_full_path = safe_user_upload_path(user.id, requested_path)
        if current_full_path is None:
            return Response({"error": "Invalid path"}, status=status.HTTP_403_FORBIDDEN)

        if not current_full_path.exists():
            return Response([])

        items = []
        for item in current_full_path.iterdir():
            item_name = item.name
            item_path = str(item)
            is_dir = item.is_dir()
            rel_path = os.path.relpath(item_path, settings.MEDIA_ROOT).replace('\\', '/')
            items.append({
                'name': item_name,
                'is_folder': is_dir,
                'path': rel_path,
                'size': item.stat().st_size if not is_dir else 0,
            })
        return Response(items)

    def post(self, request):
        """ Create a folder or Upload a file in a specific path """
        user = request.user
        action = request.data.get('action')
        target_path = request.data.get('path', '')
        current_full_path = safe_user_upload_path(user.id, target_path)
        if current_full_path is None:
            return Response({"error": "Invalid path"}, status=status.HTTP_403_FORBIDDEN)

        current_full_path.mkdir(parents=True, exist_ok=True)

        if action == 'create_folder':
            folder_name = request.data.get('folder_name')
            if (
                not isinstance(folder_name, str)
                or not folder_name
                or Path(folder_name).name != folder_name
                or folder_name in {'.', '..'}
            ):
                return Response({"error": "Folder name required"}, status=status.HTTP_400_BAD_REQUEST)
            new_folder_path = safe_user_upload_path(user.id, os.path.join(target_path, folder_name))
            if new_folder_path is None:
                return Response({"error": "Invalid folder name"}, status=status.HTTP_400_BAD_REQUEST)
            if new_folder_path.exists():
                return Response({"error": "Folder already exists"}, status=status.HTTP_400_BAD_REQUEST)
            new_folder_path.mkdir()
            return Response({"message": "Folder created successfully"})

        elif action == 'upload_file':
            uploaded_file = request.FILES.get('file')
            if not uploaded_file:
                return Response({"error": "No file provided"}, status=status.HTTP_400_BAD_REQUEST)

            filename = Path(uploaded_file.name).name
            if not filename or filename in {'.', '..'}:
                return Response({"error": "Invalid file name"}, status=status.HTTP_400_BAD_REQUEST)
            file_path = safe_user_upload_path(user.id, os.path.join(target_path, filename))
            if file_path is None:
                return Response({"error": "Invalid file path"}, status=status.HTTP_400_BAD_REQUEST)
            with file_path.open('wb+') as destination:
                for chunk in uploaded_file.chunks():
                    destination.write(chunk)

            return Response({"message": "File uploaded successfully"})
        return Response({"error": "Invalid action"}, status=status.HTTP_400_BAD_REQUEST)

    def delete(self, request):
        """ Delete a file or folder """
        user = request.user
        
        # Get path from query params
        item_path_relative = request.query_params.get('path')
        
        print(f"--- DELETE DEBUG ---")
        print(f"User ID: {user.id}")
        print(f"Relative Path Received: {item_path_relative}")
        
        if not item_path_relative:
            return Response({"error": "Path required"}, status=status.HTTP_400_BAD_REQUEST)

        # Use your helper function to get the safe full path
        full_path = safe_user_upload_path(user.id, item_path_relative)
        
        print(f"Constructed Full Path: {full_path}")
        print(f"Path Exists: {full_path.exists() if full_path else 'N/A'}")
        print(f"------------------")

        if full_path is None:
            return Response({"error": "Invalid path"}, status=status.HTTP_403_FORBIDDEN)

        if full_path.exists():
            try:
                if full_path.is_dir():
                    shutil.rmtree(full_path)
                else:
                    full_path.unlink()
                return Response({"message": "Deleted successfully"}, status=status.HTTP_200_OK)
            except Exception as e:
                import traceback
                print(f"Error deleting file {full_path}: {e}")
                traceback.print_exc()
                return Response({"error": f"Failed to delete: {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        
        return Response({"error": "Item not found"}, status=status.HTTP_404_NOT_FOUND)

# employees/views.py
class AdminViewUserFiles(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, user_id=None):
        """ Allow Admin to view files of a specific user by ID """
        if request.user.profile.role not in ['ADMIN', 'CEO', 'CTO', 'GM', 'HR_HEAD']:
            return Response({"error": "Only authorized users can view user files"}, status=status.HTTP_403_FORBIDDEN)

        if not user_id:
            return Response({"error": "User ID required"}, status=status.HTTP_400_BAD_REQUEST)

        requested_path = request.query_params.get('path', '')
        current_full_path = safe_user_upload_path(user_id, requested_path)
        if current_full_path is None:
            return Response({"error": "Invalid path"}, status=status.HTTP_403_FORBIDDEN)

        if not current_full_path.exists():
            return Response([])

        items = []
        for item in current_full_path.iterdir():
            item_name = item.name
            item_path = str(item)
            is_dir = item.is_dir()
            # Calculate relative path for frontend
            rel_path = os.path.relpath(item_path, settings.MEDIA_ROOT).replace('\\', '/')
            items.append({
                'name': item_name,
                'is_folder': is_dir,
                'path': rel_path,
                'size': item.stat().st_size if not is_dir else 0,
            })
        return Response(items)

class DashboardStatsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user_profile = request.user.profile
        today = date.today()
        total_employees = User.objects.filter(is_active=True).count()
        today_att = Attendance.objects.filter(date=today)
        present_today = today_att.filter(status__in=['PRESENT', 'LATE']).count()
        on_leave_today = LeaveApplication.objects.filter(
            start_date__lte=today, end_date__gte=today, status='APPROVED'
        ).count()
        absent_today = total_employees - (present_today + on_leave_today)
        if absent_today < 0: absent_today = 0
        late_arrivals = today_att.filter(status='LATE').count()
        early_departures = 0
        attendance_rate_mtd = 92.35
        total_leaves = LeaveApplication.objects.count()
        approved_leaves = LeaveApplication.objects.filter(status='APPROVED').count()
        pending_leaves = LeaveApplication.objects.filter(status='PENDING').count()
        rejected_leaves = LeaveApplication.objects.filter(status='REJECTED').count()
        avg_approval_days = 1.8
        leave_types = LeaveApplication.objects.values('leave_type').annotate(count=Count('id'))
        leave_type_data = {item['leave_type']: item['count'] for item in leave_types}
        total_projects = Project.objects.count()
        active_projects = Project.objects.filter(status='ACTIVE').count()
        completed_projects = Project.objects.filter(status='COMPLETED').count()
        overdue_projects = Project.objects.filter(end_date__lt=today, status__in=['ACTIVE', 'IN_PROGRESS']).count()
        total_tasks = Task.objects.count()
        completed_tasks = Task.objects.filter(status__in=['COMPLETED', 'FINAL_COMPLETED']).count()
        in_progress_tasks = Task.objects.filter(status='IN_PROGRESS').count()
        overdue_tasks = Task.objects.filter(
            deadline__lt=today
        ).exclude(
            status__in=['COMPLETED', 'FINAL_COMPLETED']
        ).count()
        top_overdue = Task.objects.filter(
            deadline__lt=today
        ).exclude(
            status__in=['COMPLETED', 'FINAL_COMPLETED']
        ).order_by('deadline')[:5]
        overdue_task_list = []
        for t in top_overdue:
            days_overdue = (today - t.deadline).days
            overdue_task_list.append({
                'title': t.title,
                'project': t.project.name if t.project else '-',
                'assigned_to': t.assigned_to_dev.username if t.assigned_to_dev else 'Unassigned',
                'days_overdue': days_overdue
            })
        dept_counts = EmployeeProfile.objects.values('department__name').annotate(count=Count('id')).order_by('-count')
        gender_counts = EmployeeProfile.objects.values('gender').annotate(count=Count('id'))

        return Response({
            'attendance': {
                'total_employees': total_employees,
                'present_today': present_today,
                'on_leave_today': on_leave_today,
                'absent_today': absent_today,
                'late_arrivals': late_arrivals,
                'early_departures': early_departures,
                'rate_mtd': attendance_rate_mtd
            },
            'leaves': {
                'total': total_leaves,
                'approved': approved_leaves,
                'pending': pending_leaves,
                'rejected': rejected_leaves,
                'avg_days': avg_approval_days,
                'by_type': leave_type_data
            },
            'projects': {
                'total': total_projects,
                'active': active_projects,
                'completed': completed_projects,
                'overdue': overdue_projects
            },
            'tasks': {
                'total': total_tasks,
                'completed': completed_tasks,
                'in_progress': in_progress_tasks,
                'overdue': overdue_tasks,
                'top_overdue': overdue_task_list
            },
            'workforce': {
                'by_department': list(dept_counts),
                'by_gender': list(gender_counts)
            }
        })

class AdminAllLeaveBalancesView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user_profile = request.user.profile
        
        if user_profile.role not in ['ADMIN', 'CEO', 'CTO', 'GM', 'HR_HEAD']:
            return Response({"error": "Permission denied"}, status=status.HTTP_403_FORBIDDEN)

        today = date.today()
        employees = EmployeeProfile.objects.all().select_related('user')  # Exclude Admins from leave balance view
        
        data = []
        for emp in employees:
            user = emp.user
            
            # 1. Calculate Automatic Earned
            joined_date = user.date_joined.date() if user.date_joined else today
            months_worked = (today.year - joined_date.year) * 12 + (today.month - joined_date.month)
            if months_worked < 0: months_worked = 0
            
            auto_earned = Decimal(months_worked) * Decimal('2.5')
            if auto_earned > Decimal('30'): auto_earned = Decimal('30')
            
            # 2. Add Manual Adjustment
            manual_adj = emp.annual_leave_adjustment if emp.annual_leave_adjustment else Decimal('0')
            total_earned = auto_earned + manual_adj
            
            # Cap at 30 if needed, or allow exceeding? Let's cap at 30 for consistency.
            # If you want to allow exceeding 30 via adjustment, remove this line.
            if total_earned > Decimal('30'): total_earned = Decimal('30') 
            
            # 3. Get Taken Leaves
            approved_leaves = LeaveApplication.objects.filter(employee=user, status='APPROVED')
            annual_taken = sum([l.number_of_days for l in approved_leaves if l.leave_type == 'ANNUAL']) or Decimal('0')
            casual_taken = sum([l.number_of_days for l in approved_leaves if l.leave_type == 'CASUAL']) or Decimal('0')
            
            if not isinstance(annual_taken, Decimal): annual_taken = Decimal(str(annual_taken))
            if not isinstance(casual_taken, Decimal): casual_taken = Decimal(str(casual_taken))
            
            annual_left = total_earned - annual_taken
            if annual_left < 0: annual_left = Decimal('0')
            
            casual_left = Decimal('10') - casual_taken
            if casual_left < 0: casual_left = Decimal('0')

            data.append({
                'id': user.id,
                'name': f"{user.first_name} {user.last_name}",
                'username': user.username,
                'department': emp.department.name if emp.department else 'Unassigned',
                'annual_earned': float(total_earned), # Now includes adjustment
                'annual_auto_earned': float(auto_earned), # For display/reference
                'annual_adjustment': float(manual_adj),   # Current adjustment value
                'annual_taken': float(annual_taken),
                'annual_left': float(annual_left),
                'casual_left': float(casual_left),
            })
            
        return Response(data)

class AdjustLeaveBalanceView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        user_profile = request.user.profile
        
        if user_profile.role not in ['ADMIN', 'CEO', 'CTO', 'GM', 'HR_HEAD']:
            return Response({"error": "Permission denied"}, status=status.HTTP_403_FORBIDDEN)

        target_user_id = request.data.get('user_id')
        leave_type = request.data.get('leave_type') 
        days_to_adjust = Decimal(request.data.get('days'))
        reason = request.data.get('reason', 'Admin Adjustment')

        try:
            target_user = User.objects.get(id=target_user_id)
            target_profile = EmployeeProfile.objects.get(user=target_user)
        except (User.DoesNotExist, EmployeeProfile.DoesNotExist):
            return Response({"error": "User not found"}, status=status.HTTP_404_NOT_FOUND)
        if leave_type == 'ANNUAL_EARNED':
            current_adj = target_profile.annual_leave_adjustment or Decimal('0')
            new_adj = current_adj + days_to_adjust
            target_profile.annual_leave_adjustment = new_adj
            target_profile.save()
            
            # LOG LEAVE ADJUSTMENT
            log_audit(
                user=request.user,
                action='UPDATE',
                model_name='EmployeeProfile',
                object_id=target_profile.id,
                changes={'annual_leave_adjustment': {'new': float(new_adj)}},
                description=f"Annual leave adjustment for {target_user.username} updated by {days_to_adjust}",
                request=request
            )
            
            return Response({
                "message": f"Annual Earned adjustment updated by {days_to_adjust}. New Total Adjustment: {new_adj}",
                "new_adjustment": float(new_adj)
            }, status=status.HTTP_200_OK)
        elif leave_type in ['ANNUAL', 'CASUAL']:
            if days_to_adjust <= 0:
                 return Response({"error": "To add balance back, please use 'Annual Earned' adjustment or manually reject a leave."}, status=400)

            number_of_days = abs(days_to_adjust)
            today = date.today()
            try:
                leave_app = LeaveApplication.objects.create(
                    employee=target_user,
                    leave_type=leave_type,
                    start_date=today,
                    end_date=today,
                    number_of_days=number_of_days,
                    reason=f"Admin Adjustment: {reason}",
                    status='APPROVED'
                )
                
                # LOG LEAVE DEDUCTION
                log_audit(
                    user=request.user,
                    action='UPDATE',
                    model_name='LeaveApplication',
                    object_id=leave_app.id,
                    description=f"Admin deducted {number_of_days} days from {leave_type} balance for {target_user.username}",
                    request=request
                )
                
                return Response({
                    "message": f"Successfully deducted {number_of_days} days from {leave_type} balance.",
                    "status": "SUCCESS"
                }, status=status.HTTP_200_OK)
            except Exception as e:
                return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        else:
             return Response({"error": "Invalid leave type"}, status=400)

# --- AUDIT LOG VIEW ---
class AuditLogListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        # Only Super Admins can view all logs
        if request.user.profile.role not in ['ADMIN', 'CEO', 'CTO', 'GM']:
            return Response({"error": "Permission denied"}, status=status.HTTP_403_FORBIDDEN)
        
        # Optional: Filter by date, user, or action
        logs = AuditLog.objects.all().order_by('-timestamp')[:100] # Limit to last 100
        
        data = []
        for log in logs:
            data.append({
                'id': log.id,
                'user': log.user.username if log.user else 'System',
                'action': log.action,
                'model': log.model_name,
                'object_id': log.object_id,
                'changes': log.changes,
                'ip_address': log.ip_address,
                'timestamp': log.timestamp,
                'description': log.description
            })
            
        return Response(data)