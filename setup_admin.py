import os
import django

# Setup Django environment
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'hro_backend.settings')
django.setup()

from django.contrib.auth.models import User
from employees.models import EmployeeProfile

def setup_admin():
    username = 'admin'
    password = 'admin123' # Change this if you want
    email = 'admin@hro.com'

    # 1. Create or Get User
    user, created = User.objects.get_or_create(
        username=username,
        defaults={'email': email, 'is_superuser': True, 'is_staff': True}
    )

    if created:
        user.set_password(password)
        user.save()
        print(f"✅ Superuser '{username}' created successfully.")
    else:
        print(f"ℹ️ User '{username}' already exists.")

    # 2. Create or Update Profile
    profile, profile_created = EmployeeProfile.objects.get_or_create(
        user=user,
        defaults={'role': 'ADMIN'}
    )

    if not profile_created:
        profile.role = 'ADMIN'
        profile.save()
        print(f"✅ Profile for '{username}' updated to ADMIN role.")
    else:
        print(f"✅ New Profile created for '{username}' with ADMIN role.")

if __name__ == '__main__':
    setup_admin()