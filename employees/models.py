from django.db import models
from django.contrib.auth.models import User
import uuid
from datetime import date
from django.utils import timezone
from datetime import timedelta

# Department Model ---
class Department(models.Model):
    name = models.CharField(max_length=100, unique=True)
    def __str__(self):
        return self.name

class EmployeeProfile(models.Model):
    # UPDATED ROLE_CHOICES to match the Org Chart exactly
    ROLE_CHOICES = [
        # ('ADMIN', 'Administrator'),
        # --- C-Level & Management ---
        ('CEO', 'Chief Executive Officer'),
        ('CTO', 'Chief Technical Officer'),
        ('GM', 'General Manager'),
        # --- HR & Admin Branch ---
        ('HR_HEAD', 'HR and Admin Head'),
        ('ACCOUNTS', 'Accounts'),
        ('PROCUREMENT', 'Procurement'),
        ('HRO', 'Human Resource Officer'),
        ('ADMIN_STAFF', 'Admin Staff'),
        # --- Application Dept (Under CTO) ---
        ('APP_HEAD', 'Application Head'),
        ('SYSTEM_ANALYST', 'System Analyst'),
        ('LEAD_DEV', 'Lead Software Developer'),
        ('DEVELOPER', 'Developer'),
        # --- BI & Data Science Dept (Under CTO) ---
        ('BI_HEAD', 'BI & Data Science Head'),
        ('SERVICE_MGR', 'Service Manager'),
        ('DATA_ANALYST', 'Data Analyst'),
        ('BI_ANALYST', 'BI Analyst'),
        # --- Network & Infrastructure Dept (Under CTO) ---
        ('INFRA_HEAD', 'Network & Infrastructure Head'),
        ('INFRA_ANALYST', 'System Infrastructure Analyst'),
        ('NET_ADMIN', 'Network Administrator'),
        ('CYBER_SEC', 'Cyber Security Analyst'),
        # --- Business & Marketing Dept (Under CTO) ---
        ('BUSINESS_HEAD', 'Business & Marketing Head'),
        ('BUSINESS_ANALYST_HEAD', 'Business Analyst Head'),
        ('LEAD_BUSINESS_ANALYST', 'Lead Business Analyst'),
        ('BUSINESS_ANALYST', 'Business Analyst'),
        ('QA_TESTER', 'QA / System Tester'),
    ]
    GENDER_CHOICES = [('MALE', 'Male'), ('FEMALE', 'Female'), ('OTHER', 'Other')]
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    cid_number = models.CharField(
        max_length=20,
        unique=True,
        blank=True,
        null=True,
        help_text="Citizen Identity Card Number"
    )
    # Use the new detailed roles
    role = models.CharField(max_length=30, choices=ROLE_CHOICES, default='DEVELOPER')
    first_name = models.CharField(max_length=50, blank=True)
    last_name = models.CharField(max_length=50, blank=True)
    email = models.EmailField(blank=True, null=True)
    # CHANGED: From CharField to ForeignKey to link to the Department model
    department = models.ForeignKey(Department, on_delete=models.SET_NULL, null=True, blank=True)
    phone = models.CharField(max_length=15, blank=True, null=True)
    gender = models.CharField(max_length=10, choices=GENDER_CHOICES, default='OTHER')
    phone_mac_address = models.CharField(max_length=40, blank=True, null=True, help_text="Phone MAC Address for Attendance")
    # OTP Reset Fields
    reset_otp = models.CharField(max_length=6, blank=True, null=True)
    otp_expiration = models.DateTimeField(blank=True, null=True)
    is_active = models.BooleanField(default=True)
    must_change_password = models.BooleanField(default=True)
    bio_data = models.TextField(blank=True, null=True, help_text="Personal biography or notes")
    date_of_birth = models.DateField(null=True, blank=True)
    marital_status = models.CharField(max_length=20, choices=[
        ('SINGLE', 'Single'),
        ('MARRIED', 'Married'),
        ('DIVORCED', 'Divorced'),
        ('WIDOWED', 'Widowed')
    ], null=True, blank=True)
    qualification = models.CharField(max_length=255, choices=[
        ('Master', 'Master'),
        ('Bachelor', 'Bachelor'),
        ('Diploma', 'Diploma'),
        ('Certificate', 'Certificate'),
        ('12 Pass Out', '12 pass out'),
        ('10 Pass Out', '10 pass out'),
    ], null=True, blank=True)
    annual_leave_adjustment = models.DecimalField(
        max_digits=5, 
        decimal_places=2, 
        default=0, 
        help_text="Manual adjustment to annual leave balance (positive adds, negative deducts)"
    )
    # HR bulk leave upload (Human Resource > Leave Management): shifts the casual
    # leave allowance of 10 days so HR can set each person's casual balance.
    casual_leave_adjustment = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        default=0,
        help_text="Adjustment to the casual leave allowance of 10 days (positive adds, negative deducts)"
    )
    gender = models.CharField(max_length=10, choices=[('MALE', 'Male'), ('FEMALE', 'Female'), ('OTHER', 'Other')], default='Male')
    present_address = models.TextField(blank=True, null=True, help_text="Current Address")
    permanent_address = models.TextField(blank=True, null=True, help_text="Permanent Address")
    year_of_joining = models.DateField(null=True, blank=True, help_text="Year joined Yangkhor")
    past_experience = models.TextField(blank=True, null=True, help_text="Previous job experience")
    current_experience_years = models.DecimalField(max_digits=4, decimal_places=1, null=True, blank=True, help_text="Years at Yangkhor")

    employment_status = models.CharField(
        max_length=20,
        choices=[
            ('REGULAR', 'Regular'),
            ('INTERNSHIP', 'Internship'),
            ('PROBATION', 'Probation')
        ],
        default='PROBATION',
        null=True,
        blank=True
    )

    profile_picture = models.ImageField(
        upload_to='profile_pics/',
        blank=True,
        null=True
    )
    # Uploaded signature image (transparent PNG works best). When empty, the app
    # draws a typed signature from the employee's name instead.
    e_signature = models.ImageField(
        upload_to='signatures/',
        blank=True,
        null=True
    )
    def __str__(self):
        return f"{self.user.username} - {self.get_role_display()}"


# --- Document Management Model ---
class Document(models.Model):
    TYPE_CHOICES = [
        ('FOLDER', 'Folder'),
        ('FILE', 'File'),
    ]
    parent = models.ForeignKey('self', on_delete=models.CASCADE, null=True, blank=True, related_name='children')
    name = models.CharField(max_length=255)
    type = models.CharField(max_length=10, choices=TYPE_CHOICES, default='FILE')
    file = models.FileField(upload_to='documents/%Y/%m/%d/', null=True, blank=True)
    uploaded_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True)
    uploaded_at = models.DateTimeField(auto_now_add=True)
    class Meta:
        unique_together = ('parent', 'name')
    def __str__(self):
        return self.name


# --- Project Management Model ---
class Project(models.Model):
    STATUS_CHOICES = [
        ('NOT_STARTED', 'Not Started'),
        ('IN_PROGRESS', 'In Progress'),
        ('COMPLETED', 'Completed'),
        ('ON_HOLD', 'On Hold'),
        ('CANCELLED', 'Cancelled'),
    ]

    name = models.CharField(max_length=255)
    description = models.TextField(blank=True, null=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='NOT_STARTED')
    start_date = models.DateField(null=True, blank=True)
    end_date = models.DateField(null=True, blank=True)
    created_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    created_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, related_name='created_projects')
    
    # --- ADD THIS FIELD ---
    department = models.ForeignKey(
        Department, 
        on_delete=models.SET_NULL, 
        null=True, 
        blank=True, 
        related_name='projects'
    )
    def __str__(self):
        return f"{self.name} - {self.get_status_display()}"


# --- SubProject Management Model ---
class SubProject(models.Model):
    STATUS_CHOICES = [
        ('NOT_STARTED', 'Not Started'),
        ('IN_PROGRESS', 'In Progress'),
        ('COMPLETED', 'Completed'),
        ('ON_HOLD', 'On Hold'),
        ('CANCELLED', 'Cancelled'),
    ]
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='subprojects')
    name = models.CharField(max_length=255)
    description = models.TextField(blank=True, null=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='NOT_STARTED')
    start_date = models.DateField(null=True, blank=True)
    end_date = models.DateField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    class Meta:
        unique_together = ('project', 'name')
    def __str__(self):
        return f"{self.project.name} - {self.name}"


class Task(models.Model):
    STATUS_CHOICES = [
        ('PENDING', 'Pending'),
        ('ASSIGNED_TO_HEAD', 'Assigned to Head'),
        ('ASSIGNED_TO_LEAD', 'Assigned to Lead'),
        ('ASSIGNED_TO_DEV', 'Assigned to Developer'),
        ('IN_PROGRESS', 'In Progress'),
        ('COMPLETED', 'Completed by Dev'),
        ('VERIFIED_BY_LEAD', 'Verified by Lead'),
        ('ASSIGNED_TO_TESTER', 'Assigned to Tester'),
        ('TESTING_IN_PROGRESS', 'Testing in Progress'),
        ('TEST_FAILED', 'Test Failed / Issues Found'),
        ('TEST_PASSED', 'Test Passed'),
        ('FINAL_COMPLETED', 'Final Completed'),
        ('DELAYED', 'Delayed'),
    ]

    PRIORITY_CHOICES = [
        ('LOW', 'Low'), ('MEDIUM', 'Medium'), ('HIGH', 'High'), ('URGENT', 'Urgent'),
    ]

    title = models.CharField(max_length=255)
    description = models.TextField(blank=True, null=True)
    project = models.ForeignKey(Project, on_delete=models.SET_NULL, null=True, blank=True, related_name='tasks')
    sub_project = models.ForeignKey(SubProject, on_delete=models.SET_NULL, null=True, blank=True, related_name='tasks')
    created_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, related_name='created_tasks')
    
    # Assignees
    assigned_to_head = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='head_tasks')
    assigned_to_lead = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='lead_tasks')
    assigned_to_dev = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='dev_tasks')
    assigned_to_tester = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='tester_tasks')

    status = models.CharField(max_length=30, choices=STATUS_CHOICES, default='PENDING')
    priority = models.CharField(max_length=10, choices=PRIORITY_CHOICES, default='MEDIUM')
    progress = models.IntegerField(default=0) # 0 to 100

    assigned_date = models.DateTimeField(auto_now_add=True)
    deadline = models.DateField(null=True, blank=True)
    lead_deadline = models.DateField(null=True, blank=True)
    dev_deadline = models.DateField(null=True, blank=True)
    delay_reason = models.TextField(blank=True, null=True)
    test_feedback = models.TextField(blank=True, null=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.title} - {self.get_status_display()}"


class MeetingMinute(models.Model):
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='moms')
    sub_project = models.ForeignKey(SubProject, on_delete=models.SET_NULL, null=True, blank=True, related_name='moms')
    title = models.CharField(max_length=255)
    date = models.DateField()
    content = models.TextField()
    attendees = models.ManyToManyField(User, blank=True, related_name='attended_moms')
    created_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, related_name='created_moms')
    created_at = models.DateTimeField(auto_now_add=True)
    docx_file = models.FileField(upload_to='moms/', blank=True, null=True)
    def __str__(self):
        if self.sub_project:
            return f"{self.project.name} - {self.sub_project.name} - {self.title}"
        return f"{self.project.name} - {self.title}"


class LeaveApplication(models.Model):
    LEAVE_TYPES = [
        ('CASUAL', 'Casual Leave'),
        ('ANNUAL', 'Annual Leave'),
        ('MATERNITY', 'Maternity Leave'),
        ('PATERNITY', 'Paternity Leave'),
        ('MEDICAL', 'Medical Leave'),
        ('BEREAVEMENT', 'Bereavement Leave'),
        ('PREPARATORY', 'Preparatory Leave'),
        ('OTHER', 'Other Leave'),
    ]
    STATUS_CHOICES = [
        ('PENDING', 'Pending'),
        ('APPROVED', 'Approved'),
        ('REJECTED', 'Rejected'),
    ]
    employee = models.ForeignKey(User, on_delete=models.CASCADE, related_name='leave_applications')
    leave_type = models.CharField(max_length=20, choices=LEAVE_TYPES)
    start_date = models.DateField()
    end_date = models.DateField()
    number_of_days = models.DecimalField(max_digits=5, decimal_places=1)
    reason = models.TextField(blank=True, null=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='PENDING')
    document = models.FileField(upload_to='leave_docs/', blank=True, null=True)
    # --- Leave request form details ---
    addressed_to = models.CharField(max_length=120, blank=True, default='HR & Admin')
    applicant_designation = models.CharField(max_length=120, blank=True, default='')
    other_leave_type = models.CharField(max_length=120, blank=True, default='',
                                        help_text="Name of the leave when leave_type is OTHER")
    handover_to = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True,
                                    related_name='leave_handovers',
                                    help_text="Colleague the applicant's tasks are handed over to")
    handover_address = models.CharField(max_length=255, blank=True, default='')
    handover_phone = models.CharField(max_length=20, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    def __str__(self):
        return f"{self.employee.username} - {self.get_leave_type_display()}"


class Notification(models.Model):
    """In-app notification shown under the bell next to the profile avatar."""
    KIND_CHOICES = [
        ('LEAVE_SUBMITTED', 'Leave submitted'),
        ('LEAVE_HANDOVER', 'Tasks handed over'),
        ('LEAVE_APPROVED', 'Leave approved'),
        ('LEAVE_REJECTED', 'Leave rejected'),
        # HR bulk leave upload (Human Resource > Leave Management) changed this person's balance
        ('LEAVE_BALANCE_UPDATED', 'Leave balance updated'),
    ]
    recipient = models.ForeignKey(User, on_delete=models.CASCADE, related_name='notifications')
    actor = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='+')
    kind = models.CharField(max_length=30, choices=KIND_CHOICES)
    title = models.CharField(max_length=160)
    message = models.TextField(blank=True, default='')
    leave = models.ForeignKey(LeaveApplication, on_delete=models.CASCADE, null=True, blank=True,
                              related_name='notifications')
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [models.Index(fields=['recipient', 'is_read', '-created_at'])]

    def __str__(self):
        return f"{self.recipient.username}: {self.title}"


class Attendance(models.Model):
    employee = models.ForeignKey(EmployeeProfile, on_delete=models.CASCADE)
    date = models.DateField()
    check_in_time = models.TimeField(null=True, blank=True)
    status = models.CharField(max_length=20, default='ABSENT')
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    remark = models.TextField(blank=True, null=True)

    class Meta:
        unique_together = ('employee', 'date')

    def __str__(self):
        return f"{self.employee} - {self.date}"


class DailyCheckInToken(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    date = models.DateField(default=date.today)
    token = models.UUIDField(default=uuid.uuid4, editable=False, unique=True)
    created_at = models.DateTimeField(auto_now_add=True)
    class Meta:
        unique_together = ('user', 'date')
    def __str__(self):
        return f"{self.user.username} - {self.date}"


# employees/models.py

class AuditLog(models.Model):
    ACTION_CHOICES = [
        ('CREATE', 'Create'),
        ('UPDATE', 'Update'),
        ('DELETE', 'Delete'),
        ('LOGIN', 'Login'),
        ('LOGOUT', 'Logout'),
        ('APPROVE', 'Approve'),
        ('REJECT', 'Reject'),
    ]

    user = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, related_name='audit_logs')
    action = models.CharField(max_length=10, choices=ACTION_CHOICES)
    model_name = models.CharField(max_length=100, help_text="e.g., LeaveApplication, EmployeeProfile")
    object_id = models.PositiveIntegerField(null=True, blank=True, help_text="ID of the affected object")
    changes = models.JSONField(default=dict, blank=True, help_text="Dictionary of changed fields: {'field': {'old': 'A', 'new': 'B'}}")
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    timestamp = models.DateTimeField(default=timezone.now)
    description = models.TextField(blank=True, help_text="Human-readable summary")

    class Meta:
        ordering = ['-timestamp']
        verbose_name_plural = "Audit Logs"

    def __str__(self):
        return f"{self.user.username} - {self.action} - {self.model_name} ({self.timestamp})"


class Dispatch(models.Model):
    """Outgoing letter register. Numbers look like YangKhor/2026/305 and are
    assigned by the server, never typed by the user."""
    PREFIX = 'YangKhor'

    dispatch_number = models.CharField(max_length=40, unique=True)
    year = models.PositiveSmallIntegerField(db_index=True)
    sequence = models.PositiveIntegerField()
    details = models.TextField(blank=True)
    dispatch_date = models.DateField(null=True, blank=True)
    file = models.FileField(upload_to='dispatch/%Y/', blank=True, null=True)
    uploaded_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True,
                                    related_name='dispatches')
    # Who it came from in the old register, kept when no account matches yet.
    uploaded_by_email = models.EmailField(blank=True, default='')
    legacy_id = models.CharField(max_length=40, unique=True, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-year', '-sequence']
        constraints = [
            models.UniqueConstraint(fields=['year', 'sequence'], name='uniq_dispatch_year_sequence'),
        ]

    @classmethod
    def format_number(cls, year, sequence):
        return f"{cls.PREFIX}/{year}/{sequence:03d}"

    @classmethod
    def next_number(cls, year):
        last = cls.objects.filter(year=year).aggregate(m=models.Max('sequence'))['m'] or 0
        return year, last + 1

    def __str__(self):
        return self.dispatch_number
