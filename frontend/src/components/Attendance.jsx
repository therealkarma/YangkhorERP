import React, { useState, useEffect, useMemo, useRef } from 'react';
import axios from 'axios';
import { API_ORIGIN } from '../config';
import ThemedSelect from './ThemedSelect';
import ThemeButton from './ThemeButton';
import UserAvatar from './UserAvatar';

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
  users: <><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></>,
  check: <><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><path d="M22 4L12 14.01l-3-3" /></>,
  x: <><circle cx="12" cy="12" r="10" /><path d="M15 9l-6 6" /><path d="M9 9l6 6" /></>,
  clock: <><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></>,
  calendar: <><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4" /><path d="M8 2v4" /><path d="M3 10h18" /></>,
  refresh: <><path d="M23 4v6h-6" /><path d="M1 20v-6h6" /><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10" /><path d="M1 14l4.64 4.36A9 9 0 0 0 20.49 15" /></>,
  shield: <><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></>,
  ip: <><rect x="2" y="3" width="20" height="14" rx="2" /><path d="M8 21h8" /><path d="M12 17v4" /></>,
  note: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /><path d="M16 13H8" /><path d="M16 17H8" /><path d="M10 9H8" /></>,
  search: <><circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" /></>,
  qr: <><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><path d="M14 14h3v3h-3z" /><path d="M21 14v3" /><path d="M21 21h-3" /><path d="M14 21h3" /></>,
  chevron: <><path d="M6 9l6 6 6-6" /></>,
};

/* ------------------------------------------------------------------ */
/*  HELPERS                                                            */
/* ------------------------------------------------------------------ */
const formatStatus = (status = '') =>
  status.replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase());

const formatTime = (time) => {
  if (!time) return '—';
  return time.substring(0, 5);
};

const getInitials = (name = '') => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const getStatusMeta = (status) => {
  switch (status) {
    case 'PRESENT':
      return { bg: '#DCFCE7', text: '#166534', dot: '#22C55E', border: '#BBF7D0' };
    case 'CHECKED_IN':
      return { bg: '#FEF3C7', text: '#92400E', dot: '#F59E0B', border: '#FDE68A' };
    case 'LATE':
      return { bg: '#FEF3C7', text: '#92400E', dot: '#F59E0B', border: '#FDE68A' };
    case 'ON_TOUR':
      return { bg: '#DBEAFE', text: '#1E40AF', dot: '#3B82F6', border: '#BFDBFE' };
    case 'WORKSHOP':
      return { bg: '#EDE9FE', text: '#5B21B6', dot: '#8B5CF6', border: '#DDD6FE' };
    case 'HALF_DAY':
      return { bg: '#FFEDD5', text: '#9A3412', dot: '#FB923C', border: '#FED7AA' };
    default:
      return { bg: '#FEE2E2', text: '#991B1B', dot: '#EF4444', border: '#FECACA' };
  }
};

// Today's date as YYYY-MM-DD in local time (toISOString() would give the UTC date).
const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// How often today's list is refreshed in the background, so QR check-ins appear on their own.
const LIVE_REFRESH_MS = 15000;

// A record counts as checked in once it has a check-in time (set by the QR scan).
const GREEN = { bg: '#DCFCE7', text: '#166534', dot: '#22C55E', border: '#BBF7D0' };

/* ------------------------------------------------------------------ */
/*  MAIN COMPONENT                                                     */
/* ------------------------------------------------------------------ */
const Attendance = () => {
  const [records, setRecords] = useState([]);
  const [selectedDate, setSelectedDate] = useState(localToday);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [toast, setToast] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);
  const role = localStorage.getItem('user_role') || 'User';

  // Today's personal check-in QR codes (each employee scans theirs with a phone)
  const [showQR, setShowQR] = useState(true); // open straight away, no click needed
  const [qrList, setQrList] = useState([]);
  const [qrLoading, setQrLoading] = useState(false);
  const [qrError, setQrError] = useState('');
  const [qrSearch, setQrSearch] = useState('');
  const [qrFocus, setQrFocus] = useState(null);

  const fetchQRCodes = async () => {
    setQrLoading(true);
    setQrError('');
    try {
      const res = await axios.get(`${API_BASE_URL}/api/attendance/user-qrs/`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('access_token')}` },
      });
      setQrList(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error(err);
      setQrError(err.response?.data?.error || 'Could not load QR codes.');
    } finally {
      setQrLoading(false);
    }
  };

  useEffect(() => {
    if (showQR && qrList.length === 0 && !qrLoading) fetchQRCodes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showQR]);

  useEffect(() => {
    if (!qrFocus) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setQrFocus(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [qrFocus]);

  const filteredQRs = useMemo(() => {
    const term = qrSearch.trim().toLowerCase();
    if (!term) return qrList;
    return qrList.filter((q) =>
      [q.name, q.username, q.email, q.user_id].some((v) => String(v || '').toLowerCase().includes(term))
    );
  }, [qrList, qrSearch]);

  const qrHost = (() => {
    try { return new URL(qrList[0]?.checkin_url).host; } catch { return ''; }
  })();
  const qrIsLocalOnly = /^(localhost|127\.0\.0\.1)(:|$)/.test(qrHost);

  useEffect(() => {
    fetchRecords();
  }, [selectedDate]);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3200);
  };

  // Rows that checked in since the last refresh, highlighted for a few seconds.
  const [justCheckedIn, setJustCheckedIn] = useState(() => new Set());
  const lastRecords = useRef({ date: null, byUser: new Map() });

  // silent: background refresh, so no spinner and no error toast
  const fetchRecords = async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    const token = localStorage.getItem('access_token');
    try {
      const res = await axios.get(
        `${API_BASE_URL}/api/attendance/today/?date=${selectedDate}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const list = Array.isArray(res.data) ? res.data : [];

      // Who checked in since we last looked (same date only)?
      const prev = lastRecords.current;
      if (prev.date === selectedDate) {
        const fresh = list.filter((r) => r.check_in_time && !prev.byUser.get(r.user_id));
        if (fresh.length) {
          setJustCheckedIn(new Set(fresh.map((r) => r.user_id)));
          setTimeout(() => setJustCheckedIn(new Set()), 6000);
          showToast(fresh.length === 1
            ? `${fresh[0].name.trim() || fresh[0].username} checked in at ${formatTime(fresh[0].check_in_time)}`
            : `${fresh.length} employees just checked in`, 'success');
        }
      }
      lastRecords.current = { date: selectedDate, byUser: new Map(list.map((r) => [r.user_id, r.check_in_time])) };
      setRecords(list);
    } catch (err) {
      console.error(err);
      if (!silent) showToast('Failed to load attendance data', 'error');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  // Keep today's list live while the page is open, so a QR scan turns the row green on its own.
  useEffect(() => {
    if (selectedDate !== localToday()) return undefined;
    const tick = () => { if (document.visibilityState === 'visible') fetchRecords({ silent: true }); };
    const id = setInterval(tick, LIVE_REFRESH_MS);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate]);

  // Check-in times for today, used to mark QR codes that have already been scanned.
  const checkedInToday = useMemo(() => {
    if (selectedDate !== localToday()) return new Map();
    return new Map(records.filter((r) => r.check_in_time).map((r) => [r.user_id, r.check_in_time]));
  }, [records, selectedDate]);

  const handleStatusChange = async (id, newStatus) => {
    const token = localStorage.getItem('access_token');
    setUpdatingId(id);
    try {
      await axios.put(
        `${API_BASE_URL}/api/attendance/update-status/${id}/`,
        { status: newStatus },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      showToast('Status updated successfully', 'success');
      await fetchRecords();
    } catch (err) {
      console.error(err);
      showToast('Failed to update status', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  /* ---------------- Derived ---------------- */
  const filteredRecords = useMemo(() => {
    const term = search.trim().toLowerCase();
    return records.filter((r) => {
      const matchesSearch =
        !term ||
        (r.name || '').toLowerCase().includes(term) ||
        String(r.user_id || '').includes(term);
      const matchesStatus = statusFilter === 'ALL' || r.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [records, search, statusFilter]);

  const presentCount = records.filter(
    (r) => r.status === 'PRESENT' || r.status === 'CHECKED_IN'
  ).length;
  const lateCount = records.filter((r) => r.status === 'LATE').length;
  const absentCount = records.filter((r) => r.status === 'ABSENT').length;

  const statCards = [
    { label: 'TOTAL', value: records.length, sub: 'Employees tracked', icon: icons.users, color: '#C99A32', bg: '#FCF5E7' },
    { label: 'PRESENT', value: presentCount, sub: 'Checked in on time', icon: icons.check, color: '#16A34A', bg: '#DCFCE7' },
    { label: 'LATE', value: lateCount, sub: 'Arrived after cutoff', icon: icons.clock, color: '#F59E0B', bg: '#FEF3C7' },
    { label: 'ABSENT', value: absentCount, sub: 'No check-in today', icon: icons.x, color: '#DC2626', bg: '#FEE2E2' },
  ];

  const statusOptions = ['ALL', 'PRESENT', 'LATE', 'ABSENT', 'HALF_DAY', 'ON_TOUR', 'WORKSHOP'];

  /* ---------------- Render ---------------- */
  return (
    <>
      <style>{`
        .at-root {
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
        .at-root * { box-sizing: border-box; }

        /* ---------------- HEADER ---------------- */
        .at-header {
          display: flex; justify-content: space-between; align-items: flex-start;
          gap: 20px; margin-bottom: 22px; flex-wrap: wrap;
        }
        .at-eyebrow {
          color: var(--gold); font-size: 10px; font-weight: 700;
          letter-spacing: 1.6px; margin-bottom: 7px;
        }
        .at-title {
          margin: 0; color: var(--navy);
          font-family: Georgia, "Times New Roman", serif;
          font-size: 30px; line-height: 1.15; font-weight: 700;
        }
        .at-subtitle { margin: 8px 0 0; color: var(--muted); font-size: 13px; }
        .at-rule { width: 72px; height: 2px; margin-top: 16px; position: relative; border-radius: 2px; background: linear-gradient(90deg, #38b6e8, rgba(42, 154, 203, 0)); }
        .at-rule::after { content: ""; position: absolute; left: -3px; top: -3px; width: 8px; height: 8px; background: #38b6e8; transform: rotate(45deg); box-shadow: 0 0 8px rgba(56, 182, 232, .7); }

        .at-header-actions {
          display: flex; align-items: center; gap: 10px; flex-wrap: wrap;
          padding-top: 6px;
        }
        .at-date-wrap {
          position: relative; display: flex; align-items: center;
        }
        .at-date-icon {
          position: absolute; left: 12px; top: 50%;
          transform: translateY(-50%);
          color: var(--gold); pointer-events: none;
        }
        .at-date {
          height: 44px; padding: 0 14px 0 38px;
          border: 1.5px solid var(--line); border-radius: 10px;
          background: #fff; color: var(--ink);
          font-size: 13px; outline: none;
          transition: border-color .18s ease, box-shadow .18s ease;
          font-family: inherit;
        }
        .at-date:focus {
          border-color: var(--gold);
          box-shadow: 0 0 0 3px rgba(201, 154, 50, .14);
        }
        .at-refresh {
          display: inline-flex; align-items: center; gap: 8px;
          height: 44px; padding: 0 20px;
          border: none; border-radius: 10px;
          background: var(--navy); color: #fff;
          font-size: 13px; font-weight: 600; cursor: pointer;
          box-shadow: 0 8px 20px rgba(15, 43, 72, .22);
          transition: transform .18s ease, box-shadow .18s ease, background .18s ease;
        }
        .at-refresh:hover:not(:disabled) {
          background: var(--navy-2);
          transform: translateY(-2px);
          box-shadow: 0 12px 26px rgba(15, 43, 72, .3);
        }
        .at-refresh:disabled { opacity: .7; cursor: not-allowed; }
        .at-refresh .at-spin {
          animation: at-spin 1s linear infinite;
          display: inline-flex;
        }
        @keyframes at-spin { to { transform: rotate(360deg); } }

        /* ---------------- STATS ---------------- */
        .at-stats {
          display: grid; grid-template-columns: repeat(4, 1fr);
          gap: 14px; margin-bottom: 20px;
        }
        .at-stat {
          padding: 18px; display: flex; align-items: center; gap: 14px;
          background: #fff; border: 1px solid var(--line);
          border-radius: 12px;
          box-shadow: 0 3px 12px rgba(20, 43, 62, .04);
          transition: transform .2s ease, box-shadow .2s ease;
          animation: at-fadein .5s ease both;
        }
        .at-stat:hover {
          transform: translateY(-3px);
          box-shadow: 0 12px 26px rgba(20, 43, 62, .09);
        }
        .at-stat-icon {
          width: 46px; height: 46px; min-width: 46px;
          display: flex; align-items: center; justify-content: center;
          border-radius: 11px;
        }
        .at-stat-label {
          color: var(--muted); font-size: 10px; font-weight: 700;
          letter-spacing: .8px;
        }
        .at-stat-number {
          margin-top: 3px; color: var(--navy);
          font-family: Georgia, serif; font-size: 24px; font-weight: 700;
          line-height: 1;
        }
        .at-stat-text { color: var(--muted); font-size: 11px; margin-top: 4px; }

        @keyframes at-fadein {
          from { opacity: 0; transform: translateY(10px); }
          to   { opacity: 1; transform: translateY(0); }
        }

        /* ---------------- CARD ---------------- */
        .at-card {
          background: #fff; border: 1px solid var(--line);
          border-radius: 14px;
          box-shadow: 0 4px 18px rgba(20, 43, 62, .05);
          overflow: hidden;
        }
        .at-toolbar {
          padding: 18px 22px; border-bottom: 1px solid var(--line);
          display: flex; align-items: center; justify-content: space-between;
          gap: 16px; flex-wrap: wrap;
        }
        .at-section-title {
          margin: 0; color: var(--navy);
          font-family: Georgia, serif; font-size: 17px; font-weight: 700;
          display: flex; align-items: center; gap: 10px;
          flex-wrap: wrap;
        }
        .at-count-pill {
          padding: 3px 10px; border-radius: 999px;
          background: var(--gold-soft); color: #8A6A1E;
          font-size: 11px; font-weight: 600;
          font-family: "Segoe UI", sans-serif;
          letter-spacing: 0;
        }
        .at-date-badge {
          display: inline-flex; align-items: center; gap: 6px;
          padding: 5px 12px; border-radius: 999px;
          background: #F3F4F6; color: #374151;
          font-size: 11.5px; font-weight: 600;
          font-family: "Segoe UI", sans-serif;
          letter-spacing: 0;
        }

        .at-filters { display: flex; gap: 8px; flex-wrap: wrap; }
        .at-search-wrap { position: relative; }
        .at-search-icon {
          position: absolute; left: 12px; top: 50%;
          transform: translateY(-50%);
          color: #9CA3AF; pointer-events: none;
        }
        .at-search {
          width: 230px; height: 40px;
          padding: 0 12px 0 36px;
          border: 1.5px solid var(--line); border-radius: 9px;
          outline: none; font-size: 12.5px; background: #fff;
          transition: border-color .18s ease, box-shadow .18s ease;
          font-family: inherit;
        }
        .at-search:focus {
          border-color: var(--gold);
          box-shadow: 0 0 0 3px rgba(201, 154, 50, .14);
        }
        .at-select-filter {
          height: 40px; min-width: 140px; padding: 0 12px;
          border: 1.5px solid var(--line); border-radius: 9px;
          outline: none; color: #374151; background: #fff;
          font-size: 12.5px; cursor: pointer;
          transition: border-color .18s ease, box-shadow .18s ease;
          font-family: inherit;
        }
        .at-select-filter:focus {
          border-color: var(--gold);
          box-shadow: 0 0 0 3px rgba(201, 154, 50, .14);
        }

        /* ---------------- TABLE ---------------- */
        .at-table-wrap { overflow-x: auto; }
        .at-table { width: 100%; min-width: 900px; border-collapse: collapse; }
        .at-table thead th {
          padding: 13px 16px; background: #F9FAFB;
          color: var(--muted);
          font-size: 10.5px; font-weight: 700;
          text-align: left; text-transform: uppercase; letter-spacing: .6px;
          border-bottom: 1px solid var(--line);
          white-space: nowrap;
        }
        .at-table thead th.center, .at-table tbody td.center { text-align: center; }
        .at-table tbody td {
          padding: 14px 16px;
          border-bottom: 1px solid #F1F3F6;
          vertical-align: middle; font-size: 13px;
          color: #4B5563;
        }
        .at-table tbody tr { transition: background .15s ease; }
        .at-table tbody tr:hover { background: #FBFCFE; }
        .at-table tbody tr:last-child td { border-bottom: none; }

        .at-employee { display: flex; align-items: center; gap: 12px; min-width: 210px; }
        .at-avatar {
          width: 40px; height: 40px; min-width: 40px;
          display: flex; align-items: center; justify-content: center;
          border-radius: 50%;
          background: var(--gold-soft); color: var(--navy);
          border: 2px solid #EAD9B4;
          font-size: 13px; font-weight: 700;
        }
        .at-name { color: var(--navy); font-size: 13px; font-weight: 600; }
        .at-id { margin-top: 3px; color: #9CA3AF; font-size: 11px; }

        .at-time {
          display: inline-flex; align-items: center; gap: 6px;
          padding: 5px 10px; border-radius: 6px;
          background: #F3F4F6; color: #374151;
          font-family: "SF Mono", Menlo, Consolas, monospace;
          font-size: 12px; letter-spacing: .3px;
        }
        .at-ip {
          display: inline-flex; align-items: center; gap: 6px;
          padding: 4px 9px; border-radius: 6px;
          background: #F9FAFB; color: #6B7280;
          font-family: "SF Mono", Menlo, Consolas, monospace;
          font-size: 11.5px; letter-spacing: .2px;
        }
        .at-empty-cell { color: #D1D5DB; font-style: italic; font-size: 12px; }

        .at-status {
          display: inline-flex; align-items: center; gap: 6px;
          padding: 5px 11px; border-radius: 999px;
          font-size: 11px; font-weight: 600;
          white-space: nowrap;
        }
        .at-status-dot { width: 6px; height: 6px; border-radius: 50%; }

        .at-remark {
          display: inline-block; max-width: 180px;
          overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
          color: #6B7280; font-size: 12px;
        }

        .at-select {
          height: 34px; min-width: 140px; padding: 0 10px;
          border: 1.5px solid var(--line); border-radius: 8px;
          background: #fff; color: #374151;
          font-size: 12px; font-weight: 500;
          outline: none; cursor: pointer;
          transition: border-color .18s ease, box-shadow .18s ease;
          font-family: inherit;
        }
        .at-select:focus {
          border-color: var(--gold);
          box-shadow: 0 0 0 3px rgba(201, 154, 50, .14);
        }
        .at-select:disabled { opacity: .6; cursor: wait; }

        .at-empty, .at-loading {
          padding: 60px 20px; text-align: center; color: var(--muted);
          font-size: 13px;
          display: flex; flex-direction: column; align-items: center; gap: 12px;
        }
        .at-empty-icon {
          width: 60px; height: 60px; border-radius: 50%;
          background: var(--gold-soft); color: var(--gold);
          display: flex; align-items: center; justify-content: center;
        }
        .at-spinner {
          width: 34px; height: 34px; border-radius: 50%;
          border: 3px solid var(--line); border-top-color: var(--gold);
          animation: at-spin .8s linear infinite;
        }

        /* ---------------- CHECK-IN QR ---------------- */
        .at-qr-card { margin-bottom: 20px; --yk-indigo: #2d358b; --yk-sky: #2a9acb; }
        .at-qr-toggle {
          width: 100%; display: flex; align-items: center; gap: 14px; padding: 16px 22px;
          border: 0; background: #fff; cursor: pointer; text-align: left; font-family: inherit;
        }
        .at-qr-toggle:hover { background: #F8FAFE; }
        .at-qr-toggle:focus-visible { outline: 2px solid var(--yk-sky); outline-offset: -2px; }
        .at-qr-toggle-icon {
          width: 42px; height: 42px; min-width: 42px; border-radius: 11px;
          display: flex; align-items: center; justify-content: center; color: #fff;
          background: linear-gradient(135deg, var(--yk-indigo), var(--yk-sky));
          box-shadow: 0 6px 14px rgba(45, 53, 139, .25);
        }
        .at-qr-toggle-text { flex: 1; display: flex; flex-direction: column; gap: 3px; }
        .at-qr-toggle-text strong { color: var(--navy); font-size: 14.5px; }
        .at-qr-toggle-text span { color: var(--muted); font-size: 12px; }
        .at-qr-chevron { color: var(--yk-indigo); display: inline-flex; transition: transform .2s ease; }
        .at-qr-chevron.open { transform: rotate(180deg); }
        .at-qr-panel { border-top: 1px solid var(--line); padding: 18px 22px 22px; }
        .at-qr-bar { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 16px; }
        .at-qr-host {
          padding: 6px 12px; border-radius: 999px; font-size: 11.5px; font-weight: 600;
          background: rgba(42, 154, 203, .1); color: var(--yk-indigo);
          font-family: "SF Mono", Menlo, Consolas, monospace;
        }
        .at-qr-host.warn { background: #FEF3C7; color: #92400E; }
        .at-qr-reload {
          margin-left: auto; display: inline-flex; align-items: center; gap: 7px; height: 38px; padding: 0 14px;
          border: 1px solid rgba(45, 53, 139, .3); border-radius: 9px; background: #fff; color: var(--yk-indigo);
          font-size: 12.5px; font-weight: 600; cursor: pointer; font-family: inherit;
        }
        .at-qr-reload:hover:not(:disabled) { background: rgba(42, 154, 203, .08); }
        .at-qr-reload:disabled { opacity: .6; cursor: wait; }
        .at-qr-warn {
          padding: 12px 14px; margin-bottom: 14px; border-radius: 10px; font-size: 12.5px; line-height: 1.5;
          background: #FFFBEB; border: 1px solid #FDE68A; color: #92400E;
        }
        .at-qr-grid { display: flex; flex-wrap: wrap; justify-content: center; gap: 14px; }
        .at-qr-grid .at-qr-item { flex: 0 0 172px; }
        .at-qr-bar { justify-content: center; }
        .at-qr-item.done { border-color: #86EFAC; background: linear-gradient(180deg, #F0FDF4, #fff); }
        .at-qr-done { display: inline-flex; align-items: center; gap: 4px; color: #15803d; font-size: 11px; font-weight: 700; }
        .at-row-in td { background: #F6FEF9; }
        .at-row-in td:first-child { box-shadow: inset 3px 0 0 #22C55E; }
        .at-row-new td { animation: at-row-flash 2s ease 3; }
        @keyframes at-row-flash { 50% { background: #BBF7D0; } }
        .at-time.in { color: #15803d; }
        @media (max-width: 420px) { .at-qr-grid .at-qr-item { flex-basis: calc(50% - 7px); } .at-qr-item img { width: 112px; height: 112px; } }
        @media (prefers-reduced-motion: reduce) { .at-row-new td { animation: none; } }
        .at-qr-item {
          display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 14px 12px 12px;
          border: 1px solid var(--line); border-radius: 12px; background: #fff; cursor: zoom-in;
          font-family: inherit; transition: border-color .18s ease, box-shadow .18s ease, transform .18s ease;
        }
        .at-qr-item:hover { border-color: rgba(42, 154, 203, .55); box-shadow: 0 10px 22px rgba(45, 53, 139, .1); transform: translateY(-2px); }
        .at-qr-item:focus-visible { outline: 2px solid var(--yk-sky); outline-offset: 2px; }
        .at-qr-item img { width: 132px; height: 132px; image-rendering: pixelated; }
        .at-qr-name { color: var(--navy); font-size: 12.5px; font-weight: 600; text-align: center; }
        .at-qr-user { color: #9CA3AF; font-size: 11px; }
        .at-qr-overlay {
          position: fixed; inset: 0; z-index: 1000; display: flex; align-items: center; justify-content: center;
          background: rgba(15, 23, 60, .55); backdrop-filter: blur(3px); padding: 20px;
        }
        .at-qr-modal {
          width: 100%; max-width: 380px; padding: 26px; border-radius: 16px; background: #fff; text-align: center;
          box-shadow: 0 24px 60px rgba(0, 0, 0, .25); border-top: 4px solid var(--yk-sky);
        }
        .at-qr-modal-name { color: var(--yk-indigo); font-size: 18px; font-weight: 700; }
        .at-qr-modal-sub { color: var(--muted); font-size: 12px; margin-top: 4px; }
        .at-qr-modal img { width: 280px; height: 280px; max-width: 100%; margin: 16px auto 8px; display: block; image-rendering: pixelated; }
        .at-qr-modal-url { font-family: "SF Mono", Menlo, Consolas, monospace; font-size: 10.5px; color: #9CA3AF; word-break: break-all; }
        .at-qr-close {
          margin-top: 16px; height: 40px; padding: 0 22px; border: 0; border-radius: 10px; cursor: pointer;
          background: linear-gradient(100deg, var(--yk-indigo), var(--yk-sky)); color: #fff; font-weight: 600; font-family: inherit;
        }

        /* ---------------- TOAST ---------------- */
        .at-toast {
          position: fixed; bottom: 26px; right: 26px; z-index: 9999;
          display: flex; align-items: center; gap: 10px;
          padding: 13px 20px; border-radius: 11px;
          font-size: 13px; font-weight: 600; color: #fff;
          box-shadow: 0 14px 34px rgba(0, 0, 0, .22);
          animation: at-toastin .3s ease both;
        }
        .at-toast.success { background: #16A34A; }
        .at-toast.error   { background: #DC2626; }
        @keyframes at-toastin {
          from { opacity: 0; transform: translateY(12px); }
          to   { opacity: 1; transform: translateY(0); }
        }

        /* ---------------- RESPONSIVE ---------------- */
        @media (max-width: 1050px) {
          .at-stats { grid-template-columns: repeat(2, 1fr); }
        }
        @media (max-width: 700px) {
          .at-header { flex-direction: column; align-items: stretch; }
          .at-header-actions { width: 100%; }
          .at-date-wrap { flex: 1; }
          .at-date { width: 100%; }
          .at-refresh { width: 100%; justify-content: center; }
          .at-stats { grid-template-columns: 1fr; }
          .at-filters { width: 100%; }
          .at-search { width: 100%; }
          .at-select-filter { flex: 1; }
          /* phones: search on its own row, the status filter full width below it */
          .at-filters { flex-wrap: wrap; }
          .at-search-wrap { flex: 1 1 100%; }
          .at-select-filter { flex: 1 1 100%; min-width: 0; }
        }

        @media (prefers-reduced-motion: reduce) {
          .at-stat, .at-toast, .at-spinner, .at-refresh .at-spin { animation: none !important; }
          .at-stat:hover, .at-refresh:hover:not(:disabled), .at-qr-item:hover { transform: none; }
          .at-qr-chevron, .at-qr-item { transition: none; }
        }
      `}</style>

      <div className="at-root">
        {/* ============ HEADER ============ */}
        <div className="at-header">
          <div>
            <div className="at-eyebrow">YANG KHOR HUMAN RESOURCE OFFICE</div>
            <h1 className="at-title">Attendance</h1>
            <p className="at-subtitle">
              Monitor daily employee check-ins and manage attendance records.
            </p>
            <div className="at-rule" />
          </div>
          <div className="at-header-actions">
            <div className="at-date-wrap">
              <span className="at-date-icon">
                <Icon path={icons.calendar} size={16} />
              </span>
              <input
                className="at-date"
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
              />
            </div>
            <ThemeButton
              variant="primary"
              className="at-refresh"
              icon={<Icon path={icons.refresh} size={15} />}
              text="Refresh Data"
              loading={loading}
              loadingText="Loading…"
              onClick={() => fetchRecords()}
            />
          </div>
        </div>

        {/* ============ STATS ============ */}
        <div className="at-stats">
          {statCards.map((s, i) => (
            <div
              className="at-stat"
              key={i}
              style={{ animationDelay: `${i * 0.06}s` }}
            >
              <div
                className="at-stat-icon"
                style={{ background: s.bg, color: s.color }}
              >
                <Icon path={s.icon} size={22} />
              </div>
              <div>
                <div className="at-stat-label">{s.label}</div>
                <div className="at-stat-number">{s.value}</div>
                <div className="at-stat-text">{s.sub}</div>
              </div>
            </div>
          ))}
        </div>

        {/* ============ CHECK-IN QR CODES ============ */}
        <div className="at-card at-qr-card">
          <button
            type="button"
            className="at-qr-toggle"
            onClick={() => setShowQR((v) => !v)}
            aria-expanded={showQR}
            aria-controls="at-qr-panel"
          >
            <span className="at-qr-toggle-icon"><Icon path={icons.qr} size={20} /></span>
            <span className="at-qr-toggle-text">
              <strong>Today's Check-In QR Codes</strong>
              <span>Each employee scans their own code with a phone to check in (once per day).</span>
            </span>
            <span className={`at-qr-chevron${showQR ? ' open' : ''}`}><Icon path={icons.chevron} size={18} /></span>
          </button>

          {showQR && (
            <div id="at-qr-panel" className="at-qr-panel">
              <div className="at-qr-bar">
                <div className="at-search-wrap">
                  <span className="at-search-icon"><Icon path={icons.search} size={16} /></span>
                  <input
                    className="at-search"
                    placeholder="Find an employee…"
                    value={qrSearch}
                    onChange={(e) => setQrSearch(e.target.value)}
                    aria-label="Find an employee's QR code"
                  />
                </div>
                {qrHost && (
                  <span className={`at-qr-host${qrIsLocalOnly ? ' warn' : ''}`} title="Address the QR codes open on the phone">
                    Opens {qrHost}
                  </span>
                )}
                <ThemeButton variant="soft" size="sm" icon={<Icon path={icons.refresh} size={14} />} type="button" className="at-qr-reload" onClick={fetchQRCodes} disabled={qrLoading} text="Regenerate" />
              </div>

              {qrIsLocalOnly && (
                <div className="at-qr-warn">
                  These codes point to <strong>{qrHost}</strong>, which a phone cannot open. Connect this PC to the office
                  network (Wi-Fi/LAN) and click Regenerate, or set FRONTEND_BASE_URL on the server.
                </div>
              )}

              {qrLoading ? (
                <div className="at-loading"><div className="at-spinner" />Generating QR codes…</div>
              ) : qrError ? (
                <div className="at-qr-warn">{qrError}</div>
              ) : filteredQRs.length === 0 ? (
                <div className="at-empty" style={{ padding: '36px 20px' }}>
                  {qrList.length ? 'No employee matches your search.' : 'No employees to generate codes for yet.'}
                </div>
              ) : (
                <div className="at-qr-grid">
                  {filteredQRs.map((q) => {
                    const doneAt = checkedInToday.get(q.user_id);
                    return (
                      <button type="button" key={q.user_id} className={`at-qr-item${doneAt ? ' done' : ''}`} onClick={() => setQrFocus(q)}
                        title={doneAt ? `${q.name} checked in at ${formatTime(doneAt)}` : `Show ${q.name}'s QR code larger`}>
                        <img src={q.qr_code} alt={`Check-in QR code for ${q.name}`} />
                        <span className="at-qr-name">{q.name}</span>
                        {doneAt ? (
                          <span className="at-qr-done"><Icon path={icons.check} size={12} /> Checked in {formatTime(doneAt)}</span>
                        ) : (
                          <span className="at-qr-user">@{q.username}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {qrFocus && (
          <div className="at-qr-overlay" onClick={() => setQrFocus(null)} role="dialog" aria-modal="true"
            aria-label={`Check-in QR code for ${qrFocus.name}`}>
            <div className="at-qr-modal" onClick={(e) => e.stopPropagation()}>
              <div className="at-qr-modal-name">{qrFocus.name}</div>
              <div className="at-qr-modal-sub">Scan with your phone camera to check in · {qrFocus.date}</div>
              <img src={qrFocus.qr_code} alt={`Check-in QR code for ${qrFocus.name}`} />
              <div className="at-qr-modal-url">{qrFocus.checkin_url}</div>
              <ThemeButton variant="primary" size="md" type="button" className="at-qr-close" onClick={() => setQrFocus(null)} autoFocus text="Close" />
            </div>
          </div>
        )}

        {/* ============ TABLE CARD ============ */}
        <div className="at-card">
          <div className="at-toolbar">
            <h2 className="at-section-title">
              Daily Check-In Records
              <span className="at-count-pill">
                {filteredRecords.length} shown
              </span>
              <span className="at-date-badge">
                <Icon path={icons.calendar} size={12} />
                {new Date(`${selectedDate}T00:00:00`).toLocaleDateString(
                  'en-GB',
                  { day: '2-digit', month: 'short', year: 'numeric' }
                )}
              </span>
            </h2>
            <div className="at-filters">
              <div className="at-search-wrap">
                <span className="at-search-icon">
                  <Icon path={icons.search} size={16} />
                </span>
                <input
                  className="at-search"
                  placeholder="Search name or ID…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <ThemedSelect size="sm" aria-label="Filter by status"
                className="at-select-filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                {statusOptions.map((s) => (
                  <option key={s} value={s}>
                    {s === 'ALL' ? 'All Status' : formatStatus(s)}
                  </option>
                ))}
              </ThemedSelect>
            </div>
          </div>

          {loading ? (
            <div className="at-loading">
              <div className="at-spinner" />
              Loading attendance records…
            </div>
          ) : filteredRecords.length === 0 ? (
            <div className="at-empty">
              <div className="at-empty-icon">
                <Icon path={icons.users} size={28} />
              </div>
              <div style={{ fontWeight: 600, color: '#374151' }}>
                No attendance records found
              </div>
              <div style={{ fontSize: 12 }}>
                Try adjusting your search or filters
              </div>
            </div>
          ) : (
            <div className="at-table-wrap">
              <table className="at-table yk-stack">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th className="center">Check In</th>
                    <th className="center">IP Address</th>
                    <th className="center">Status</th>
                    <th className="center">Remark</th>
                    {role === 'ADMIN' && <th className="center">Action</th>}
                  </tr>
                </thead>
                <tbody>
                  {filteredRecords.map((r) => {
                    // Checked in by QR (has a check-in time) → green; a late arrival keeps an amber dot.
                    const checkedIn = !!r.check_in_time && ['PRESENT', 'LATE', 'CHECKED_IN'].includes(r.status);
                    const meta = checkedIn ? { ...GREEN, dot: r.status === 'LATE' ? '#F59E0B' : GREEN.dot } : getStatusMeta(r.status);
                    const rowClass = [checkedIn && 'at-row-in', justCheckedIn.has(r.user_id) && 'at-row-new'].filter(Boolean).join(' ');
                    return (
                      <tr key={r.user_id} className={rowClass || undefined}>
                        <td className="yk-stack-head">
                          <div className="at-employee">
                            <div className="at-avatar"><UserAvatar src={r.profile_picture} gender={r.gender} alt="" style={{ width: '100%', height: '100%' }} /></div>
                            <div>
                              <div className="at-name">{r.name}</div>
                              <div className="at-id">ID: {r.user_id}</div>
                            </div>
                          </div>
                        </td>

                        <td data-label="Check In" className="center">
                          {r.check_in_time ? (
                            <span className={`at-time${checkedIn ? ' in' : ''}`}>
                              <Icon path={icons.clock} size={12} />
                              {formatTime(r.check_in_time)}
                            </span>
                          ) : (
                            <span className="at-empty-cell">—</span>
                          )}
                        </td>

                        <td data-label="IP Address" className="center">
                          {r.ip_address ? (
                            <span className="at-ip">
                              <Icon path={icons.ip} size={12} />
                              {r.ip_address}
                            </span>
                          ) : (
                            <span className="at-empty-cell">—</span>
                          )}
                        </td>

                        <td data-label="Status" className="center">
                          <span
                            className="at-status"
                            style={{
                              background: meta.bg,
                              color: meta.text,
                              border: `1px solid ${meta.border}`,
                            }}
                          >
                            <span
                              className="at-status-dot"
                              style={{ background: meta.dot }}
                            />
                            {formatStatus(r.status)}
                          </span>
                        </td>

                        <td data-label="Remark" className="center">
                          {r.remark ? (
                            <span className="at-remark" title={r.remark}>
                              {r.remark}
                            </span>
                          ) : (
                            <span className="at-empty-cell">—</span>
                          )}
                        </td>

                        {role === 'ADMIN' && (
                          <td data-label="Action" className="center">
                            <ThemedSelect size="sm" aria-label="Attendance status"
                              className="at-select"
                              value={r.status}
                              onChange={(e) =>
                                handleStatusChange(r.id, e.target.value)
                              }
                              disabled={updatingId === r.id}
                            >
                              <option value="PRESENT">Present</option>
                              <option value="LATE">Late</option>
                              <option value="ABSENT">Absent</option>
                              <option value="HALF_DAY">Half Day</option>
                              <option value="ON_TOUR">On Tour</option>
                              <option value="WORKSHOP">Workshop</option>
                            </ThemedSelect>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Toast */}
        {toast && (
          <div className={`at-toast ${toast.type}`}>
            <Icon
              path={toast.type === 'success' ? icons.check : icons.x}
              size={16}
            />
            {toast.msg}
          </div>
        )}
      </div>
    </>
  );
};

export default Attendance;