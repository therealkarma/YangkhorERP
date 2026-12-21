"""Human Resource > Leave Management: bulk-update leave balances from a sheet.

HR uploads an .xlsx or .csv file with one row per employee and the casual and
annual (accumulated) leave balance each person should have. The import first
previews every row (dry run) and then, when HR confirms, applies them.

How a balance is set without touching the existing leave maths:
  annual balance = 2.5 x months worked + annual_leave_adjustment - annual taken
  casual balance = 10 + casual_leave_adjustment - casual taken
so to make a balance equal X we store the adjustment that makes the sum X.
Approved leave history is never changed.
"""
import csv
import io
from datetime import date
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP

from django.db import transaction
from django.db.models import Sum
from django.http import HttpResponse
from rest_framework import status
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import EmployeeProfile, LeaveApplication
from .views import employment_start_date, log_audit, notify

HR_LEAVE_ROLES = ['ADMIN', 'CEO', 'CTO', 'GM', 'HR_HEAD', 'HRO']
CASUAL_LIMIT = Decimal('10')
ACCRUAL_PER_MONTH = Decimal('2.5')
MAX_FILE_BYTES = 2 * 1024 * 1024
MAX_ROWS = 2000
ADJ_LIMIT = Decimal('999.99')  # adjustment fields are DecimalField(max_digits=5, decimal_places=2)
TWO = Decimal('0.01')

# Accepted header spellings (after lower-casing and turning spaces/symbols into "_").
COLUMN_ALIASES = {
    'username': {'username', 'user_name', 'login', 'login_id', 'user'},
    'employee_id': {'employee_id', 'emp_id', 'cid', 'cid_number', 'cid_no', 'employee_no', 'staff_id'},
    'email': {'email', 'email_address', 'e_mail', 'mail'},
    'user_id': {'user_id', 'system_id'},
    'name': {'name', 'employee_name', 'full_name', 'staff_name'},
    'casual': {'casual_leave_balance', 'casual_balance', 'casual_leave', 'casual', 'cl',
               'casual_leave_days', 'casual_left', 'casual_leave_left'},
    'annual': {'annual_leave_balance', 'annual_balance', 'annual_leave', 'annual', 'el',
               'accumulated_leave', 'accumulated_leave_balance', 'accumulated', 'accumulated_balance',
               'earned_leave', 'annual_accumulated_leave', 'annual_leave_left', 'annual_left'},
}
IDENTIFIERS = ('username', 'employee_id', 'email', 'user_id')


def _can_manage(user):
    profile = getattr(user, 'profile', None)
    return user.is_superuser or (profile is not None and profile.role in HR_LEAVE_ROLES)


def _norm(text):
    out = ''.join(ch if ch.isalnum() else '_' for ch in str(text or '').strip().lower())
    while '__' in out:
        out = out.replace('__', '_')
    return out.strip('_')


def _map_header(cells):
    mapping = {}
    for idx, cell in enumerate(cells):
        key = _norm(cell)
        for field, names in COLUMN_ALIASES.items():
            if key in names and field not in mapping:
                mapping[field] = idx
    return mapping


def _read_rows(upload):
    """Return a list of rows (lists of cell values) from an .xlsx or .csv upload."""
    name = (upload.name or '').lower()
    data = upload.read()
    if name.endswith('.xlsx') or name.endswith('.xlsm'):
        from openpyxl import load_workbook
        try:
            wb = load_workbook(io.BytesIO(data), read_only=True, data_only=True)
        except Exception:
            raise ValueError('The Excel file could not be opened. Save it as .xlsx and try again.')
        ws = wb.worksheets[0]
        rows = [list(r) for r in ws.iter_rows(values_only=True)]
        wb.close()
        return rows
    if name.endswith('.csv') or name.endswith('.txt'):
        for enc in ('utf-8-sig', 'cp1252'):
            try:
                text = data.decode(enc)
                break
            except UnicodeDecodeError:
                continue
        else:
            raise ValueError('The CSV file encoding is not supported. Save it as "CSV UTF-8".')
        try:
            dialect = csv.Sniffer().sniff(text[:4096], delimiters=',;\t')
        except csv.Error:
            dialect = csv.excel
        return [row for row in csv.reader(io.StringIO(text), dialect)]
    if name.endswith('.xls'):
        raise ValueError('Old .xls files are not supported. Open it in Excel and save as .xlsx or CSV.')
    raise ValueError('Upload an .xlsx or .csv file.')


def _cell(row, idx):
    if idx is None or idx >= len(row):
        return ''
    value = row[idx]
    if value is None:
        return ''
    if isinstance(value, float) and value.is_integer():
        value = int(value)
    return str(value).strip()


def _parse_days(raw):
    """'' -> None (leave unchanged); otherwise a Decimal rounded to 2 places."""
    if raw == '' or raw == '-':
        return None
    try:
        value = Decimal(raw.replace(' ', '').replace(',', '.'))
    except InvalidOperation:
        raise ValueError(f'"{raw}" is not a number')
    if not value.is_finite():
        raise ValueError(f'"{raw}" is not a number')
    return value.quantize(TWO, rounding=ROUND_HALF_UP)


def _snapshot(profiles, today):
    """Current leave figures per profile id, computed like the staff leave report."""
    taken = {}
    rows = (LeaveApplication.objects.filter(status='APPROVED', leave_type__in=['ANNUAL', 'CASUAL'],
                                            employee_id__in=[p.user_id for p in profiles])
            .values('employee_id', 'leave_type').annotate(days=Sum('number_of_days')))
    for r in rows:
        taken[(r['employee_id'], r['leave_type'])] = Decimal(str(r['days'] or 0))

    snap = {}
    for p in profiles:
        joined = employment_start_date(p, today)
        months = max(0, (today.year - joined.year) * 12 + (today.month - joined.month))
        auto_earned = Decimal(months) * ACCRUAL_PER_MONTH
        annual_adj = p.annual_leave_adjustment or Decimal('0')
        casual_adj = p.casual_leave_adjustment or Decimal('0')
        annual_taken = taken.get((p.user_id, 'ANNUAL'), Decimal('0'))
        casual_taken = taken.get((p.user_id, 'CASUAL'), Decimal('0'))
        snap[p.id] = {
            'auto_earned': auto_earned,
            'annual_adj': annual_adj,
            'casual_adj': casual_adj,
            'annual_taken': annual_taken,
            'casual_taken': casual_taken,
            'annual_balance': auto_earned + annual_adj - annual_taken,
            'casual_balance': CASUAL_LIMIT + casual_adj - casual_taken,
        }
    return snap


def _days(value):
    """2.50 -> '2.5 days', 1 -> '1 day'."""
    d = Decimal(str(value)).quantize(TWO)
    text = format(d.normalize(), 'f') if d != d.to_integral() else str(int(d))
    return f"{text} day{'' if abs(d) == 1 else 's'}"


def _balance_note(label, change):
    """One sentence for a balance that moved, e.g.
    'Your annual leave has been increased by 2.5 days. Your total annual leave is now 12.5 days.'"""
    if not change:
        return ''
    diff = Decimal(str(change['new'])) - Decimal(str(change['current']))
    if diff == 0:
        return ''
    verb = 'increased' if diff > 0 else 'reduced'
    return (f"Your {label} leave has been {verb} by {_days(abs(diff))}. "
            f"Your total {label} leave is now {_days(change['new'])}.")


def _display_name(profile):
    u = profile.user
    return f"{u.first_name} {u.last_name}".strip() or u.username


def _f(value):
    return float(value) if value is not None else None


class HRLeaveBalanceImportView(APIView):
    """POST multipart: file (.xlsx/.csv), dry_run ('true' | 'false').
    Each balance in the file becomes that employee's balance.

    dry_run=true only previews; dry_run=false applies every valid row in one
    transaction. Rows with problems are reported and skipped, never guessed."""
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        if not _can_manage(request.user):
            return Response({'error': 'Only HR and management can update leave balances.'},
                            status=status.HTTP_403_FORBIDDEN)

        upload = request.FILES.get('file')
        if not upload:
            return Response({'error': 'Choose an .xlsx or .csv file to upload.'}, status=400)
        if upload.size > MAX_FILE_BYTES:
            return Response({'error': 'The file is larger than 2 MB.'}, status=400)

        dry_run = str(request.data.get('dry_run', 'true')).lower() not in ('false', '0', 'no')

        try:
            rows = _read_rows(upload)
        except ValueError as exc:
            return Response({'error': str(exc)}, status=400)

        # Find the header row (allows a title line or two above it).
        header_at, mapping = None, {}
        for i, row in enumerate(rows[:15]):
            m = _map_header(row)
            if any(k in m for k in IDENTIFIERS) and ('casual' in m or 'annual' in m):
                header_at, mapping = i, m
                break
        if header_at is None:
            return Response({'error': 'No header row found. The sheet needs a "username" (or employee_id / '
                                      'email) column and a "casual_leave_balance" and/or '
                                      '"annual_leave_balance" column. Download the template to see the layout.'},
                            status=400)

        body = [(header_at + 2 + n, r) for n, r in enumerate(rows[header_at + 1:])
                if any(str(c).strip() for c in r if c is not None)]
        if len(body) > MAX_ROWS:
            return Response({'error': f'The file has more than {MAX_ROWS} rows.'}, status=400)

        profiles = list(EmployeeProfile.objects.select_related('user'))
        by_username = {p.user.username.lower(): p for p in profiles}
        by_cid = {str(p.cid_number).strip().lower(): p for p in profiles if p.cid_number}
        by_email = {}
        for p in profiles:
            for e in (p.user.email, p.email):
                if e:
                    by_email.setdefault(e.strip().lower(), p)
        by_id = {str(p.user_id): p for p in profiles}

        today = date.today()
        snap = _snapshot(profiles, today)
        seen = {}
        results, pending = [], []

        for line, row in body:
            ident = {k: _cell(row, mapping.get(k)) for k in IDENTIFIERS}
            label = next((ident[k] for k in IDENTIFIERS if ident[k]), '') or _cell(row, mapping.get('name'))
            res = {'row': line, 'identifier': label, 'name': _cell(row, mapping.get('name')),
                   'username': '', 'user_id': None, 'casual': None, 'annual': None,
                   'status': 'error', 'message': ''}
            results.append(res)

            # Match by username first, then employee ID, email, user ID. If two filled-in
            # identifiers point at different people the row is rejected, never guessed.
            found = []
            for key, index in (('username', by_username), ('employee_id', by_cid),
                               ('email', by_email), ('user_id', by_id)):
                hit = index.get(ident[key].lower()) if ident[key] else None
                if hit and all(hit.id != f.id for _, f in found):
                    found.append((key, hit))
            if len(found) > 1:
                res['message'] = (f"The {found[0][0].replace('_', ' ')} and {found[1][0].replace('_', ' ')} "
                                  f"belong to different employees ({found[0][1].user.username} / "
                                  f"{found[1][1].user.username})")
                continue
            profile = found[0][1] if found else None
            if not profile:
                res['message'] = 'No matching employee (check the username / employee ID)'
                continue
            res.update(username=profile.user.username, user_id=profile.user_id, name=_display_name(profile))
            if profile.role == 'ADMIN':  # like the staff leave report, system accounts are not staff
                res['status'], res['message'] = 'skipped', 'System account - not a staff member'
                continue
            if profile.id in seen:
                res['message'] = f'Duplicate - this employee is already on row {seen[profile.id]}'
                continue
            seen[profile.id] = line

            try:
                casual_in = _parse_days(_cell(row, mapping.get('casual')))
                annual_in = _parse_days(_cell(row, mapping.get('annual')))
            except ValueError as exc:
                res['message'] = str(exc)
                continue
            if casual_in is None and annual_in is None:
                res['status'], res['message'] = 'skipped', 'Both balances are blank - nothing to change'
                continue
            if ((casual_in is not None and casual_in < 0) or (annual_in is not None and annual_in < 0)):
                res['message'] = 'A balance cannot be negative'
                continue

            s = snap[profile.id]
            new_casual_adj, new_annual_adj = s['casual_adj'], s['annual_adj']
            if casual_in is not None:
                target = casual_in
                new_casual_adj = target - CASUAL_LIMIT + s['casual_taken']
                res['casual'] = {'current': _f(s['casual_balance']), 'new': _f(target)}
            if annual_in is not None:
                target = annual_in
                new_annual_adj = target - s['auto_earned'] + s['annual_taken']
                res['annual'] = {'current': _f(s['annual_balance']), 'new': _f(target)}
            if abs(new_casual_adj) > ADJ_LIMIT or abs(new_annual_adj) > ADJ_LIMIT:
                res['message'] = 'The balance is too far from the calculated value (limit 999 days)'
                continue

            if new_casual_adj == s['casual_adj'] and new_annual_adj == s['annual_adj']:
                res['status'], res['message'] = 'unchanged', 'Already at these balances'
                continue
            res['status'] = 'update'
            res['message'] = 'Will be updated' if dry_run else 'Balances saved'
            pending.append((profile, s, new_casual_adj, new_annual_adj, res))

        if not dry_run and pending:
            with transaction.atomic():
                for profile, s, new_casual_adj, new_annual_adj, res in pending:
                    profile.casual_leave_adjustment = new_casual_adj
                    profile.annual_leave_adjustment = new_annual_adj
                    profile.save(update_fields=['casual_leave_adjustment', 'annual_leave_adjustment'])
                    changes = {}
                    if new_casual_adj != s['casual_adj']:
                        changes['casual_leave_balance'] = res['casual']
                        changes['casual_leave_adjustment'] = {'old': _f(s['casual_adj']), 'new': _f(new_casual_adj)}
                    if new_annual_adj != s['annual_adj']:
                        changes['annual_leave_balance'] = res['annual']
                        changes['annual_leave_adjustment'] = {'old': _f(s['annual_adj']), 'new': _f(new_annual_adj)}
                    log_audit(user=request.user, action='UPDATE', model_name='EmployeeProfile',
                              object_id=profile.id, changes=changes, request=request,
                              description=f"Leave balances for {profile.user.username} set by HR bulk upload "
                                          f"({upload.name})")

            # Tell each updated employee what changed (sent only after the save succeeded).
            for profile, s, new_casual_adj, new_annual_adj, res in pending:
                notes = [n for n in (_balance_note('annual', res['annual']), _balance_note('casual', res['casual'])) if n]
                if notes:
                    notify(profile.user, 'LEAVE_BALANCE_UPDATED', 'Your leave balance has been updated by HR',
                           ' '.join(notes), actor=request.user)

        count = lambda st: sum(1 for r in results if r['status'] == st)
        return Response({
            'dry_run': dry_run,
            'file': upload.name,
            'summary': {'rows': len(results), 'update': count('update'), 'unchanged': count('unchanged'),
                        'skipped': count('skipped'), 'errors': count('error')},
            'columns': sorted(mapping.keys()),
            'rows': results,
        })


TEMPLATE_HEADERS = ['username', 'employee_id', 'name', 'email', 'department', 'designation',
                    'casual_leave_balance', 'annual_leave_balance']


class HRLeaveBalanceTemplateView(APIView):
    """GET ?type=xlsx|csv : every staff member with their current balances,
    ready to edit and upload again."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if not _can_manage(request.user):
            return Response({'error': 'Permission denied'}, status=status.HTTP_403_FORBIDDEN)
        kind = (request.query_params.get('type') or 'xlsx').lower()

        profiles = list(EmployeeProfile.objects.select_related('user', 'department')
                        .exclude(role='ADMIN').order_by('user__first_name', 'user__username'))
        snap = _snapshot(profiles, date.today())
        body = [[p.user.username, p.cid_number or '', _display_name(p), p.user.email or p.email or '',
                 p.department.name if p.department else '', p.get_role_display(),
                 float(snap[p.id]['casual_balance']), float(snap[p.id]['annual_balance'])]
                for p in profiles]
        stamp = date.today().isoformat()

        if kind == 'csv':
            buf = io.StringIO()
            writer = csv.writer(buf)
            writer.writerow(TEMPLATE_HEADERS)
            writer.writerows(body)
            resp = HttpResponse('﻿' + buf.getvalue(), content_type='text/csv; charset=utf-8')
            resp['Content-Disposition'] = f'attachment; filename="leave_balances_{stamp}.csv"'
            return resp

        from openpyxl import Workbook
        from openpyxl.styles import Alignment, Font, PatternFill
        wb = Workbook()
        ws = wb.active
        ws.title = 'Leave Balances'
        ws.append(TEMPLATE_HEADERS)
        for r in body:
            ws.append(r)
        head_fill = PatternFill('solid', fgColor='2D358B')
        edit_fill = PatternFill('solid', fgColor='FFF6DD')
        for c in ws[1]:
            c.font = Font(bold=True, color='FFFFFF')
            c.fill = head_fill
            c.alignment = Alignment(horizontal='center', vertical='center')
        for row in ws.iter_rows(min_row=2, min_col=7, max_col=8):
            for c in row:
                c.fill = edit_fill
                c.number_format = '0.0#'
        for col, width in zip('ABCDEFGH', (20, 16, 26, 30, 22, 26, 22, 22)):
            ws.column_dimensions[col].width = width
        ws.freeze_panes = 'A2'

        info = wb.create_sheet('How to use')
        for line in [
            ['Yang Khor HR - leave balance upload'],
            [],
            ['1. Change the yellow columns: casual_leave_balance and annual_leave_balance (days, e.g. 7.5).'],
            ['2. Keep the username column - it is how each row is matched (employee_id or email also work).'],
            ['3. Leave a balance cell empty to keep that balance as it is. Do not rename the header row.'],
            ['   name, email, department and designation are for reading only - the upload never changes them.'],
            ['4. Upload the file on Human Resource > Leave Management, check the preview, then Apply.'],
            ["Each number becomes that employee's new balance (e.g. 7.5 means 7.5 days left)."],
            ['Approved leave history is never changed - only the balance adjustment is updated.'],
        ]:
            info.append(line)
        info['A1'].font = Font(bold=True, size=13, color='2D358B')
        info.column_dimensions['A'].width = 100

        out = io.BytesIO()
        wb.save(out)
        resp = HttpResponse(out.getvalue(),
                            content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
        resp['Content-Disposition'] = f'attachment; filename="leave_balances_{stamp}.xlsx"'
        return resp
