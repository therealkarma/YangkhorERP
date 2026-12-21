import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { API_ORIGIN } from '../config';
import ThemeButton from './ThemeButton';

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
  check: <><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><path d="M22 4L12 14.01l-3-3" /></>,
  clock: <><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></>,
  x: <><circle cx="12" cy="12" r="10" /><path d="M15 9l-6 6" /><path d="M9 9l6 6" /></>,
  info: <><circle cx="12" cy="12" r="10" /><path d="M12 16v-4" /><path d="M12 8h.01" /></>,
  qr: <><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><path d="M14 14h3v3h-3z" /><path d="M21 14v3" /><path d="M21 21h-3" /><path d="M14 21h3" /></>,
  search: <><circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" /></>,
  calendar: <><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4" /><path d="M8 2v4" /><path d="M3 10h18" /></>,
  refresh: <><path d="M23 4v6h-6" /><path d="M1 20v-6h6" /><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10" /><path d="M1 14l4.64 4.36A9 9 0 0 0 20.49 15" /></>,
  alert: <><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></>,
  shield: <><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></>,
  inbox: <><path d="M22 12h-6l-2 3h-4l-2-3H2" /><path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" /></>,
  ip: <><rect x="2" y="3" width="20" height="14" rx="2" /><path d="M8 21h8" /><path d="M12 17v4" /></>,
  note: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /><path d="M16 13H8" /><path d="M16 17H8" /><path d="M10 9H8" /></>,
};

/* ------------------------------------------------------------------ */
/*  HELPERS                                                            */
/* ------------------------------------------------------------------ */
const getStatusMeta = (status) => {
  const s = (status || '').toUpperCase();
  if (s === 'PRESENT') return { bg: '#DCFCE7', text: '#166534', dot: '#22C55E', label: 'Present (On Time)' };
  if (s === 'LATE')    return { bg: '#FEF3C7', text: '#92400E', dot: '#F59E0B', label: 'Late' };
  if (s === 'ABSENT')  return { bg: '#FEE2E2', text: '#991B1B', dot: '#EF4444', label: 'Absent' };
  return { bg: '#F3F4F6', text: '#4B5563', dot: '#9CA3AF', label: s ? s.replace('_', ' ') : 'Not Checked In' };
};

/* ------------------------------------------------------------------ */
/*  MAIN COMPONENT                                                     */
/* ------------------------------------------------------------------ */
const MyAttendance = () => {
  const navigate = useNavigate();

  /* =========================
     STATE
  ========================= */

  const [qrData, setQrData] = useState(null);
  const [attendance, setAttendance] = useState(null);
  const [history, setHistory] = useState([]);

  const [loadingQR, setLoadingQR] = useState(false);
  const [loadingAttendance, setLoadingAttendance] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [currentTime, setCurrentTime] = useState(new Date());

  const [checkDate, setCheckDate] = useState(new Date().toISOString().split('T')[0]);
  const [individualStatus, setIndividualStatus] = useState(null);
  const [loadingIndividual, setLoadingIndividual] = useState(false);

  /* =========================
     AUTH
  ========================= */

  const token = localStorage.getItem('access_token');
  const username = localStorage.getItem('username') || 'User';
  const userId = localStorage.getItem('user_id');

  const authHeaders = {
    headers: { Authorization: `Bearer ${token}` },
  };

  /* =========================
     CURRENT TIME
  ========================= */

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  /* =========================
     FORMAT DATE & TIME
  ========================= */

  const formatDate = (date) => {
    if (!date) return '-';
    return new Date(date).toLocaleDateString('en-GB', {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
  };

  const formatTime = (time) => {
    if (!time) return '-';
    try {
      let dateObj;
      if (typeof time === 'string' && time.includes(':')) {
        const today = new Date().toISOString().split('T')[0];
        dateObj = new Date(`${today}T${time}`);
      } else {
        dateObj = new Date(time);
      }
      return dateObj.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    } catch {
      return time;
    }
  };

  /* =========================
     FETCH DATA FUNCTIONS
  ========================= */

  const fetchMyQR = useCallback(async () => {
    if (!token) return;
    setLoadingQR(true);
    try {
      const res = await axios.get(`${API_BASE_URL}/api/attendance/my-qr/`, authHeaders);
      setQrData(res.data);
    } catch (err) {
      console.error('QR Error:', err);
      if (err.response?.status === 401) {
        setError('Session expired. Please login again.');
      } else {
        setError(err.response?.data?.error || 'Unable to load QR code.');
      }
    } finally {
      setLoadingQR(false);
    }
  }, [token]);

  const fetchTodayAttendance = useCallback(async () => {
    if (!token) return;
    setLoadingAttendance(true);
    try {
      const res = await axios.get(`${API_BASE_URL}/api/attendance/my-today/`, authHeaders);
      setAttendance(res.data);
    } catch (err) {
      if (err.response?.status === 404) {
        setAttendance(null);
      } else if (err.response?.status === 401) {
        setError('Session expired. Please login again.');
      } else {
        console.error('Attendance Error:', err);
        setError("Failed to load today's attendance.");
      }
    } finally {
      setLoadingAttendance(false);
    }
  }, [token]);

  const fetchAttendanceHistory = useCallback(async () => {
    if (!token) return;
    setLoadingHistory(true);
    try {
      const res = await axios.get(`${API_BASE_URL}/api/attendance/my-history/`, authHeaders);
      setHistory(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('History Error:', err);
      if (err.response?.status === 401) {
        setError('Session expired. Please login again.');
      }
      setHistory([]);
    } finally {
      setLoadingHistory(false);
    }
  }, [token]);

  const fetchIndividualStatus = async (e) => {
    e.preventDefault();
    if (!token) return;

    setLoadingIndividual(true);
    setIndividualStatus(null);
    setError('');

    try {
      const res = await axios.get(`${API_BASE_URL}/api/attendance/status/`, {
        ...authHeaders,
        params: { date: checkDate },
      });
      setIndividualStatus(res.data);
    } catch (err) {
      console.log('Falling back to local history filter...');
      const record = history.find((h) => {
        const hDate = h.date ? h.date.split('T')[0] : h.attendance_date;
        return hDate === checkDate;
      });

      if (record) {
        setIndividualStatus(record);
      } else {
        setError(`No attendance record found for ${checkDate}.`);
      }
    } finally {
      setLoadingIndividual(false);
    }
  };

  /* =========================
     INITIAL LOAD
  ========================= */

  useEffect(() => {
    fetchMyQR();
    fetchTodayAttendance();
    fetchAttendanceHistory();
  }, [fetchMyQR, fetchTodayAttendance, fetchAttendanceHistory]);

  useEffect(() => {
    const interval = setInterval(() => {
      fetchTodayAttendance();
      fetchMyQR();
    }, 30000);
    return () => clearInterval(interval);
  }, [fetchTodayAttendance, fetchMyQR]);

  /* =========================
     HELPERS
  ========================= */

  const getStatusInfo = (data) => {
    if (!data) return { status: 'NOT_CHECKED_IN', color: '#999', text: 'Not Checked In' };

    const dbStatus = data.status ? data.status.toUpperCase() : '';

    if (dbStatus === 'PRESENT') {
      return { status: 'PRESENT', color: '#52c41a', text: 'Present (On Time)' };
    }
    if (dbStatus === 'LATE') {
      return { status: 'LATE', color: '#ff4d4f', text: 'Late' };
    }
    if (dbStatus === 'ABSENT') {
      return { status: 'ABSENT', color: '#999', text: 'Absent' };
    }

    return { status: dbStatus, color: '#999', text: dbStatus.replace('_', ' ') };
  };

  const getCheckInColor = (timeStr) => {
    if (!timeStr) return '#999';
    try {
      const [hours, minutes] = timeStr.split(':').map(Number);
      if (hours < 9 || (hours === 9 && minutes <= 30)) return '#52c41a';
      return '#ff4d4f';
    } catch {
      return '#999';
    }
  };

  const getCheckInTime = (data) => data?.check_in_time || null;

  /* =========================
     EARLY RETURN — NO TOKEN
  ========================= */

  if (!token) {
    return (
      <div className="ma-state">
        <div className="ma-state-icon">
          <Icon path={icons.shield} size={30} />
        </div>
        <h2 style={{ margin: 0, color: '#0F2B48', fontFamily: 'Georgia, serif', fontSize: 22 }}>
          Please Login
        </h2>
        <p style={{ fontSize: 13 }}>You need to login before accessing your attendance.</p>
        <ThemeButton variant="primary" size="md" icon={<Icon path={icons.check} size={15} />} className="ma-btn ma-btn-gold" onClick={() => navigate('/login')} text="Go to Login" />
      </div>
    );
  }

  const todayInfo = getStatusInfo(attendance);
  const checkInColor = getCheckInColor(getCheckInTime(attendance));
  const checkInTime = getCheckInTime(attendance);
  const todayMeta = getStatusMeta(todayInfo.status);

  const handleRefresh = () => {
    fetchMyQR();
    fetchTodayAttendance();
    fetchAttendanceHistory();
    setSuccess('Refreshed!');
    setTimeout(() => setSuccess(''), 2000);
  };

  /* =========================
     RENDER
  ========================= */

  return (
    <>
      <style>{`
        .ma-root {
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
        .ma-root * { box-sizing: border-box; }

        /* HEADER */
        .ma-header {
          display: flex; justify-content: space-between; align-items: flex-start;
          gap: 20px; margin-bottom: 22px; flex-wrap: wrap;
        }
        .ma-eyebrow {
          color: var(--gold); font-size: 10px; font-weight: 700;
          letter-spacing: 1.6px; margin-bottom: 7px;
        }
        .ma-title {
          margin: 0; color: var(--navy);
          font-family: Georgia, "Times New Roman", serif;
          font-size: 30px; line-height: 1.15; font-weight: 700;
        }
        .ma-subtitle { margin: 8px 0 0; color: var(--muted); font-size: 13px; }
        .ma-subtitle strong { color: var(--navy); font-weight: 700; }
        .ma-rule { width: 72px; height: 2px; margin-top: 16px; position: relative; border-radius: 2px; background: linear-gradient(90deg, #38b6e8, rgba(42, 154, 203, 0)); }
        .ma-rule::after { content: ""; position: absolute; left: -3px; top: -3px; width: 8px; height: 8px; background: #38b6e8; transform: rotate(45deg); box-shadow: 0 0 8px rgba(56, 182, 232, .7); }

        .ma-clock {
          text-align: right; flex-shrink: 0;
        }
        .ma-clock-date {
          color: var(--muted); font-size: 12.5px;
          display: inline-flex; align-items: center; gap: 6px;
        }
        .ma-clock-time {
          margin-top: 4px;
          color: var(--navy);
          font-family: Georgia, serif; font-size: 26px; font-weight: 700;
          letter-spacing: .5px;
          font-variant-numeric: tabular-nums;
        }
        .ma-clock-time small {
          font-size: 13px; color: var(--muted); font-weight: 500;
          margin-left: 6px; letter-spacing: .3px;
        }

        /* BUTTONS */
        .ma-btn {
          display: inline-flex; align-items: center; gap: 8px;
          height: 42px; padding: 0 18px;
          border: none; border-radius: 10px;
          font-size: 13px; font-weight: 600; cursor: pointer;
          transition: transform .18s ease, box-shadow .18s ease, background .18s ease;
          font-family: inherit; white-space: nowrap;
        }
        .ma-btn:disabled { opacity: .6; cursor: not-allowed; }
        .ma-btn-gold {
          background: var(--gold); color: #fff;
          box-shadow: 0 6px 16px rgba(201, 154, 50, .3);
        }
        .ma-btn-gold:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 10px 22px rgba(201, 154, 50, .42);
        }
        .ma-btn-navy {
          background: var(--navy); color: #fff;
          box-shadow: 0 6px 16px rgba(15, 43, 72, .22);
        }
        .ma-btn-navy:hover:not(:disabled) {
          background: var(--navy-2);
          transform: translateY(-2px);
        }
        .ma-btn-soft {
          background: #fff; color: var(--navy);
          border: 1.5px solid var(--line);
        }
        .ma-btn-soft:hover:not(:disabled) {
          background: var(--gold-soft);
          border-color: var(--gold);
          color: #8A6A1E;
        }

        /* ALERTS */
        .ma-alert {
          display: flex; align-items: flex-start; gap: 10px;
          padding: 12px 16px; border-radius: 11px;
          font-size: 13px; font-weight: 500;
          margin-bottom: 16px;
          animation: ma-fadein .3s ease both;
          line-height: 1.5;
        }
        .ma-alert.error {
          background: #FEF2F2; color: #991B1B;
          border: 1px solid #FECACA;
        }
        .ma-alert.success {
          background: #F0FDF4; color: #166534;
          border: 1px solid #BBF7D0;
        }
        .ma-alert-icon { flex: 0 0 auto; margin-top: 1px; }

        @keyframes ma-fadein {
          from { opacity: 0; transform: translateY(6px); }
          to   { opacity: 1; transform: translateY(0); }
        }

        /* STAT CARDS */
        .ma-stats {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
          gap: 16px; margin-bottom: 20px;
        }
        .ma-stat {
          position: relative; overflow: hidden;
          padding: 22px 20px;
          background: #fff; border: 1px solid var(--line);
          border-radius: 14px;
          box-shadow: 0 3px 12px rgba(20, 43, 62, .04);
          transition: transform .25s ease, box-shadow .25s ease;
          text-align: center;
          animation: ma-fadein .5s ease both;
        }
        .ma-stat::before {
          content: ""; position: absolute;
          top: 0; left: 0; right: 0; height: 4px;
          background: var(--accent, var(--gold));
        }
        .ma-stat:hover {
          transform: translateY(-4px);
          box-shadow: 0 16px 34px rgba(20, 43, 62, .1);
        }
        .ma-stat-icon {
          width: 56px; height: 56px;
          margin: 0 auto 14px;
          border-radius: 14px;
          display: flex; align-items: center; justify-content: center;
          color: #fff;
          background: var(--accent, var(--gold));
          box-shadow: 0 6px 18px rgba(0,0,0,.14);
        }
        .ma-stat-label {
          color: var(--muted); font-size: 10.5px; font-weight: 700;
          letter-spacing: .8px; text-transform: uppercase;
          margin-bottom: 8px;
        }
        .ma-stat-value {
          color: var(--navy);
          font-family: Georgia, serif; font-size: 24px; font-weight: 700;
          line-height: 1.1;
          font-variant-numeric: tabular-nums;
        }
        .ma-stat-value.time { font-size: 22px; letter-spacing: .5px; }
        .ma-stat-hint {
          margin-top: 6px; font-size: 11.5px; font-weight: 600;
        }

        .ma-status-pill {
          display: inline-flex; align-items: center; gap: 6px;
          padding: 6px 14px; border-radius: 999px;
          font-size: 11.5px; font-weight: 700;
          margin-top: 6px;
        }
        .ma-status-dot { width: 6px; height: 6px; border-radius: 50%; }

        /* CARD */
        .ma-card {
          background: #fff; border: 1px solid var(--line);
          border-radius: 14px;
          box-shadow: 0 4px 18px rgba(20, 43, 62, .05);
          overflow: hidden; margin-bottom: 20px;
          animation: ma-fadein .55s ease both;
        }
        .ma-card-head {
          padding: 18px 24px;
          background: linear-gradient(135deg, #0A2542 0%, #153E66 100%);
          color: #fff;
          display: flex; align-items: center; justify-content: space-between;
          gap: 12px; flex-wrap: wrap;
          position: relative; overflow: hidden;
        }
        .ma-card-head::before {
          content: ""; position: absolute;
          right: -60px; top: -60px; width: 220px; height: 220px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(201,154,50,.28), transparent 65%);
          pointer-events: none;
        }
        .ma-card-title {
          position: relative; z-index: 1;
          display: flex; align-items: center; gap: 10px;
          margin: 0; font-family: Georgia, serif; font-size: 17px; font-weight: 700;
        }
        .ma-card-title-icon {
          width: 36px; height: 36px; border-radius: 10px;
          background: rgba(201, 154, 50, .22);
          border: 1px solid rgba(201, 154, 50, .4);
          color: #F2D48A;
          display: flex; align-items: center; justify-content: center;
        }
        .ma-card-body { padding: 24px; }

        /* QR SECTION */
        .ma-qr-wrap {
          display: flex; flex-direction: column; align-items: center;
          padding: 24px 20px 28px;
        }
        .ma-qr-box {
          position: relative;
          padding: 20px;
          border: 2px dashed var(--gold);
          border-radius: 16px;
          background: #FFFDF7;
          box-shadow: 0 10px 26px rgba(201, 154, 50, .12);
        }
        .ma-qr-box::before,
        .ma-qr-box::after {
          content: ""; position: absolute;
          width: 20px; height: 20px;
          border: 2px solid var(--gold);
        }
        .ma-qr-box::before {
          top: 10px; left: 10px;
          border-right: none; border-bottom: none;
          border-top-left-radius: 6px;
        }
        .ma-qr-box::after {
          bottom: 10px; right: 10px;
          border-left: none; border-top: none;
          border-bottom-right-radius: 6px;
        }
        .ma-qr-img {
          width: 260px; max-width: 100%; height: auto;
          display: block;
          border-radius: 8px;
          background: #fff;
        }
        .ma-qr-caption {
          margin-top: 16px;
          display: inline-flex; align-items: center; gap: 8px;
          padding: 6px 14px; border-radius: 999px;
          background: var(--gold-soft); color: #8A6A1E;
          font-size: 12px; font-weight: 700;
          letter-spacing: .4px;
        }
        .ma-qr-hint {
          color: var(--muted); font-size: 12.5px;
          margin: 0 0 20px; text-align: center;
        }

        .ma-loading {
          padding: 46px 20px; text-align: center;
          color: var(--muted); font-size: 13px;
          display: flex; flex-direction: column; align-items: center; gap: 12px;
        }
        .ma-spinner {
          width: 34px; height: 34px; border-radius: 50%;
          border: 3px solid var(--line); border-top-color: var(--gold);
          animation: ma-spin .8s linear infinite;
        }
        @keyframes ma-spin { to { transform: rotate(360deg); } }

        /* INDIVIDUAL STATUS CHECKER */
        .ma-checker-form {
          display: flex; gap: 12px; align-items: flex-end;
          margin-bottom: 20px; flex-wrap: wrap;
        }
        .ma-field {
          flex: 1; min-width: 200px;
          display: flex; flex-direction: column; gap: 6px;
        }
        .ma-label {
          color: #4B5563; font-size: 11.5px; font-weight: 700;
          text-transform: uppercase; letter-spacing: .5px;
        }
        .ma-input {
          width: 100%; height: 44px;
          padding: 0 14px;
          border: 1.5px solid var(--line); border-radius: 10px;
          outline: none; color: var(--ink); background: #fff;
          font-size: 13.5px; font-family: inherit;
          transition: border-color .18s ease, box-shadow .18s ease;
        }
        .ma-input:focus {
          border-color: var(--gold);
          box-shadow: 0 0 0 3px rgba(201, 154, 50, .14);
        }

        .ma-result {
          padding: 20px;
          border-radius: 12px;
          background: #FAFBFC;
          border: 1px solid var(--line);
          animation: ma-fadein .3s ease both;
        }
        .ma-result-head {
          display: flex; justify-content: space-between; align-items: center;
          gap: 14px; flex-wrap: wrap; margin-bottom: 16px;
          padding-bottom: 14px; border-bottom: 1px solid var(--line);
        }
        .ma-result-title {
          margin: 0; color: var(--navy);
          font-family: Georgia, serif; font-size: 16px; font-weight: 700;
        }
        .ma-result-badge {
          display: inline-flex; align-items: center; gap: 6px;
          padding: 6px 13px; border-radius: 999px;
          font-size: 11.5px; font-weight: 700;
        }
        .ma-result-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
          gap: 12px;
        }
        .ma-result-item {
          padding: 12px 14px;
          border-radius: 10px;
          background: #fff; border: 1px solid var(--line);
        }
        .ma-result-item.span-2 { grid-column: span 2; }
        @media (max-width: 620px) {
          .ma-result-item.span-2 { grid-column: auto; }
        }
        .ma-result-label {
          display: flex; align-items: center; gap: 6px;
          color: var(--muted); font-size: 10.5px; font-weight: 700;
          text-transform: uppercase; letter-spacing: .5px;
          margin-bottom: 6px;
        }
        .ma-result-value {
          color: var(--navy); font-size: 13.5px; font-weight: 700;
          word-break: break-word;
        }
        .ma-result-value.muted {
          color: #9CA3AF; font-style: italic; font-weight: 500;
        }

        /* HISTORY TABLE */
        .ma-table-wrap { overflow-x: auto; }
        .ma-table { width: 100%; min-width: 780px; border-collapse: collapse; }
        .ma-table thead th {
          padding: 13px 16px;
          background: #F9FAFB;
          color: var(--muted);
          font-size: 10.5px; font-weight: 700;
          text-align: left; text-transform: uppercase; letter-spacing: .6px;
          border-bottom: 1px solid var(--line);
          white-space: nowrap;
        }
        .ma-table tbody td {
          padding: 14px 16px;
          border-bottom: 1px solid #F1F3F6;
          vertical-align: middle; font-size: 12.5px;
          color: #4B5563;
        }
        .ma-table tbody tr { transition: background .15s ease; }
        .ma-table tbody tr:hover { background: #FBFCFE; }
        .ma-table tbody tr:last-child td { border-bottom: none; }

        .ma-cell-date {
          color: var(--navy); font-weight: 600; font-size: 12.5px;
        }
        .ma-cell-time {
          font-family: "SF Mono", Menlo, Consolas, monospace;
          font-weight: 700; font-size: 12.5px;
        }
        .ma-cell-ip {
          font-family: "SF Mono", Menlo, Consolas, monospace;
          font-size: 11.5px; color: #6B7280;
        }
        .ma-cell-muted { color: #D1D5DB; font-style: italic; font-size: 12px; }
        .ma-cell-remark {
          color: #4B5563; font-size: 12.5px;
          max-width: 260px;
          display: inline-block;
          overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
        }

        .ma-badge {
          display: inline-flex; align-items: center; gap: 6px;
          padding: 4px 11px; border-radius: 999px;
          font-size: 11px; font-weight: 700;
          white-space: nowrap;
        }
        .ma-badge-dot { width: 6px; height: 6px; border-radius: 50%; }

        .ma-empty {
          padding: 56px 20px; text-align: center; color: var(--muted);
          font-size: 13px;
          display: flex; flex-direction: column; align-items: center; gap: 12px;
        }
        .ma-empty-icon {
          width: 60px; height: 60px; border-radius: 50%;
          background: var(--gold-soft); color: var(--gold);
          display: flex; align-items: center; justify-content: center;
        }

        /* AUTH STATE */
        .ma-state {
          display: flex; flex-direction: column;
          align-items: center; justify-content: center;
          gap: 12px;
          padding: 90px 20px;
          color: var(--muted); font-size: 13px;
        }
        .ma-state-icon {
          width: 68px; height: 68px; border-radius: 50%;
          background: var(--gold-soft); color: var(--gold);
          display: flex; align-items: center; justify-content: center;
          margin-bottom: 6px;
        }

        /* RESPONSIVE */
        @media (max-width: 760px) {
          .ma-header { flex-direction: column; align-items: stretch; }
          .ma-clock { text-align: left; }
          .ma-stat { padding: 18px 16px; }
          .ma-card-body { padding: 18px; }
          .ma-checker-form { flex-direction: column; align-items: stretch; }
          .ma-qr-img { width: 220px; }
        }

        @media (prefers-reduced-motion: reduce) {
          .ma-stat, .ma-card, .ma-alert, .ma-spinner, .ma-result {
            animation: none !important;
          }
          .ma-stat:hover, .ma-btn:hover { transform: none; }
        }
      `}</style>

      <div className="ma-root">
        {/* ============ HEADER ============ */}
        <div className="ma-header">
          <div>
            <div className="ma-eyebrow">YANG KHOR HUMAN RESOURCE OFFICE</div>
            <h1 className="ma-title">My Attendance</h1>
            <p className="ma-subtitle">
              Welcome back, <strong>{username}</strong>. Track your daily check-in and history.
            </p>
            <div className="ma-rule" />
          </div>
          <div className="ma-clock">
            <div className="ma-clock-date">
              <Icon path={icons.calendar} size={13} />
              {formatDate(currentTime)}
            </div>
            <div className="ma-clock-time">
              {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </div>
            <ThemeButton variant="ghost" size="sm" icon={<Icon path={icons.refresh} size={14} />}
              className="ma-btn ma-btn-soft"
              style={{ marginTop: 10, height: 36, padding: '0 14px', fontSize: 12.5 }}
              onClick={handleRefresh} text="Refresh" />
          </div>
        </div>

        {/* ============ ALERTS ============ */}
        {error && (
          <div className="ma-alert error">
            <span className="ma-alert-icon"><Icon path={icons.alert} size={16} /></span>
            <span style={{ flex: 1 }}>{error}</span>
          </div>
        )}
        {success && (
          <div className="ma-alert success">
            <span className="ma-alert-icon"><Icon path={icons.check} size={16} /></span>
            {success}
          </div>
        )}

        {/* ============ TOP STAT CARDS ============ */}
        <div className="ma-stats">
          {/* Today's Status */}
          <div className="ma-stat" style={{ '--accent': todayMeta.dot }}>
            <div className="ma-stat-icon" style={{ background: todayMeta.dot }}>
              <Icon path={todayInfo.status === 'PRESENT' ? icons.check : todayInfo.status === 'LATE' ? icons.clock : icons.x} size={24} />
            </div>
            <div className="ma-stat-label">Today's Status</div>
            {loadingAttendance ? (
              <div className="ma-stat-value" style={{ fontSize: 14, color: '#9CA3AF', fontFamily: 'inherit' }}>
                Loading…
              </div>
            ) : (
              <div
                className="ma-status-pill"
                style={{ background: todayMeta.bg, color: todayMeta.text }}
              >
                <span className="ma-status-dot" style={{ background: todayMeta.dot }} />
                {todayInfo.text}
              </div>
            )}
          </div>

          {/* Check-In Time */}
          <div className="ma-stat" style={{ '--accent': checkInColor === '#52c41a' ? '#22C55E' : checkInColor === '#ff4d4f' ? '#EF4444' : '#9CA3AF' }}>
            <div
              className="ma-stat-icon"
              style={{ background: checkInColor === '#52c41a' ? '#22C55E' : checkInColor === '#ff4d4f' ? '#EF4444' : '#9CA3AF' }}
            >
              <Icon path={icons.clock} size={24} />
            </div>
            <div className="ma-stat-label">Check-In Time</div>
            <div
              className="ma-stat-value time"
              style={{
                color: checkInTime
                  ? checkInColor === '#52c41a' ? '#16A34A' : '#DC2626'
                  : '#9CA3AF',
              }}
            >
              {checkInTime ? formatTime(checkInTime) : '--:--:--'}
            </div>
            {checkInTime && (
              <div
                className="ma-stat-hint"
                style={{ color: checkInColor === '#52c41a' ? '#16A34A' : '#DC2626' }}
              >
                {checkInColor === '#52c41a' ? '✓ On Time' : '⚠ Late'}
              </div>
            )}
          </div>

          {/* Check-Out Info */}
          <div className="ma-stat" style={{ '--accent': '#9CA3AF', opacity: 0.85 }}>
            <div className="ma-stat-icon" style={{ background: '#9CA3AF' }}>
              <Icon path={icons.info} size={24} />
            </div>
            <div className="ma-stat-label">Check-Out</div>
            <div className="ma-stat-value" style={{ fontSize: 16, fontFamily: 'inherit', color: '#6B7280' }}>
              Not Required
            </div>
            <div className="ma-stat-hint" style={{ color: '#9CA3AF', fontWeight: 500 }}>
              Single scan system
            </div>
          </div>
        </div>

        {/* ============ QR SECTION ============ */}
        <div className="ma-card">
          <div className="ma-card-head">
            <h2 className="ma-card-title">
              <span className="ma-card-title-icon">
                <Icon path={icons.qr} size={18} />
              </span>
              Daily Attendance QR
            </h2>
          </div>
          <div className="ma-card-body">
            <div className="ma-qr-wrap">
              <p className="ma-qr-hint">
                Scan this QR code to check in — once per day
              </p>
              {loadingQR ? (
                <div className="ma-loading">
                  <div className="ma-spinner" />
                  Loading QR code…
                </div>
              ) : qrData?.qr_code ? (
                <>
                  <div className="ma-qr-box">
                    <img src={qrData.qr_code} alt="Attendance QR" className="ma-qr-img" />
                  </div>
                  <div className="ma-qr-caption">
                    <Icon path={icons.check} size={13} />
                    Scan to Check-In
                  </div>
                </>
              ) : (
                <div className="ma-empty">
                  <div className="ma-empty-icon">
                    <Icon path={icons.qr} size={26} />
                  </div>
                  <div style={{ fontWeight: 600, color: '#374151' }}>No QR code available</div>
                  <div style={{ fontSize: 12 }}>Please try refreshing or contact HR.</div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ============ INDIVIDUAL STATUS CHECKER ============ */}
        <div className="ma-card">
          <div className="ma-card-head">
            <h2 className="ma-card-title">
              <span className="ma-card-title-icon">
                <Icon path={icons.search} size={18} />
              </span>
              Check Individual Status
            </h2>
          </div>
          <div className="ma-card-body">
            <div className="ma-checker-form">
              <div className="ma-field">
                <label className="ma-label">Select Date</label>
                <input
                  type="date"
                  className="ma-input"
                  value={checkDate}
                  onChange={(e) => setCheckDate(e.target.value)}
                />
              </div>
              <ThemeButton variant="primary" size="md" icon={<Icon path={icons.search} size={15} />}
                className="ma-btn ma-btn-gold"
                onClick={fetchIndividualStatus}
                disabled={loadingIndividual}>
                {loadingIndividual ? 'Checking…' : 'Check Status'}
              </ThemeButton>
            </div>

            {individualStatus && (
              <div className="ma-result">
                <div className="ma-result-head">
                  <h4 className="ma-result-title">
                    Status for{' '}
                    {formatDate(
                      individualStatus.date ||
                        individualStatus.attendance_date ||
                        checkDate
                    )}
                  </h4>
                  <span
                    className="ma-result-badge"
                    style={{
                      background: getStatusInfo(individualStatus).color === '#52c41a' ? '#DCFCE7' :
                                  getStatusInfo(individualStatus).color === '#ff4d4f' ? '#FEE2E2' : '#F3F4F6',
                      color: getStatusInfo(individualStatus).color === '#52c41a' ? '#166534' :
                             getStatusInfo(individualStatus).color === '#ff4d4f' ? '#991B1B' : '#4B5563',
                    }}
                  >
                    <span
                      className="ma-status-dot"
                      style={{ background: getStatusInfo(individualStatus).color }}
                    />
                    {getStatusInfo(individualStatus).text}
                  </span>
                </div>

                <div className="ma-result-grid">
                  <div className="ma-result-item">
                    <div className="ma-result-label">
                      <Icon path={icons.clock} size={11} />
                      Check-In
                    </div>
                    <div
                      className="ma-result-value"
                      style={{
                        color: getCheckInTime(individualStatus)
                          ? getCheckInColor(individualStatus.check_in_time) === '#52c41a'
                            ? '#16A34A'
                            : '#DC2626'
                          : '#9CA3AF',
                        fontFamily: 'SF Mono, Menlo, Consolas, monospace',
                      }}
                    >
                      {getCheckInTime(individualStatus)
                        ? formatTime(getCheckInTime(individualStatus))
                        : '—'}
                    </div>
                  </div>

                  <div className="ma-result-item">
                    <div className="ma-result-label">
                      <Icon path={icons.ip} size={11} />
                      IP Address
                    </div>
                    <div
                      className="ma-result-value"
                      style={{
                        fontFamily: 'SF Mono, Menlo, Consolas, monospace',
                        fontSize: 12,
                        fontWeight: 500,
                      }}
                    >
                      {individualStatus.ip_address || '—'}
                    </div>
                  </div>

                  <div className="ma-result-item span-2">
                    <div className="ma-result-label">
                      <Icon path={icons.note} size={11} />
                      Remark / Comment
                    </div>
                    <div
                      className={`ma-result-value ${!individualStatus.remark ? 'muted' : ''}`}
                    >
                      {individualStatus.remark || 'No comment provided'}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ============ HISTORY TABLE ============ */}
        <div className="ma-card">
          <div className="ma-card-head">
            <h2 className="ma-card-title">
              <span className="ma-card-title-icon">
                <Icon path={icons.calendar} size={18} />
              </span>
              Attendance History
            </h2>
            <ThemeButton variant="ghost" size="sm" icon={<Icon path={icons.refresh} size={14} />}
              className="ma-btn ma-btn-soft"
              style={{ height: 36, padding: '0 14px', fontSize: 12.5, background: 'rgba(255,255,255,.1)', color: '#fff', borderColor: 'rgba(255,255,255,.25)' }}
              onClick={fetchAttendanceHistory} text="Refresh" />
          </div>

          <div className="ma-card-body" style={{ padding: 0 }}>
            {loadingHistory ? (
              <div className="ma-loading">
                <div className="ma-spinner" />
                Loading history…
              </div>
            ) : history.length === 0 ? (
              <div className="ma-empty">
                <div className="ma-empty-icon">
                  <Icon path={icons.inbox} size={26} />
                </div>
                <div style={{ fontWeight: 600, color: '#374151' }}>No records found</div>
                <div style={{ fontSize: 12 }}>
                  Your attendance history will appear here once you check in.
                </div>
              </div>
            ) : (
              <div className="ma-table-wrap">
                <table className="ma-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Check-In</th>
                      <th>Status</th>
                      <th>IP Address</th>
                      <th>Remark</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((item, index) => {
                      const info = getStatusInfo(item);
                      const timeColor = getCheckInColor(item.check_in_time);
                      const meta = getStatusMeta(info.status);
                      return (
                        <tr key={item.id || index}>
                          <td>
                            <span className="ma-cell-date">
                              {item.date
                                ? formatDate(item.date)
                                : item.attendance_date
                                ? formatDate(item.attendance_date)
                                : '—'}
                            </span>
                          </td>

                          <td>
                            {getCheckInTime(item) ? (
                              <span
                                className="ma-cell-time"
                                style={{ color: timeColor === '#52c41a' ? '#16A34A' : '#DC2626' }}
                              >
                                {formatTime(getCheckInTime(item))}
                              </span>
                            ) : (
                              <span className="ma-cell-muted">—</span>
                            )}
                          </td>

                          <td>
                            <span
                              className="ma-badge"
                              style={{ background: meta.bg, color: meta.text }}
                            >
                              <span
                                className="ma-badge-dot"
                                style={{ background: meta.dot }}
                              />
                              {info.text}
                            </span>
                          </td>

                          <td>
                            {item.ip_address ? (
                              <span className="ma-cell-ip">{item.ip_address}</span>
                            ) : (
                              <span className="ma-cell-muted">—</span>
                            )}
                          </td>

                          <td>
                            {item.remark ? (
                              <span className="ma-cell-remark" title={item.remark}>
                                {item.remark}
                              </span>
                            ) : (
                              <span className="ma-cell-muted">—</span>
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
        </div>
      </div>
    </>
  );
};

export default MyAttendance;