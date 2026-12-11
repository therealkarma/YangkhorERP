# employees/utils.py

import json
from .models import AuditLog
from django.utils import timezone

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