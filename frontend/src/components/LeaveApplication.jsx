import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';

// CHANGE 1: Updated API URL to Server IP for production access
const API_BASE_URL = 'http://127.0.0.1:8000';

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
  const isAdminView = ['ADMIN', 'CEO', 'CTO', 'GM', 'HR_HEAD', 'SYSTEM_ANALYST'].includes(userRole);

  const [balance, setBalance] = useState(null);
  const [applications, setApplications] = useState([]);
  
  // NEW STATE FOR ALL EMPLOYEE BALANCES
  const [allBalances, setAllBalances] = useState([]);
  const [balancesLoading, setBalancesLoading] = useState(false);

  // NEW STATE FOR ADJUSTMENT MODAL
  const [showAdjustModal, setShowAdjustModal] = useState(false);
  const [adjustData, setAdjustData] = useState({ userId: null, name: '', leaveType: 'ANNUAL_TAKEN', days: '' });

  const [leaveType, setLeaveType] = useState('CASUAL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [days, setDays] = useState('');
  const [reason, setReason] = useState('');
  const [file, setFile] = useState(null);

  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);
  const [statusFilter, setStatusFilter] = useState('ALL');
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    if (['MEDICAL', 'MATERNITY', 'PATERNITY'].includes(leaveType) && !file) {
      showToast(`Document upload is required for ${formatLeaveType(leaveType)} leave`, 'error');
      setLoading(false);
      return;
    }

    const formData = new FormData();
    formData.append('leave_type', leaveType);
    formData.append('start_date', startDate);
    formData.append('end_date', endDate);
    formData.append('number_of_days', days);
    formData.append('reason', reason);
    if (file) formData.append('document', file);

    try {
      await axios.post(`${API_BASE_URL}/api/leaves/create/`, formData, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('access_token')}`,
          'Content-Type': 'multipart/form-data',
        },
      });
      showToast('Leave application submitted successfully', 'success');
      fetchData(); 
      setStartDate('');
      setEndDate('');
      setDays('');
      setReason('');
      setFile(null);
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to apply', 'error');
    } finally {
      setLoading(false);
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
      fetchData(); 
      if (isAdminView) fetchAllBalances(); // Refresh balances after approval/rejection
    } catch (err) {
      showToast('Failed to update status', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const requiresDoc = ['MEDICAL', 'MATERNITY', 'PATERNITY'].includes(leaveType);

  /* ---------------- Derived ---------------- */
  const filteredApplications = useMemo(() => {
    if (statusFilter === 'ALL') return applications;
    return applications.filter((a) => a.status === statusFilter);
  }, [applications, statusFilter]);

  const leaveTypeOptions = [
    { value: 'CASUAL', label: 'Casual Leave' },
    { value: 'ANNUAL', label: 'Annual Leave' },
    { value: 'MEDICAL', label: 'Medical Leave' },
    { value: 'BEREAVEMENT', label: 'Bereavement Leave' },
    ...(userGender === 'FEMALE' ? [{ value: 'MATERNITY', label: 'Maternity Leave' }] : []),
    ...(userGender === 'MALE' ? [{ value: 'PATERNITY', label: 'Paternity Leave' }] : []),
  ];

  /* ---------------- Balance cards ---------------- */
  const balanceCards = [];
  if (balance) {
    if (balance.casual) {
      balanceCards.push({
        key: 'casual',
        label: 'CASUAL LEAVE',
        sub: `Limit: ${balance.casual.limit}`,
        left: balance.casual.left,
        total: balance.casual.earned, 
        icon: icons.calendar,
        color: '#3B82F6',
        bg: '#DBEAFE',
        gradient: 'linear-gradient(135deg, #3B82F6, #2563EB)',
      });
    }
    
    if (balance.annual) {
      balanceCards.push({
        key: 'annual',
        label: 'ANNUAL LEAVE',
        sub: `Earned: ${balance.annual.earned} / Limit: ${balance.annual.limit}`, 
        left: balance.annual.left,       
        total: balance.annual.earned,    
        icon: icons.briefcase,
        color: '#8B5CF6',
        bg: '#EDE9FE',
        gradient: 'linear-gradient(135deg, #8B5CF6, #6D28D9)',
      });
    }

    if (userGender === 'MALE' && balance.paternity) {
      balanceCards.push({
        key: 'paternity',
        label: 'PATERNITY LEAVE',
        sub: `Limit: ${balance.paternity.limit}`,
        left: balance.paternity.left,
        total: balance.paternity.earned,
        icon: icons.baby,
        color: '#10B981',
        bg: '#D1FAE5',
        gradient: 'linear-gradient(135deg, #10B981, #059669)',
      });
    }
    if (userGender === 'FEMALE' && balance.maternity) {
      balanceCards.push({
        key: 'maternity',
        label: 'MATERNITY LEAVE',
        sub: `Limit: ${balance.maternity.limit}`,
        left: balance.maternity.left,
        total: balance.maternity.earned,
        icon: icons.baby,
        color: '#EC4899',
        bg: '#FCE7F3',
        gradient: 'linear-gradient(135deg, #EC4899, #DB2777)',
      });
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
        .lv-rule { width: 54px; height: 3px; background: var(--gold); margin-top: 16px; position: relative; }
        .lv-rule::after { content: ""; position: absolute; right: -6px; top: -3px; width: 8px; height: 8px; border: 1px solid var(--gold); transform: rotate(45deg); }
        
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
        
        /* Modal Styles */
        .lv-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.5); z-index: 1000; display: flex; align-items: center; justify-content: center; backdrop-filter: blur(2px); }
        .lv-modal-card { background: #fff; padding: 24px; border-radius: 14px; width: 90%; max-width: 400px; box-shadow: 0 20px 50px rgba(0,0,0,0.2); }
        .lv-modal-title { margin: 0 0 20px 0; color: var(--navy); font-family: Georgia, serif; font-size: 18px; }
        .lv-modal-actions { display: flex; gap: 10px; justify-content: flex-end; margin-top: 20px; }
        .lv-btn-cancel { background: #fff; border: 1px solid var(--line); color: #666; padding: 8px 16px; border-radius: 8px; cursor: pointer; }
        .lv-btn-save { background: var(--gold); border: none; color: #fff; padding: 8px 16px; border-radius: 8px; cursor: pointer; font-weight: 600; }
        .lv-btn-save:hover { background: #b08525; }

        @media (max-width: 700px) { .lv-form-row { grid-template-columns: 1fr; } .lv-balance-grid { grid-template-columns: 1fr; } .lv-toolbar { flex-direction: column; align-items: stretch; } .lv-filter-select { width: 100%; } }
        @media (prefers-reduced-motion: reduce) { .lv-balance-card, .lv-toast { animation: none !important; } .lv-balance-card:hover, .lv-submit:hover:not(:disabled), .lv-doc-link:hover { transform: none; } .lv-balance-fill { transition: none; } }
      `}</style>

      <div className="lv-root">
        {/* ============ HEADER ============ */}
        <div className="lv-header">
          <div className="lv-eyebrow">YANGKHOR HUMAN RESOURCE OFFICE</div>
          <h1 className="lv-title">Leave Application</h1>
          <p className="lv-subtitle">
            {canApproveLeaves
              ? 'Review and approve employee leave requests.'
              : 'Apply for leave and track your request history.'}
          </p>
          <div className="lv-rule" />
        </div>

        {/* ============ APPLY FORM (Visible to Everyone) ============ */}
        {balance && (
          <>
            {/* Balance cards */}
            <div className="lv-balance-grid">
              {balanceCards.map((b, i) => {
                const percent =
                  b.total > 0 ? Math.min(100, (b.left / b.total) * 100) : 0;
                return (
                  <div
                    className="lv-balance-card"
                    key={b.key}
                    style={{
                      '--accent-bg': b.bg,
                      '--accent-color': b.color,
                      '--accent-shadow': `${b.color}33`,
                      animationDelay: `${i * 0.08}s`,
                    }}
                  >
                    <div className="lv-balance-head">
                      <div
                        className="lv-balance-icon"
                        style={{ background: b.gradient }}
                      >
                        <Icon path={b.icon} size={20} />
                      </div>
                      <div>
                        <div className="lv-balance-label">{b.label}</div>
                        <div className="lv-balance-sub">{b.sub}</div>
                      </div>
                    </div>
                    <div className="lv-balance-value">
                      <span className="lv-balance-left">
                        {typeof b.left === 'number'
                          ? b.left % 1 === 0
                            ? b.left
                            : b.left.toFixed(1)
                          : b.left}
                      </span>
                      <span className="lv-balance-total">
                        / {typeof b.total === 'number'
                          ? b.total % 1 === 0
                            ? b.total
                            : b.total.toFixed(1)
                          : b.total}{' '}
                        days left
                      </span>
                    </div>
                    <div className="lv-balance-bar">
                      <div
                        className="lv-balance-fill"
                        style={{
                          width: `${percent}%`,
                          background: b.gradient,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Apply form */}
            <div className="lv-card">
              <div className="lv-card-head">
                <h2 className="lv-card-title">
                  <span className="lv-card-title-icon">
                    <Icon path={icons.send} size={18} />
                  </span>
                  Apply for Leave
                </h2>
              </div>
              <div className="lv-card-body">
                <form className="lv-form" onSubmit={handleSubmit}>
                  <div className="lv-field">
                    <label className="lv-label">Leave Type</label>
                    <select
                      className="lv-select"
                      value={leaveType}
                      onChange={(e) => setLeaveType(e.target.value)}
                    >
                      {leaveTypeOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="lv-form-row">
                    <div className="lv-field">
                      <label className="lv-label">Start Date</label>
                      <input
                        type="date"
                        className="lv-input"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        required
                      />
                    </div>
                    <div className="lv-field">
                      <label className="lv-label">End Date</label>
                      <input
                        type="date"
                        className="lv-input"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="lv-field">
                    <label className="lv-label">Number of Days</label>
                    <input
                      type="number"
                      step="0.5"
                      className="lv-input"
                      placeholder="e.g. 2.5"
                      value={days}
                      onChange={(e) => setDays(e.target.value)}
                      required
                    />
                  </div>

                  <div className="lv-field">
                    <label className="lv-label">Reason</label>
                    <textarea
                      className="lv-textarea"
                      placeholder="Describe the reason for your leave…"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                    />
                  </div>

                  {requiresDoc && (
                    <div className="lv-upload-warning">
                      <div className="lv-upload-warning-head">
                        <Icon path={icons.alert} size={15} />
                        Document upload is required for {formatLeaveType(leaveType)} leave
                      </div>
                      <label
                        className={`lv-upload-drop ${file ? 'has-file' : ''}`}
                        style={{ cursor: 'pointer' }}
                      >
                        <div className="lv-upload-icon">
                          <Icon path={file ? icons.check : icons.upload} size={19} />
                        </div>
                        <div className="lv-upload-text">
                          {file ? (
                            <>
                              Selected: <strong>{file.name}</strong>
                            </>
                          ) : (
                            <>
                              <strong>Click to upload</strong> a medical report,
                              birth certificate or relevant document
                            </>
                          )}
                        </div>
                        <input
                          type="file"
                          onChange={(e) => setFile(e.target.files[0])}
                          style={{ display: 'none' }}
                        />
                      </label>
                      <div className="lv-upload-hint">
                        Accepted formats: PDF, JPG, PNG — Max size 5MB
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    className="lv-submit"
                    disabled={loading}
                  >
                    <Icon path={icons.send} size={16} />
                    {loading ? 'Submitting…' : 'Submit Application'}
                  </button>
                </form>
              </div>
            </div>

            {/* User history */}
            <div className="lv-history-card">
              <div className="lv-toolbar">
                <h2 className="lv-section-title">
                  My Leave History
                  <span className="lv-count-pill">
                    {applications.length} record{applications.length !== 1 ? 's' : ''}
                  </span>
                </h2>
                <select
                  className="lv-filter-select"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="ALL">All Status</option>
                  <option value="PENDING">Pending</option>
                  <option value="APPROVED">Approved</option>
                  <option value="REJECTED">Rejected</option>
                </select>
              </div>
              {filteredApplications.length === 0 ? (
                <div className="lv-empty">
                  <div className="lv-empty-icon">
                    <Icon path={icons.inbox} size={28} />
                  </div>
                  <div style={{ fontWeight: 600, color: '#374151' }}>
                    No leave applications found
                  </div>
                  <div style={{ fontSize: 12 }}>
                    Your submitted applications will appear here
                  </div>
                </div>
              ) : (
                <div className="lv-table-wrap">
                  <table className="lv-table">
                    <thead>
                      <tr>
                        <th>Leave Type</th>
                        <th>Dates</th>
                        <th>Days</th>
                        <th>Status</th>
                        <th>Proof</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredApplications.map((app) => {
                        const meta = getStatusMeta(app.status);
                        return (
                          <tr key={app.id}>
                            <td>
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
                            <td>
                              <span className="lv-date-range">
                                {formatDate(app.start_date)}
                                <span className="lv-date-arrow">→</span>
                                {formatDate(app.end_date)}
                              </span>
                            </td>
                            <td>
                              <span className="lv-days-pill">
                                <Icon path={icons.calendar} size={12} />
                                {app.number_of_days}
                              </span>
                            </td>
                            <td>
                              <span
                                className="lv-status"
                                style={{
                                  background: meta.bg,
                                  color: meta.text,
                                  border: `1px solid ${meta.border}`,
                                }}
                              >
                                <span
                                  className="lv-status-dot"
                                  style={{ background: meta.dot }}
                                />
                                {formatStatus(app.status)}
                              </span>
                            </td>
                            <td>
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
                <select
                  className="lv-filter-select"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="ALL">All Status</option>
                  <option value="PENDING">Pending</option>
                  <option value="APPROVED">Approved</option>
                  <option value="REJECTED">Rejected</option>
                </select>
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
                  <table className="lv-table" style={{ minWidth: 1300 }}>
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
                        const meta = getStatusMeta(app.status);
                        const initials = (app.employee_name || 'U')
                          .split(/\s+/)
                          .filter(Boolean)
                          .slice(0, 2)
                          .map((p) => p[0])
                          .join('')
                          .toUpperCase();
                        return (
                          <tr key={app.id}>
                            <td>
                              <div className="lv-employee-cell">
                                <div className="lv-emp-avatar">{initials}</div>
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
                            <td>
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
                            <td>
                              <span className="lv-date-range">
                                {formatDate(app.start_date)}
                                <span className="lv-date-arrow">→</span>
                                {formatDate(app.end_date)}
                              </span>
                            </td>
                            <td>
                              <span className="lv-days-pill">
                                <Icon path={icons.calendar} size={12} />
                                {app.number_of_days}
                              </span>
                            </td>
                            <td>
                              <span
                                className="lv-status"
                                style={{
                                  background: meta.bg,
                                  color: meta.text,
                                  border: `1px solid ${meta.border}`,
                                }}
                              >
                                <span
                                  className="lv-status-dot"
                                  style={{ background: meta.dot }}
                                />
                                {formatStatus(app.status)}
                              </span>
                            </td>
                            
                            {/* NEW COLUMN: REASON */}
                            <td>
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

                            <td>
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
                            <td>
                              {/* UPDATED: Use canApproveLeaves instead of isSuperAdmin */}
                              {canApproveLeaves && app.status === 'PENDING' ? (
                                <div className="lv-actions">
                                  <button
                                    className="lv-action lv-action-approve"
                                    onClick={() =>
                                      handleStatusChange(app.id, 'APPROVED')
                                    }
                                    disabled={updatingId === app.id}
                                  >
                                    <Icon path={icons.check} size={13} />
                                    Approve
                                  </button>
                                  <button
                                    className="lv-action lv-action-reject"
                                    onClick={() =>
                                      handleStatusChange(app.id, 'REJECTED')
                                    }
                                    disabled={updatingId === app.id}
                                  >
                                    <Icon path={icons.x} size={13} />
                                    Reject
                                  </button>
                                </div>
                              ) : (
                                <span className="lv-processed">
                                  <Icon path={icons.check} size={13} />
                                  {app.status === 'PENDING' ? 'Pending Approval' : 'Processed'}
                                </span>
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

            {/* ================= NEW TABLE: EMPLOYEE LEAVE BALANCES ================= */}
            {/* Only visible to Super Admins who can adjust balances */}
            {canApproveLeaves && (
              <div className="lv-history-card">
                <div className="lv-toolbar">
                  <h2 className="lv-section-title">
                    Employee Leave Balances
                    <span className="lv-count-pill">{allBalances.length} employees</span>
                  </h2>
                  {balancesLoading && <span style={{fontSize: '12px', color: '#666'}}>Loading...</span>}
                </div>
                
                <div className="lv-table-wrap">
                  <table className="lv-table" style={{ minWidth: 1100 }}>
                    <thead>
                      <tr>
                        <th>Employee</th>
                        <th>Department</th>
                        <th>Annual Earned</th>
                        <th>Annual Taken</th>
                        <th>Annual Left</th>
                        <th>Casual Left</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {allBalances.map((emp) => (
                        <tr key={emp.id}>
                          <td>
                            <div style={{ fontWeight: 600 }}>{emp.name}</div>
                            <div style={{ fontSize: '11px', color: '#9CA3AF' }}>@{emp.username}</div>
                          </td>
                          <td>{emp.department}</td>
                          
                          {/* UPDATED: Show Adjustment if exists */}
                          <td>
                            <div>{emp.annual_earned.toFixed(1)}</div>
                            {emp.annual_adjustment && emp.annual_adjustment !== 0 && (
                              <div style={{ fontSize: '10px', color: '#888' }}>
                                (Adj: {emp.annual_adjustment > 0 ? '+' : ''}{emp.annual_adjustment})
                              </div>
                            )}
                          </td>
                          
                          <td>{emp.annual_taken.toFixed(1)}</td>
                          <td>
                            <span style={{ 
                              fontWeight: 700, 
                              color: emp.annual_left < 5 ? '#EF4444' : '#16A34A' 
                            }}>
                              {emp.annual_left.toFixed(1)}
                            </span>
                          </td>
                          <td>{emp.casual_left.toFixed(1)}</td>
                          <td>
                            <button 
                              onClick={() => handleOpenAdjust(emp)}
                              style={{
                                padding: '6px 12px',
                                background: '#C99A32',
                                color: 'white',
                                border: 'none',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                fontSize: '11px',
                                fontWeight: 600
                              }}
                            >
                              Adjust
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

          </>
        )}

        {/* Toast */}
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
                <select 
                  value={adjustData.leaveType} 
                  onChange={(e) => setAdjustData({...adjustData, leaveType: e.target.value})}
                  className="lv-select"
                >
                  <option value="ANNUAL_TAKEN">Annual Leave (Taken)</option>
                  <option value="ANNUAL_EARNED">Annual Leave (Earned Balance)</option>
                  <option value="CASUAL">Casual Leave (Taken)</option>
                </select>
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
                <button onClick={closeAdjustModal} className="lv-btn-cancel">Cancel</button>
                <button onClick={submitAdjustment} className="lv-btn-save">Save Adjustment</button>
              </div>
            </div>
          </div>
        )}

      </div>
    </>
  );
};

export default LeaveApplication;