import { appConfirm } from './AppDialog';
import React, { useEffect, useState, useMemo } from 'react';
import axios from 'axios';
import { API_ORIGIN } from '../config';
import ThemedSelect from './ThemedSelect';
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
  doc: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /><path d="M16 13H8" /><path d="M16 17H8" /><path d="M10 9H8" /></>,
  plus: <><path d="M12 5v14" /><path d="M5 12h14" /></>,
  edit: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></>,
  trash: <><path d="M3 6h18" /><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /></>,
  check: <><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><path d="M22 4L12 14.01l-3-3" /></>,
  x: <><circle cx="12" cy="12" r="10" /><path d="M15 9l-6 6" /><path d="M9 9l6 6" /></>,
  users: <><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></>,
  calendar: <><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4" /><path d="M8 2v4" /><path d="M3 10h18" /></>,
  save: <><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" /><path d="M17 21v-8H7v8" /><path d="M7 3v5h8" /></>,
  download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="M7 10l5 5 5-5" /><path d="M12 15V3" /></>,
  file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /></>,
  inbox: <><path d="M22 12h-6l-2 3h-4l-2-3H2" /><path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" /></>,
  clipboard: <><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" /><rect x="8" y="2" width="8" height="4" rx="1" /><path d="M9 12h6" /><path d="M9 16h6" /></>,
  folder: <><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" /></>,
  eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  alert: <><circle cx="12" cy="12" r="10" /><path d="M12 8v4" /><path d="M12 16h.01" /></>,
};

/* ------------------------------------------------------------------ */
/*  HELPERS                                                            */
/* ------------------------------------------------------------------ */
const formatDate = (date) => {
  if (!date) return '—';
  try {
    return new Date(date).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch { return date; }
};

const formatLongDate = (date) => {
  if (!date) return '—';
  try {
    return new Date(date).toLocaleDateString('en-GB', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  } catch { return date; }
};

const getInitials = (name = '') => {
  const p = name.trim().split(/\s+/).filter(Boolean);
  if (!p.length) return 'U';
  if (p.length === 1) return p[0].substring(0, 2).toUpperCase();
  return `${p[0][0]}${p[p.length - 1][0]}`.toUpperCase();
};

const getAssignee = (task) =>
  task.assigned_to_dev_name ||
  task.assigned_to_lead_name ||
  task.assigned_to_head_name ||
  task.assigned_to_name ||
  'Unassigned';

const getStatusLabel = (s) => {
  if (!s) return 'Unknown';
  return s.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
};

const isCompleted = (task) =>
  task.status === 'COMPLETED' || task.status === 'FINAL_COMPLETED';

const getReason = (task) => {
  if (task.delay_reason) return task.delay_reason;
  if (task.test_feedback) return `Issue: ${task.test_feedback}`;
  if (!isCompleted(task)) return 'In Progress';
  return '—';
};

/* ------------------------------------------------------------------ */
/*  MAIN COMPONENT                                                     */
/* ------------------------------------------------------------------ */
const MoM = () => {
  const [projects, setProjects] = useState([]);
  const [subProjects, setSubProjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [moms, setMoms] = useState([]);
  const [relatedTasks, setRelatedTasks] = useState([]);

  const [selectedProject, setSelectedProject] = useState('');
  const [selectedSubProject, setSelectedSubProject] = useState('');

  const [newTitle, setNewTitle] = useState('');
  const [newDate, setNewDate] = useState('');
  const [selectedAttendees, setSelectedAttendees] = useState([]);
  const [generalNotes, setGeneralNotes] = useState('');

  const [isEditing, setIsEditing] = useState(false);
  const [editId, setEditId] = useState(null);

  const [loadingProjects, setLoadingProjects] = useState(false);
  const [loadingSubProjects, setLoadingSubProjects] = useState(false);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [loadingTasks, setLoadingTasks] = useState(false);
  const [loadingMoms, setLoadingMoms] = useState(false);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showAttendees, setShowAttendees] = useState(true);
  const [attendeeSearch, setAttendeeSearch] = useState('');

  /* ---------------- AUTH ---------------- */
  const getAuthHeaders = () => {
    const token = localStorage.getItem('access_token');
    return {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    };
  };

  /* ---------------- LOAD ---------------- */
  useEffect(() => {
    fetchProjects();
    fetchUsers();
  }, []);

  useEffect(() => {
    if (!selectedProject) {
      setSubProjects([]);
      setSelectedSubProject('');
      setRelatedTasks([]);
      setMoms([]);
      return;
    }
    setSelectedSubProject('');
    fetchSubProjects(selectedProject);
    fetchRelatedTasks(selectedProject, '');
    fetchMoms(selectedProject);
  }, [selectedProject]);

  useEffect(() => {
    if (!selectedProject) return;
    fetchRelatedTasks(selectedProject, selectedSubProject);
  }, [selectedSubProject]);

  const fetchProjects = async () => {
    setLoadingProjects(true);
    setError('');
    try {
      const res = await axios.get(`${API_BASE_URL}/api/projects/`, { headers: getAuthHeaders() });
      setProjects(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load projects.');
    } finally {
      setLoadingProjects(false);
    }
  };

  const fetchSubProjects = async (projectId) => {
    setLoadingSubProjects(true);
    try {
      const res = await axios.get(`${API_BASE_URL}/api/subprojects/?project=${projectId}`, { headers: getAuthHeaders() });
      setSubProjects(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setSubProjects([]);
      setError(err.response?.data?.detail || 'Failed to load modules.');
    } finally {
      setLoadingSubProjects(false);
    }
  };

  const fetchUsers = async () => {
    setLoadingUsers(true);
    try {
      const res = await axios.get(`${API_BASE_URL}/api/users/`, { headers: getAuthHeaders() });
      setUsers(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setUsers([]);
      setError(err.response?.data?.detail || 'Failed to load users.');
    } finally {
      setLoadingUsers(false);
    }
  };

  const fetchRelatedTasks = async (projectId, subProjectId = '') => {
    if (!projectId) { setRelatedTasks([]); return; }
    setLoadingTasks(true);
    try {
      let url = `${API_BASE_URL}/api/tasks/?project=${projectId}`;
      if (subProjectId) url += `&sub_project=${subProjectId}`;
      const res = await axios.get(url, { headers: getAuthHeaders() });
      setRelatedTasks(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setRelatedTasks([]);
      setError(err.response?.data?.detail || 'Failed to load tasks.');
    } finally {
      setLoadingTasks(false);
    }
  };

  const fetchMoms = async (projectId) => {
    if (!projectId) { setMoms([]); return; }
    setLoadingMoms(true);
    try {
      const res = await axios.get(`${API_BASE_URL}/api/moms/?project=${projectId}`, { headers: getAuthHeaders() });
      setMoms(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setMoms([]);
      setError(err.response?.data?.detail || 'Failed to load previous MoMs.');
    } finally {
      setLoadingMoms(false);
    }
  };

  /* ---------------- CONTENT ---------------- */
  const combineContent = () => {
    let finalContent = '';
    finalContent += 'GENERAL DISCUSSION & NOTES:\n';
    finalContent += '----------------------------------------\n';
    finalContent += `${generalNotes?.trim() || 'No general notes.'}\n\n`;
    finalContent += 'ATTENDEES:\n';
    finalContent += '----------------------------------------\n';
    const attendeeNames = users
      .filter((u) => selectedAttendees.includes(u.id))
      .map((u) => u.username);
    if (attendeeNames.length > 0) {
      attendeeNames.forEach((n) => { finalContent += `- ${n}\n`; });
    } else {
      finalContent += 'No attendees selected.\n';
    }
    finalContent += '\n';
    finalContent += 'ACTION ITEMS / TASK SUMMARY:\n';
    finalContent += '----------------------------------------\n';
    finalContent += '| Task Title | Assigned To | Status | Deadline | Reason / Remarks |\n';
    finalContent += '|------------|-------------|--------|----------|------------------|\n';
    relatedTasks.forEach((task) => {
      const title = task.title || task.task_title || '-';
      const assignee = getAssignee(task);
      const status = task.status || 'UNKNOWN';
      const deadline = task.deadline || '-';
      const reason = getReason(task);
      finalContent += `| ${title} | ${assignee} | ${status} | ${deadline} | ${reason} |\n`;
    });
    if (relatedTasks.length === 0) {
      finalContent += '| No tasks | - | - | - | - |\n';
    }
    return finalContent;
  };

  const handleSubmit = async () => {
    setError(''); setSuccess('');
    if (!selectedProject) return setError('Please select a project.');
    if (!newTitle.trim()) return setError('Please enter the meeting title.');
    if (!newDate) return setError('Please select the meeting date.');

    const combinedContent = combineContent();
    const url = isEditing
      ? `${API_BASE_URL}/api/moms/${editId}/update/`
      : `${API_BASE_URL}/api/moms/create/`;
    const method = isEditing ? 'put' : 'post';

    setSaving(true);
    try {
      await axios[method](url, {
        project: selectedProject,
        sub_project: selectedSubProject || null,
        title: newTitle.trim(),
        date: newDate,
        content: combinedContent,
        attendees: selectedAttendees,
      }, { headers: getAuthHeaders() });

      setSuccess(isEditing ? 'MoM updated successfully.' : 'MoM created successfully.');
      resetForm();
      await fetchMoms(selectedProject);
      setTimeout(() => setSuccess(''), 4000);
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.detail || 'Failed to save MoM.');
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (mom) => {
    setIsEditing(true);
    setEditId(mom.id);
    setNewTitle(mom.title || '');
    setNewDate(mom.date || '');

    if (Array.isArray(mom.attendees)) {
      const ids = mom.attendees.map((a) => (typeof a === 'object' ? a.id : a));
      setSelectedAttendees(ids);
    } else setSelectedAttendees([]);

    let notes = '';
    if (mom.content) {
      const startMarker = 'GENERAL DISCUSSION & NOTES:';
      const actionMarker = 'ACTION ITEMS / TASK SUMMARY:';
      const s = mom.content.indexOf(startMarker);
      const a = mom.content.indexOf(actionMarker);
      if (s !== -1 && a !== -1) {
        notes = mom.content.substring(s + startMarker.length, a).replace(/^-+\s*/gm, '').trim();
      }
    }
    setGeneralNotes(notes);

    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const deleteMom = async (id) => {
    if (!(await appConfirm({ tone: 'danger', title: 'Delete these minutes?', message: 'This Minutes of Meeting record will be permanently removed.', confirmText: 'Delete' }))) return;
    setError(''); setSuccess('');
    try {
      await axios.delete(`${API_BASE_URL}/api/moms/${id}/delete/`, { headers: getAuthHeaders() });
      setSuccess('MoM deleted successfully.');
      await fetchMoms(selectedProject);
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to delete MoM.');
    }
  };

  const resetForm = () => {
    setIsEditing(false);
    setEditId(null);
    setNewTitle('');
    setNewDate('');
    setGeneralNotes('');
    setSelectedAttendees([]);
    setSelectedSubProject('');
  };

  const toggleAttendee = (userId) => {
    setSelectedAttendees((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const selectAllAttendees = () => setSelectedAttendees(users.map((u) => u.id));
  const clearAttendees = () => setSelectedAttendees([]);

  /* ---------------- Derived ---------------- */
  const filteredUsers = useMemo(() => {
    const term = attendeeSearch.trim().toLowerCase();
    if (!term) return users;
    return users.filter(
      (u) =>
        (u.username || '').toLowerCase().includes(term) ||
        (u.role || '').toLowerCase().includes(term)
    );
  }, [users, attendeeSearch]);

  const totalMoms = moms.length;
  const totalTasks = relatedTasks.length;
  const completedTasks = relatedTasks.filter((t) => isCompleted(t)).length;
  const inProgressTasks = totalTasks - completedTasks;

  const statCards = [
    { label: 'MEETINGS', value: totalMoms, sub: 'Recorded MoMs', icon: icons.doc, color: '#C99A32', bg: '#FCF5E7' },
    { label: 'ACTION ITEMS', value: totalTasks, sub: 'Tasks linked', icon: icons.clipboard, color: '#3B82F6', bg: '#DBEAFE' },
    { label: 'COMPLETED', value: completedTasks, sub: 'Finished tasks', icon: icons.check, color: '#16A34A', bg: '#DCFCE7' },
    { label: 'IN PROGRESS', value: inProgressTasks, sub: 'Still active', icon: icons.alert, color: '#F59E0B', bg: '#FEF3C7' },
  ];

  /* ---------------- Render ---------------- */
  return (
    <>
      <style>{`
        .mom-root {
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
        .mom-root * { box-sizing: border-box; }

        /* HEADER */
        .mom-header { margin-bottom: 22px; }
        .mom-eyebrow {
          color: var(--gold); font-size: 10px; font-weight: 700;
          letter-spacing: 1.6px; margin-bottom: 7px;
        }
        .mom-title {
          margin: 0; color: var(--navy);
          font-family: Georgia, "Times New Roman", serif;
          font-size: 30px; line-height: 1.15; font-weight: 700;
        }
        .mom-subtitle { margin: 8px 0 0; color: var(--muted); font-size: 13px; }
        .mom-rule { width: 72px; height: 2px; margin-top: 16px; position: relative; border-radius: 2px; background: linear-gradient(90deg, #38b6e8, rgba(42, 154, 203, 0)); }
        .mom-rule::after { content: ""; position: absolute; left: -3px; top: -3px; width: 8px; height: 8px; background: #38b6e8; transform: rotate(45deg); box-shadow: 0 0 8px rgba(56, 182, 232, .7); }

        /* STATS */
        .mom-stats {
          display: grid; grid-template-columns: repeat(4, 1fr);
          gap: 14px; margin-bottom: 22px;
        }
        .mom-stat {
          padding: 18px; display: flex; align-items: center; gap: 14px;
          background: #fff; border: 1px solid var(--line);
          border-radius: 12px;
          box-shadow: 0 3px 12px rgba(20, 43, 62, .04);
          transition: transform .2s ease, box-shadow .2s ease;
          animation: mom-fadein .5s ease both;
        }
        .mom-stat:hover {
          transform: translateY(-3px);
          box-shadow: 0 12px 26px rgba(20, 43, 62, .09);
        }
        .mom-stat-icon {
          width: 46px; height: 46px; min-width: 46px;
          display: flex; align-items: center; justify-content: center;
          border-radius: 11px;
        }
        .mom-stat-label {
          color: var(--muted); font-size: 10px; font-weight: 700;
          letter-spacing: .8px;
        }
        .mom-stat-number {
          margin-top: 3px; color: var(--navy);
          font-family: Georgia, serif; font-size: 24px; font-weight: 700;
          line-height: 1;
        }
        .mom-stat-text { color: var(--muted); font-size: 11px; margin-top: 4px; }

        @keyframes mom-fadein {
          from { opacity: 0; transform: translateY(10px); }
          to   { opacity: 1; transform: translateY(0); }
        }

        /* CARD */
        .mom-card {
          background: #fff; border: 1px solid var(--line);
          border-radius: 14px;
          box-shadow: 0 4px 18px rgba(20, 43, 62, .05);
          overflow: hidden; margin-bottom: 22px;
        }
        .mom-card-head {
          padding: 18px 24px;
          background: linear-gradient(135deg, #0A2542 0%, #153E66 100%);
          color: #fff;
          display: flex; align-items: center; justify-content: space-between;
          gap: 12px; flex-wrap: wrap;
          position: relative; overflow: hidden;
        }
        .mom-card-head::before {
          content: ""; position: absolute;
          right: -60px; top: -60px; width: 220px; height: 220px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(201,154,50,.28), transparent 65%);
          pointer-events: none;
        }
        .mom-card-title {
          position: relative; z-index: 1;
          display: flex; align-items: center; gap: 10px;
          margin: 0; font-family: Georgia, serif; font-size: 17px; font-weight: 700;
        }
        .mom-card-title-icon {
          width: 36px; height: 36px; border-radius: 10px;
          background: rgba(201, 154, 50, .22);
          border: 1px solid rgba(201, 154, 50, .4);
          color: #F2D48A;
          display: flex; align-items: center; justify-content: center;
        }
        .mom-card-body { padding: 24px; }

        /* FIELDS */
        .mom-grid {
          display: grid; grid-template-columns: 1fr 1fr;
          gap: 16px; margin-bottom: 18px;
        }
        .mom-grid-2-1 { grid-template-columns: 2fr 1fr; }
        .mom-field { display: flex; flex-direction: column; gap: 6px; }
        .mom-label {
          color: #4B5563; font-size: 11.5px; font-weight: 700;
          text-transform: uppercase; letter-spacing: .5px;
        }
        .mom-label-req { color: #DC2626; margin-left: 3px; }
        .mom-input, .mom-select, .mom-textarea {
          width: 100%; padding: 12px 14px;
          border: 1.5px solid var(--line); border-radius: 10px;
          outline: none; color: var(--ink); background: #fff;
          font-size: 13.5px; font-family: inherit;
          transition: border-color .18s ease, box-shadow .18s ease, background .18s ease;
        }
        .mom-textarea { resize: vertical; min-height: 130px; line-height: 1.55; }
        .mom-input:focus, .mom-select:focus, .mom-textarea:focus {
          border-color: var(--gold);
          box-shadow: 0 0 0 3px rgba(201, 154, 50, .14);
        }

        /* ATTENDEES */
        .mom-attendees {
          border: 1px solid var(--line); border-radius: 12px;
          overflow: hidden; margin-bottom: 20px;
        }
        .mom-attendees-head {
          padding: 12px 16px;
          background: #F9FAFB;
          display: flex; align-items: center; justify-content: space-between;
          gap: 12px; flex-wrap: wrap;
          border-bottom: 1px solid var(--line);
        }
        .mom-attendees-head-left {
          display: flex; align-items: center; gap: 10px;
          color: var(--navy); font-size: 13.5px; font-weight: 700;
        }
        .mom-attendees-tools { display: flex; gap: 7px; flex-wrap: wrap; align-items: center; }
        .mom-mini-btn {
          display: inline-flex; align-items: center; gap: 5px;
          padding: 5px 11px; border-radius: 7px;
          font-size: 11.5px; font-weight: 600; cursor: pointer;
          border: 1px solid transparent;
          transition: all .15s ease;
        }
        .mom-mini-btn-primary {
          background: var(--gold-soft); color: #8A6A1E;
          border-color: #F0E1BF;
        }
        .mom-mini-btn-primary:hover { background: #F7EBCF; }
        .mom-mini-btn-ghost {
          background: #fff; color: #4B5563;
          border-color: var(--line);
        }
        .mom-mini-btn-ghost:hover { background: #F9FAFB; }

        .mom-attendees-search {
          padding: 10px 16px;
          border-bottom: 1px solid var(--line);
        }
        .mom-attendees-search input {
          width: 100%; padding: 9px 12px;
          border: 1.5px solid var(--line); border-radius: 8px;
          font-size: 12.5px; outline: none;
          font-family: inherit;
          transition: border-color .18s ease, box-shadow .18s ease;
        }
        .mom-attendees-search input:focus {
          border-color: var(--gold);
          box-shadow: 0 0 0 3px rgba(201, 154, 50, .14);
        }

        .mom-attendees-list {
          max-height: 220px; overflow-y: auto;
          padding: 12px 16px;
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
          gap: 8px;
        }
        .mom-attendee {
          display: flex; align-items: center; gap: 9px;
          padding: 9px 11px;
          border-radius: 9px;
          border: 1.5px solid var(--line);
          background: #fff;
          cursor: pointer;
          transition: all .15s ease;
        }
        .mom-attendee:hover { border-color: #D1D5DB; }
        .mom-attendee.checked {
          border-color: var(--gold);
          background: var(--gold-soft);
        }
        .mom-attendee input { accent-color: var(--gold); }
        .mom-attendee-info {
          display: flex; flex-direction: column; gap: 1px;
          min-width: 0;
        }
        .mom-attendee-name {
          color: var(--navy); font-size: 12.5px; font-weight: 600;
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        }
        .mom-attendee-role {
          color: var(--muted); font-size: 10.5px; font-weight: 500;
        }
        .mom-attendees-foot {
          padding: 9px 16px;
          background: #FAFBFC;
          border-top: 1px solid var(--line);
          font-size: 11.5px; color: var(--muted);
          display: flex; align-items: center; justify-content: space-between;
        }
        .mom-attendees-foot strong { color: var(--navy); font-weight: 700; }

        /* TASK PREVIEW */
        .mom-task-card {
          border: 1px solid var(--line); border-radius: 12px;
          overflow: hidden;
        }
        .mom-task-head {
          padding: 14px 18px;
          background: #F9FAFB;
          border-bottom: 1px solid var(--line);
          display: flex; align-items: center; justify-content: space-between;
          gap: 10px; flex-wrap: wrap;
        }
        .mom-task-title {
          display: flex; align-items: center; gap: 10px;
          color: var(--navy); font-size: 14px; font-weight: 700;
        }
        .mom-task-hint { color: var(--muted); font-size: 11.5px; }

        .mom-table-wrap { overflow-x: auto; }
        .mom-table { width: 100%; min-width: 900px; border-collapse: collapse; }
        .mom-table thead th {
          padding: 12px 14px; background: #fff;
          color: var(--muted);
          font-size: 10.5px; font-weight: 700;
          text-align: left; text-transform: uppercase; letter-spacing: .6px;
          border-bottom: 1px solid var(--line);
          white-space: nowrap;
        }
        .mom-table thead th.center { text-align: center; }
        .mom-table tbody td {
          padding: 13px 14px;
          border-bottom: 1px solid #F1F3F6;
          vertical-align: middle; font-size: 12.5px;
          color: #4B5563;
        }
        .mom-table tbody tr:last-child td { border-bottom: none; }
        .mom-table tbody tr:hover { background: #FBFCFE; }
        .mom-table td.center { text-align: center; }

        .mom-task-name {
          color: var(--navy); font-weight: 600;
          font-size: 13px;
        }
        .mom-assignee {
          display: inline-flex; align-items: center; gap: 8px;
        }
        .mom-assignee-avatar {
          width: 26px; height: 26px; min-width: 26px;
          display: flex; align-items: center; justify-content: center;
          border-radius: 50%;
          background: var(--gold-soft); color: var(--navy);
          border: 1.5px solid #EAD9B4;
          font-size: 10px; font-weight: 700;
        }
        .mom-status-pill {
          display: inline-flex; align-items: center; gap: 5px;
          padding: 4px 10px; border-radius: 999px;
          font-size: 10.5px; font-weight: 600;
          white-space: nowrap;
        }
        .mom-status-dot { width: 5px; height: 5px; border-radius: 50%; }
        .mom-reason {
          font-size: 11.5px;
          color: var(--muted);
          max-width: 220px;
        }
        .mom-reason.alert { color: #B91C1C; font-weight: 500; }

        .mom-empty-mini {
          padding: 40px 20px; text-align: center;
          color: var(--muted); font-size: 12.5px;
          display: flex; flex-direction: column; align-items: center; gap: 10px;
        }
        .mom-empty-mini-icon {
          width: 48px; height: 48px; border-radius: 50%;
          background: var(--gold-soft); color: var(--gold);
          display: flex; align-items: center; justify-content: center;
        }

        /* BUTTONS */
        .mom-btn {
          display: inline-flex; align-items: center; gap: 8px;
          height: 44px; padding: 0 22px;
          border: none; border-radius: 10px;
          font-size: 13.5px; font-weight: 600; cursor: pointer;
          transition: transform .18s ease, box-shadow .18s ease, background .18s ease;
        }
        .mom-btn:disabled { opacity: .65; cursor: not-allowed; }
        .mom-btn-primary {
          background: var(--gold); color: #fff;
          box-shadow: 0 8px 20px rgba(201, 154, 50, .34);
        }
        .mom-btn-primary:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 12px 26px rgba(201, 154, 50, .45);
        }
        .mom-btn-ghost {
          background: #fff; color: #4B5563;
          border: 1.5px solid var(--line);
        }
        .mom-btn-ghost:hover:not(:disabled) { background: #F9FAFB; }

        /* ALERTS */
        .mom-alert {
          display: flex; align-items: center; gap: 10px;
          padding: 12px 16px; border-radius: 10px;
          font-size: 13px; font-weight: 500;
          margin-bottom: 16px;
          animation: mom-fadein .3s ease both;
        }
        .mom-alert.error {
          background: #FEF2F2; color: #991B1B;
          border: 1px solid #FECACA;
        }
        .mom-alert.success {
          background: #F0FDF4; color: #166534;
          border: 1px solid #BBF7D0;
        }

        /* PREVIOUS MOM CARDS */
        .mom-list { display: grid; gap: 16px; }
        .mom-item {
          background: #fff; border: 1px solid var(--line);
          border-radius: 14px;
          box-shadow: 0 4px 18px rgba(20, 43, 62, .05);
          overflow: hidden;
          transition: transform .2s ease, box-shadow .2s ease;
          animation: mom-fadein .4s ease both;
        }
        .mom-item:hover {
          transform: translateY(-2px);
          box-shadow: 0 14px 32px rgba(20, 43, 62, .1);
        }
        .mom-item-head {
          padding: 18px 22px;
          border-bottom: 1px solid var(--line);
          display: flex; align-items: flex-start; justify-content: space-between;
          gap: 14px; flex-wrap: wrap;
        }
        .mom-item-title {
          margin: 0; color: var(--navy);
          font-family: Georgia, serif; font-size: 17px; font-weight: 700;
        }
        .mom-item-meta {
          display: flex; align-items: center; gap: 14px;
          margin-top: 8px; flex-wrap: wrap;
          font-size: 12px; color: var(--muted);
        }
        .mom-item-meta span {
          display: inline-flex; align-items: center; gap: 5px;
        }
        .mom-item-actions {
          display: flex; gap: 7px; flex-shrink: 0;
        }
        .mom-icon-btn {
          display: inline-flex; align-items: center; gap: 5px;
          height: 34px; padding: 0 12px;
          border-radius: 8px; border: none;
          font-size: 12px; font-weight: 600; cursor: pointer;
          transition: all .15s ease;
        }
        .mom-icon-btn-edit {
          background: #FEF3C7; color: #92400E;
          border: 1px solid #FDE68A;
        }
        .mom-icon-btn-edit:hover { background: #FDE68A; }
        .mom-icon-btn-del {
          background: #FEE2E2; color: #991B1B;
          border: 1px solid #FECACA;
        }
        .mom-icon-btn-del:hover { background: #FECACA; }

        .mom-item-body { padding: 18px 22px; }
        .mom-attendees-display {
          padding: 10px 12px;
          background: #F9FAFB;
          border: 1px solid var(--line);
          border-radius: 9px;
          font-size: 12px; color: #4B5563;
          margin-bottom: 12px;
        }
        .mom-attendees-display strong { color: var(--navy); margin-right: 6px; }

        .mom-content-box {
          padding: 16px;
          background: #F9FAFB;
          border: 1px solid var(--line);
          border-radius: 10px;
          white-space: pre-wrap;
          font-family: "SF Mono", Menlo, Consolas, monospace;
          font-size: 12px;
          line-height: 1.65;
          color: #374151;
          max-height: 380px;
          overflow-y: auto;
        }

        .mom-doc-link {
          display: inline-flex; align-items: center; gap: 8px;
          margin-top: 14px; padding: 10px 16px;
          border-radius: 10px;
          background: var(--navy); color: #fff;
          font-size: 12.5px; font-weight: 600;
          text-decoration: none;
          transition: transform .18s ease, box-shadow .18s ease, background .18s ease;
          box-shadow: 0 6px 18px rgba(15, 43, 72, .22);
        }
        .mom-doc-link:hover {
          background: var(--navy-2);
          transform: translateY(-2px);
          box-shadow: 0 10px 24px rgba(15, 43, 72, .3);
        }

        .mom-empty {
          padding: 60px 20px; text-align: center; color: var(--muted);
          font-size: 13px;
          display: flex; flex-direction: column; align-items: center; gap: 12px;
        }
        .mom-empty-icon {
          width: 60px; height: 60px; border-radius: 50%;
          background: var(--gold-soft); color: var(--gold);
          display: flex; align-items: center; justify-content: center;
        }
        .mom-spinner {
          width: 34px; height: 34px; border-radius: 50%;
          border: 3px solid var(--line); border-top-color: var(--gold);
          animation: mom-spin .8s linear infinite;
        }
        @keyframes mom-spin { to { transform: rotate(360deg); } }

        /* SECTION HEADER */
        .mom-section-head {
          display: flex; align-items: center; justify-content: space-between;
          gap: 12px; margin-bottom: 14px; flex-wrap: wrap;
        }
        .mom-section-title {
          margin: 0; color: var(--navy);
          font-family: Georgia, serif; font-size: 17px; font-weight: 700;
          display: flex; align-items: center; gap: 10px;
        }
        .mom-count-pill {
          padding: 3px 10px; border-radius: 999px;
          background: var(--gold-soft); color: #8A6A1E;
          font-size: 11px; font-weight: 600;
          font-family: "Segoe UI", sans-serif; letter-spacing: 0;
        }

        /* RESPONSIVE */
        @media (max-width: 1050px) {
          .mom-stats { grid-template-columns: repeat(2, 1fr); }
        }
        @media (max-width: 700px) {
          .mom-grid, .mom-grid-2-1 { grid-template-columns: 1fr; }
          .mom-stats { grid-template-columns: 1fr; }
          .mom-item-head { flex-direction: column; align-items: stretch; }
          .mom-item-actions { justify-content: flex-end; }
          .mom-attendees-list { grid-template-columns: 1fr; }
        }

        @media (prefers-reduced-motion: reduce) {
          .mom-stat, .mom-item, .mom-alert, .mom-spinner { animation: none !important; }
          .mom-stat:hover, .mom-item:hover,
          .mom-btn-primary:hover, .mom-doc-link:hover { transform: none; }
        }
      `}</style>

      <div className="mom-root">
        {/* HEADER */}
        <div className="mom-header">
          <div className="mom-eyebrow">YANG KHOR HUMAN RESOURCE OFFICE</div>
          <h1 className="mom-title">Minutes of Meeting</h1>
          <p className="mom-subtitle">
            Create, manage and maintain project meeting minutes with linked action items.
          </p>
          <div className="mom-rule" />
        </div>

        {/* STATS */}
        <div className="mom-stats">
          {statCards.map((s, i) => (
            <div
              className="mom-stat"
              key={i}
              style={{ animationDelay: `${i * 0.06}s` }}
            >
              <div className="mom-stat-icon" style={{ background: s.bg, color: s.color }}>
                <Icon path={s.icon} size={22} />
              </div>
              <div>
                <div className="mom-stat-label">{s.label}</div>
                <div className="mom-stat-number">{s.value}</div>
                <div className="mom-stat-text">{s.sub}</div>
              </div>
            </div>
          ))}
        </div>

        {/* ALERTS */}
        {error && (
          <div className="mom-alert error">
            <Icon path={icons.x} size={16} />
            <span style={{ flex: 1 }}>{error}</span>
            <button
              onClick={() => setError('')}
              style={{
                background: 'transparent', border: 'none',
                color: '#991B1B', cursor: 'pointer', fontSize: 18, lineHeight: 1,
              }}
            >×</button>
          </div>
        )}
        {success && (
          <div className="mom-alert success">
            <Icon path={icons.check} size={16} />
            {success}
          </div>
        )}

        {/* PROJECT SELECTOR */}
        <div className="mom-card">
          <div className="mom-card-head">
            <h2 className="mom-card-title">
              <span className="mom-card-title-icon">
                <Icon path={icons.folder} size={18} />
              </span>
              Project & Module
            </h2>
          </div>
          <div className="mom-card-body">
            <div
              className="mom-grid"
              style={{ gridTemplateColumns: selectedProject ? '1fr 1fr' : '1fr', marginBottom: 0 }}
            >
              <div className="mom-field">
                <label className="mom-label">Project</label>
                <ThemedSelect aria-label="Project"
                  className="mom-select"
                  value={selectedProject}
                  onChange={(e) => setSelectedProject(e.target.value)}
                >
                  <option value="">— Choose a Project —</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </ThemedSelect>
                {loadingProjects && (
                  <div style={{ fontSize: 11.5, color: '#9CA3AF' }}>Loading projects…</div>
                )}
              </div>

              {selectedProject && (
                <div className="mom-field">
                  <label className="mom-label">Module / Sub-project</label>
                  <ThemedSelect aria-label="Module"
                    className="mom-select"
                    value={selectedSubProject}
                    onChange={(e) => setSelectedSubProject(e.target.value)}
                  >
                    <option value="">— All Modules —</option>
                    {subProjects.map((sp) => (
                      <option key={sp.id} value={sp.id}>{sp.name}</option>
                    ))}
                  </ThemedSelect>
                  {loadingSubProjects && (
                    <div style={{ fontSize: 11.5, color: '#9CA3AF' }}>Loading modules…</div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* CREATE / EDIT FORM */}
        {selectedProject && (
          <div className="mom-card">
            <div className="mom-card-head">
              <h2 className="mom-card-title">
                <span className="mom-card-title-icon">
                  <Icon path={isEditing ? icons.edit : icons.plus} size={18} />
                </span>
                {isEditing ? 'Edit Minutes of Meeting' : 'Create New Minutes of Meeting'}
              </h2>
              {isEditing && (
                <ThemeButton variant="ghost" size="md" icon={<Icon path={icons.x} size={14} />}
                  className="mom-btn mom-btn-ghost"
                  style={{ height: 36, padding: '0 14px', fontSize: 12.5 }}
                  onClick={resetForm} text="Cancel Edit" />
              )}
            </div>

            <div className="mom-card-body">
              {/* TITLE + DATE */}
              <div className="mom-grid mom-grid-2-1">
                <div className="mom-field">
                  <label className="mom-label">
                    Meeting Title<span className="mom-label-req">*</span>
                  </label>
                  <input
                    className="mom-input"
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="e.g. Weekly Project Review Meeting"
                  />
                </div>
                <div className="mom-field">
                  <label className="mom-label">
                    Meeting Date<span className="mom-label-req">*</span>
                  </label>
                  <input
                    className="mom-input"
                    type="date"
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                  />
                </div>
              </div>

              {/* ATTENDEES */}
              <div className="mom-attendees">
                <div className="mom-attendees-head">
                  <div className="mom-attendees-head-left">
                    <Icon path={icons.users} size={16} />
                    Attendees
                  </div>
                  <div className="mom-attendees-tools">
                    <ThemeButton variant="soft-gold" size="xs"
                      type="button"
                      className="mom-mini-btn mom-mini-btn-primary"
                      onClick={selectAllAttendees} text="Select All" />
                    <ThemeButton variant="ghost" size="xs"
                      type="button"
                      className="mom-mini-btn mom-mini-btn-ghost"
                      onClick={clearAttendees} text="Clear" />
                    <ThemeButton variant="ghost" size="xs"
                      type="button"
                      className="mom-mini-btn mom-mini-btn-ghost"
                      onClick={() => setShowAttendees((v) => !v)}>
                      {showAttendees ? 'Hide' : 'Show'}
                    </ThemeButton>
                  </div>
                </div>

                {showAttendees && (
                  <>
                    <div className="mom-attendees-search">
                      <input
                        placeholder="Search attendees by name or role…"
                        value={attendeeSearch}
                        onChange={(e) => setAttendeeSearch(e.target.value)}
                      />
                    </div>

                    {loadingUsers ? (
                      <div className="mom-empty-mini">
                        <div className="mom-spinner" />
                        Loading users…
                      </div>
                    ) : filteredUsers.length === 0 ? (
                      <div className="mom-empty-mini">
                        <div className="mom-empty-mini-icon">
                          <Icon path={icons.users} size={22} />
                        </div>
                        <div>{users.length === 0 ? 'No users available.' : 'No matching attendees.'}</div>
                      </div>
                    ) : (
                      <div className="mom-attendees-list">
                        {filteredUsers.map((u) => {
                          const checked = selectedAttendees.includes(u.id);
                          return (
                            <label
                              key={u.id}
                              className={`mom-attendee ${checked ? 'checked' : ''}`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleAttendee(u.id)}
                              />
                              <div className="mom-attendee-info">
                                <div className="mom-attendee-name">{u.username}</div>
                                {u.role && (
                                  <div className="mom-attendee-role">{u.role}</div>
                                )}
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}

                <div className="mom-attendees-foot">
                  <span>
                    <strong>{selectedAttendees.length}</strong> attendee
                    {selectedAttendees.length !== 1 ? 's' : ''} selected
                  </span>
                  {selectedAttendees.length > 0 && (
                    <span>{filteredUsers.length} shown of {users.length}</span>
                  )}
                </div>
              </div>

              {/* GENERAL NOTES */}
              <div className="mom-field" style={{ marginBottom: 20 }}>
                <label className="mom-label">1. General Discussion & Summary Notes</label>
                <textarea
                  className="mom-textarea"
                  value={generalNotes}
                  onChange={(e) => setGeneralNotes(e.target.value)}
                  placeholder="Enter the general discussion points, decisions, important updates, issues discussed, etc."
                />
              </div>

              {/* TASK PREVIEW */}
              <div className="mom-task-card">
                <div className="mom-task-head">
                  <div className="mom-task-title">
                    <Icon path={icons.clipboard} size={16} />
                    2. Action Items
                  </div>
                  <div className="mom-task-hint">
                    Tasks are automatically pulled from the selected project/module.
                  </div>
                </div>

                {loadingTasks ? (
                  <div className="mom-empty-mini">
                    <div className="mom-spinner" />
                    Loading tasks…
                  </div>
                ) : relatedTasks.length === 0 ? (
                  <div className="mom-empty-mini">
                    <div className="mom-empty-mini-icon">
                      <Icon path={icons.clipboard} size={22} />
                    </div>
                    <div>No tasks found for this selection.</div>
                  </div>
                ) : (
                  <div className="mom-table-wrap">
                    <table className="mom-table">
                      <thead>
                        <tr>
                          <th style={{ width: 44 }}>#</th>
                          <th>Task Title</th>
                          <th>Assigned To</th>
                          <th className="center" style={{ width: 160 }}>Status</th>
                          <th className="center" style={{ width: 130 }}>Deadline</th>
                          <th style={{ width: 220 }}>Reason / Remarks</th>
                        </tr>
                      </thead>
                      <tbody>
                        {relatedTasks.map((task, i) => {
                          const completed = isCompleted(task);
                          const reason = getReason(task);
                          const assignee = getAssignee(task);
                          return (
                            <tr key={task.id || i}>
                              <td className="center" style={{ color: '#9CA3AF', fontWeight: 600 }}>
                                {i + 1}
                              </td>
                              <td>
                                <span className="mom-task-name">
                                  {task.title || task.task_title || '—'}
                                </span>
                              </td>
                              <td>
                                <span className="mom-assignee">
                                  <span className="mom-assignee-avatar">
                                    {getInitials(assignee)}
                                  </span>
                                  <span>{assignee}</span>
                                </span>
                              </td>
                              <td className="center">
                                <span
                                  className="mom-status-pill"
                                  style={{
                                    background: completed ? '#DCFCE7' : '#FEF3C7',
                                    color: completed ? '#166534' : '#92400E',
                                  }}
                                >
                                  <span
                                    className="mom-status-dot"
                                    style={{ background: completed ? '#22C55E' : '#F59E0B' }}
                                  />
                                  {getStatusLabel(task.status)}
                                </span>
                              </td>
                              <td className="center" style={{ color: '#6B7280', fontSize: 12 }}>
                                {task.deadline || '—'}
                              </td>
                              <td>
                                <span className={`mom-reason ${reason !== '—' && reason !== 'In Progress' ? 'alert' : ''}`}>
                                  {reason}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* ACTIONS */}
              <div style={{ display: 'flex', gap: 10, marginTop: 20, flexWrap: 'wrap' }}>
                <ThemeButton variant="primary" size="md" icon={<Icon path={icons.save} size={16} />}
                  className="mom-btn mom-btn-primary"
                  onClick={handleSubmit}
                  disabled={saving}>
                  {saving ? 'Saving…' : isEditing ? 'Update MoM' : 'Save & Generate .docx'}
                </ThemeButton>
                {isEditing && (
                  <ThemeButton variant="ghost" size="md"
                    className="mom-btn mom-btn-ghost"
                    onClick={resetForm}
                    disabled={saving} text="Cancel" />
                )}
              </div>
            </div>
          </div>
        )}

        {/* PREVIOUS MOMS */}
        {selectedProject && (
          <div style={{ marginTop: 26 }}>
            <div className="mom-section-head">
              <h3 className="mom-section-title">
                <Icon path={icons.doc} size={18} />
                Previous Minutes of Meeting
                <span className="mom-count-pill">
                  {moms.length} meeting{moms.length !== 1 ? 's' : ''}
                </span>
              </h3>
            </div>

            {loadingMoms ? (
              <div className="mom-card">
                <div className="mom-empty">
                  <div className="mom-spinner" />
                  Loading previous meetings…
                </div>
              </div>
            ) : moms.length === 0 ? (
              <div className="mom-card">
                <div className="mom-empty">
                  <div className="mom-empty-icon">
                    <Icon path={icons.inbox} size={28} />
                  </div>
                  <div style={{ fontWeight: 600, color: '#374151' }}>
                    No meetings recorded
                  </div>
                  <div style={{ fontSize: 12 }}>
                    Create your first MoM to get started
                  </div>
                </div>
              </div>
            ) : (
              <div className="mom-list">
                {moms.map((mom, i) => (
                  <div
                    className="mom-item"
                    key={mom.id}
                    style={{ animationDelay: `${i * 0.05}s` }}
                  >
                    <div className="mom-item-head">
                      <div>
                        <h4 className="mom-item-title">{mom.title}</h4>
                        <div className="mom-item-meta">
                          <span>
                            <Icon path={icons.calendar} size={12} />
                            {formatLongDate(mom.date)}
                          </span>
                          {mom.created_by && (
                            <span>
                              <Icon path={icons.users} size={12} />
                              {mom.created_by}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="mom-item-actions">
                        <ThemeButton variant="soft" size="xs" icon={<Icon path={icons.edit} size={13} />}
                          className="mom-icon-btn mom-icon-btn-edit"
                          onClick={() => startEdit(mom)} text="Edit" />
                        <ThemeButton variant="soft-danger" size="xs" icon={<Icon path={icons.trash} size={13} />}
                          className="mom-icon-btn mom-icon-btn-del"
                          onClick={() => deleteMom(mom.id)} text="Delete" />
                      </div>
                    </div>

                    <div className="mom-item-body">
                      {mom.attendees && mom.attendees.length > 0 && (
                        <div className="mom-attendees-display">
                          <strong>Attendees:</strong>
                          {mom.attendees
                            .map((a) => {
                              if (typeof a === 'object') return a.username;
                              const u = users.find((x) => x.id === a);
                              return u?.username || a;
                            })
                            .join(', ')}
                        </div>
                      )}

                      <div className="mom-content-box">
                        {mom.content || 'No content available.'}
                      </div>

                      {mom.docx_file && (
                        <a
                          className="mom-doc-link"
                          href={`${API_BASE_URL}${mom.docx_file}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <Icon path={icons.download} size={14} />
                          Open Generated Document
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
};

export default MoM;