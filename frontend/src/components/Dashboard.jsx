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
const palette = [
  '#C99A32', // gold
  '#3B82F6', // blue
  '#16A34A', // green
  '#DC2626', // red
  '#8B5CF6', // purple
  '#F59E0B', // amber
  '#06B6D4', // cyan
  '#EC4899', // pink
];

const formatPercent = (num, total) => {
  if (!total) return 0;
  return Math.round((num / total) * 100);
};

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
            (_, i) => palette[i % palette.length]
          ),
          borderRadius: 8,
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
      tooltip: {
        backgroundColor: '#0F2B48',
        titleColor: '#fff',
        bodyColor: '#fff',
        padding: 12,
        cornerRadius: 8,
        displayColors: false,
        titleFont: { size: 12, weight: '700' },
        bodyFont: { size: 12 },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: '#6B7280', font: { size: 11 }, maxRotation: 0, autoSkip: true },
        border: { display: false },
      },
      y: {
        grid: { color: '#F1F3F6', drawBorder: false },
        ticks: { color: '#6B7280', font: { size: 11 }, precision: 0 },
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
          color: '#4B5563',
          font: { size: 11.5 },
          padding: 14,
          boxWidth: 10,
          boxHeight: 10,
          usePointStyle: true,
          pointStyle: 'circle',
        },
      },
      tooltip: {
        backgroundColor: '#0F2B48',
        titleColor: '#fff',
        bodyColor: '#fff',
        padding: 12,
        cornerRadius: 8,
        titleFont: { size: 12, weight: '700' },
        bodyFont: { size: 12 },
      },
    },
  };

  /* ---------------- Loading / error ---------------- */
  if (loading) {
    return (
      <div className="db-state">
        <div className="db-spinner" />
        <p>Loading dashboard…</p>
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="db-state">
        <div className="db-state-icon">
          <Icon path={icons.alert} size={30} />
        </div>
        <p style={{ fontWeight: 600, color: '#374151' }}>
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
      color: '#0F2B48',
      bg: '#E0E7FF',
      accent: '#0F2B48',
    },
    {
      label: 'PRESENT TODAY',
      value: presentToday,
      sub: `${presentPct}% attendance rate`,
      icon: icons.check,
      color: '#16A34A',
      bg: '#DCFCE7',
      accent: '#16A34A',
    },
    {
      label: 'ON LEAVE',
      value: onLeaveToday,
      sub: `${leavePct}% of workforce`,
      icon: icons.calendar,
      color: '#C99A32',
      bg: '#FCF5E7',
      accent: '#C99A32',
    },
    {
      label: 'ABSENT',
      value: absentToday,
      sub: `${absentPct}% not checked in`,
      icon: icons.x,
      color: '#DC2626',
      bg: '#FEE2E2',
      accent: '#DC2626',
    },
  ];

  /* ---------------- Render ---------------- */
  return (
    <>
      <style>{`
        .db-root {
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
        .db-root * { box-sizing: border-box; }

        /* HEADER */
        .db-header { margin-bottom: 24px; }
        .db-eyebrow {
          color: var(--gold); font-size: 10px; font-weight: 700;
          letter-spacing: 1.6px; margin-bottom: 7px;
        }
        .db-title {
          margin: 0; color: var(--navy);
          font-family: Georgia, "Times New Roman", serif;
          font-size: 30px; line-height: 1.15; font-weight: 700;
        }
        .db-subtitle { margin: 8px 0 0; color: var(--muted); font-size: 13px; }
        .db-rule {
          width: 54px; height: 3px; background: var(--gold);
          margin-top: 16px; position: relative;
        }
        .db-rule::after {
          content: ""; position: absolute; right: -6px; top: -3px;
          width: 8px; height: 8px; border: 1px solid var(--gold);
          transform: rotate(45deg);
        }

        /* STATE (loading / error) */
        .db-state {
          display: flex; flex-direction: column; align-items: center; justify-content: center;
          gap: 12px; padding: 80px 20px; color: var(--muted);
          font-size: 13px;
        }
        .db-state-icon {
          width: 64px; height: 64px; border-radius: 50%;
          background: #FEE2E2; color: #DC2626;
          display: flex; align-items: center; justify-content: center;
        }
        .db-spinner {
          width: 36px; height: 36px; border-radius: 50%;
          border: 3px solid var(--line); border-top-color: var(--gold);
          animation: db-spin .8s linear infinite;
        }
        @keyframes db-spin { to { transform: rotate(360deg); } }

        /* STAT CARDS */
        .db-stats {
          display: grid; grid-template-columns: repeat(4, 1fr);
          gap: 16px; margin-bottom: 22px;
        }
        .db-stat {
          position: relative; overflow: hidden;
          padding: 20px;
          background: #fff; border: 1px solid var(--line);
          border-radius: 14px;
          box-shadow: 0 3px 12px rgba(20, 43, 62, .04);
          transition: transform .25s ease, box-shadow .25s ease;
          animation: db-fadein .5s ease both;
        }
        .db-stat::before {
          content: ""; position: absolute;
          top: 0; left: 0; right: 0; height: 4px;
          background: var(--accent, var(--gold));
          opacity: .9;
        }
        .db-stat:hover {
          transform: translateY(-4px);
          box-shadow: 0 16px 34px rgba(20, 43, 62, .1);
        }
        .db-stat-inner {
          display: flex; align-items: center; gap: 14px;
        }
        .db-stat-icon {
          width: 50px; height: 50px; min-width: 50px;
          display: flex; align-items: center; justify-content: center;
          border-radius: 12px;
          color: #fff;
          background: var(--accent, var(--gold));
          box-shadow: 0 6px 16px rgba(0,0,0,.14);
        }
        .db-stat-label {
          color: var(--muted); font-size: 10px; font-weight: 700;
          letter-spacing: .8px;
        }
        .db-stat-value {
          margin-top: 4px; color: var(--navy);
          font-family: Georgia, serif; font-size: 26px; font-weight: 700;
          line-height: 1;
        }
        .db-stat-sub {
          margin-top: 5px; color: var(--muted); font-size: 11.5px;
        }

        @keyframes db-fadein {
          from { opacity: 0; transform: translateY(10px); }
          to   { opacity: 1; transform: translateY(0); }
        }

        /* CHART / CARD */
        .db-grid-2 {
          display: grid; grid-template-columns: 1fr 1fr;
          gap: 18px; margin-bottom: 20px;
        }
        .db-card {
          background: #fff; border: 1px solid var(--line);
          border-radius: 14px;
          box-shadow: 0 4px 18px rgba(20, 43, 62, .05);
          overflow: hidden;
          animation: db-fadein .55s ease both;
        }
        .db-card-head {
          padding: 16px 22px;
          border-bottom: 1px solid var(--line);
          display: flex; align-items: center; justify-content: space-between;
          gap: 12px; flex-wrap: wrap;
        }
        .db-card-title {
          margin: 0; color: var(--navy);
          font-family: Georgia, serif; font-size: 16px; font-weight: 700;
          display: flex; align-items: center; gap: 10px;
        }
        .db-card-title-icon {
          width: 32px; height: 32px; border-radius: 9px;
          background: var(--gold-soft); color: var(--gold);
          display: flex; align-items: center; justify-content: center;
          flex: 0 0 auto;
        }
        .db-card-body {
          padding: 20px 22px;
        }
        .db-chart-wrap {
          position: relative;
          height: 280px;
        }
        .db-chart-wrap.doughnut { height: 300px; }

        /* PROJECT / TASK SUMMARY */
        .db-summary-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
          gap: 14px;
          margin-bottom: 20px;
        }
        .db-summary-tile {
          padding: 14px 16px;
          border-radius: 11px;
          border: 1px solid var(--line);
          background: #FAFBFC;
          transition: transform .2s ease, box-shadow .2s ease;
        }
        .db-summary-tile:hover {
          transform: translateY(-2px);
          box-shadow: 0 6px 16px rgba(20, 43, 62, .06);
        }
        .db-summary-label {
          color: var(--muted); font-size: 10.5px; font-weight: 700;
          letter-spacing: .6px; text-transform: uppercase;
        }
        .db-summary-value {
          margin-top: 6px; color: var(--navy);
          font-family: Georgia, serif; font-size: 22px; font-weight: 700;
          line-height: 1;
        }
        .db-summary-tile.gold    { background: #FFFBEB; border-color: #FDE68A; }
        .db-summary-tile.gold .db-summary-value    { color: #B77900; }
        .db-summary-tile.blue    { background: #EFF6FF; border-color: #BFDBFE; }
        .db-summary-tile.blue .db-summary-value    { color: #1D4ED8; }
        .db-summary-tile.green   { background: #F0FDF4; border-color: #BBF7D0; }
        .db-summary-tile.green .db-summary-value   { color: #166534; }
        .db-summary-tile.red     { background: #FEF2F2; border-color: #FECACA; }
        .db-summary-tile.red .db-summary-value     { color: #991B1B; }

        /* PROGRESS BAR */
        .db-progress-meta {
          display: flex; justify-content: space-between;
          font-size: 11.5px; color: var(--muted); font-weight: 600;
          margin-bottom: 6px;
        }
        .db-progress-track {
          height: 9px; background: #F1F3F6;
          border-radius: 999px; overflow: hidden;
        }
        .db-progress-fill {
          height: 100%; border-radius: 999px;
          transition: width .8s cubic-bezier(.22,.61,.36,1);
        }
        .db-progress-fill.gold  { background: linear-gradient(90deg, #E0B04A, #C99A32); }
        .db-progress-fill.green { background: linear-gradient(90deg, #22C55E, #16A34A); }

        /* OVERDUE LIST */
        .db-overdue-list {
          list-style: none;
          margin: 0; padding: 0;
          display: flex; flex-direction: column; gap: 8px;
        }
        .db-overdue-item {
          display: flex; align-items: center; gap: 10px;
          padding: 10px 12px;
          border-radius: 10px;
          background: #FEF2F2;
          border: 1px solid #FECACA;
          transition: transform .18s ease;
        }
        .db-overdue-item:hover { transform: translateX(3px); }
        .db-overdue-icon {
          width: 30px; height: 30px; min-width: 30px;
          display: flex; align-items: center; justify-content: center;
          border-radius: 8px;
          background: rgba(220, 38, 38, .12);
          color: #DC2626;
        }
        .db-overdue-text {
          flex: 1; min-width: 0;
          color: #7F1D1D; font-size: 12.5px; font-weight: 500;
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        }
        .db-overdue-days {
          color: #DC2626; font-size: 11px; font-weight: 700;
          padding: 3px 9px; border-radius: 999px;
          background: #FEE2E2; white-space: nowrap;
        }
        .db-overdue-empty {
          text-align: center; padding: 22px 12px;
          color: var(--muted); font-size: 12.5px;
          background: #FAFBFC; border: 1px dashed var(--line);
          border-radius: 10px;
          display: flex; flex-direction: column; align-items: center; gap: 6px;
        }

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
      `}</style>

      <div className="db-root">
        {/* ============ HEADER ============ */}
        <div className="db-header">
          <div className="db-eyebrow">YANGKHOR HUMAN RESOURCE OFFICE</div>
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
                <div className="db-stat-icon" style={{ background: s.color }}>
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
                {leaveTypeData && <Doughnut data={leaveTypeData} options={doughnutOptions} />}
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
                color: 'var(--navy)', fontWeight: 700, fontSize: 13,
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