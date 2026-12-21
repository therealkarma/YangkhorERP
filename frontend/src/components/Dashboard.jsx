// src/components/Dashboard.jsx
import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  LineElement,
  PointElement,
} from 'chart.js';
import { Doughnut, Bar } from 'react-chartjs-2';
import '@fontsource/orbitron/latin-700.css';
import { API_ORIGIN } from '../config';

ChartJS.register(
  ArcElement,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  LineElement,
  PointElement
);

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
  calendar: <><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4" /><path d="M8 2v4" /><path d="M3 10h18" /></>,
  x: <><circle cx="12" cy="12" r="10" /><path d="M15 9l-6 6" /><path d="M9 9l6 6" /></>,
  folder: <><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" /></>,
  clipboard: <><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" /><rect x="8" y="2" width="8" height="4" rx="1" /><path d="M9 12h6" /><path d="M9 16h6" /></>,
  alert: <><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></>,
  trending: <><polyline points="23 6 13.5 15.5 8.5 10.5 1 18" /><polyline points="17 6 23 6 23 12" /></>,
  clock: <><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></>,
  activity: <><polyline points="22 12 18 12 15 21 9 3 6 12 2 12" /></>,
  award: <><circle cx="12" cy="8" r="6" /><path d="M15.477 12.89L17 22l-5-3-5 3 1.523-9.11" /></>,
};

/* ------------------------------------------------------------------ */
/*  HELPERS                                                            */
/* ------------------------------------------------------------------ */
// Sci-fi palette, tuned for the light theme
const palette = [
  '#06B6D4', // cyan
  '#10B981', // emerald
  '#8B5CF6', // violet
  '#EC4899', // pink
  '#3B82F6', // blue
  '#14B8A6', // teal
  '#F97316', // orange
  '#F43F5E', // rose
];
const withAlpha = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};
const MONO = '"SF Mono", "Fira Code", Menlo, Consolas, monospace';
const tooltipStyle = {
  backgroundColor: 'rgba(11, 34, 54, .95)',
  borderColor: 'rgba(56, 232, 255, .45)',
  borderWidth: 1,
  titleColor: '#8FF3FF',
  bodyColor: '#E6F8FF',
  padding: 12,
  cornerRadius: 6,
  titleFont: { size: 12, weight: '700', family: MONO },
  bodyFont: { size: 12 },
};

const formatPercent = (num, total) => {
  if (!total) return 0;
  return Math.round((num / total) * 100);
};

/* ------------------------------------------------------------------ */
/*  STYLES — sci-fi theme (dark glass, cyan accents, Orbitron)         */
/* ------------------------------------------------------------------ */
const DB_CSS = `
  .db-root {
    --cyan: #0891B2;
    --cyan-bright: #06B6D4;
    --green: #059669;
    --violet: #7C3AED;
    --red: #E11D48;
    --text: #0B2236;
    --muted: #5B7083;
    --line: rgba(6, 182, 212, .2);
    --glass: linear-gradient(160deg, rgba(255, 255, 255, .96), rgba(244, 251, 255, .9));
    --mono: "SF Mono", "Fira Code", Menlo, Consolas, monospace;
    --display: "Orbitron", "Segoe UI", sans-serif;
    --num: "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    font-family: "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    color: var(--text);
    padding: 4px 4px 60px;
  }
  .db-root * { box-sizing: border-box; }

  /* HEADER */
  .db-header { margin-bottom: 26px; }
  .db-eyebrow {
    display: inline-flex; align-items: center; gap: 8px;
    color: var(--cyan); font-family: var(--mono); font-size: 10px; font-weight: 600;
    letter-spacing: 2.4px; margin-bottom: 10px;
  }
  .db-eyebrow::before { content: ""; width: 6px; height: 6px; border-radius: 50%; background: #10B981; box-shadow: 0 0 6px rgba(16,185,129,.8); }
  .db-title {
    margin: 0; color: var(--text); font-family: var(--display);
    font-size: 26px; line-height: 1.2; font-weight: 700; letter-spacing: 1px;
    text-shadow: 0 0 18px rgba(6,182,212,.18);
  }
  .db-subtitle { margin: 10px 0 0; color: var(--muted); font-size: 13px; }
  .db-rule { width: 72px; height: 2px; margin-top: 16px; position: relative; border-radius: 2px; background: linear-gradient(90deg, #38b6e8, rgba(42, 154, 203, 0)); }
  .db-rule::after { content: ""; position: absolute; left: -3px; top: -3px; width: 8px; height: 8px; background: #38b6e8; transform: rotate(45deg); box-shadow: 0 0 8px rgba(56, 182, 232, .7); }

  /* STATE (loading / error) */
  .db-state {
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    gap: 12px; padding: 80px 20px; color: var(--muted); font-size: 13px;
  }
  .db-state-icon {
    width: 64px; height: 64px; border-radius: 50%;
    background: rgba(225,29,72,.08); color: var(--red); border: 1px solid rgba(225,29,72,.3);
    display: flex; align-items: center; justify-content: center;
  }
  .db-spinner {
    width: 38px; height: 38px; border-radius: 50%;
    border: 2px solid rgba(6,182,212,.18); border-top-color: var(--cyan-bright);
    animation: db-spin .8s linear infinite;
  }
  @keyframes db-spin { to { transform: rotate(360deg); } }

  /* GLASS PANEL (shared by stat cards + cards) */
  .db-stat, .db-card {
    position: relative;
    background: var(--glass);
    border: 1px solid var(--line);
    box-shadow: 0 10px 28px rgba(10, 60, 90, .07), inset 0 1px 0 rgba(255,255,255,.9);
    -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px);
  }

  /* STAT CARDS */
  .db-stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 22px; }
  .db-stat {
    overflow: hidden; padding: 20px; border-radius: 12px;
    transition: transform .25s ease, box-shadow .25s ease, border-color .25s ease;
    animation: db-fadein .5s ease both;
  }
  .db-stat::before {
    content: ""; position: absolute; top: 0; left: 12%; right: 12%; height: 2px;
    background: linear-gradient(90deg, transparent, var(--accent), transparent);
  }
  .db-stat::after {
    content: ""; position: absolute; right: -40px; bottom: -40px; width: 120px; height: 120px; border-radius: 50%;
    background: radial-gradient(circle, color-mix(in srgb, var(--accent) 12%, transparent), transparent 70%);
    pointer-events: none;
  }
  .db-stat:hover {
    transform: translateY(-4px);
    border-color: color-mix(in srgb, var(--accent) 45%, transparent);
    box-shadow: 0 14px 30px color-mix(in srgb, var(--accent) 16%, transparent);
  }
  .db-stat-inner { position: relative; z-index: 1; display: flex; align-items: center; gap: 14px; }
  .db-stat-icon {
    width: 50px; height: 50px; min-width: 50px; border-radius: 12px;
    display: flex; align-items: center; justify-content: center;
    color: var(--accent);
    background: color-mix(in srgb, var(--accent) 10%, #fff);
    border: 1px solid color-mix(in srgb, var(--accent) 35%, transparent);
    box-shadow: 0 6px 16px color-mix(in srgb, var(--accent) 18%, transparent);
  }
  .db-stat-label { color: var(--muted); font-family: var(--mono); font-size: 9.5px; font-weight: 600; letter-spacing: 1.6px; }
  .db-stat-value {
    margin-top: 6px; color: var(--text); font-family: var(--num); font-variant-numeric: tabular-nums;
    font-size: 30px; font-weight: 700; line-height: 1;
  }
  .db-stat-sub { margin-top: 7px; color: var(--muted); font-size: 11.5px; }

  @keyframes db-fadein { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }

  /* CHART / CARD */
  .db-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; margin-bottom: 20px; }
  .db-card { border-radius: 12px; overflow: hidden; animation: db-fadein .55s ease both; }
  .db-card::before {
    content: ""; position: absolute; top: 0; left: 10%; right: 10%; height: 1px;
    background: linear-gradient(90deg, transparent, var(--cyan-bright), transparent); opacity: .7;
  }
  .db-card-head {
    padding: 16px 22px; border-bottom: 1px solid var(--line);
    background: linear-gradient(90deg, rgba(6,182,212,.07), transparent 70%);
    display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;
  }
  .db-card-title {
    margin: 0; color: var(--text); font-family: var(--display); font-size: 13.5px; font-weight: 700; letter-spacing: 1px;
    display: flex; align-items: center; gap: 10px;
  }
  .db-card-title-icon {
    width: 32px; height: 32px; border-radius: 8px; flex: 0 0 auto;
    background: rgba(6,182,212,.1); color: var(--cyan); border: 1px solid rgba(6,182,212,.3);
    display: flex; align-items: center; justify-content: center;
  }
  .db-card-body {
    padding: 20px 22px;
    background-image: linear-gradient(rgba(6,182,212,.04) 1px, transparent 1px), linear-gradient(90deg, rgba(6,182,212,.04) 1px, transparent 1px);
    background-size: 22px 22px;
  }
  .db-chart-wrap { position: relative; height: 280px; }
  .db-chart-wrap.doughnut { height: 300px; }
  .db-chart-empty {
    height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px;
    color: var(--cyan-bright); text-align: center;
  }
  .db-chart-empty div { color: var(--text); font-family: var(--mono); font-size: 12px; letter-spacing: 1.2px; }
  .db-chart-empty span { color: var(--muted); font-size: 11.5px; max-width: 260px; }

  /* PROJECT / TASK SUMMARY */
  .db-summary-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 14px; margin-bottom: 20px; }
  .db-summary-tile {
    --tile: var(--cyan);
    padding: 14px 16px; border-radius: 10px;
    background: color-mix(in srgb, var(--tile) 6%, #fff);
    border: 1px solid color-mix(in srgb, var(--tile) 28%, transparent);
    transition: transform .2s ease, box-shadow .2s ease;
  }
  .db-summary-tile:hover { transform: translateY(-2px); box-shadow: 0 8px 18px color-mix(in srgb, var(--tile) 16%, transparent); }
  .db-summary-label { color: var(--muted); font-family: var(--mono); font-size: 9.5px; font-weight: 600; letter-spacing: 1.4px; text-transform: uppercase; }
  .db-summary-value {
    margin-top: 8px; color: var(--tile); font-family: var(--num); font-variant-numeric: tabular-nums;
    font-size: 26px; font-weight: 700; line-height: 1;
  }
  .db-summary-tile.blue  { --tile: var(--cyan); }
  .db-summary-tile.green { --tile: var(--green); }
  .db-summary-tile.red   { --tile: var(--red); }
  .db-summary-tile.gold  { --tile: var(--violet); }

  /* PROGRESS BAR */
  .db-progress-meta { display: flex; justify-content: space-between; font-family: var(--mono); font-size: 10.5px; letter-spacing: 1px; color: var(--muted); font-weight: 600; margin-bottom: 8px; }
  .db-progress-meta span:last-child { color: var(--cyan); }
  .db-progress-track { height: 8px; background: rgba(6,182,212,.08); border: 1px solid rgba(6,182,212,.18); border-radius: 999px; overflow: hidden; }
  .db-progress-fill { height: 100%; border-radius: 999px; transition: width .8s cubic-bezier(.22,.61,.36,1); }
  .db-progress-fill.green { background: linear-gradient(90deg, var(--cyan-bright), #10B981); }
  .db-progress-fill.gold  { background: linear-gradient(90deg, var(--cyan-bright), #8B5CF6); }

  /* OVERDUE LIST */
  .db-overdue-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
  .db-overdue-item {
    display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 9px;
    background: rgba(225,29,72,.05); border: 1px solid rgba(225,29,72,.22);
    transition: transform .18s ease, box-shadow .18s ease;
  }
  .db-overdue-item:hover { transform: translateX(3px); box-shadow: 0 6px 14px rgba(225,29,72,.1); }
  .db-overdue-icon {
    width: 30px; height: 30px; min-width: 30px; border-radius: 8px;
    display: flex; align-items: center; justify-content: center;
    background: rgba(225,29,72,.1); color: var(--red);
  }
  .db-overdue-text { flex: 1; min-width: 0; color: var(--text); font-size: 12.5px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .db-overdue-days {
    color: var(--red); font-family: var(--mono); font-size: 10.5px; font-weight: 700;
    padding: 3px 9px; border-radius: 999px; background: rgba(225,29,72,.08); border: 1px solid rgba(225,29,72,.25); white-space: nowrap;
  }
  .db-overdue-empty {
    text-align: center; padding: 22px 12px; color: var(--green); font-size: 12.5px;
    background: rgba(16,185,129,.05); border: 1px dashed rgba(16,185,129,.4); border-radius: 10px;
    display: flex; flex-direction: column; align-items: center; gap: 6px;
  }
  .db-overdue-empty div { color: var(--text); }

  /* RESPONSIVE */
  @media (max-width: 1050px) {
    .db-stats { grid-template-columns: repeat(2, 1fr); }
    .db-grid-2 { grid-template-columns: 1fr; }
  }
  @media (max-width: 600px) {
    .db-stats { grid-template-columns: 1fr; }
    .db-chart-wrap { height: 240px; }
    .db-chart-wrap.doughnut { height: 280px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .db-stat, .db-card, .db-spinner { animation: none !important; }
    .db-stat:hover, .db-summary-tile:hover, .db-overdue-item:hover { transform: none; }
    .db-progress-fill { transition: none; }
  }
`;

/* ------------------------------------------------------------------ */
/*  MAIN COMPONENT                                                     */
/* ------------------------------------------------------------------ */
const Dashboard = () => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const token = localStorage.getItem('access_token');

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await axios.get(`${API_BASE_URL}/api/dashboard/stats/`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setStats(res.data);
      } catch (err) {
        console.error(err);
        setError('Failed to load dashboard data');
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, [token]);

  /* ---------------- Chart data ---------------- */
  const deptData = useMemo(() => {
    if (!stats) return null;
    return {
      labels: stats.workforce.by_department.map((d) => d.department__name || 'Unassigned'),
      datasets: [
        {
          label: 'Employees',
          data: stats.workforce.by_department.map((d) => d.count),
          backgroundColor: stats.workforce.by_department.map(
            (_, i) => withAlpha(palette[i % palette.length], 0.22)
          ),
          hoverBackgroundColor: stats.workforce.by_department.map(
            (_, i) => withAlpha(palette[i % palette.length], 0.4)
          ),
          borderColor: stats.workforce.by_department.map(
            (_, i) => palette[i % palette.length]
          ),
          borderWidth: 1.5,
          borderRadius: 6,
          borderSkipped: false,
          maxBarThickness: 46,
        },
      ],
    };
  }, [stats]);

  const leaveTypeData = useMemo(() => {
    if (!stats) return null;
    return {
      labels: Object.keys(stats.leaves.by_type),
      datasets: [
        {
          data: Object.values(stats.leaves.by_type),
          backgroundColor: Object.keys(stats.leaves.by_type).map(
            (_, i) => palette[i % palette.length]
          ),
          borderWidth: 3,
          borderColor: '#ffffff',
          hoverOffset: 8,
        },
      ],
    };
  }, [stats]);

  /* ---------------- Chart options ---------------- */
  const barOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: { ...tooltipStyle, displayColors: false },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: '#4A6275', font: { size: 11, family: MONO }, maxRotation: 0, autoSkip: true },
        border: { display: false },
      },
      y: {
        grid: { color: 'rgba(6, 182, 212, .12)', drawBorder: false },
        ticks: { color: '#5B7083', font: { size: 11, family: MONO }, precision: 0 },
        border: { display: false },
        beginAtZero: true,
      },
    },
  };

  const doughnutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '68%',
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          color: '#334A5E',
          font: { size: 11.5 },
          padding: 14,
          boxWidth: 10,
          boxHeight: 10,
          usePointStyle: true,
          pointStyle: 'circle',
        },
      },
      tooltip: tooltipStyle,
    },
  };

  /* ---------------- Loading / error ---------------- */
  if (loading) {
    return (
      <div className="db-root db-state">
        <style>{DB_CSS}</style>
        <div className="db-spinner" />
        <p>Loading dashboard…</p>
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="db-root db-state">
        <style>{DB_CSS}</style>
        <div className="db-state-icon">
          <Icon path={icons.alert} size={30} />
        </div>
        <p style={{ fontWeight: 600, color: '#0B2236' }}>
          {error || 'No data available'}
        </p>
        <p style={{ fontSize: 12.5 }}>
          Please check your connection and try again.
        </p>
      </div>
    );
  }

  /* ---------------- Derived values ---------------- */
  const attendance = stats.attendance || {};
  const workforce = stats.workforce || {};
  const leaves = stats.leaves || {};
  const projects = stats.projects || {};
  const tasks = stats.tasks || {};

  const totalEmp = attendance.total_employees || 0;
  const presentToday = attendance.present_today || 0;
  const onLeaveToday = attendance.on_leave_today || 0;
  const absentToday = attendance.absent_today || 0;

  const presentPct = formatPercent(presentToday, totalEmp);
  const leavePct = formatPercent(onLeaveToday, totalEmp);
  const absentPct = formatPercent(absentToday, totalEmp);

  const totalTasks = tasks.total || 0;
  const completedTasks = tasks.completed || 0;
  const overdueTasks = tasks.overdue || 0;
  const taskCompletion = formatPercent(completedTasks, totalTasks);

  const totalProjects = projects.total || 0;
  const activeProjects = projects.active || 0;
  const overdueProjects = projects.overdue || 0;
  const projectHealth = formatPercent(activeProjects, totalProjects);

  const topOverdue = Array.isArray(tasks.top_overdue) ? tasks.top_overdue : [];

  /* ---------------- Stat cards ---------------- */
  const statCards = [
    {
      label: 'TOTAL EMPLOYEES',
      value: totalEmp,
      sub: 'Registered workforce',
      icon: icons.users,
      accent: '#0891B2',
    },
    {
      label: 'PRESENT TODAY',
      value: presentToday,
      sub: `${presentPct}% attendance rate`,
      icon: icons.check,
      accent: '#059669',
    },
    {
      label: 'ON LEAVE',
      value: onLeaveToday,
      sub: `${leavePct}% of workforce`,
      icon: icons.calendar,
      accent: '#7C3AED',
    },
    {
      label: 'ABSENT',
      value: absentToday,
      sub: `${absentPct}% not checked in`,
      icon: icons.x,
      accent: '#E11D48',
    },
  ];

  /* ---------------- Render ---------------- */
  return (
    <>
      <style>{DB_CSS}</style>

      <div className="db-root">
        {/* ============ HEADER ============ */}
        <div className="db-header">
          <div className="db-eyebrow">YANG KHOR HUMAN RESOURCE OFFICE</div>
          <h1 className="db-title">HR Analytics Dashboard</h1>
          <p className="db-subtitle">
            Real-time overview of workforce, attendance, leaves, projects and tasks.
          </p>
          <div className="db-rule" />
        </div>

        {/* ============ STAT CARDS ============ */}
        <div className="db-stats">
          {statCards.map((s, i) => (
            <div
              className="db-stat"
              key={i}
              style={{ '--accent': s.accent, animationDelay: `${i * 0.06}s` }}
            >
              <div className="db-stat-inner">
                <div className="db-stat-icon">
                  <Icon path={s.icon} size={22} />
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="db-stat-label">{s.label}</div>
                  <div className="db-stat-value">{s.value}</div>
                  <div className="db-stat-sub">{s.sub}</div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* ============ CHARTS ROW ============ */}
        <div className="db-grid-2">
          {/* Departments bar chart */}
          <div className="db-card">
            <div className="db-card-head">
              <h3 className="db-card-title">
                <span className="db-card-title-icon">
                  <Icon path={icons.users} size={16} />
                </span>
                Employees by Department
              </h3>
            </div>
            <div className="db-card-body">
              <div className="db-chart-wrap">
                {deptData && <Bar data={deptData} options={barOptions} />}
              </div>
            </div>
          </div>

          {/* Leave doughnut chart */}
          <div className="db-card">
            <div className="db-card-head">
              <h3 className="db-card-title">
                <span className="db-card-title-icon">
                  <Icon path={icons.calendar} size={16} />
                </span>
                Leave Utilization
              </h3>
            </div>
            <div className="db-card-body">
              <div className="db-chart-wrap doughnut">
                {leaveTypeData && leaveTypeData.labels.length > 0 ? (
                  <Doughnut data={leaveTypeData} options={doughnutOptions} />
                ) : (
                  <div className="db-chart-empty">
                    <Icon path={icons.calendar} size={26} />
                    <div>No leave records yet</div>
                    <span>Leave usage will appear here once applications are submitted.</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ============ PROJECT & TASK CARDS ============ */}
        <div className="db-grid-2">
          {/* Project Overview */}
          <div className="db-card">
            <div className="db-card-head">
              <h3 className="db-card-title">
                <span className="db-card-title-icon">
                  <Icon path={icons.folder} size={16} />
                </span>
                Project Overview
              </h3>
            </div>
            <div className="db-card-body">
              <div className="db-summary-grid">
                <div className="db-summary-tile blue">
                  <div className="db-summary-label">Total</div>
                  <div className="db-summary-value">{totalProjects}</div>
                </div>
                <div className="db-summary-tile green">
                  <div className="db-summary-label">Active</div>
                  <div className="db-summary-value">{activeProjects}</div>
                </div>
                <div className="db-summary-tile red">
                  <div className="db-summary-label">Overdue</div>
                  <div className="db-summary-value">{overdueProjects}</div>
                </div>
              </div>

              <div style={{ marginTop: 6 }}>
                <div className="db-progress-meta">
                  <span>Active Project Ratio</span>
                  <span>{projectHealth}%</span>
                </div>
                <div className="db-progress-track">
                  <div
                    className="db-progress-fill green"
                    style={{ width: `${projectHealth}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Task Overview */}
          <div className="db-card">
            <div className="db-card-head">
              <h3 className="db-card-title">
                <span className="db-card-title-icon">
                  <Icon path={icons.clipboard} size={16} />
                </span>
                Task Overview
              </h3>
            </div>
            <div className="db-card-body">
              <div className="db-summary-grid">
                <div className="db-summary-tile blue">
                  <div className="db-summary-label">Total</div>
                  <div className="db-summary-value">{totalTasks}</div>
                </div>
                <div className="db-summary-tile green">
                  <div className="db-summary-label">Completed</div>
                  <div className="db-summary-value">{completedTasks}</div>
                </div>
                <div className="db-summary-tile red">
                  <div className="db-summary-label">Overdue</div>
                  <div className="db-summary-value">{overdueTasks}</div>
                </div>
              </div>

              <div style={{ marginTop: 6, marginBottom: 18 }}>
                <div className="db-progress-meta">
                  <span>Completion Rate</span>
                  <span>{taskCompletion}%</span>
                </div>
                <div className="db-progress-track">
                  <div
                    className="db-progress-fill gold"
                    style={{ width: `${taskCompletion}%` }}
                  />
                </div>
              </div>

              <div style={{
                display: 'flex', alignItems: 'center', gap: 8,
                color: 'var(--text)', fontWeight: 700, fontSize: 13,
                marginBottom: 12,
              }}>
                <Icon path={icons.alert} size={14} />
                Top Overdue Tasks
              </div>

              {topOverdue.length === 0 ? (
                <div className="db-overdue-empty">
                  <Icon path={icons.award} size={22} />
                  <div>No overdue tasks — great job!</div>
                </div>
              ) : (
                <ul className="db-overdue-list">
                  {topOverdue.slice(0, 5).map((task, idx) => (
                    <li className="db-overdue-item" key={idx}>
                      <div className="db-overdue-icon">
                        <Icon path={icons.alert} size={14} />
                      </div>
                      <div className="db-overdue-text" title={task.title}>
                        {task.title}
                      </div>
                      <div className="db-overdue-days">
                        {task.days_overdue}d overdue
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default Dashboard;