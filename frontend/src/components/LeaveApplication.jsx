import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { API_ORIGIN } from '../config';
import {
  Briefcase, CalendarDays, Clock3, CalendarCheck2, CalendarRange, CalendarPlus, CalendarMinus, Baby, Send, Wallet,
} from 'lucide-react';
import LeaveRequestForm from './LeaveRequestForm';
import { refreshNotifications } from './NotificationBell';
import ThemedSelect from './ThemedSelect';
import ThemeButton from './ThemeButton';
import { appAlert, appPrompt } from './AppDialog';
// approval workflow: progress tracker + status pill (Awaiting HR / Awaiting CEO / Approved / Rejected by ...)
import LeaveTrail, { leaveStatus, StatusPill } from './LeaveTrail';
import UserAvatar from './UserAvatar';

// Applying for leave is switched off for now: the button shows a "coming soon" message
// while leave status and history stay viewable. Set to true to open the leave form again.
const APPLY_LEAVE_READY = false;
const showApplyComingSoon = () => appAlert({
  tone: 'info',
  title: 'Leave application is coming soon',
  message: "We're putting the finishing touches on online leave applications. You can still check your leave balances and request status here.",
  confirmText: 'Got it',
});

// CHANGE 1: Updated API URL to Server IP for production access
const API_BASE_URL = API_ORIGIN;

/* ------------------------------------------------------------------ */
/*  ICONS                                                              */
/* ------------------------------------------------------------------ */
const Icon = ({ path, size = 18, stroke = 1.8 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">
    {path}
  </svg>
);

const icons = {
  calendar: <><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4" /><path d="M8 2v4" /><path d="M3 10h18" /></>,
  clock: <><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></>,
  user: <><circle cx="12" cy="7" r="4" /><path d="M4.5 21c.5-4.1 3-6.2 7.5-6.2s7 2.1 7.5 6.2" /></>,
  heart: <><path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z" /></>,
  baby: <><circle cx="12" cy="8" r="4" /><path d="M8 14c0 3 1.8 5 4 5s4-2 4-5" /><path d="M10 8h.01" /><path d="M14 8h.01" /></>,
  file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /></>,
  upload: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="M17 8l-5-5-5 5" /><path d="M12 3v12" /></>,
  check: <><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><path d="M22 4L12 14.01l-3-3" /></>,
  x: <><circle cx="12" cy="12" r="10" /><path d="M15 9l-6 6" /><path d="M9 9l6 6" /></>,
  clock2: <><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></>,
  eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  send: <><path d="M22 2L11 13" /><path d="M22 2l-7 20-4-9-9-4z" /></>,
  alert: <><circle cx="12" cy="12" r="10" /><path d="M12 8v4" /><path d="M12 16h.01" /></>,
  briefcase: <><rect x="2" y="7" width="20" height="14" rx="2" /><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" /></>,
  inbox: <><path d="M22 12h-6l-2 3h-4l-2-3H2" /><path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" /></>,
};

/* ------------------------------------------------------------------ */
/*  HELPERS                                                            */
/* ------------------------------------------------------------------ */
const formatStatus = (status = '') =>
  status.replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase());

const formatLeaveType = (type = '') =>
  type.replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase());

const formatDate = (dateStr) => {
  if (!dateStr) return '—';
  try {
    return new Date(`${dateStr}T00:00:00`).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
};

// Annual leave encashment: once 30 days are saved up, 70% of the monthly salary can be claimed.
// Every month the leave is not used adds 2.5 days.
const ENCASH_TARGET = 30;
const ENCASH_PER_MONTH = 2.5;
const encashmentInfo = (accumulated) => {
  const acc = Number(accumulated) || 0;
  const pct = Math.max(0, Math.min(100, (acc / ENCASH_TARGET) * 100));
  if (acc >= ENCASH_TARGET) return { ready: true, pct: 100, months: 0, by: '' };
  const months = Math.ceil((ENCASH_TARGET - acc) / ENCASH_PER_MONTH);
  const d = new Date();
  d.setMonth(d.getMonth() + months);
  return { ready: false, pct, months, by: d.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }) };
};

const fmtDays = (n) => {
  const v = Number(n) || 0;
  return Number.isInteger(v) ? String(v) : v.toFixed(1);
};

// Balance colour: overdrawn / running low / healthy
const balanceTone = (n) => (n < 0 ? 'neg' : n <= 2 ? 'low' : 'ok');

const getStatusMeta = (status) => {
  switch (status) {
    case 'APPROVED':
      return { bg: '#DCFCE7', text: '#166534', dot: '#22C55E', border: '#BBF7D0' };
    case 'REJECTED':
      return { bg: '#FEE2E2', text: '#991B1B', dot: '#EF4444', border: '#FECACA' };
    case 'PENDING':
    default:
      return { bg: '#FEF3C7', text: '#92400E', dot: '#F59E0B', border: '#FDE68A' };
  }
};

const getLeaveTypeIcon = (type) => {
  switch (type) {
    case 'MEDICAL': return icons.heart;
    case 'MATERNITY':
    case 'PATERNITY': return icons.baby;
    case 'BEREAVEMENT': return icons.heart;
    default: return icons.calendar;
  }
};

/* ------------------------------------------------------------------ */
/*  MAIN COMPONENT                                                     */
/* ------------------------------------------------------------------ */
const LeaveApplication = () => {
  const userRole = localStorage.getItem('user_role');
  const userGender = localStorage.getItem('user_gender');
  
  // UPDATED: All these roles can APPROVE/MANAGE leaves
  const canApproveLeaves = ['ADMIN', 'CEO', 'CTO', 'GM', 'HR_HEAD', 'SYSTEM_ANALYST'].includes(userRole);
  
  // UPDATED: All these roles can SEE the admin tables
  // approval workflow: 'HRO' added, HR officers review requests from this view
  const isAdminView = ['ADMIN', 'CEO', 'CTO', 'GM', 'HR_HEAD', 'HRO', 'SYSTEM_ANALYST'].includes(userRole);

  // approval workflow: HR reviews first, then the CEO. ADMIN can stand in at either stage.
  const REVIEWERS = { HR: ['HR_HEAD', 'HRO', 'ADMIN'], CEO: ['CEO', 'ADMIN'] };
  const myUserIdNum = Number(localStorage.getItem('user_id'));
  const canDecide = (app) => app.status === 'PENDING'
    && (REVIEWERS[app.stage] || []).includes(userRole)
    && Number(app.employee) !== myUserIdNum;

  const [balance, setBalance] = useState(null);
  const [applications, setApplications] = useState([]);
  
  // NEW STATE FOR ALL EMPLOYEE BALANCES
  const [allBalances, setAllBalances] = useState([]);
  const [balancesLoading, setBalancesLoading] = useState(false);
  const [balanceSearch, setBalanceSearch] = useState('');

  // NEW STATE FOR ADJUSTMENT MODAL
  const [showAdjustModal, setShowAdjustModal] = useState(false);
  const [adjustData, setAdjustData] = useState({ userId: null, name: '', leaveType: 'ANNUAL_TAKEN', days: '' });

  // Leave request form (modal) and "My Leave History" filter
  const [showApplyForm, setShowApplyForm] = useState(false);
  const [historyFilter, setHistoryFilter] = useState('ALL');
  const myUserId = String(localStorage.getItem('user_id') || '');

  const [toast, setToast] = useState(null);
  const [statusFilter, setStatusFilter] = useState('ALL');
  // approval workflow: leave whose progress tracker is open
  const [trail, setTrail] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);

  useEffect(() => {
    fetchData();
    if (isAdminView) {
      fetchAllBalances();
    }
  }, []);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3200);
  };

  const fetchData = async () => {
    try {
      const token = localStorage.getItem('access_token');
      
      // Fetch Current User Balance
      const balRes = await axios.get(`${API_BASE_URL}/api/leaves/balance/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setBalance(balRes.data);

      // Fetch Applications
      const appRes = await axios.get(`${API_BASE_URL}/api/leaves/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setApplications(Array.isArray(appRes.data) ? appRes.data : []);
    } catch (err) {
      console.error("Error fetching data:", err);
    }
  };

  // NEW FUNCTION TO FETCH ALL EMPLOYEE BALANCES
  const fetchAllBalances = async () => {
    // approval workflow: HR officers (HRO) open this view too, but the staff balance report stays with its existing roles
    if (!canApproveLeaves) return;
    setBalancesLoading(true);
    try {
      const token = localStorage.getItem('access_token');
      const res = await axios.get(`${API_BASE_URL}/api/admin/leave-balances/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setAllBalances(res.data);
    } catch (err) {
      console.error("Error fetching all balances:", err);
    } finally {
      setBalancesLoading(false);
    }
  };

  // STAFF LEAVE REPORT: search, totals and CSV export
  const filteredBalances = useMemo(() => {
    const term = balanceSearch.trim().toLowerCase();
    if (!term) return allBalances;
    return allBalances.filter((e) =>
      [e.name, e.username, e.employee_id, e.email, e.contact, e.designation, e.department]
        .some((v) => String(v || '').toLowerCase().includes(term))
    );
  }, [allBalances, balanceSearch]);

  const balanceStats = useMemo(() => {
    const sum = (k) => filteredBalances.reduce((t, e) => t + (Number(e[k]) || 0), 0);
    return {
      staff: filteredBalances.length,
      earned: sum('annual_earned'),
      taken: sum('total_taken'),
      annualTaken: sum('annual_taken'),
      casualTaken: sum('casual_taken'),
      medicalTaken: sum('medical_taken'),
      overdrawn: filteredBalances.filter((e) => e.annual_balance < 0 || e.casual_balance < 0).length,
    };
  }, [filteredBalances]);

  const exportBalancesCsv = () => {
    const generated = new Date().toLocaleDateString('en-GB');
    const header = ['Employee ID', 'Name', 'Contact', 'Email', 'Designation', 'Gender', 'Department',
      'Annual Leave Accumulated', 'Annual Leave Availed', 'Annual Leave Balance',
      'Casual Leave Provided', 'Casual Leave Availed', 'Casual Leave Balance',
      'Medical Leave', 'Generated Date'];
    const cell = (v) => {
      const t = String(v ?? '');
      // quote, and stop spreadsheet apps from treating text as a formula
      const safe = /^[=+\-@]/.test(t) && Number.isNaN(Number(t)) ? `'${t}` : t;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const rows = filteredBalances.map((e) => [
      e.employee_id, e.name, e.contact, e.email, e.designation, e.gender, e.department,
      e.annual_earned, e.annual_taken, e.annual_balance,
      e.casual_limit, e.casual_taken, e.casual_balance,
      e.medical_taken, generated,
    ]);
    const csv = [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Staff_Leave_Report_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  // FUNCTIONS FOR ADJUSTMENT MODAL
  const handleOpenAdjust = (emp) => {
    setAdjustData({ 
      userId: emp.id, 
      name: emp.name, 
      leaveType: 'ANNUAL_TAKEN', // Default to Taken
      days: '' 
    });
    setShowAdjustModal(true);
  };

  const closeAdjustModal = () => {
    setShowAdjustModal(false);
    setAdjustData({ userId: null, name: '', leaveType: 'ANNUAL_TAKEN', days: '' });
  };

  const submitAdjustment = async () => {
    if (!adjustData.days) {
      showToast('Please enter number of days', 'error');
      return;
    }

    try {
      const token = localStorage.getItem('access_token');
      
      // Determine payload based on selection
      let payloadType = adjustData.leaveType;
      if (payloadType === 'ANNUAL_TAKEN') payloadType = 'ANNUAL';

      await axios.post(`${API_BASE_URL}/api/admin/adjust-leave/`, {
        user_id: adjustData.userId,
        leave_type: payloadType,
        days: adjustData.days,
        reason: 'Manual Admin Adjustment'
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      showToast('Balance adjusted successfully', 'success');
      closeAdjustModal();
      fetchAllBalances(); // Refresh table
    } catch (err) {
      console.error(err);
      showToast(err.response?.data?.error || 'Failed to adjust balance', 'error');
    }
  };

  const handleStatusChange = async (id, newStatus) => {
    setUpdatingId(id);
    try {
      await axios.put(
        `${API_BASE_URL}/api/leaves/${id}/update/`,
        { status: newStatus },
        { headers: { Authorization: `Bearer ${localStorage.getItem('access_token')}` } }
      );
      showToast(`Application ${newStatus.toLowerCase()}`, 'success');
      refreshNotifications();
      fetchData(); 
      if (isAdminView) fetchAllBalances(); // Refresh balances after approval/rejection
    } catch (err) {
      showToast('Failed to update status', 'error');
    } finally {
      setUpdatingId(null);
    }
  };


  // approval workflow: HR or CEO approves / rejects the request at its current stage, with a comment
  const handleDecision = async (app, decision) => {
    const who = app.stage === 'CEO' ? 'CEO' : 'HR';
    const name = app.applicant?.name || app.employee_name || 'this employee';
    const approve = decision === 'APPROVE';
    const comment = await appPrompt({
      tone: approve ? 'success' : 'danger',
      title: `${approve ? 'Approve' : 'Reject'} ${name}'s leave`,
      message: approve
        ? (who === 'HR' ? 'Add a comment. The request then goes to the CEO for the final decision.'
                        : 'Add a comment. This is the final decision and the employee will be notified.')
        : (who === 'HR' ? 'Say why. The request stops here and goes back to the employee.'
                        : 'Say why. This is the final decision and the employee will be notified.'),
      multiline: true,
      placeholder: approve ? 'e.g. Leave balance is sufficient, approved.' : 'e.g. Overlaps with the project deadline.',
      requiredMessage: 'Please add a comment with your decision.',
      confirmText: approve ? (who === 'HR' ? 'Approve & send to CEO' : 'Approve') : 'Reject',
    });
    if (comment == null) return;
    setUpdatingId(app.id);
    try {
      await axios.post(
        `${API_BASE_URL}/api/leaves/${app.id}/decide/`,
        { decision, comment },
        { headers: { Authorization: `Bearer ${localStorage.getItem('access_token')}` } }
      );
      showToast(approve ? (who === 'HR' ? 'Approved and sent to the CEO' : 'Leave approved') : 'Leave rejected', 'success');
      refreshNotifications();
      fetchData();
      if (isAdminView) fetchAllBalances();
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to update the request', 'error');
      fetchData();
    } finally {
      setUpdatingId(null);
    }
  };

  /* ---------------- Derived ---------------- */
  // My own requests, and requests where a colleague handed their tasks to me.
  const myApplications = useMemo(
    () => applications.filter((a) => String(a.employee) === myUserId),
    [applications, myUserId]
  );
  const myHistory = useMemo(
    () => (historyFilter === 'ALL' ? myApplications : myApplications.filter((a) => a.status === historyFilter)),
    [myApplications, historyFilter]
  );
  const handoversToMe = useMemo(
    () => applications.filter((a) => String(a.handover_to) === myUserId),
    [applications, myUserId]
  );

  const handleLeaveSubmitted = () => {
    setShowApplyForm(false);
    showToast('Leave request submitted. You will be notified once it is reviewed.', 'success');
    refreshNotifications();
    fetchData();
    if (isAdminView) fetchAllBalances();
  };

  const filteredApplications = useMemo(() => {
    if (statusFilter === 'ALL') return applications;
    // approval workflow: "Awaiting HR" / "Awaiting CEO" filter on the stage, the rest on status
    if (statusFilter.startsWith('AWAITING_')) return applications.filter((a) => leaveStatus(a).key === statusFilter);
    return applications.filter((a) => a.status === statusFilter);
  }, [applications, statusFilter]);

  /* ---------------- Balance cards ---------------- */
  // Casual / paternity / maternity: total, taken and what is left (can go negative).
  // Annual: days accumulated = earned so far minus taken.
  const num = (v) => Number(v) || 0;
  const quotaCards = [];
  let annualCard = null;
  if (balance) {
    if (balance.casual) {
      const total = num(balance.casual.limit);
      const taken = num(balance.casual.taken);
      quotaCards.push({ key: 'casual', title: 'Casual Leave', icon: Briefcase, total, taken, left: total - taken });
    }
    if (balance.annual) {
      const earned = num(balance.annual.earned);
      const taken = num(balance.annual.taken);
      annualCard = { earned, taken, cap: num(balance.annual.limit), accumulated: earned - taken };
    }
    if (userGender === 'MALE' && balance.paternity) {
      const total = num(balance.paternity.earned || balance.paternity.limit);
      const taken = num(balance.paternity.taken);
      quotaCards.push({ key: 'paternity', title: 'Paternity Leave', icon: Baby, total, taken, left: total - taken });
    }
    if (userGender === 'FEMALE' && balance.maternity) {
      const total = num(balance.maternity.earned || balance.maternity.limit);
      const taken = num(balance.maternity.taken);
      quotaCards.push({ key: 'maternity', title: 'Maternity Leave', icon: Baby, total, taken, left: total - taken });
    }
  }

  const pendingCount = applications.filter((a) => a.status === 'PENDING').length;
  const approvedCount = applications.filter((a) => a.status === 'APPROVED').length;
  const rejectedCount = applications.filter((a) => a.status === 'REJECTED').length;

  /* ---------------- Render ---------------- */
  return (
    <>
      <style>{`
        .lv-root {
          --gold: #C99A32;
          --gold-soft: #FCF5E7;
          --navy: #0F2B48;
          --navy-2: #163E64;
          --ink: #1F2A37;
          --muted: #6B7280;
          --line: #E5E7EB;
          font-family: "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
          color: var(--ink);
          padding: 8px 4px 60px;
        }
        .lv-root * { box-sizing: border-box; }

        .lv-header { margin-bottom: 22px; }
        .lv-eyebrow { color: var(--gold); font-size: 10px; font-weight: 700; letter-spacing: 1.6px; margin-bottom: 7px; }
        .lv-title { margin: 0; color: var(--navy); font-family: Georgia, "Times New Roman", serif; font-size: 30px; line-height: 1.15; font-weight: 700; }
        .lv-subtitle { margin: 8px 0 0; color: var(--muted); font-size: 13px; }
        .lv-rule { width: 72px; height: 2px; margin-top: 16px; position: relative; border-radius: 2px; background: linear-gradient(90deg, #38b6e8, rgba(42, 154, 203, 0)); }
        .lv-rule::after { content: ""; position: absolute; left: -3px; top: -3px; width: 8px; height: 8px; background: #38b6e8; transform: rotate(45deg); box-shadow: 0 0 8px rgba(56, 182, 232, .7); }
        
        .lv-header-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
        .lv-apply-btn { display: inline-flex; align-items: center; gap: 9px; height: 46px; padding: 0 22px; margin-top: 6px; border: 0; border-radius: 11px; background: linear-gradient(100deg, #2d358b, #2f5ea8 55%, #2a9acb); color: #fff; font-size: 13px; font-weight: 700; letter-spacing: .6px; text-transform: uppercase; cursor: pointer; box-shadow: 0 10px 22px rgba(45, 53, 139, .28); transition: transform .18s ease, box-shadow .18s ease; font-family: inherit; }
        .lv-apply-btn:hover { transform: translateY(-2px); box-shadow: 0 14px 28px rgba(45, 53, 139, .34); }
        .lv-apply-btn:focus-visible { outline: 2px solid #2a9acb; outline-offset: 3px; }

        .lv-stat-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 18px; margin-bottom: 24px; }
        .lv-stat-card { position: relative; overflow: hidden; padding: 22px 26px 20px; border-radius: 14px; background: #fff; border: 1px solid rgba(45, 53, 139, .1); box-shadow: 0 6px 22px rgba(31, 37, 102, .06); animation: lv-fadein .5s ease both; display: flex; flex-direction: column; }
        .lv-stat-card::after { content: ""; position: absolute; left: 0; top: 0; right: 0; height: 3px; background: linear-gradient(90deg, #2d358b, #2a9acb); opacity: .85; }
        .lv-stat-card.annual::after { background: linear-gradient(90deg, #2a9acb, #e8b923); }
        .lv-stat-title { margin: 0 0 18px; display: flex; align-items: center; gap: 11px; color: #1b2150; font-size: 17px; font-weight: 700; }
        .lv-stat-title-icon { width: 34px; height: 34px; border-radius: 10px; display: inline-flex; align-items: center; justify-content: center; color: #fff; background: linear-gradient(135deg, #2d358b, #2a9acb); box-shadow: 0 6px 14px rgba(45, 53, 139, .22); }
        .lv-stat-title-icon.annual { background: linear-gradient(135deg, #2a9acb, #38b6e8); box-shadow: 0 6px 14px rgba(42, 154, 203, .25); }
        .lv-stat-title-icon.maternity, .lv-stat-title-icon.paternity { background: linear-gradient(135deg, #b98d0f, #e8b923); box-shadow: 0 6px 14px rgba(232, 185, 35, .3); }
        .lv-stat-cols { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
        .lv-stat-col { display: flex; flex-direction: column; align-items: center; gap: 6px; text-align: center; }
        .lv-stat-col:first-child { align-items: flex-start; text-align: left; }
        .lv-stat-col:last-child { align-items: flex-end; text-align: right; }
        .lv-stat-ico.total { color: #2d358b; }
        .lv-stat-ico.taken { color: #d9a400; }
        .lv-stat-ico.left { color: #16a34a; }
        .lv-stat-ico.left.neg { color: #dc2626; }
        .lv-stat-col-label { color: #5f668f; font-size: 13px; font-weight: 500; }
        .lv-stat-col-value { color: #1b2150; font-size: 30px; font-weight: 800; line-height: 1.05; font-variant-numeric: tabular-nums; }
        .lv-stat-col-value.pos { color: #15803d; }
        .lv-stat-col-value.zero { color: #92400e; }
        .lv-stat-col-value.neg { color: #dc2626; }
        .lv-stat-meter { margin-top: 18px; height: 6px; border-radius: 999px; background: #eef1f8; overflow: hidden; }
        .lv-stat-meter-fill { height: 100%; border-radius: 999px; background: linear-gradient(90deg, #2d358b, #2a9acb); transition: width .8s cubic-bezier(.22,.61,.36,1); }
        .lv-stat-meter-fill.over { background: linear-gradient(90deg, #f87171, #dc2626); }
        .lv-stat-hero { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; padding: 4px 0 8px; }
        .lv-stat-hero-value { color: #1b2150; font-size: 40px; font-weight: 800; line-height: 1; font-variant-numeric: tabular-nums; }
        .lv-stat-hero-value.neg { color: #dc2626; }
        .lv-stat-hero-label { color: #5f668f; font-size: 13.5px; font-weight: 500; }
        .lv-stat-chips { display: flex; justify-content: center; gap: 8px; flex-wrap: wrap; margin-top: 8px; }
        .lv-stat-chip { display: inline-flex; align-items: center; gap: 6px; padding: 5px 11px; border-radius: 999px; background: rgba(42, 154, 203, .08); color: #2d358b; font-size: 12px; }
        .lv-stat-chip strong { font-variant-numeric: tabular-nums; }
        .lv-stat-chip.muted { background: #f3f4f6; color: #6b7280; }
        /* annual leave encashment hint */
        .lv-encash { margin-top: 14px; padding-top: 12px; border-top: 1px dashed rgba(45, 53, 139, .14); }
        .lv-encash-bar { height: 5px; border-radius: 999px; background: #EEF1F6; overflow: hidden; margin-bottom: 9px; }
        .lv-encash-bar span { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #2a9acb, #e8b923); transition: width .6s ease; }
        .lv-encash-text { margin: 0; display: flex; align-items: flex-start; gap: 7px; color: #5f668f; font-size: 11.5px; line-height: 1.5; text-align: left; }
        .lv-encash-text svg { flex: 0 0 auto; margin-top: 2px; color: #C99A32; }
        .lv-encash-text strong { color: #2d358b; font-weight: 700; }
        .lv-encash.ready .lv-encash-bar span { background: linear-gradient(90deg, #16a34a, #22c55e); }
        .lv-encash.ready .lv-encash-text svg, .lv-encash.ready .lv-encash-text strong { color: #15803d; }
        .lv-balance-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; margin-bottom: 24px; }
        .lv-balance-card { position: relative; overflow: hidden; padding: 20px; border-radius: 14px; background: #fff; border: 1px solid var(--line); box-shadow: 0 4px 18px rgba(20, 43, 62, .05); transition: transform .2s ease, box-shadow .2s ease; animation: lv-fadein .5s ease both; }
        .lv-balance-card:hover { transform: translateY(-3px); box-shadow: 0 14px 32px rgba(20, 43, 62, .1); }
        .lv-balance-card::before { content: ""; position: absolute; right: -40px; top: -40px; width: 140px; height: 140px; border-radius: 50%; background: var(--accent-bg); opacity: .5; pointer-events: none; }
        .lv-balance-head { position: relative; z-index: 1; display: flex; align-items: center; gap: 12px; margin-bottom: 16px; }
        .lv-balance-icon { width: 42px; height: 42px; min-width: 42px; display: flex; align-items: center; justify-content: center; border-radius: 11px; color: #fff; box-shadow: 0 6px 16px var(--accent-shadow); }
        .lv-balance-label { color: var(--muted); font-size: 10px; font-weight: 700; letter-spacing: .8px; }
        .lv-balance-sub { color: #9CA3AF; font-size: 11px; margin-top: 2px; }
        .lv-balance-value { position: relative; z-index: 1; display: flex; align-items: baseline; gap: 6px; }
        .lv-balance-left { color: var(--navy); font-family: Georgia, serif; font-size: 32px; font-weight: 700; line-height: 1; }
        .lv-balance-total { color: var(--muted); font-size: 14px; font-weight: 500; }
        .lv-balance-bar { position: relative; z-index: 1; margin-top: 14px; height: 6px; border-radius: 999px; background: #F3F4F6; overflow: hidden; }
        .lv-balance-fill { height: 100%; border-radius: 999px; background: var(--accent-color); transition: width .8s cubic-bezier(.22,.61,.36,1); }
        @keyframes lv-fadein { from { opacity: 0; transform: translateY(10px); } to   { opacity: 1; transform: translateY(0); } }
        
        .lv-card { background: #fff; border: 1px solid var(--line); border-radius: 14px; box-shadow: 0 4px 18px rgba(20, 43, 62, .05); margin-bottom: 24px; overflow: hidden; }
        .lv-card-head { padding: 18px 24px; background: linear-gradient(135deg, #0A2542 0%, #153E66 100%); color: #fff; display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; position: relative; overflow: hidden; }
        .lv-card-head::before { content: ""; position: absolute; right: -60px; top: -60px; width: 220px; height: 220px; border-radius: 50%; background: radial-gradient(circle, rgba(201,154,50,.28), transparent 65%); pointer-events: none; }
        .lv-card-title { position: relative; z-index: 1; display: flex; align-items: center; gap: 10px; margin: 0; font-family: Georgia, serif; font-size: 17px; font-weight: 700; }
        .lv-card-title-icon { width: 36px; height: 36px; border-radius: 10px; background: rgba(201, 154, 50, .22); border: 1px solid rgba(201, 154, 50, .4); color: #F2D48A; display: flex; align-items: center; justify-content: center; }
        .lv-card-body { padding: 24px; }
        
        .lv-form { display: grid; gap: 18px; }
        .lv-form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
        .lv-field { display: flex; flex-direction: column; gap: 7px; }
        .lv-field.full { grid-column: 1 / -1; }
        .lv-label { color: #4B5563; font-size: 11.5px; font-weight: 700; text-transform: uppercase; letter-spacing: .5px; }
        .lv-input, .lv-select, .lv-textarea { width: 100%; padding: 12px 14px; border: 1.5px solid var(--line); border-radius: 10px; outline: none; color: var(--ink); background: #fff; font-size: 13.5px; font-family: inherit; transition: border-color .18s ease, box-shadow .18s ease, background .18s ease; }
        .lv-textarea { resize: vertical; min-height: 88px; line-height: 1.55; }
        .lv-input:focus, .lv-select:focus, .lv-textarea:focus { border-color: var(--gold); box-shadow: 0 0 0 3px rgba(201, 154, 50, .14); }
        
        .lv-upload-warning { grid-column: 1 / -1; padding: 16px 18px; border: 1.5px dashed #F0C674; border-radius: 11px; background: #FFFBEB; }
        .lv-upload-warning-head { display: flex; align-items: center; gap: 8px; color: #92400E; font-size: 12.5px; font-weight: 700; margin-bottom: 10px; }
        .lv-upload-drop { display: flex; align-items: center; gap: 12px; padding: 14px 16px; border: 1.5px dashed #E5E7EB; border-radius: 9px; background: #fff; cursor: pointer; transition: all .18s ease; }
        .lv-upload-drop:hover { border-color: var(--gold); background: var(--gold-soft); }
        .lv-upload-drop.has-file { border-color: #22C55E; background: #F0FDF4; }
        .lv-upload-icon { width: 40px; height: 40px; min-width: 40px; display: flex; align-items: center; justify-content: center; border-radius: 10px; background: var(--gold-soft); color: var(--gold); }
        .lv-upload-drop.has-file .lv-upload-icon { background: #DCFCE7; color: #16A34A; }
        .lv-upload-text { flex: 1; font-size: 12.5px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .lv-upload-text strong { color: var(--navy); font-weight: 600; }
        .lv-upload-hint { font-size: 11.5px; color: #9CA3AF; margin-top: 8px; }
        
        .lv-submit { display: inline-flex; align-items: center; gap: 9px; height: 46px; padding: 0 24px; border: none; border-radius: 11px; background: var(--gold); color: #fff; font-size: 13.5px; font-weight: 600; cursor: pointer; box-shadow: 0 8px 20px rgba(201, 154, 50, .34); transition: transform .18s ease, box-shadow .18s ease, background .18s ease; justify-self: flex-start; }
        .lv-submit:hover:not(:disabled) { transform: translateY(-2px); box-shadow: 0 12px 26px rgba(201, 154, 50, .45); }
        .lv-submit:disabled { opacity: .65; cursor: not-allowed; }
        
        .lv-history-card { background: #fff; border: 1px solid var(--line); border-radius: 14px; box-shadow: 0 4px 18px rgba(20, 43, 62, .05); overflow: hidden; margin-bottom: 24px; }
        .lv-toolbar { padding: 18px 22px; border-bottom: 1px solid var(--line); display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
        .lv-section-title { margin: 0; color: var(--navy); font-family: Georgia, serif; font-size: 17px; font-weight: 700; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
        .lv-count-pill { padding: 3px 10px; border-radius: 999px; background: var(--gold-soft); color: #8A6A1E; font-size: 11px; font-weight: 600; font-family: "Segoe UI", sans-serif; letter-spacing: 0; }
        .lv-filter-select { height: 38px; min-width: 140px; padding: 0 12px; border: 1.5px solid var(--line); border-radius: 9px; outline: none; color: #374151; background: #fff; font-size: 12.5px; cursor: pointer; font-family: inherit; transition: border-color .18s ease, box-shadow .18s ease; }
        .lv-filter-select:focus { border-color: var(--gold); box-shadow: 0 0 0 3px rgba(201, 154, 50, .14); }
        
        .lv-table-wrap { overflow-x: auto; }
        .lv-table { width: 100%; min-width: 800px; border-collapse: collapse; }
        .lv-table thead th { padding: 13px 16px; background: #F9FAFB; color: var(--muted); font-size: 10.5px; font-weight: 700; text-align: left; text-transform: uppercase; letter-spacing: .6px; border-bottom: 1px solid var(--line); white-space: nowrap; }
        .lv-table tbody td { padding: 14px 16px; border-bottom: 1px solid #F1F3F6; vertical-align: middle; font-size: 13px; color: #4B5563; }
        .lv-table tbody tr { transition: background .15s ease; }
        .lv-table tbody tr:hover { background: #FBFCFE; }
        .lv-table tbody tr:last-child td { border-bottom: none; }
        
        .lv-type-badge { display: inline-flex; align-items: center; gap: 7px; padding: 5px 11px; border-radius: 8px; background: #EFF6FF; color: #1D4ED8; font-size: 11.5px; font-weight: 600; white-space: nowrap; }
        .lv-type-badge .lv-type-icon { display: inline-flex; }
        .lv-date-range { display: inline-flex; align-items: center; gap: 8px; color: #374151; font-size: 12.5px; white-space: nowrap; }
        .lv-date-arrow { color: #D1D5DB; }
        .lv-days-pill { display: inline-flex; align-items: center; gap: 5px; padding: 4px 10px; border-radius: 6px; background: #F3F4F6; color: #374151; font-family: "SF Mono", Menlo, Consolas, monospace; font-size: 11.5px; font-weight: 600; }
        .lv-status { display: inline-flex; align-items: center; gap: 6px; padding: 5px 11px; border-radius: 999px; font-size: 11px; font-weight: 600; white-space: nowrap; }
        .lv-status-dot { width: 6px; height: 6px; border-radius: 50%; }
        .lv-doc-link { display: inline-flex; align-items: center; gap: 6px; padding: 5px 10px; border-radius: 7px; background: #EAF2FB; color: #2C6FB5; font-size: 11.5px; font-weight: 600; text-decoration: none; transition: all .15s ease; }
        .lv-doc-link:hover { background: #DBEAFE; color: #1D4ED8; transform: translateY(-1px); }
        .lv-doc-empty { color: #D1D5DB; font-style: italic; font-size: 12px; }
        
        .lv-employee-cell { display: flex; align-items: center; gap: 11px; min-width: 200px; }
        .lv-emp-avatar { width: 36px; height: 36px; min-width: 36px; display: flex; align-items: center; justify-content: center; border-radius: 50%; background: var(--gold-soft); color: var(--navy); border: 2px solid #EAD9B4; font-size: 12px; font-weight: 700; }
        .lv-emp-name { color: var(--navy); font-size: 13px; font-weight: 600; }
        .lv-emp-email { margin-top: 2px; color: #9CA3AF; font-size: 11px; }
        
        .lv-actions { display: flex; gap: 6px; }
        .lv-action { display: inline-flex; align-items: center; gap: 5px; height: 32px; padding: 0 12px; border: 1px solid transparent; border-radius: 7px; font-size: 11.5px; font-weight: 600; cursor: pointer; transition: all .15s ease; }
        .lv-action:disabled { opacity: .55; cursor: wait; }
        .lv-action-approve { background: #DCFCE7; color: #166534; border-color: #BBF7D0; }
        .lv-action-approve:hover:not(:disabled) { background: #BBF7D0; }
        .lv-action-reject { background: #FEE2E2; color: #991B1B; border-color: #FECACA; }
        .lv-action-reject:hover:not(:disabled) { background: #FECACA; }
        .lv-processed { display: inline-flex; align-items: center; gap: 6px; color: #9CA3AF; font-size: 12px; font-style: italic; }
        
        .lv-empty { padding: 60px 20px; text-align: center; color: var(--muted); font-size: 13px; display: flex; flex-direction: column; align-items: center; gap: 12px; }
        .lv-empty-icon { width: 60px; height: 60px; border-radius: 50%; background: var(--gold-soft); color: var(--gold); display: flex; align-items: center; justify-content: center; }
        
        .lv-toast { position: fixed; bottom: 26px; right: 26px; z-index: 9999; display: flex; align-items: center; gap: 10px; padding: 13px 20px; border-radius: 11px; font-size: 13px; font-weight: 600; color: #fff; box-shadow: 0 14px 34px rgba(0, 0, 0, .22); animation: lv-toastin .3s ease both; }
        .lv-toast.success { background: #16A34A; }
        .lv-toast.error   { background: #DC2626; }
        @keyframes lv-toastin { from { opacity: 0; transform: translateY(12px); } to   { opacity: 1; transform: translateY(0); } }
        
        .lv-handover { display: flex; flex-direction: column; gap: 2px; }
        .lv-handover-name { color: var(--navy); font-weight: 600; font-size: 12.5px; }
        .lv-handover-sub { color: #9CA3AF; font-size: 11px; }

        /* Staff leave report */
        .lv-rep { --yk-indigo: #2d358b; --yk-sky: #2a9acb; --yk-gold: #e8b923; }
        .lv-rep-tools { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
        .lv-rep-search { width: 290px; height: 40px; padding: 0 14px; }
        .lv-rep-search:focus { border-color: var(--yk-sky); box-shadow: 0 0 0 3px rgba(42, 154, 203, .15); }
        .lv-rep-export { display: inline-flex; align-items: center; gap: 8px; height: 40px; padding: 0 16px; border: 0; border-radius: 10px; background: linear-gradient(100deg, var(--yk-indigo), var(--yk-sky)); color: #fff; font-size: 12.5px; font-weight: 600; cursor: pointer; box-shadow: 0 6px 16px rgba(45, 53, 139, .24); transition: transform .18s ease, box-shadow .18s ease; }
        .lv-rep-export:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 10px 22px rgba(45, 53, 139, .3); }
        .lv-rep-export:disabled { opacity: .55; cursor: not-allowed; }
        .lv-rep-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 1px; background: var(--line); border-bottom: 1px solid var(--line); }
        .lv-rep-stat { background: #fff; padding: 16px 22px; display: flex; flex-direction: column; gap: 3px; position: relative; }
        .lv-rep-stat::before { content: ""; position: absolute; left: 22px; top: 0; width: 28px; height: 2px; background: var(--yk-sky); }
        .lv-rep-stat.warn::before { background: #EF4444; }
        .lv-rep-stat-label { color: var(--muted); font-size: 10px; font-weight: 700; letter-spacing: .8px; text-transform: uppercase; }
        .lv-rep-stat-value { color: var(--yk-indigo); font-size: 24px; font-weight: 700; line-height: 1.15; font-variant-numeric: tabular-nums; }
        .lv-rep-stat.warn .lv-rep-stat-value { color: #DC2626; }
        .lv-rep-stat-sub { color: #9CA3AF; font-size: 11px; }
        .lv-rep-table { min-width: 1240px; }
        .lv-rep-table thead tr.lv-rep-groups th { padding: 8px 16px 0; background: #fff; border-bottom: 0; }
        .lv-rep-table thead th.grp { text-align: center; font-size: 10px; letter-spacing: 1px; }
        .lv-rep-table thead th.grp span, .lv-rep-table thead th.grp { color: var(--yk-indigo); }
        .lv-rep-table thead th.grp.annual { box-shadow: inset 0 -2px 0 var(--yk-indigo); }
        .lv-rep-table thead th.grp.casual { box-shadow: inset 0 -2px 0 var(--yk-sky); }
        .lv-rep-table thead th.grp.medical { box-shadow: inset 0 -2px 0 var(--yk-gold); }
        .lv-rep-table th.num, .lv-rep-table td.num { text-align: right; font-variant-numeric: tabular-nums; }
        .lv-rep-table th.center, .lv-rep-table td.center { text-align: center; }
        .lv-rep-table thead th.annual { background: rgba(45, 53, 139, .04); }
        .lv-rep-table thead th.casual { background: rgba(42, 154, 203, .05); }
        .lv-rep-table thead th.medical { background: rgba(232, 185, 35, .07); }
        .lv-rep-name { color: var(--navy); font-weight: 600; }
        .lv-rep-sub { color: #9CA3AF; font-size: 11px; margin-top: 2px; }
        .lv-rep-mono { font-family: "SF Mono", Menlo, Consolas, monospace; font-size: 12px; color: #374151; }
        .lv-rep-missing { color: #C0C4CC; font-style: italic; font-family: "Segoe UI", sans-serif; font-size: 11.5px; }
        .lv-rep-bal { display: inline-block; min-width: 46px; padding: 3px 9px; border-radius: 999px; font-weight: 700; font-size: 12px; text-align: center; }
        .lv-rep-bal.ok { background: #DCFCE7; color: #166534; }
        .lv-rep-bal.low { background: #FEF3C7; color: #92400E; }
        .lv-rep-bal.neg { background: #FEE2E2; color: #B91C1C; }
        .lv-rep-adjust { padding: 6px 14px; border: 1px solid rgba(45, 53, 139, .35); border-radius: 8px; background: #fff; color: var(--yk-indigo); font-size: 11.5px; font-weight: 600; cursor: pointer; transition: background .18s ease, color .18s ease; }
        .lv-rep-adjust:hover { background: linear-gradient(100deg, var(--yk-indigo), var(--yk-sky)); color: #fff; border-color: transparent; }
        .lv-spinner { width: 30px; height: 30px; border-radius: 50%; border: 3px solid var(--line); border-top-color: #2a9acb; animation: lv-rep-spin .8s linear infinite; }
        @keyframes lv-rep-spin { to { transform: rotate(360deg); } }
        @media (max-width: 900px) { .lv-rep-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); } .lv-rep-search { width: 100%; } .lv-rep-tools { width: 100%; } }

        /* Modal Styles */
        .lv-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.5); z-index: 1000; display: flex; align-items: center; justify-content: center; backdrop-filter: blur(2px); }
        .lv-modal-card { background: #fff; padding: 24px; border-radius: 14px; width: 90%; max-width: 400px; box-shadow: 0 20px 50px rgba(0,0,0,0.2); }
        .lv-modal-title { margin: 0 0 20px 0; color: var(--navy); font-family: Georgia, serif; font-size: 18px; }
        .lv-modal-actions { display: flex; gap: 10px; justify-content: flex-end; margin-top: 20px; }
        .lv-btn-cancel { background: #fff; border: 1px solid var(--line); color: #666; padding: 8px 16px; border-radius: 8px; cursor: pointer; }
        .lv-btn-save { background: var(--gold); border: none; color: #fff; padding: 8px 16px; border-radius: 8px; cursor: pointer; font-weight: 600; }
        .lv-btn-save:hover { background: #b08525; }

        @media (max-width: 700px) { .lv-form-row { grid-template-columns: 1fr; } .lv-balance-grid { grid-template-columns: 1fr; } .lv-stat-grid { grid-template-columns: 1fr; } .lv-stat-col-value { font-size: 24px; } .lv-header-row { flex-direction: column; } .lv-apply-btn { width: 100%; justify-content: center; } .lv-toolbar { flex-direction: column; align-items: stretch; } .lv-filter-select { width: 100%; } }
        @media (prefers-reduced-motion: reduce) { .lv-balance-card, .lv-stat-card, .lv-toast { animation: none !important; } .lv-apply-btn:hover, .lv-balance-card:hover, .lv-submit:hover:not(:disabled), .lv-doc-link:hover { transform: none; } .lv-balance-fill, .lv-stat-meter-fill { transition: none; } }
      `}</style>

      <div className="lv-root">
        {/* ============ HEADER ============ */}
        <div className="lv-header lv-header-row">
          <div>
          <div className="lv-eyebrow">YANG KHOR HUMAN RESOURCE OFFICE</div>
          <h1 className="lv-title">Leave Application</h1>
          <p className="lv-subtitle">
            {isAdminView
              ? 'Review leave requests: HR approves first, then the CEO gives the final decision.'
              : 'Apply for leave and track your request history.'}
          </p>
          <div className="lv-rule" />
          </div>
          {balance && (
            <ThemeButton variant="primary" size="lg" icon={CalendarCheck2} type="button" className="lv-apply-btn" onClick={() => (APPLY_LEAVE_READY ? setShowApplyForm(true) : showApplyComingSoon())} text="Apply for Leave" />
          )}
        </div>

        {/* ============ APPLY FORM (Visible to Everyone) ============ */}
        {balance && (
          <>
            {/* Balance cards */}
            <div className="lv-stat-grid">
              {[quotaCards[0], annualCard && 'annual', ...quotaCards.slice(1)].filter(Boolean).map((c, i) => {
                if (c === 'annual') {
                  const a = annualCard;
                  return (
                    <section className="lv-stat-card annual" key="annual" style={{ animationDelay: `${i * 0.08}s` }}
                      aria-label="Annual leave">
                      <h3 className="lv-stat-title">
                        <span className="lv-stat-title-icon annual"><CalendarRange size={18} strokeWidth={2} aria-hidden="true" /></span>
                        Annual Leave
                      </h3>
                      <div className="lv-stat-hero">
                        <span className={`lv-stat-hero-value${a.accumulated < 0 ? ' neg' : ''}`}>{fmtDays(a.accumulated)}</span>
                        <span className="lv-stat-hero-label">Leave Accumulated</span>
                      </div>
                      <div className="lv-stat-chips">
                        <span className="lv-stat-chip" title="Earned so far: 2.5 days per month worked, plus adjustments">
                          <CalendarPlus size={14} aria-hidden="true" /> Earned <strong>{fmtDays(a.earned)}</strong>
                        </span>
                        <span className="lv-stat-chip">
                          <CalendarMinus size={14} aria-hidden="true" /> Taken <strong>{fmtDays(a.taken)}</strong>
                        </span>
                      </div>
                      {/* encashment hint: months left until 30 days (2.5 days per unused month) */}
                      {(() => {
                        const e = encashmentInfo(a.accumulated);
                        return (
                          <div className={`lv-encash${e.ready ? ' ready' : ''}`}>
                            <div className="lv-encash-bar" aria-hidden="true"><span style={{ width: `${e.pct}%` }} /></div>
                            <p className="lv-encash-text">
                              <Wallet size={14} aria-hidden="true" />
                              {e.ready ? (
                                <span>You have <strong>{fmtDays(a.accumulated)} days</strong> saved up, so you can now claim <strong>70% of your monthly salary</strong> for your annual leave.</span>
                              ) : (
                                <span><strong>{e.months} more month{e.months === 1 ? '' : 's'}</strong> (around {e.by}) to reach 30 days, if you take no annual leave.</span>
                              )}
                            </p>
                          </div>
                        );
                      })()}
                    </section>
                  );
                }
                const TitleIcon = c.icon;
                const usedPct = c.total > 0 ? Math.min(100, (c.taken / c.total) * 100) : 0;
                return (
                  <section className={`lv-stat-card ${c.key}`} key={c.key} style={{ animationDelay: `${i * 0.08}s` }}
                    aria-label={c.title}>
                    <h3 className="lv-stat-title">
                      <span className={`lv-stat-title-icon ${c.key}`}><TitleIcon size={18} strokeWidth={2} aria-hidden="true" /></span>
                      {c.title}
                    </h3>
                    <div className="lv-stat-cols">
                      <div className="lv-stat-col">
                        <CalendarDays className="lv-stat-ico total" size={22} aria-hidden="true" />
                        <span className="lv-stat-col-label">Total Leave</span>
                        <span className="lv-stat-col-value">{fmtDays(c.total)}</span>
                      </div>
                      <div className="lv-stat-col">
                        <Clock3 className="lv-stat-ico taken" size={22} aria-hidden="true" />
                        <span className="lv-stat-col-label">Leave Taken</span>
                        <span className="lv-stat-col-value">{fmtDays(c.taken)}</span>
                      </div>
                      <div className="lv-stat-col">
                        <CalendarCheck2 className={`lv-stat-ico left${c.left < 0 ? ' neg' : ''}`} size={22} aria-hidden="true" />
                        <span className="lv-stat-col-label">Leave Left</span>
                        <span className={`lv-stat-col-value${c.left < 0 ? ' neg' : c.left === 0 ? ' zero' : ' pos'}`}>{fmtDays(c.left)}</span>
                      </div>
                    </div>
                    <div className="lv-stat-meter" role="img"
                      aria-label={`${fmtDays(c.taken)} of ${fmtDays(c.total)} days taken`}>
                      <div className={`lv-stat-meter-fill${c.left < 0 ? ' over' : ''}`} style={{ width: `${usedPct}%` }} />
                    </div>
                  </section>
                );
              })}
            </div>

            {/* User history */}
            <div className="lv-history-card">
              <div className="lv-toolbar">
                <h2 className="lv-section-title">
                  My Leave History
                  <span className="lv-count-pill">
                    {myApplications.length} record{myApplications.length !== 1 ? 's' : ''}
                  </span>
                </h2>
                <ThemedSelect size="sm"
                  className="lv-filter-select"
                  value={historyFilter}
                  onChange={(e) => setHistoryFilter(e.target.value)}
                  aria-label="Filter my leave history by status"
                >
                  <option value="ALL">All Status</option>
                  <option value="PENDING">Pending</option>
                  <option value="APPROVED">Approved</option>
                  <option value="REJECTED">Rejected</option>
                </ThemedSelect>
              </div>
              {myHistory.length === 0 ? (
                <div className="lv-empty">
                  <div className="lv-empty-icon">
                    <Icon path={icons.inbox} size={28} />
                  </div>
                  <div style={{ fontWeight: 600, color: '#374151' }}>
                    You haven't applied for leave yet
                  </div>
                  <div style={{ fontSize: 12 }}>
                    Click Apply for Leave to send your first request
                  </div>
                </div>
              ) : (
                <div className="lv-table-wrap">
                  <table className="lv-table yk-stack">
                    <thead>
                      <tr>
                        <th>Leave Type</th>
                        <th>Dates</th>
                        <th>Days</th>
                        <th>Handed over to</th>
                        <th>Status</th>
                        <th>Progress</th>
                        <th>Proof</th>
                      </tr>
                    </thead>
                    <tbody>
                      {myHistory.map((app) => {
                        return (
                          <tr key={app.id}>
                            <td className="yk-stack-head">
                              <span className="lv-type-badge">
                                <span className="lv-type-icon">
                                  <Icon
                                    path={getLeaveTypeIcon(app.leave_type)}
                                    size={13}
                                  />
                                </span>
                                {app.leave_type === 'OTHER' && app.other_leave_type ? app.other_leave_type : formatLeaveType(app.leave_type)}
                              </span>
                            </td>
                            <td data-label="Dates">
                              <span className="lv-date-range">
                                {formatDate(app.start_date)}
                                <span className="lv-date-arrow">→</span>
                                {formatDate(app.end_date)}
                              </span>
                            </td>
                            <td data-label="Days">
                              <span className="lv-days-pill">
                                <Icon path={icons.calendar} size={12} />
                                {fmtDays(app.number_of_days)}
                              </span>
                            </td>
                            <td data-label="Handed over to">
                              {app.handover_to_detail ? (
                                <span className="lv-handover">
                                  <span className="lv-handover-name">{app.handover_to_detail.name}</span>
                                  <span className="lv-handover-sub">{app.handover_to_detail.designation}</span>
                                </span>
                              ) : (
                                <span className="lv-doc-empty">—</span>
                              )}
                            </td>
                            <td data-label="Status">
                              <StatusPill app={app} />
                            </td>
                            {/* approval workflow: open the HR -> CEO progress tracker */}
                            <td data-label="Progress">
                              <ThemeButton variant="ghost" size="xs" icon={<Icon path={icons.eye} size={13} />}
                                onClick={() => setTrail(app)} text="Track" />
                            </td>
                            <td data-label="Proof">
                              {app.document ? (
                                <a
                                  className="lv-doc-link"
                                  href={`${API_BASE_URL}${app.document}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  <Icon path={icons.file} size={13} />
                                  View Doc
                                </a>
                              ) : (
                                <span className="lv-doc-empty">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Tasks handed over to me */}
            {handoversToMe.length > 0 && (
              <div className="lv-history-card">
                <div className="lv-toolbar">
                  <h2 className="lv-section-title">
                    Tasks Handed Over to Me
                    <span className="lv-count-pill">{handoversToMe.length}</span>
                  </h2>
                </div>
                <div className="lv-table-wrap">
                  <table className="lv-table yk-stack">
                    <thead>
                      <tr>
                        <th>Colleague</th>
                        <th>Leave</th>
                        <th>Dates</th>
                        <th>Days</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {handoversToMe.map((app) => {
                        return (
                          <tr key={app.id}>
                            <td className="yk-stack-head">
                              <span className="lv-handover">
                                <span className="lv-handover-name">{app.applicant?.name || app.employee_name}</span>
                                <span className="lv-handover-sub">{app.applicant?.designation}</span>
                              </span>
                            </td>
                            <td data-label="Leave">{app.leave_type === 'OTHER' && app.other_leave_type ? app.other_leave_type : formatLeaveType(app.leave_type)}</td>
                            <td data-label="Dates">
                              <span className="lv-date-range">
                                {formatDate(app.start_date)}
                                <span className="lv-date-arrow">→</span>
                                {formatDate(app.end_date)}
                              </span>
                            </td>
                            <td data-label="Days"><span className="lv-days-pill"><Icon path={icons.calendar} size={12} />{fmtDays(app.number_of_days)}</span></td>
                            <td data-label="Status">
                              <StatusPill app={app} />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}

        {/* ============ ADMIN VIEW (Stats & Tables) ============ */}
        {isAdminView && (
          <>
            <hr style={{ margin: '40px 0', border: '0', borderTop: '1px solid #eee' }} />
            
            {/* Admin stats */}
            <div className="lv-balance-grid" style={{ marginBottom: 24 }}>
              <div
                className="lv-balance-card"
                style={{
                  '--accent-bg': '#FEF3C7',
                  '--accent-color': '#F59E0B',
                  '--accent-shadow': '#F59E0B33',
                }}
              >
                <div className="lv-balance-head">
                  <div
                    className="lv-balance-icon"
                    style={{ background: 'linear-gradient(135deg, #F59E0B, #D97706)' }}
                  >
                    <Icon path={icons.clock2} size={20} />
                  </div>
                  <div>
                    <div className="lv-balance-label">PENDING</div>
                    <div className="lv-balance-sub">Awaiting review</div>
                  </div>
                </div>
                <div className="lv-balance-value">
                  <span className="lv-balance-left">{pendingCount}</span>
                  <span className="lv-balance-total">applications</span>
                </div>
              </div>

              <div
                className="lv-balance-card"
                style={{
                  '--accent-bg': '#DCFCE7',
                  '--accent-color': '#22C55E',
                  '--accent-shadow': '#22C55E33',
                }}
              >
                <div className="lv-balance-head">
                  <div
                    className="lv-balance-icon"
                    style={{ background: 'linear-gradient(135deg, #22C55E, #16A34A)' }}
                  >
                    <Icon path={icons.check} size={20} />
                  </div>
                  <div>
                    <div className="lv-balance-label">APPROVED</div>
                    <div className="lv-balance-sub">Granted this period</div>
                  </div>
                </div>
                <div className="lv-balance-value">
                  <span className="lv-balance-left">{approvedCount}</span>
                  <span className="lv-balance-total">applications</span>
                </div>
              </div>

              <div
                className="lv-balance-card"
                style={{
                  '--accent-bg': '#FEE2E2',
                  '--accent-color': '#EF4444',
                  '--accent-shadow': '#EF444433',
                }}
              >
                <div className="lv-balance-head">
                  <div
                    className="lv-balance-icon"
                    style={{ background: 'linear-gradient(135deg, #EF4444, #DC2626)' }}
                  >
                    <Icon path={icons.x} size={20} />
                  </div>
                  <div>
                    <div className="lv-balance-label">REJECTED</div>
                    <div className="lv-balance-sub">Not approved</div>
                  </div>
                </div>
                <div className="lv-balance-value">
                  <span className="lv-balance-left">{rejectedCount}</span>
                  <span className="lv-balance-total">applications</span>
                </div>
              </div>

              <div
                className="lv-balance-card"
                style={{
                  '--accent-bg': '#DBEAFE',
                  '--accent-color': '#3B82F6',
                  '--accent-shadow': '#3B82F633',
                }}
              >
                <div className="lv-balance-head">
                  <div
                    className="lv-balance-icon"
                    style={{ background: 'linear-gradient(135deg, #3B82F6, #2563EB)' }}
                  >
                    <Icon path={icons.inbox} size={20} />
                  </div>
                  <div>
                    <div className="lv-balance-label">TOTAL</div>
                    <div className="lv-balance-sub">All requests</div>
                  </div>
                </div>
                <div className="lv-balance-value">
                  <span className="lv-balance-left">{applications.length}</span>
                  <span className="lv-balance-total">applications</span>
                </div>
              </div>
            </div>

            {/* Admin table: Leave Applications */}
            <div className="lv-history-card">
              <div className="lv-toolbar">
                <h2 className="lv-section-title">
                  All Leave Applications
                  <span className="lv-count-pill">
                    {filteredApplications.length} shown
                  </span>
                </h2>
                <ThemedSelect size="sm" aria-label="Filter by status"
                  className="lv-filter-select"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="ALL">All Status</option>
                  <option value="PENDING">Pending</option>
                  <option value="AWAITING_HR">Awaiting HR</option>
                  <option value="AWAITING_CEO">Awaiting CEO</option>
                  <option value="APPROVED">Approved</option>
                  <option value="REJECTED">Rejected</option>
                </ThemedSelect>
              </div>

              {filteredApplications.length === 0 ? (
                <div className="lv-empty">
                  <div className="lv-empty-icon">
                    <Icon path={icons.inbox} size={28} />
                  </div>
                  <div style={{ fontWeight: 600, color: '#374151' }}>
                    No applications found
                  </div>
                  <div style={{ fontSize: 12 }}>
                    Try adjusting your status filter
                  </div>
                </div>
              ) : (
                <div className="lv-table-wrap">
                  <table className="lv-table yk-stack" style={{ minWidth: 1300 }}>
                    <thead>
                      <tr>
                        <th>Employee</th>
                        <th>Leave Type</th>
                        <th>Dates</th>
                        <th>Days</th>
                        <th>Status</th>
                        <th>Reason</th>
                        <th>Proof Document</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredApplications.map((app) => {
                        const initials = (app.employee_name || 'U')
                          .split(/\s+/)
                          .filter(Boolean)
                          .slice(0, 2)
                          .map((p) => p[0])
                          .join('')
                          .toUpperCase();
                        return (
                          <tr key={app.id}>
                            <td className="yk-stack-head">
                              <div className="lv-employee-cell">
                                <div className="lv-emp-avatar"><UserAvatar src={app.applicant?.profile_picture} gender={app.applicant?.gender} alt="" style={{ width: '100%', height: '100%' }} /></div>
                                <div>
                                  <div className="lv-emp-name">
                                    {app.employee_name || 'Unknown'}
                                  </div>
                                  <div className="lv-emp-email">
                                    {app.employee_email}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td data-label="Leave Type">
                              <span className="lv-type-badge">
                                <span className="lv-type-icon">
                                  <Icon
                                    path={getLeaveTypeIcon(app.leave_type)}
                                    size={13}
                                  />
                                </span>
                                {formatLeaveType(app.leave_type)}
                              </span>
                            </td>
                            <td data-label="Dates">
                              <span className="lv-date-range">
                                {formatDate(app.start_date)}
                                <span className="lv-date-arrow">→</span>
                                {formatDate(app.end_date)}
                              </span>
                            </td>
                            <td data-label="Days">
                              <span className="lv-days-pill">
                                <Icon path={icons.calendar} size={12} />
                                {fmtDays(app.number_of_days)}
                              </span>
                            </td>
                            <td data-label="Status">
                              <StatusPill app={app} />
                            </td>
                            
                            {/* NEW COLUMN: REASON */}
                            <td data-label="Reason">
                              <div style={{ 
                                fontSize: '12px', 
                                color: '#4B5563', 
                                maxWidth: '200px',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis'
                              }} title={app.reason || 'No reason provided'}>
                                {app.reason || '—'}
                              </div>
                            </td>

                            <td data-label="Proof Document">
                              {app.document ? (
                                <a
                                  className="lv-doc-link"
                                  href={`${API_BASE_URL}${app.document}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  <Icon path={icons.eye} size={13} />
                                  View Proof
                                </a>
                              ) : (
                                <span className="lv-doc-empty">None</span>
                              )}
                            </td>
                            <td data-label="Action">
                              {/* approval workflow: only the reviewer of the current stage (HR, then CEO) gets the buttons */}
                              <div className="lv-actions">
                                {canDecide(app) ? (
                                  <>
                                    <ThemeButton variant="soft-success" size="xs" icon={<Icon path={icons.check} size={13} />}
                                      className="lv-action lv-action-approve"
                                      onClick={() => handleDecision(app, 'APPROVE')}
                                      disabled={updatingId === app.id} text="Approve" />
                                    <ThemeButton variant="soft-danger" size="xs" icon={<Icon path={icons.x} size={13} />}
                                      className="lv-action lv-action-reject"
                                      onClick={() => handleDecision(app, 'REJECT')}
                                      disabled={updatingId === app.id} text="Reject" />
                                  </>
                                ) : (
                                  <span className="lv-processed">
                                    <Icon path={app.status === 'PENDING' ? icons.clock2 : icons.check} size={13} />
                                    {app.status === 'PENDING' ? (app.stage === 'CEO' ? 'With CEO' : 'With HR') : 'Processed'}
                                  </span>
                                )}
                                <ThemeButton variant="ghost" size="xs" icon={<Icon path={icons.eye} size={13} />}
                                  onClick={() => setTrail(app)} text="Track" />
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* ================= STAFF LEAVE REPORT (per-employee balances) ================= */}
            {canApproveLeaves && (
              <div className="lv-history-card lv-rep">
                <div className="lv-toolbar">
                  <h2 className="lv-section-title">
                    Staff Leave Report
                    <span className="lv-count-pill">{filteredBalances.length} of {allBalances.length} staff</span>
                  </h2>
                  <div className="lv-rep-tools">
                    <input
                      className="lv-input lv-rep-search"
                      type="search"
                      placeholder="Search name, ID, email, designation…"
                      value={balanceSearch}
                      onChange={(e) => setBalanceSearch(e.target.value)}
                      aria-label="Search staff leave report"
                    />
                    <ThemeButton variant="primary" size="sm" icon={<Icon path={icons.file} size={15} />}
                      type="button"
                      className="lv-rep-export"
                      onClick={exportBalancesCsv}
                      disabled={filteredBalances.length === 0} text="Export CSV" />
                  </div>
                </div>

                <div className="lv-rep-stats">
                  <div className="lv-rep-stat">
                    <span className="lv-rep-stat-label">Staff</span>
                    <span className="lv-rep-stat-value">{balanceStats.staff}</span>
                    <span className="lv-rep-stat-sub">in this report</span>
                  </div>
                  <div className="lv-rep-stat">
                    <span className="lv-rep-stat-label">Annual leave accumulated</span>
                    <span className="lv-rep-stat-value">{fmtDays(balanceStats.earned)}</span>
                    <span className="lv-rep-stat-sub">days earned in total</span>
                  </div>
                  <div className="lv-rep-stat">
                    <span className="lv-rep-stat-label">Leave availed</span>
                    <span className="lv-rep-stat-value">{fmtDays(balanceStats.taken)}</span>
                    <span className="lv-rep-stat-sub">
                      {fmtDays(balanceStats.annualTaken)} annual · {fmtDays(balanceStats.casualTaken)} casual · {fmtDays(balanceStats.medicalTaken)} medical
                    </span>
                  </div>
                  <div className={`lv-rep-stat${balanceStats.overdrawn ? ' warn' : ''}`}>
                    <span className="lv-rep-stat-label">Overdrawn</span>
                    <span className="lv-rep-stat-value">{balanceStats.overdrawn}</span>
                    <span className="lv-rep-stat-sub">staff with a negative balance</span>
                  </div>
                </div>

                {balancesLoading ? (
                  <div className="lv-empty"><div className="lv-spinner" />Loading staff leave report…</div>
                ) : filteredBalances.length === 0 ? (
                  <div className="lv-empty">
                    <div className="lv-empty-icon"><Icon path={icons.inbox} size={26} /></div>
                    <div style={{ fontWeight: 600, color: '#374151' }}>
                      {allBalances.length ? 'No staff match your search' : 'No staff records yet'}
                    </div>
                  </div>
                ) : (
                  <div className="lv-table-wrap">
                    <table className="lv-table lv-rep-table">
                      <thead>
                        <tr className="lv-rep-groups">
                          <th colSpan={4} />
                          <th colSpan={3} className="grp annual">Annual Leave</th>
                          <th colSpan={3} className="grp casual">Casual Leave</th>
                          <th className="grp medical">Medical</th>
                          <th />
                        </tr>
                        <tr>
                          <th>Employee ID</th>
                          <th>Name</th>
                          <th>Contact</th>
                          <th>Designation</th>
                          <th className="num annual">Accumulated</th>
                          <th className="num annual">Availed</th>
                          <th className="num annual">Balance</th>
                          <th className="num casual">Provided</th>
                          <th className="num casual">Availed</th>
                          <th className="num casual">Balance</th>
                          <th className="num medical">Availed</th>
                          <th className="center">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredBalances.map((emp) => (
                          <tr key={emp.id}>
                            <td className="lv-rep-mono">{emp.employee_id || <span className="lv-rep-missing">not set</span>}</td>
                            <td>
                              <div className="lv-rep-name">{emp.name}</div>
                              <div className="lv-rep-sub">@{emp.username}{emp.gender ? ` · ${emp.gender}` : ''}</div>
                            </td>
                            <td>
                              <div className="lv-rep-mono">{emp.contact || '—'}</div>
                              <div className="lv-rep-sub">{emp.email || '—'}</div>
                            </td>
                            <td>
                              <div>{emp.designation}</div>
                              <div className="lv-rep-sub">{emp.department}</div>
                            </td>
                            <td className="num">
                              {fmtDays(emp.annual_earned)}
                              <div className="lv-rep-sub" title={`Joined ${emp.joined_on}: ${emp.months_worked} months × 2.5 days`}>
                                {emp.months_worked} mo{emp.annual_adjustment ? ` · adj ${emp.annual_adjustment > 0 ? '+' : ''}${fmtDays(emp.annual_adjustment)}` : ''}
                              </div>
                            </td>
                            <td className="num">{fmtDays(emp.annual_taken)}</td>
                            <td className="num"><span className={`lv-rep-bal ${balanceTone(emp.annual_balance)}`}>{fmtDays(emp.annual_balance)}</span></td>
                            <td className="num">{fmtDays(emp.casual_limit)}</td>
                            <td className="num">{fmtDays(emp.casual_taken)}</td>
                            <td className="num"><span className={`lv-rep-bal ${balanceTone(emp.casual_balance)}`}>{fmtDays(emp.casual_balance)}</span></td>
                            <td className="num">{fmtDays(emp.medical_taken)}</td>
                            <td className="center">
                              <ThemeButton variant="soft" size="xs" type="button" className="lv-rep-adjust" onClick={() => handleOpenAdjust(emp)} text="Adjust" />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

          </>
        )}

        {/* Leave request form */}
        <LeaveRequestForm
          open={showApplyForm}
          onClose={() => setShowApplyForm(false)}
          onSubmitted={handleLeaveSubmitted}
          balance={balance}
          gender={userGender}
        />

        {/* Toast */}
        {/* approval workflow: progress tracker modal */}
        {trail && <LeaveTrail leave={trail} onClose={() => setTrail(null)} />}

        {toast && (
          <div className={`lv-toast ${toast.type}`}>
            <Icon
              path={toast.type === 'success' ? icons.check : icons.x}
              size={16}
            />
            {toast.msg}
          </div>
        )}

        {/* ================= ADJUSTMENT MODAL ================= */}
        {showAdjustModal && (
          <div className="lv-overlay">
            <div className="lv-modal-card">
              <h3 className="lv-modal-title">Adjust Leave Balance</h3>
              <p style={{marginBottom: '15px', color: '#666', fontSize: '13px'}}>
                Adjusting for: <strong>{adjustData.name}</strong>
              </p>
              
              <div className="lv-field" style={{ marginBottom: '15px' }}>
                <label className="lv-label">Adjustment Type</label>
                <ThemedSelect aria-label="Leave type" 
                  value={adjustData.leaveType} 
                  onChange={(e) => setAdjustData({...adjustData, leaveType: e.target.value})}
                  className="lv-select"
                >
                  <option value="ANNUAL_TAKEN">Annual Leave (Taken)</option>
                  <option value="ANNUAL_EARNED">Annual Leave (Earned Balance)</option>
                  <option value="CASUAL">Casual Leave (Taken)</option>
                </ThemedSelect>
              </div>

              <div className="lv-field" style={{ marginBottom: '15px' }}>
                <label className="lv-label">Days to Adjust</label>
                <input 
                  type="number" 
                  step="0.5"
                  value={adjustData.days} 
                  onChange={(e) => setAdjustData({...adjustData, days: e.target.value})}
                  className="lv-input"
                  placeholder="e.g. 2 or -2"
                />
                <small style={{color: '#888', fontSize: '11px', marginTop: '4px', display: 'block'}}>
                  Enter <strong>positive</strong> to deduct balance.<br/>
                  Enter <strong>negative</strong> (e.g., -2) to add balance back.
                </small>
              </div>

              <div className="lv-modal-actions">
                <ThemeButton variant="ghost" size="md" onClick={closeAdjustModal} className="lv-btn-cancel" text="Cancel" />
                <ThemeButton variant="primary" size="md" onClick={submitAdjustment} className="lv-btn-save" text="Save Adjustment" />
              </div>
            </div>
          </div>
        )}

      </div>
    </>
  );
};

export default LeaveApplication;