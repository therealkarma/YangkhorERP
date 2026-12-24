import { appPrompt } from './AppDialog';
import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { API_ORIGIN } from '../config';
import ThemedSelect from './ThemedSelect';
import ThemeButton from './ThemeButton';

// CHANGE 1: Updated API URL to Server IP
const API = `${API_ORIGIN}/api`;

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
  clipboard: <><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" /><rect x="8" y="2" width="8" height="4" rx="1" /><path d="M9 12h6" /><path d="M9 16h6" /></>,
  plus: <><path d="M12 5v14" /><path d="M5 12h14" /></>,
  refresh: <><path d="M23 4v6h-6" /><path d="M1 20v-6h6" /><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10" /><path d="M1 14l4.64 4.36A9 9 0 0 0 20.49 15" /></>,
  check: <><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><path d="M22 4L12 14.01l-3-3" /></>,
  x: <><circle cx="12" cy="12" r="10" /><path d="M15 9l-6 6" /><path d="M9 9l6 6" /></>,
  clock: <><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></>,
  play: <><polygon points="5 3 19 12 5 21 5 3" /></>,
  flag: <><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" /><line x1="4" y1="22" x2="4" y2="15" /></>,
  alert: <><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></>,
  send: <><path d="M22 2L11 13" /><path d="M22 2l-7 20-4-9-9-4z" /></>,
  user: <><circle cx="12" cy="7" r="4" /><path d="M4.5 21c.5-4.1 3-6.2 7.5-6.2s7 2.1 7.5 6.2" /></>,
  briefcase: <><rect x="2" y="7" width="20" height="14" rx="2" /><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" /></>,
  calendar: <><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4" /><path d="M8 2v4" /><path d="M3 10h18" /></>,
  arrowRight: <><line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" /></>,
  search: <><circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" /></>,
  trending: <><polyline points="23 6 13.5 15.5 8.5 10.5 1 18" /><polyline points="17 6 23 6 23 12" /></>,
  layers: <><polygon points="12 2 2 7 12 12 22 7 12 2" /><polyline points="2 17 12 22 22 17" /><polyline points="2 12 12 17 22 12" /></>,
  zap: <><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" /></>,
  inbox: <><path d="M22 12h-6l-2 3h-4l-2-3H2" /><path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" /></>,
};

/* ------------------------------------------------------------------ */
/*  HELPERS                                                            */
/* ------------------------------------------------------------------ */
const getPriorityStyle = (p) => {
  switch (p) {
    case 'URGENT': return { bg: '#FEE2E2', text: '#991B1B', dot: '#EF4444', label: 'Urgent' };
    case 'HIGH':   return { bg: '#FEF3C7', text: '#92400E', dot: '#F59E0B', label: 'High' };
    case 'MEDIUM': return { bg: '#DBEAFE', text: '#1E40AF', dot: '#3B82F6', label: 'Medium' };
    case 'LOW':    return { bg: '#DCFCE7', text: '#166534', dot: '#22C55E', label: 'Low' };
    default:       return { bg: '#F3F4F6', text: '#4B5563', dot: '#9CA3AF', label: p || '—' };
  }
};

const getStatusStyle = (s) => {
  if (!s) return { bg: '#F3F4F6', text: '#4B5563', dot: '#9CA3AF' };
  if (s.includes('COMPLETED') || s === 'TEST_PASSED' || s === 'FINAL_COMPLETED')
    return { bg: '#DCFCE7', text: '#166534', dot: '#22C55E' };
  if (s.includes('FAILED') || s === 'DELAYED')
    return { bg: '#FEE2E2', text: '#991B1B', dot: '#EF4444' };
  if (s.includes('TESTER'))
    return { bg: '#EDE9FE', text: '#5B21B6', dot: '#8B5CF6' };
  if (s.includes('DEV'))
    return { bg: '#FFEDD5', text: '#9A3412', dot: '#FB923C' };
  if (s.includes('LEAD'))
    return { bg: '#DBEAFE', text: '#1E40AF', dot: '#3B82F6' };
  if (s === 'IN_PROGRESS')
    return { bg: '#FEF3C7', text: '#92400E', dot: '#F59E0B' };
  return { bg: '#F3F4F6', text: '#4B5563', dot: '#9CA3AF' };
};

const formatStatus = (s) => {
  if (!s) return '—';
  return s.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
};

const formatDate = (d) => {
  if (!d) return '—';
  try {
    return new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch { return d; }
};

const getInitials = (name = '') => {
  const p = name.trim().split(/\s+/).filter(Boolean);
  if (!p.length) return 'U';
  if (p.length === 1) return p[0].substring(0, 2).toUpperCase();
  return `${p[0][0]}${p[p.length - 1][0]}`.toUpperCase();
};

const getAssignedUser = (t) =>
  t.assigned_to_tester_name ||
  t.assigned_to_dev_name ||
  t.assigned_to_lead_name ||
  t.assigned_to_head_name ||
  '—';

/* ------------------------------------------------------------------ */
/*  MAIN COMPONENT                                                     */
/* ------------------------------------------------------------------ */
const TaskManagement = () => {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(false);
  
  // Get User Info
  const userRole = localStorage.getItem('user_role') || 'User';
  const userId = localStorage.getItem('user_id');

  // Create task form
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDesc, setNewTaskDesc] = useState('');
  const [selectedProject, setSelectedProject] = useState('');
  const [selectedSubProject, setSelectedSubProject] = useState('');
  const [selectedHead, setSelectedHead] = useState('');
  const [generalDeadline, setGeneralDeadline] = useState('');
  const [priority, setPriority] = useState('MEDIUM');

  const [projects, setProjects] = useState([]);
  const [subProjects, setSubProjects] = useState([]);
  const [users, setUsers] = useState([]);

  // Action maps
  const [selectedLeadMap, setSelectedLeadMap] = useState({});
  const [selectedDevMap, setSelectedDevMap] = useState({});
  const [selectedTesterMap, setSelectedTesterMap] = useState({});
  const [leadDeadlineMap, setLeadDeadlineMap] = useState({});

  // Delay modal
  const [isDelayModalOpen, setIsDelayModalOpen] = useState(false);
  const [delayTaskId, setDelayTaskId] = useState(null);
  const [delayReasonText, setDelayReasonText] = useState('');

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');

  // Toast
  const [toast, setToast] = useState(null);

  useEffect(() => {
    fetchTasks();
    fetchProjects();
    fetchUsers();
  }, []);

  useEffect(() => {
    if (selectedProject) fetchSubProjects(selectedProject);
    else { setSubProjects([]); setSelectedSubProject(''); }
  }, [selectedProject]);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3200);
  };

  const authConfig = () => ({
    headers: { Authorization: `Bearer ${localStorage.getItem('access_token')}` },
  });

  const fetchTasks = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API}/tasks/`, authConfig());
      setTasks(Array.isArray(res.data) ? res.data : []);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const fetchProjects = async () => {
    try {
      const res = await axios.get(`${API}/projects/`, authConfig());
      setProjects(Array.isArray(res.data) ? res.data : []);
    } catch (err) { console.error(err); }
  };

  const fetchSubProjects = async (projectId) => {
    try {
      const res = await axios.get(`${API}/subprojects/?project=${projectId}`, authConfig());
      setSubProjects(Array.isArray(res.data) ? res.data : []);
    } catch (err) { console.error(err); }
  };

  const fetchUsers = async () => {
    try {
      const res = await axios.get(`${API}/users/`, authConfig());
      setUsers(Array.isArray(res.data) ? res.data : []);
    } catch (err) { console.error(err); }
  };

  // Helper to get Department Heads for a specific Project
  const getDeptHeadsForProject = (projectId) => {
    // Runs on every render; nothing to look up until a project is picked
    // (or while the project list is still loading).
    if (!projectId) return [];
    const project = projects.find(p => p.id == projectId);
    if (!project || !project.department || !project.department.name) return [];

    const deptName = project.department.name.toLowerCase();

    return users.filter(u => {
        // 1. Check if user has a department assigned
        if (!u.department_name) return false;

        // 2. Check if user's department matches the project's department
        if (u.department_name.toLowerCase() !== deptName) return false;

        // 3. Check if user has a Head Role
        const headRoles = ['SYSTEM_ANALYST', 'SERVICE_MGR', 'HR_HEAD', 'BUSINESS_ANALYST_HEAD', 'INFRA_ANALYST', 'CEO', 'CTO', 'GM'];
        return headRoles.includes(u.role);
    });
  };

  const createTask = async () => {
    if (!newTaskTitle.trim()) return showToast('Please enter a task title', 'error');
    
    try {
      await axios.post(`${API}/tasks/create/`, {
        title: newTaskTitle,
        description: newTaskDesc,
        project: selectedProject,
        sub_project: selectedSubProject,
        assigned_to_head: selectedHead || null, // Let backend handle auto-assignment if null
        deadline: generalDeadline,
        priority,
      }, authConfig());
      
      setNewTaskTitle(''); setNewTaskDesc(''); setSelectedHead('');
      setSelectedProject(''); setSelectedSubProject('');
      setGeneralDeadline(''); setPriority('MEDIUM');
      fetchTasks();
      showToast('Task created successfully', 'success');
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to create task', 'error');
    }
  };

  const updateTaskStatus = async (id, data) => {
    try {
      await axios.put(`${API}/tasks/${id}/update/`, data, authConfig());
      fetchTasks();
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to update task', 'error');
    }
  };

  const openDelayModal = (taskId) => {
    setDelayTaskId(taskId);
    setDelayReasonText('');
    setIsDelayModalOpen(true);
  };

  const saveDelayReason = async () => {
    if (!delayReasonText.trim()) return showToast('Please enter the delay reason', 'error');
    try {
      await axios.put(`${API}/tasks/${delayTaskId}/update/`, {
        delay_reason: delayReasonText,
        status: 'DELAYED',
      }, authConfig());
      setIsDelayModalOpen(false);
      setDelayReasonText('');
      setDelayTaskId(null);
      fetchTasks();
      showToast('Delay reason saved', 'success');
    } catch (err) {
      showToast('Failed to save delay reason', 'error');
    }
  };

  const handleTesterAction = async (taskId, status, feedback = '') => {
    try {
      await axios.put(`${API}/tasks/${taskId}/update/`, {
        status, test_feedback: feedback,
      }, authConfig());
      fetchTasks();
      showToast('Test result submitted', 'success');
    } catch (err) {
      showToast('Failed to submit test result', 'error');
    }
  };

  /* ---------------- Derived ---------------- */
  const filteredTasks = useMemo(() => {
    const term = search.trim().toLowerCase();
    return tasks.filter((t) => {
      const matchesSearch =
        !term ||
        (t.title || '').toLowerCase().includes(term) ||
        (t.description || '').toLowerCase().includes(term);
      const matchesStatus = statusFilter === 'ALL' || t.status === statusFilter;
      const matchesPriority = priorityFilter === 'ALL' || t.priority === priorityFilter;
      return matchesSearch && matchesStatus && matchesPriority;
    });
  }, [tasks, search, statusFilter, priorityFilter]);

  const totalTasks = tasks.length;
  const inProgress = tasks.filter((t) => t.status === 'IN_PROGRESS').length;
  const completed = tasks.filter((t) => t.status === 'FINAL_COMPLETED' || t.status === 'TEST_PASSED').length;
  const delayed = tasks.filter((t) => t.status === 'DELAYED' || t.delay_reason).length;

  const statCards = [
    { label: 'TOTAL TASKS', value: totalTasks, sub: 'All active projects', icon: icons.clipboard, color: '#C99A32', bg: '#FCF5E7' },
    { label: 'IN PROGRESS', value: inProgress, sub: 'Being worked on', icon: icons.trending, color: '#3B82F6', bg: '#DBEAFE' },
    { label: 'COMPLETED', value: completed, sub: 'Finished tasks', icon: icons.check, color: '#16A34A', bg: '#DCFCE7' },
    { label: 'DELAYED', value: delayed, sub: 'Needs attention', icon: icons.alert, color: '#DC2626', bg: '#FEE2E2' },
  ];

  const statusOptions = [
    'ALL', 'ASSIGNED_TO_HEAD', 'IN_PROGRESS', 'ASSIGNED_TO_LEAD', 'VERIFIED_BY_LEAD',
    'ASSIGNED_TO_DEV', 'COMPLETED', 'ASSIGNED_TO_TESTER', 'TEST_PASSED', 'TEST_FAILED',
    'FINAL_COMPLETED', 'DELAYED',
  ];

  // Check if current user can create tasks (Admin or Dept Head)
  const canCreateTasks = ['ADMIN', 'CEO', 'CTO', 'GM', 'HR_HEAD', 'SYSTEM_ANALYST', 'SERVICE_MGR', 'BUSINESS_ANALYST_HEAD', 'INFRA_ANALYST'].includes(userRole);

  /* ---------------- Render ---------------- */
  return (
    <>
      <style>{`
        .tm-root {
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
        .tm-root * { box-sizing: border-box; }

        /* HEADER */
        .tm-header {
          display: flex; justify-content: space-between; align-items: flex-start;
          gap: 20px; margin-bottom: 22px; flex-wrap: wrap;
        }
        .tm-eyebrow {
          color: var(--gold); font-size: 10px; font-weight: 700;
          letter-spacing: 1.6px; margin-bottom: 7px;
        }
        .tm-title {
          margin: 0; color: var(--navy);
          font-family: Georgia, "Times New Roman", serif;
          font-size: 30px; line-height: 1.15; font-weight: 700;
        }
        .tm-subtitle { margin: 8px 0 0; color: var(--muted); font-size: 13px; }
        .tm-rule { width: 72px; height: 2px; margin-top: 16px; position: relative; border-radius: 2px; background: linear-gradient(90deg, #38b6e8, rgba(42, 154, 203, 0)); }
        .tm-rule::after { content: ""; position: absolute; left: -3px; top: -3px; width: 8px; height: 8px; background: #38b6e8; transform: rotate(45deg); box-shadow: 0 0 8px rgba(56, 182, 232, .7); }

        /* STATS */
        .tm-stats {
          display: grid; grid-template-columns: repeat(4, 1fr);
          gap: 14px; margin-bottom: 20px;
        }
        .tm-stat {
          padding: 18px; display: flex; align-items: center; gap: 14px;
          background: #fff; border: 1px solid var(--line);
          border-radius: 12px;
          box-shadow: 0 3px 12px rgba(20, 43, 62, .04);
          transition: transform .2s ease, box-shadow .2s ease;
          animation: tm-fadein .5s ease both;
        }
        .tm-stat:hover {
          transform: translateY(-3px);
          box-shadow: 0 12px 26px rgba(20, 43, 62, .09);
        }
        .tm-stat-icon {
          width: 46px; height: 46px; min-width: 46px;
          display: flex; align-items: center; justify-content: center;
          border-radius: 11px;
        }
        .tm-stat-label {
          color: var(--muted); font-size: 10px; font-weight: 700;
          letter-spacing: .8px;
        }
        .tm-stat-number {
          margin-top: 3px; color: var(--navy);
          font-family: Georgia, serif; font-size: 24px; font-weight: 700;
          line-height: 1;
        }
        .tm-stat-text { color: var(--muted); font-size: 11px; margin-top: 4px; }

        @keyframes tm-fadein {
          from { opacity: 0; transform: translateY(10px); }
          to   { opacity: 1; transform: translateY(0); }
        }

        /* CREATE CARD */
        .tm-card {
          background: #fff; border: 1px solid var(--line);
          border-radius: 14px;
          box-shadow: 0 4px 18px rgba(20, 43, 62, .05);
          overflow: hidden; margin-bottom: 22px;
        }
        .tm-card-head {
          padding: 18px 24px;
          background: linear-gradient(135deg, #0A2542 0%, #153E66 100%);
          color: #fff;
          display: flex; align-items: center; gap: 12px;
          position: relative; overflow: hidden;
        }
        .tm-card-head::before {
          content: ""; position: absolute;
          right: -60px; top: -60px; width: 220px; height: 220px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(201,154,50,.28), transparent 65%);
          pointer-events: none;
        }
        .tm-card-title {
          position: relative; z-index: 1;
          display: flex; align-items: center; gap: 10px;
          margin: 0; font-family: Georgia, serif; font-size: 17px; font-weight: 700;
        }
        .tm-card-title-icon {
          width: 36px; height: 36px; border-radius: 10px;
          background: rgba(201, 154, 50, .22);
          border: 1px solid rgba(201, 154, 50, .4);
          color: #F2D48A;
          display: flex; align-items: center; justify-content: center;
        }
        .tm-card-body { padding: 24px; }

        .tm-form-grid {
          display: grid; grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 16px;
        }
        .tm-field { display: flex; flex-direction: column; gap: 6px; }
        .tm-label {
          color: #4B5563; font-size: 11.5px; font-weight: 700;
          text-transform: uppercase; letter-spacing: .5px;
        }
        .tm-input, .tm-select, .tm-textarea {
          width: 100%; padding: 12px 14px;
          border: 1.5px solid var(--line); border-radius: 10px;
          outline: none; color: var(--ink); background: #fff;
          font-size: 13.5px; font-family: inherit;
          transition: border-color .18s ease, box-shadow .18s ease, background .18s ease;
        }
        .tm-textarea { resize: vertical; min-height: 92px; line-height: 1.55; }
        .tm-input:focus, .tm-select:focus, .tm-textarea:focus {
          border-color: var(--gold);
          box-shadow: 0 0 0 3px rgba(201, 154, 50, .14);
        }
        .tm-input:disabled, .tm-select:disabled {
          background: #F9FAFB; color: #9CA3AF; cursor: not-allowed;
        }
        .tm-full { grid-column: 1 / -1; }

        .tm-btn {
          display: inline-flex; align-items: center; gap: 8px;
          height: 44px; padding: 0 22px;
          border: none; border-radius: 10px;
          font-size: 13.5px; font-weight: 600; cursor: pointer;
          transition: transform .18s ease, box-shadow .18s ease, background .18s ease;
        }
        .tm-btn-primary {
          background: var(--gold); color: #fff;
          box-shadow: 0 8px 20px rgba(201, 154, 50, .34);
        }
        .tm-btn-primary:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 12px 26px rgba(201, 154, 50, .45);
        }
        .tm-btn-navy {
          background: var(--navy); color: #fff;
          box-shadow: 0 8px 20px rgba(15, 43, 72, .22);
        }
        .tm-btn-navy:hover:not(:disabled) {
          background: var(--navy-2);
          transform: translateY(-2px);
        }
        .tm-btn:disabled { opacity: .6; cursor: not-allowed; }

        /* TOOLBAR */
        .tm-toolbar {
          padding: 18px 22px; border-bottom: 1px solid var(--line);
          display: flex; align-items: center; justify-content: space-between;
          gap: 16px; flex-wrap: wrap;
        }
        .tm-section-title {
          margin: 0; color: var(--navy);
          font-family: Georgia, serif; font-size: 17px; font-weight: 700;
          display: flex; align-items: center; gap: 10px; flex-wrap: wrap;
        }
        .tm-count-pill {
          padding: 3px 10px; border-radius: 999px;
          background: var(--gold-soft); color: #8A6A1E;
          font-size: 11px; font-weight: 600;
          font-family: "Segoe UI", sans-serif; letter-spacing: 0;
        }
        .tm-filters { display: flex; gap: 8px; flex-wrap: wrap; }
        .tm-search-wrap { position: relative; }
        .tm-search-icon {
          position: absolute; left: 12px; top: 50%;
          transform: translateY(-50%);
          color: #9CA3AF; pointer-events: none;
        }
        .tm-search {
          width: 230px; height: 40px;
          padding: 0 12px 0 36px;
          border: 1.5px solid var(--line); border-radius: 9px;
          outline: none; font-size: 12.5px; background: #fff;
          font-family: inherit;
          transition: border-color .18s ease, box-shadow .18s ease;
        }
        .tm-search:focus {
          border-color: var(--gold);
          box-shadow: 0 0 0 3px rgba(201, 154, 50, .14);
        }
        .tm-select-filter {
          height: 40px; min-width: 140px; padding: 0 12px;
          border: 1.5px solid var(--line); border-radius: 9px;
          outline: none; color: #374151; background: #fff;
          font-size: 12.5px; cursor: pointer; font-family: inherit;
          transition: border-color .18s ease, box-shadow .18s ease;
        }
        .tm-select-filter:focus {
          border-color: var(--gold);
          box-shadow: 0 0 0 3px rgba(201, 154, 50, .14);
        }

        .tm-refresh {
          display: inline-flex; align-items: center; gap: 8px;
          height: 40px; padding: 0 16px;
          border: 1.5px solid var(--line); border-radius: 9px;
          background: #fff; color: var(--navy);
          font-size: 12.5px; font-weight: 600; cursor: pointer;
          transition: background .18s ease, transform .18s ease;
        }
        .tm-refresh:hover { background: #F9FAFB; transform: translateY(-1px); }

        /* TABLE */
        .tm-table-wrap { overflow-x: auto; }
        .tm-table { width: 100%; min-width: 1100px; border-collapse: collapse; }
        .tm-table thead th {
          padding: 13px 16px; background: #F9FAFB;
          color: var(--muted);
          font-size: 10.5px; font-weight: 700;
          text-align: left; text-transform: uppercase; letter-spacing: .6px;
          border-bottom: 1px solid var(--line); white-space: nowrap;
        }
        .tm-table thead th.center, .tm-table tbody td.center { text-align: center; }
        .tm-table tbody td {
          padding: 16px;
          border-bottom: 1px solid #F1F3F6;
          vertical-align: top; font-size: 13px;
        }
        .tm-table tbody tr { transition: background .15s ease; }
        .tm-table tbody tr:hover { background: #FBFCFE; }
        .tm-table tbody tr:last-child td { border-bottom: none; }

        .tm-task-title {
          color: var(--navy); font-size: 14px; font-weight: 700;
          margin-bottom: 5px;
        }
        .tm-task-desc {
          color: var(--muted); font-size: 12.5px; line-height: 1.55;
          margin-bottom: 10px;
        }

        .tm-timeline {
          background: #F9FAFB;
          border: 1px solid var(--line);
          border-radius: 8px;
          padding: 10px 12px;
          font-size: 11.5px;
          color: #4B5563;
          line-height: 1.7;
        }
        .tm-timeline strong { color: var(--navy); font-weight: 700; }
        .tm-timeline-row {
          display: flex; align-items: center; gap: 6px;
        }

        .tm-delay-box {
          margin-top: 10px;
          background: #FEF2F2;
          border: 1px solid #FECACA;
          color: #991B1B;
          padding: 8px 11px;
          border-radius: 8px;
          font-size: 11.5px;
          display: flex; align-items: flex-start; gap: 7px;
          line-height: 1.5;
        }

        .tm-badge {
          display: inline-flex; align-items: center; gap: 6px;
          padding: 5px 11px; border-radius: 999px;
          font-size: 11px; font-weight: 600;
          white-space: nowrap;
        }
        .tm-badge-dot { width: 6px; height: 6px; border-radius: 50%; }

        .tm-progress-row {
          display: flex; align-items: center; gap: 10px;
        }
        .tm-progress-track {
          flex: 1; height: 8px; background: #F1F3F6;
          border-radius: 999px; overflow: hidden;
        }
        .tm-progress-fill {
          height: 100%; border-radius: 999px;
          transition: width .4s ease;
        }
        .tm-progress-label {
          font-size: 12.5px; color: var(--navy); font-weight: 700;
          min-width: 38px; text-align: right;
        }

        .tm-assignee {
          display: inline-flex; align-items: center; gap: 9px;
          padding: 5px 10px; border-radius: 8px;
          background: #F9FAFB; border: 1px solid var(--line);
        }
        .tm-assignee-avatar {
          width: 28px; height: 28px; min-width: 28px;
          display: flex; align-items: center; justify-content: center;
          border-radius: 50%;
          background: var(--gold-soft); color: var(--navy);
          border: 1.5px solid #EAD9B4;
          font-size: 10px; font-weight: 700;
        }
        .tm-assignee-name {
          font-size: 12px; color: var(--navy); font-weight: 600;
          white-space: nowrap;
        }

        /* ACTION PANEL */
        .tm-action-panel {
          display: flex; flex-direction: column; gap: 8px;
          min-width: 200px;
        }
        .tm-action-btn {
          display: inline-flex; align-items: center; justify-content: center; gap: 7px;
          width: 100%; padding: 9px 14px;
          border: none; border-radius: 9px;
          font-size: 12.5px; font-weight: 600; cursor: pointer;
          transition: transform .15s ease, box-shadow .15s ease, background .15s ease;
        }
        .tm-action-btn:hover:not(:disabled) { transform: translateY(-1px); }
        .tm-action-btn:disabled { opacity: .55; cursor: wait; }
        .tm-action-primary {
          background: var(--navy); color: #fff;
          box-shadow: 0 4px 12px rgba(15, 43, 72, .22);
        }
        .tm-action-primary:hover:not(:disabled) { background: var(--navy-2); }
        .tm-action-gold {
          background: var(--gold); color: #fff;
          box-shadow: 0 4px 12px rgba(201, 154, 50, .3);
        }
        .tm-action-success {
          background: #16A34A; color: #fff;
          box-shadow: 0 4px 12px rgba(22, 163, 74, .3);
        }
        .tm-action-danger {
          background: #DC2626; color: #fff;
          box-shadow: 0 4px 12px rgba(220, 38, 38, .3);
        }
        .tm-action-purple {
          background: #7C3AED; color: #fff;
          box-shadow: 0 4px 12px rgba(124, 58, 237, .3);
        }
        .tm-action-soft {
          background: #F9FAFB; color: var(--navy);
          border: 1.5px solid var(--line);
        }
        .tm-action-soft:hover:not(:disabled) { background: #F3F4F6; }

        .tm-action-box {
          background: #F9FAFB;
          border: 1px solid var(--line);
          border-radius: 10px;
          padding: 12px;
        }
        .tm-action-box-title {
          font-size: 11px; font-weight: 700; color: var(--navy);
          text-transform: uppercase; letter-spacing: .5px;
          margin-bottom: 8px;
        }
        .tm-action-box-title.gold { color: #B77900; }
        .tm-divider-dashed {
          border-top: 1px dashed #D6DCE1;
          margin: 10px 0;
        }
        .tm-small-input {
          width: 100%; padding: 8px 10px;
          border: 1.5px solid var(--line); border-radius: 7px;
          font-size: 12px; outline: none;
          font-family: inherit; color: var(--ink); background: #fff;
          margin-bottom: 7px;
          transition: border-color .18s ease, box-shadow .18s ease;
        }
        .tm-small-input:focus {
          border-color: var(--gold);
          box-shadow: 0 0 0 3px rgba(201, 154, 50, .14);
        }

        .tm-range {
          width: 100%; accent-color: var(--gold); cursor: pointer;
        }

        .tm-info-pill {
          display: inline-flex; align-items: center; gap: 7px;
          padding: 8px 12px; border-radius: 9px;
          background: #F3F4F6; color: #4B5563;
          font-size: 11.5px; font-weight: 600;
        }
        .tm-info-pill strong { color: var(--navy); }

        /* EMPTY / LOADING */
        .tm-empty, .tm-loading {
          padding: 60px 20px; text-align: center; color: var(--muted);
          font-size: 13px;
          display: flex; flex-direction: column; align-items: center; gap: 12px;
        }
        .tm-empty-icon {
          width: 60px; height: 60px; border-radius: 50%;
          background: var(--gold-soft); color: var(--gold);
          display: flex; align-items: center; justify-content: center;
        }
        .tm-spinner {
          width: 34px; height: 34px; border-radius: 50%;
          border: 3px solid var(--line); border-top-color: var(--gold);
          animation: tm-spin .8s linear infinite;
        }
        @keyframes tm-spin { to { transform: rotate(360deg); } }

        /* MODAL */
        .tm-overlay {
          position: fixed; inset: 0; z-index: 9999;
          display: flex; align-items: center; justify-content: center;
          padding: 20px;
          background: rgba(3, 19, 34, .6);
          backdrop-filter: blur(4px);
          animation: tm-overlay-in .25s ease both;
        }
        @keyframes tm-overlay-in { from { opacity: 0; } to { opacity: 1; } }
        .tm-modal {
          width: min(520px, 100%);
          background: #fff; border-radius: 16px;
          box-shadow: 0 30px 80px rgba(0, 0, 0, .32);
          overflow: hidden;
          animation: tm-modal-in .3s cubic-bezier(.22,.61,.36,1) both;
        }
        @keyframes tm-modal-in {
          from { opacity: 0; transform: translateY(20px) scale(.98); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
        .tm-modal-head {
          position: relative; overflow: hidden;
          padding: 22px 26px;
          background: linear-gradient(135deg, #0A2542 0%, #153E66 100%);
          color: #fff;
          display: flex; align-items: center; justify-content: space-between;
        }
        .tm-modal-head::before {
          content: ""; position: absolute;
          right: -60px; top: -60px; width: 200px; height: 200px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(201,154,50,.28), transparent 65%);
          pointer-events: none;
        }
        .tm-modal-title {
          position: relative; z-index: 1;
          display: flex; align-items: center; gap: 10px;
          margin: 0; font-family: Georgia, serif; font-size: 18px; font-weight: 700;
        }
        .tm-modal-close {
          position: relative; z-index: 1;
          width: 32px; height: 32px;
          border: 1px solid rgba(255, 255, 255, .24);
          border-radius: 9px; background: rgba(255,255,255,.08);
          color: #fff; font-size: 20px; line-height: 1;
          cursor: pointer; transition: background .18s ease, transform .18s ease;
          display: flex; align-items: center; justify-content: center;
        }
        .tm-modal-close:hover { background: rgba(255,255,255,.18); transform: rotate(90deg); }
        .tm-modal-body { padding: 24px 26px; }
        .tm-modal-foot {
          padding: 18px 26px;
          display: flex; gap: 10px;
          border-top: 1px solid var(--line);
          background: #FAFBFC;
        }
        .tm-modal-foot .tm-btn { flex: 1; justify-content: center; }

        /* TOAST */
        .tm-toast {
          position: fixed; bottom: 26px; right: 26px; z-index: 9999;
          display: flex; align-items: center; gap: 10px;
          padding: 13px 20px; border-radius: 11px;
          font-size: 13px; font-weight: 600; color: #fff;
          box-shadow: 0 14px 34px rgba(0, 0, 0, .22);
          animation: tm-toastin .3s ease both;
        }
        .tm-toast.success { background: #16A34A; }
        .tm-toast.error   { background: #DC2626; }
        @keyframes tm-toastin {
          from { opacity: 0; transform: translateY(12px); }
          to   { opacity: 1; transform: translateY(0); }
        }

        /* RESPONSIVE */
        @media (max-width: 1050px) {
          .tm-stats { grid-template-columns: repeat(2, 1fr); }
        }
        @media (max-width: 700px) {
          .tm-header { flex-direction: column; align-items: stretch; }
          .tm-stats { grid-template-columns: 1fr; }
          .tm-form-grid { grid-template-columns: 1fr; }
          .tm-filters { width: 100%; }
          .tm-search { width: 100%; }
          .tm-select-filter { flex: 1; }
          /* phones: search on its own row, the two filters share the next one */
          .tm-search-wrap { flex: 1 1 100%; }
          .tm-select-filter { flex: 1 1 0; min-width: 0; }
        }

        @media (prefers-reduced-motion: reduce) {
          .tm-stat, .tm-modal, .tm-overlay, .tm-toast, .tm-spinner { animation: none !important; }
          .tm-stat:hover, .tm-btn:hover, .tm-action-btn:hover, .tm-refresh:hover { transform: none; }
          .tm-progress-fill { transition: none; }
        }
      `}</style>

      <div className="tm-root">
        {/* ============ HEADER ============ */}
        <div className="tm-header">
          <div>
            <div className="tm-eyebrow">YANG KHOR HUMAN RESOURCE OFFICE</div>
            <h1 className="tm-title">Task Management</h1>
            <p className="tm-subtitle">
              Track task progress, assignments, and deadlines across your teams.
            </p>
            <div className="tm-rule" />
          </div>
        </div>

        {/* ============ STATS ============ */}
        <div className="tm-stats">
          {statCards.map((s, i) => (
            <div
              className="tm-stat"
              key={i}
              style={{ animationDelay: `${i * 0.06}s` }}
            >
              <div className="tm-stat-icon" style={{ background: s.bg, color: s.color }}>
                <Icon path={s.icon} size={22} />
              </div>
              <div>
                <div className="tm-stat-label">{s.label}</div>
                <div className="tm-stat-number">{s.value}</div>
                <div className="tm-stat-text">{s.sub}</div>
              </div>
            </div>
          ))}
        </div>

        {/* ============ CREATE TASK (ADMIN & DEPT HEADS) ============ */}
        {canCreateTasks && (
          <div className="tm-card">
            <div className="tm-card-head">
              <h2 className="tm-card-title">
                <span className="tm-card-title-icon">
                  <Icon path={icons.plus} size={18} />
                </span>
                Create New Task
              </h2>
            </div>
            <div className="tm-card-body">
              <div className="tm-form-grid">
                <div className="tm-field">
                  <label className="tm-label">Task Title</label>
                  <input
                    className="tm-input"
                    type="text"
                    placeholder="Enter task title"
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                  />
                </div>
                <div className="tm-field">
                  <label className="tm-label">Priority</label>
                  <ThemedSelect aria-label="Priority"
                    className="tm-select"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                  >
                    <option value="LOW">Low Priority</option>
                    <option value="MEDIUM">Medium Priority</option>
                    <option value="HIGH">High Priority</option>
                    <option value="URGENT">Urgent</option>
                  </ThemedSelect>
                </div>
                <div className="tm-field">
                  <label className="tm-label">Main Project</label>
                  <ThemedSelect aria-label="Main project"
                    className="tm-select"
                    value={selectedProject}
                    onChange={(e) => setSelectedProject(e.target.value)}
                  >
                    <option value="">Select Main Project</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </ThemedSelect>
                </div>
                <div className="tm-field">
                  <label className="tm-label">Sub-Project (Optional)</label>
                  <ThemedSelect aria-label="Sub-project"
                    className="tm-select"
                    value={selectedSubProject}
                    onChange={(e) => setSelectedSubProject(e.target.value)}
                    disabled={!selectedProject}
                  >
                    <option value="">Select Sub-Project</option>
                    {subProjects.map((sp) => (
                      <option key={sp.id} value={sp.id}>{sp.name}</option>
                    ))}
                  </ThemedSelect>
                </div>
                
                {/* UPDATED: Assign to Head Dropdown filters by Project Department */}
                <div className="tm-field">
                  <label className="tm-label">Assign to Head (Optional)</label>
                  <ThemedSelect aria-label="Department head"
                    className="tm-select"
                    value={selectedHead}
                    onChange={(e) => setSelectedHead(e.target.value)}
                    disabled={!selectedProject}
                  >
                    <option value="">Auto-Assign to Dept Head</option>
                    {getDeptHeadsForProject(selectedProject).map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.first_name} {h.last_name} - {h.role} ({h.department_name})
                      </option>
                    ))}
                  </ThemedSelect>
                </div>

                <div className="tm-field">
                  <label className="tm-label">Deadline</label>
                  <input
                    className="tm-input"
                    type="date"
                    value={generalDeadline}
                    onChange={(e) => setGeneralDeadline(e.target.value)}
                  />
                </div>
                <div className="tm-field tm-full">
                  <label className="tm-label">Description</label>
                  <textarea
                    className="tm-textarea"
                    placeholder="Describe the task requirements…"
                    value={newTaskDesc}
                    onChange={(e) => setNewTaskDesc(e.target.value)}
                  />
                </div>
                <div className="tm-full">
                  <ThemeButton variant="primary" size="md" icon={<Icon path={icons.plus} size={16} />} className="tm-btn tm-btn-primary" onClick={createTask} text="Create Task" />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============ TASK LIST ============ */}
        <div className="tm-card">
          <div className="tm-toolbar">
            <h2 className="tm-section-title">
              Task Details & Timeline
              <span className="tm-count-pill">
                {filteredTasks.length} shown
              </span>
            </h2>
            <div className="tm-filters">
              <div className="tm-search-wrap">
                <span className="tm-search-icon">
                  <Icon path={icons.search} size={16} />
                </span>
                <input
                  className="tm-search"
                  placeholder="Search tasks…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <ThemedSelect size="sm" aria-label="Filter by status"
                className="tm-select-filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                {statusOptions.map((s) => (
                  <option key={s} value={s}>
                    {s === 'ALL' ? 'All Status' : formatStatus(s)}
                  </option>
                ))}
              </ThemedSelect>
              <ThemedSelect size="sm" aria-label="Filter by priority"
                className="tm-select-filter"
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
              >
                <option value="ALL">All Priority</option>
                <option value="URGENT">Urgent</option>
                <option value="HIGH">High</option>
                <option value="MEDIUM">Medium</option>
                <option value="LOW">Low</option>
              </ThemedSelect>
              <ThemeButton variant="ghost" size="sm" icon={<Icon path={icons.refresh} size={15} />} className="tm-refresh" onClick={fetchTasks} text="Refresh" />
            </div>
          </div>

          {loading ? (
            <div className="tm-loading">
              <div className="tm-spinner" />
              Loading tasks…
            </div>
          ) : filteredTasks.length === 0 ? (
            <div className="tm-empty">
              <div className="tm-empty-icon">
                <Icon path={icons.clipboard} size={28} />
              </div>
              <div style={{ fontWeight: 600, color: '#374151' }}>
                No tasks found
              </div>
              <div style={{ fontSize: 12 }}>
                {canCreateTasks
                  ? 'Create a new task to get started'
                  : 'Try adjusting your search or filters'}
              </div>
            </div>
          ) : (
            <div className="tm-table-wrap">
              <table className="tm-table">
                <thead>
                  <tr>
                    <th style={{ minWidth: 280 }}>Task Details & Timeline</th>
                    <th className="center">Priority</th>
                    <th className="center" style={{ width: 170 }}>Progress</th>
                    <th className="center">Current Stage</th>
                    <th className="center">Assigned To</th>
                    <th className="center" style={{ width: 220 }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTasks.map((task) => {
                    const pMeta = getPriorityStyle(task.priority);
                    const sMeta = getStatusStyle(task.status);
                    const progress = Number(task.progress || 0);
                    const assignee = getAssignedUser(task);

                    return (
                      <tr key={task.id}>
                        {/* TASK DETAILS */}
                        <td>
                          <div className="tm-task-title">{task.title}</div>
                          <div className="tm-task-desc">
                            {task.description || 'No description'}
                          </div>

                          <div className="tm-timeline">
                            {task.project_info && (
                              <div className="tm-timeline-row">
                                <Icon path={icons.calendar} size={11} />
                                <span>
                                  <strong>Project:</strong>{' '}
                                  {task.project_info.start_date}
                                  {' → '}
                                  {task.project_info.end_date}
                                </span>
                              </div>
                            )}
                            {task.assigned_date && (
                              <div className="tm-timeline-row">
                                <Icon path={icons.clock} size={11} />
                                <span>
                                  <strong>Assigned:</strong>{' '}
                                  {formatDate(task.assigned_date)}
                                </span>
                              </div>
                            )}
                            {task.deadline && (
                              <div className="tm-timeline-row">
                                <Icon path={icons.flag} size={11} />
                                <span>
                                  <strong>Deadline:</strong>{' '}
                                  {formatDate(task.deadline)}
                                </span>
                              </div>
                            )}
                          </div>

                          {task.delay_reason && (
                            <div className="tm-delay-box">
                              <Icon path={icons.alert} size={13} />
                              <span>
                                <strong>Delay:</strong> {task.delay_reason}
                              </span>
                            </div>
                          )}
                        </td>

                        {/* PRIORITY */}
                        <td className="center">
                          <span
                            className="tm-badge"
                            style={{ background: pMeta.bg, color: pMeta.text }}
                          >
                            <span
                              className="tm-badge-dot"
                              style={{ background: pMeta.dot }}
                            />
                            {pMeta.label}
                          </span>
                        </td>

                        {/* PROGRESS */}
                        <td className="center">
                          <div className="tm-progress-row">
                            <div className="tm-progress-track">
                              <div
                                className="tm-progress-fill"
                                style={{
                                  width: `${progress}%`,
                                  background:
                                    progress === 100
                                      ? 'linear-gradient(90deg, #22C55E, #16A34A)'
                                      : 'linear-gradient(90deg, #E0B04A, #C99A32)',
                                }}
                              />
                            </div>
                            <span className="tm-progress-label">{progress}%</span>
                          </div>
                        </td>

                        {/* STATUS */}
                        <td className="center">
                          <span
                            className="tm-badge"
                            style={{ background: sMeta.bg, color: sMeta.text }}
                          >
                            <span
                              className="tm-badge-dot"
                              style={{ background: sMeta.dot }}
                            />
                            {formatStatus(task.status)}
                          </span>
                        </td>

                        {/* ASSIGNED */}
                        <td className="center">
                          {assignee && assignee !== '—' ? (
                            <span className="tm-assignee">
                              <span className="tm-assignee-avatar">
                                {getInitials(assignee)}
                              </span>
                              <span className="tm-assignee-name">{assignee}</span>
                            </span>
                          ) : (
                            <span style={{ color: '#D1D5DB', fontStyle: 'italic', fontSize: 12 }}>
                              Unassigned
                            </span>
                          )}
                        </td>

                        {/* ACTIONS */}
                        <td className="center">
                          {/* ================= HEAD / ADMIN ================= */}
                          {(userRole === 'HEAD' || ['ADMIN', 'SYSTEM_ANALYST', 'SERVICE_MGR', 'HR_HEAD', 'BUSINESS_ANALYST_HEAD', 'INFRA_ANALYST'].includes(userRole)) && (
                            <div className="tm-action-panel">
                              {task.status === 'ASSIGNED_TO_HEAD' && (
                                <ThemeButton variant="primary" size="sm" icon={<Icon path={icons.play} size={14} />}
                                  className="tm-action-btn tm-action-primary"
                                  onClick={() =>
                                    updateTaskStatus(task.id, {
                                      status: 'IN_PROGRESS',
                                      progress: 0,
                                    })
                                  } text="Start My Work" />
                              )}

                              {task.status === 'IN_PROGRESS' && (
                                <div className="tm-action-box">
                                  <div className="tm-action-box-title">My Progress</div>
                                  <div className="tm-progress-row" style={{ marginBottom: 10 }}>
                                    <input
                                      type="range"
                                      min="0"
                                      max="100"
                                      value={task.progress || 0}
                                      onChange={(e) =>
                                        updateTaskStatus(task.id, {
                                          progress: e.target.value,
                                        })
                                      }
                                      className="tm-range"
                                    />
                                    <span
                                      className="tm-progress-label"
                                      style={{ minWidth: 42 }}
                                    >
                                      {task.progress || 0}%
                                    </span>
                                  </div>

                                  <div className="tm-divider-dashed" />

                                  <div className="tm-action-box-title gold">
                                    Assign to Team Lead
                                  </div>
                                  <ThemedSelect size="sm" aria-label="Team lead"
                                    value={selectedLeadMap[task.id] || ''}
                                    onChange={(e) =>
                                      setSelectedLeadMap({
                                        ...selectedLeadMap,
                                        [task.id]: e.target.value,
                                      })
                                    }
                                    className="tm-small-input"
                                  >
                                    <option value="">Select Team Lead</option>
                                    {users
                                      .filter((u) => u.role === 'TEAM_LEAD')
                                      .map((l) => (
                                        <option key={l.id} value={l.id}>
                                          {l.username}
                                        </option>
                                      ))}
                                  </ThemedSelect>
                                  <input
                                    type="date"
                                    value={leadDeadlineMap[task.id] || ''}
                                    onChange={(e) =>
                                      setLeadDeadlineMap({
                                        ...leadDeadlineMap,
                                        [task.id]: e.target.value,
                                      })
                                    }
                                    className="tm-small-input"
                                  />
                                  <ThemeButton variant="primary" size="sm" icon={<Icon path={icons.send} size={13} />}
                                    className="tm-action-btn tm-action-gold"
                                    onClick={() => {
                                      if (selectedLeadMap[task.id]) {
                                        updateTaskStatus(task.id, {
                                          assigned_to_lead: selectedLeadMap[task.id],
                                          lead_deadline: leadDeadlineMap[task.id],
                                          status: 'ASSIGNED_TO_LEAD',
                                        });
                                      } else {
                                        showToast('Please select a Team Lead first', 'error');
                                      }
                                    }} text="Assign Task" />

                                  <ThemeButton variant="soft-warning" size="sm" icon={<Icon path={icons.alert} size={13} />}
                                    className="tm-action-btn tm-action-soft"
                                    style={{ marginTop: 7 }}
                                    onClick={() => openDelayModal(task.id)} text="Report Delay" />
                                </div>
                              )}

                              {(task.status === 'ASSIGNED_TO_LEAD' ||
                                task.status === 'VERIFIED_BY_LEAD') && (
                                <div className="tm-info-pill">
                                  <Icon path={icons.clock} size={13} />
                                  With Lead:{' '}
                                  <strong>{task.assigned_to_lead_name || '—'}</strong>
                                </div>
                              )}

                              {task.status === 'TEST_PASSED' && (
                                <ThemeButton variant="success" size="sm" icon={<Icon path={icons.check} size={14} />}
                                  className="tm-action-btn tm-action-success"
                                  onClick={() =>
                                    updateTaskStatus(task.id, {
                                      status: 'FINAL_COMPLETED',
                                      progress: 100,
                                    })
                                  } text="Finalize Task" />
                              )}
                            </div>
                          )}

                          {/* ================= TEAM LEAD ================= */}
                          {userRole === 'TEAM_LEAD' && (
                            <div className="tm-action-panel">
                              {(task.status === 'ASSIGNED_TO_LEAD' ||
                                task.status === 'VERIFIED_BY_LEAD') && (
                                <>
                                  <ThemedSelect size="sm" aria-label="Developer"
                                    value={selectedDevMap[task.id] || ''}
                                    onChange={(e) =>
                                      setSelectedDevMap({
                                        ...selectedDevMap,
                                        [task.id]: e.target.value,
                                      })
                                    }
                                    className="tm-small-input"
                                  >
                                    <option value="">Select Developer</option>
                                    {users
                                      .filter((u) => u.role === 'DEVELOPER')
                                      .map((d) => (
                                        <option key={d.id} value={d.id}>
                                          {d.username}
                                        </option>
                                      ))}
                                  </ThemedSelect>
                                  <ThemeButton variant="primary" size="sm" icon={<Icon path={icons.user} size={13} />}
                                    className="tm-action-btn tm-action-gold"
                                    onClick={() =>
                                      updateTaskStatus(task.id, {
                                        assigned_to_dev: selectedDevMap[task.id],
                                        status: 'ASSIGNED_TO_DEV',
                                      })
                                    } text="Assign Developer" />
                                </>
                              )}

                              {task.status === 'COMPLETED' && (
                                <>
                                  <ThemedSelect size="sm" aria-label="Tester"
                                    value={selectedTesterMap[task.id] || ''}
                                    onChange={(e) =>
                                      setSelectedTesterMap({
                                        ...selectedTesterMap,
                                        [task.id]: e.target.value,
                                      })
                                    }
                                    className="tm-small-input"
                                  >
                                    <option value="">Select Tester</option>
                                    {users
                                      .filter((u) => u.role === 'TESTER')
                                      .map((t) => (
                                        <option key={t.id} value={t.id}>
                                          {t.username}
                                        </option>
                                      ))}
                                  </ThemedSelect>
                                  <ThemeButton variant="primary" size="sm" icon={<Icon path={icons.send} size={13} />}
                                    className="tm-action-btn tm-action-purple"
                                    onClick={() =>
                                      updateTaskStatus(task.id, {
                                        assigned_to_tester: selectedTesterMap[task.id],
                                        status: 'ASSIGNED_TO_TESTER',
                                      })
                                    } text="Send to Tester" />
                                </>
                              )}
                            </div>
                          )}

                          {/* ================= TESTER ================= */}
                          {userRole === 'TESTER' && task.status === 'ASSIGNED_TO_TESTER' && (
                            <div className="tm-action-panel">
                              <ThemeButton variant="success" size="sm" icon={<Icon path={icons.check} size={14} />}
                                className="tm-action-btn tm-action-success"
                                onClick={() => handleTesterAction(task.id, 'TEST_PASSED')} text="Pass Test" />
                              <ThemeButton variant="danger" size="sm" icon={<Icon path={icons.x} size={14} />}
                                className="tm-action-btn tm-action-danger"
                                onClick={async () => {
                                  const reason = await appPrompt({
                                    tone: 'error', title: 'Fail this test?', multiline: true,
                                    message: 'Describe the issue so the developer can fix it.',
                                    placeholder: 'e.g. Saving the form shows a blank page', confirmText: 'Mark as failed',
                                    requiredMessage: 'Please describe the issue.',
                                  });
                                  if (reason) handleTesterAction(task.id, 'TEST_FAILED', reason);
                                }} text="Fail Test" />
                            </div>
                          )}

                          {/* ================= DEVELOPER ================= */}
                          {userRole === 'DEVELOPER' && task.status === 'ASSIGNED_TO_DEV' && (
                            <div className="tm-action-panel">
                              <ThemeButton variant="primary" size="sm" icon={<Icon path={icons.check} size={14} />}
                                className="tm-action-btn tm-action-primary"
                                onClick={() =>
                                  updateTaskStatus(task.id, {
                                    status: 'COMPLETED',
                                    progress: 90,
                                  })
                                } text="Mark Complete" />
                            </div>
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

        {/* ============ DELAY MODAL ============ */}
        {isDelayModalOpen && (
          <div
            className="tm-overlay"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setIsDelayModalOpen(false);
            }}
          >
            <div className="tm-modal">
              <div className="tm-modal-head">
                <h3 className="tm-modal-title">
                  <Icon path={icons.alert} size={18} />
                  Report Task Delay
                </h3>
                <button
                  className="tm-modal-close"
                  onClick={() => setIsDelayModalOpen(false)}
                  aria-label="Close"
                >
                  ×
                </button>
              </div>
              <div className="tm-modal-body">
                <p
                  style={{
                    marginTop: 0,
                    marginBottom: 14,
                    color: '#6B7280',
                    fontSize: 13,
                    lineHeight: 1.55,
                  }}
                >
                  Please provide a reason for delaying this task. This will be
                  visible to admins and the assigned team.
                </p>
                <textarea
                  className="tm-textarea"
                  value={delayReasonText}
                  onChange={(e) => setDelayReasonText(e.target.value)}
                  placeholder="Enter delay reason…"
                  style={{ minHeight: 120 }}
                />
              </div>
              <div className="tm-modal-foot">
                <ThemeButton variant="ghost" size="md"
                  className="tm-btn tm-action-soft"
                  onClick={() => setIsDelayModalOpen(false)} text="Cancel" />
                <ThemeButton variant="primary" size="md" icon={<Icon path={icons.check} size={15} />} className="tm-btn tm-btn-primary" onClick={saveDelayReason} text="Submit" />
              </div>
            </div>
          </div>
        )}

        {/* TOAST */}
        {toast && (
          <div className={`tm-toast ${toast.type}`}>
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

export default TaskManagement;