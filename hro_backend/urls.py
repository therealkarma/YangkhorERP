from django.contrib import admin
from django.urls import path, include
# Token refresh: the frontend swaps the refresh token for a new access token when it expires
from rest_framework_simplejwt.views import TokenRefreshView
from django.conf import settings
from django.conf.urls.static import static
from employees.views import (
    EmployeeDirectoryView, NotificationListView,
    DispatchListCreateView, DispatchNextNumberView, DispatchDetailView, DispatchCheckNumberView,
    CustomLoginView,
    DocumentListView, DocumentCreateView, DocumentDeleteView,
    ProjectListView, ProjectCreateView, ProjectUpdateView, ProjectDeleteView,
    SubProjectListView, SubProjectCreateView, SubProjectUpdateView, SubProjectDeleteView,
    TaskListView, TaskCreateView, TaskUpdateView, TaskDeleteView,
    MoMListView, MoMCreateView, MoMUpdateView, MoMDeleteView,
    LeaveBalanceView, LeaveApplicationCreateView, LeaveApplicationListView, LeaveApplicationUpdateView,
    EmployeeListView, AttendanceDailyView, GetUserQRListView, ValidateCheckInView,
    PublicCheckInQRView, ApproveOvertimeView, MyQRCodeView, UpdateAttendanceStatusView,
    AdminUserManagementView, SendOTPView, VerifyOTPResetPasswordView,
    ChangePasswordView, MyTodayAttendanceView, MyAttendanceHistoryView,
    DepartmentListView, DepartmentCreateView, UpdateUserDepartmentView,MyProfileView,UserProfileFilesView,AdminViewUserFiles,DashboardStatsView,
    AdminAllLeaveBalancesView,AdjustLeaveBalanceView,
)
# Human Resource page: bulk leave balance upload (xlsx / csv) and its template
from employees.hr_leave_import import HRLeaveBalanceImportView, HRLeaveBalanceTemplateView
# Leave approval workflow: HR review, then CEO review, each with a comment
from employees.leave_workflow import LeaveDecisionView

urlpatterns = [
    # --- Admin Interface ---
    path('admin/', admin.site.urls),
    path('api/', include('employees.urls')),

    # --- Authentication & Password Management ---
    path('api/login/', CustomLoginView.as_view(), name='custom-login'),
    # Renew the 60-minute access token with the refresh token saved at login
    path('api/token/refresh/', TokenRefreshView.as_view(), name='token-refresh'),
    path('api/auth/send-otp/', SendOTPView.as_view(), name='send-otp'),
    path('api/auth/reset-password/', VerifyOTPResetPasswordView.as_view(), name='reset-password'),
    path('api/auth/change-password/', ChangePasswordView.as_view(), name='change-password'),

    # --- Department URLs ---
    path('api/employees/departments/', DepartmentListView.as_view(), name='dept-list'),
    path('api/employees/departments/create/', DepartmentCreateView.as_view(), name='dept-create'),
    path('api/employees/users/<int:pk>/department/', UpdateUserDepartmentView.as_view(), name='update-user-dept'),

    # --- Admin User Management ---
    path('api/admin/users/', AdminUserManagementView.as_view(), name='admin-users'),
    path('api/admin/users/<int:pk>/', AdminUserManagementView.as_view(), name='admin-user-detail'),

    # --- General User List (for dropdowns etc) ---
    path('api/users/', EmployeeListView.as_view(), name='user-list'),

    # --- Document APIs ---
    path('api/documents/', DocumentListView.as_view(), name='document-list'),
    path('api/documents/create/', DocumentCreateView.as_view(), name='document-create'),
    path('api/documents/<int:pk>/delete/', DocumentDeleteView.as_view(), name='document-delete'),

    # --- Project APIs ---
    path('api/projects/', ProjectListView.as_view(), name='project-list'),
    path('api/projects/create/', ProjectCreateView.as_view(), name='project-create'),
    path('api/projects/<int:pk>/update/', ProjectUpdateView.as_view(), name='project-update'),
    path('api/projects/<int:pk>/delete/', ProjectDeleteView.as_view(), name='project-delete'),

    # --- SubProject APIs ---
    path('api/subprojects/', SubProjectListView.as_view(), name='subproject-list'),
    path('api/subprojects/create/', SubProjectCreateView.as_view(), name='subproject-create'),
    path('api/subprojects/<int:pk>/update/', SubProjectUpdateView.as_view(), name='subproject-update'),
    path('api/subprojects/<int:pk>/delete/', SubProjectDeleteView.as_view(), name='subproject-delete'),

    # --- Task APIs ---
    path('api/tasks/', TaskListView.as_view(), name='task-list'),
    path('api/tasks/create/', TaskCreateView.as_view(), name='task-create'),
    path('api/tasks/<int:pk>/update/', TaskUpdateView.as_view(), name='task-update'),
    path('api/tasks/<int:pk>/delete/', TaskDeleteView.as_view(), name='task-delete'),

    # --- MoM APIs ---
    path('api/moms/', MoMListView.as_view(), name='mom-list'),
    path('api/moms/create/', MoMCreateView.as_view(), name='mom-create'),
    path('api/moms/<int:pk>/update/', MoMUpdateView.as_view(), name='mom-update'),
    path('api/moms/<int:pk>/delete/', MoMDeleteView.as_view(), name='mom-delete'),

    # --- Leave APIs ---
    path('api/leaves/balance/', LeaveBalanceView.as_view(), name='leave-balance'),
    path('api/leaves/create/', LeaveApplicationCreateView.as_view(), name='leave-create'),
    path('api/leaves/', LeaveApplicationListView.as_view(), name='leave-list'),
    path('api/leaves/<int:pk>/update/', LeaveApplicationUpdateView.as_view(), name='leave-update'),
    # HR / CEO approve or reject a leave request at its current stage, with a comment
    path('api/leaves/<int:pk>/decide/', LeaveDecisionView.as_view(), name='leave-decide'),

    # --- Employee & Attendance APIs ---
    path('api/employees/', EmployeeListView.as_view(), name='employee-list'),
    path('api/attendance/today/', AttendanceDailyView.as_view(), name='attendance-today'),
    path('api/attendance/user-qrs/', GetUserQRListView.as_view(), name='user-qr-list'),
    path('api/attendance/checkin/', ValidateCheckInView.as_view(), name='validate-checkin'),
    path('api/attendance/public-qr/', PublicCheckInQRView.as_view(), name='public-qr'),
    path('api/attendance/approve-ot/<int:pk>/', ApproveOvertimeView.as_view(), name='approve-ot'),
    path('api/attendance/my-qr/', MyQRCodeView.as_view(), name='my-qr'),
    path('api/attendance/update-status/<int:pk>/', UpdateAttendanceStatusView.as_view(), name='update-attendance-status'),
    path('api/attendance/my-today/', MyTodayAttendanceView.as_view(), name='my-today-attendance'),
    path('api/attendance/my-history/', MyAttendanceHistoryView.as_view(), name='my-attendance-history'),
    path('api/attendance/validate-checkin/', ValidateCheckInView.as_view(), name='validate-checkin'),
    path('api/my-profile/', MyProfileView.as_view(), name='my-profile'),
    path('api/my-profile/files/', UserProfileFilesView.as_view(), name='my-profile-files'),
    path('api/admin/users/<int:user_id>/files/', AdminViewUserFiles.as_view(), name='admin-view-user-files'),
    path('api/dashboard/stats/', DashboardStatsView.as_view(), name='dashboard-stats'),
    path('api/admin/leave-balances/', AdminAllLeaveBalancesView.as_view(), name='admin-leave-balances'),
    path('api/employees/directory/', EmployeeDirectoryView.as_view(), name='employee-directory'),
    path('api/notifications/', NotificationListView.as_view(), name='notifications'),
    path('api/dispatches/', DispatchListCreateView.as_view(), name='dispatch-list'),
    path('api/dispatches/next-number/', DispatchNextNumberView.as_view(), name='dispatch-next-number'),
    path('api/dispatches/check-number/', DispatchCheckNumberView.as_view(), name='dispatch-check-number'),
    path('api/dispatches/<int:pk>/', DispatchDetailView.as_view(), name='dispatch-detail'),
    path('api/admin/adjust-leave/', AdjustLeaveBalanceView.as_view(), name='adjust-leave'),
    # Human Resource > Leave Management: preview/apply an uploaded balance sheet, download the template
    path('api/hr/leave-balances/import/', HRLeaveBalanceImportView.as_view(), name='hr-leave-import'),
    path('api/hr/leave-balances/template/', HRLeaveBalanceTemplateView.as_view(), name='hr-leave-template'),

    path('users/', EmployeeListView.as_view(), name='user-list'),






    # --- Chat APIs ---
    path('', include('chat.urls')),
    path('api/chat/', include('chat.urls')),
]

# Serve uploaded files (profile photos, signatures, leave evidence, documents)
# while developing. In production the web server (e.g. nginx) serves /media/.
urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
