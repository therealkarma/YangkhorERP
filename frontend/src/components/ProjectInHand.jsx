import { appConfirm } from './AppDialog';
import React, { useEffect, useMemo, useState, useRef } from 'react';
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
  folder: <><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" /></>,
  layers: <><polygon points="12 2 2 7 12 12 22 7 12 2" /><polyline points="2 17 12 22 22 17" /><polyline points="2 12 12 17 22 12" /></>,
  check: <><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><path d="M22 4L12 14.01l-3-3" /></>,
  clock: <><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></>,
  pause: <><circle cx="12" cy="12" r="10" /><path d="M10 15V9" /><path d="M14 15V9" /></>,
  plus: <><path d="M12 5v14" /><path d="M5 12h14" /></>,
  edit: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></>,
  trash: <><path d="M3 6h18" /><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /></>,
  chevronDown: <><polyline points="6 9 12 15 18 9" /></>,
  chevronRight: <><polyline points="9 18 15 12 9 6" /></>,
  search: <><circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" /></>,
  calendar: <><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4" /><path d="M8 2v4" /><path d="M3 10h18" /></>,
  x: <><circle cx="12" cy="12" r="10" /><path d="M15 9l-6 6" /><path d="M9 9l6 6" /></>,
  alert: <><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></>,
  refresh: <><path d="M23 4v6h-6" /><path d="M1 20v-6h6" /><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10" /><path d="M1 14l4.64 4.36A9 9 0 0 0 20.49 15" /></>,
  package: <><line x1="16.5" y1="9.4" x2="7.5" y2="4.21" /><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" /><polyline points="3.27 6.96 12 12.01 20.73 6.96" /><line x1="12" y1="22.08" x2="12" y2="12" /></>,
  inbox: <><path d="M22 12h-6l-2 3h-4l-2-3H2" /><path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" /></>,
};

/* ------------------------------------------------------------------ */
/*  CONSTANTS                                                          */
/* ------------------------------------------------------------------ */
const PROJECT_STATUSES = [
  { value: 'NOT_STARTED', label: 'Not Started' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'ON_HOLD', label: 'On Hold' },
];

const SUBPROJECT_STATUSES = [
  { value: 'NOT_STARTED', label: 'Not Started' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'COMPLETED', label: 'Completed' },
];

const emptyProject = {
  name: '',
  description: '',
  status: 'NOT_STARTED',
  start_date: '',
  end_date: '',
};

const emptySubProject = {
  name: '',
  description: '',
  status: 'NOT_STARTED',
  start_date: '',
  end_date: '',
};

/* ------------------------------------------------------------------ */
/*  HELPERS                                                            */
/* ------------------------------------------------------------------ */
const getStatusMeta = (status) => {
  switch (status) {
    case 'NOT_STARTED':
      return { bg: '#F3F4F6', text: '#4B5563', dot: '#9CA3AF' };
    case 'IN_PROGRESS':
      return { bg: '#FEF3C7', text: '#92400E', dot: '#F59E0B' };
    case 'COMPLETED':
      return { bg: '#DCFCE7', text: '#166534', dot: '#22C55E' };
    case 'ON_HOLD':
      return { bg: '#FEE2E2', text: '#991B1B', dot: '#EF4444' };
    default:
      return { bg: '#F3F4F6', text: '#4B5563', dot: '#9CA3AF' };
  }
};

const getStatusLabel = (status, list) => {
  const meta = list.find((s) => s.value === status);
  return meta?.label || status?.replaceAll('_', ' ') || 'Unknown';
};

const formatDate = (d) => {
  if (!d) return '—';
  try {
    return new Date(d).toLocaleDateString('en-GB', {
      day: '2-digit', month: 'short', year: 'numeric',
    });
  } catch { return d; }
};

/* ------------------------------------------------------------------ */
/*  MAIN COMPONENT                                                     */
/* ------------------------------------------------------------------ */
const ProjectInHand = () => {
  const [projects, setProjects] = useState([]);
  const [localSubProjects, setLocalSubProjects] = useState({});

  const [loading, setLoading] = useState(false);
  const [savingProject, setSavingProject] = useState(false);
  const [savingSubProject, setSavingSubProject] = useState(false);

  const [showProjectForm, setShowProjectForm] = useState(false);
  const [showSubProjectForm, setShowSubProjectForm] = useState(false);

  const [expandedProjectId, setExpandedProjectId] = useState(null);
  const [selectedParentProjectId, setSelectedParentProjectId] = useState(null);

  const [projectSearch, setProjectSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [newProject, setNewProject] = useState(emptyProject);

  const [editingProjectId, setEditingProjectId] = useState(null);
  const [editProject, setEditProject] = useState(emptyProject);

  const [newSubProject, setNewSubProject] = useState(emptySubProject);

  const [editingSubProjectId, setEditingSubProjectId] = useState(null);
  const [editSubProject, setEditSubProject] = useState(emptySubProject);

  const [toast, setToast] = useState(null);
  const formRef = useRef(null);

  /* ---------------- AUTH ---------------- */
  const getHeaders = () => ({
    Authorization: `Bearer ${localStorage.getItem('access_token')}`,
  });

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3200);
  };

  /* ---------------- LOAD ---------------- */
  useEffect(() => {
    fetchProjects();
  }, []);

  const fetchProjects = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API_BASE_URL}/api/projects/`, {
        headers: getHeaders(),
      });
      setProjects(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('Fetch projects error:', err);
      showToast(err.response?.data?.error || 'Failed to load projects', 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchSubProjects = async (projectId) => {
    if (!projectId) return;
    try {
      const res = await axios.get(
        `${API_BASE_URL}/api/subprojects/?project=${projectId}`,
        { headers: getHeaders() }
      );
      setLocalSubProjects((prev) => ({
        ...prev,
        [projectId]: Array.isArray(res.data) ? res.data : [],
      }));
    } catch (err) {
      console.error('Fetch sub-projects error:', err);
      setLocalSubProjects((prev) => ({ ...prev, [projectId]: [] }));
      showToast(err.response?.data?.error || 'Failed to load modules', 'error');
    }
  };

  /* ---------------- Derived ---------------- */
  const filteredProjects = useMemo(() => {
    const term = projectSearch.trim().toLowerCase();
    return projects.filter((p) => {
      const matchesSearch =
        !term ||
        (p.name || '').toLowerCase().includes(term) ||
        (p.description || '').toLowerCase().includes(term);
      const matchesStatus = statusFilter === 'ALL' || p.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [projects, projectSearch, statusFilter]);

  const stats = useMemo(() => {
    const total = projects.length;
    const inProgress = projects.filter((p) => p.status === 'IN_PROGRESS').length;
    const completed = projects.filter((p) => p.status === 'COMPLETED').length;
    const onHold = projects.filter((p) => p.status === 'ON_HOLD').length;
    return [
      { label: 'TOTAL PROJECTS', value: total, sub: 'All registered', icon: icons.folder, color: '#C99A32', bg: '#FCF5E7' },
      { label: 'IN PROGRESS', value: inProgress, sub: 'Active work', icon: icons.clock, color: '#F59E0B', bg: '#FEF3C7' },
      { label: 'COMPLETED', value: completed, sub: 'Delivered', icon: icons.check, color: '#16A34A', bg: '#DCFCE7' },
      { label: 'ON HOLD', value: onHold, sub: 'Paused', icon: icons.pause, color: '#DC2626', bg: '#FEE2E2' },
    ];
  }, [projects]);

  /* ---------------- Project handlers ---------------- */
  const handleProjectChange = (field, value) =>
    setNewProject((prev) => ({ ...prev, [field]: value }));

  const handleEditProjectChange = (field, value) =>
    setEditProject((prev) => ({ ...prev, [field]: value }));

  const handleCreateProject = async (e) => {
    e.preventDefault();
    if (!newProject.name.trim()) return showToast('Please enter a project name', 'error');
    if (newProject.start_date && newProject.end_date && newProject.start_date > newProject.end_date)
      return showToast('End date cannot be earlier than start date', 'error');

    setSavingProject(true);
    try {
      await axios.post(
        `${API_BASE_URL}/api/projects/create/`,
        {
          name: newProject.name.trim(),
          description: newProject.description.trim(),
          status: newProject.status,
          start_date: newProject.start_date || null,
          end_date: newProject.end_date || null,
        },
        { headers: getHeaders() }
      );
      showToast('Project created successfully', 'success');
      setNewProject(emptyProject);
      setShowProjectForm(false);
      await fetchProjects();
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to create project', 'error');
    } finally {
      setSavingProject(false);
    }
  };

  const startEditProject = (project) => {
    setEditingProjectId(project.id);
    setEditProject({
      name: project.name || '',
      description: project.description || '',
      status: project.status || 'NOT_STARTED',
      start_date: project.start_date || '',
      end_date: project.end_date || '',
    });
    setShowProjectForm(false);
  };

  const cancelEditProject = () => {
    setEditingProjectId(null);
    setEditProject(emptyProject);
  };

  const handleUpdateProject = async (e) => {
    e.preventDefault();
    if (!editProject.name.trim()) return showToast('Please enter a project name', 'error');
    if (editProject.start_date && editProject.end_date && editProject.start_date > editProject.end_date)
      return showToast('End date cannot be earlier than start date', 'error');

    setSavingProject(true);
    try {
      await axios.put(
        `${API_BASE_URL}/api/projects/${editingProjectId}/update/`,
        {
          name: editProject.name.trim(),
          description: editProject.description.trim(),
          status: editProject.status,
          start_date: editProject.start_date || null,
          end_date: editProject.end_date || null,
        },
        { headers: getHeaders() }
      );
      showToast('Project updated successfully', 'success');
      cancelEditProject();
      await fetchProjects();
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to update project', 'error');
    } finally {
      setSavingProject(false);
    }
  };

  const updateProjectStatus = async (id, status) => {
    try {
      await axios.put(
        `${API_BASE_URL}/api/projects/${id}/update/`,
        { status },
        { headers: getHeaders() }
      );
      showToast('Project status updated', 'success');
      await fetchProjects();
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to update status', 'error');
    }
  };

  const deleteProject = async (id) => {
    const project = projects.find((p) => p.id === id);
    if (!(await appConfirm({
      tone: 'danger',
      title: `Delete "${project?.name || 'this project'}"?`,
      message: 'Its modules and tasks may be deleted with it. This cannot be undone.',
      confirmText: 'Delete project',
    }))) return;

    try {
      await axios.delete(`${API_BASE_URL}/api/projects/${id}/delete/`, {
        headers: getHeaders(),
      });
      if (expandedProjectId === id) setExpandedProjectId(null);
      setLocalSubProjects((prev) => {
        const updated = { ...prev };
        delete updated[id];
        return updated;
      });
      await fetchProjects();
      showToast('Project deleted successfully', 'success');
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to delete project', 'error');
    }
  };

  /* ---------------- Sub-project handlers ---------------- */
  const handleSubProjectChange = (field, value) =>
    setNewSubProject((prev) => ({ ...prev, [field]: value }));

  const handleEditSubProjectChange = (field, value) =>
    setEditSubProject((prev) => ({ ...prev, [field]: value }));

  const openSubProjectForm = (projectId) => {
    setSelectedParentProjectId(projectId);
    setNewSubProject(emptySubProject);
    setEditingSubProjectId(null);
    setShowSubProjectForm(true);
  };

  const handleCreateSubProject = async (e) => {
    e.preventDefault();
    if (!selectedParentProjectId) return showToast('Please select a parent project', 'error');
    if (!newSubProject.name.trim()) return showToast('Please enter a module name', 'error');
    if (
      newSubProject.start_date &&
      newSubProject.end_date &&
      newSubProject.start_date > newSubProject.end_date
    )
      return showToast('End date cannot be earlier than start date', 'error');

    setSavingSubProject(true);
    try {
      await axios.post(
        `${API_BASE_URL}/api/subprojects/create/`,
        {
          name: newSubProject.name.trim(),
          description: newSubProject.description.trim(),
          status: newSubProject.status,
          start_date: newSubProject.start_date || null,
          end_date: newSubProject.end_date || null,
          project: selectedParentProjectId,
        },
        { headers: getHeaders() }
      );
      showToast('Module created successfully', 'success');
      setNewSubProject(emptySubProject);
      setShowSubProjectForm(false);
      await fetchSubProjects(selectedParentProjectId);
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to create module', 'error');
    } finally {
      setSavingSubProject(false);
    }
  };

  const startEditSubProject = (subProject) => {
    setEditingSubProjectId(subProject.id);
    setEditSubProject({
      name: subProject.name || '',
      description: subProject.description || '',
      status: subProject.status || 'NOT_STARTED',
      start_date: subProject.start_date || '',
      end_date: subProject.end_date || '',
    });
    setShowSubProjectForm(false);
  };

  const cancelEditSubProject = () => {
    setEditingSubProjectId(null);
    setEditSubProject(emptySubProject);
  };

  const handleUpdateSubProject = async (e) => {
    e.preventDefault();
    if (!editSubProject.name.trim()) return showToast('Please enter a module name', 'error');
    if (
      editSubProject.start_date &&
      editSubProject.end_date &&
      editSubProject.start_date > editSubProject.end_date
    )
      return showToast('End date cannot be earlier than start date', 'error');

    setSavingSubProject(true);
    try {
      await axios.put(
        `${API_BASE_URL}/api/subprojects/${editingSubProjectId}/update/`,
        {
          name: editSubProject.name.trim(),
          description: editSubProject.description.trim(),
          status: editSubProject.status,
          start_date: editSubProject.start_date || null,
          end_date: editSubProject.end_date || null,
        },
        { headers: getHeaders() }
      );
      showToast('Module updated successfully', 'success');
      cancelEditSubProject();
      if (selectedParentProjectId) await fetchSubProjects(selectedParentProjectId);
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to update module', 'error');
    } finally {
      setSavingSubProject(false);
    }
  };

  const deleteSubProject = async (id) => {
    if (!(await appConfirm({ tone: 'danger', title: 'Delete this module?', message: 'The module will be permanently removed.', confirmText: 'Delete module' }))) return;
    try {
      await axios.delete(`${API_BASE_URL}/api/subprojects/${id}/delete/`, {
        headers: getHeaders(),
      });
      if (selectedParentProjectId) await fetchSubProjects(selectedParentProjectId);
      showToast('Module deleted successfully', 'success');
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to delete module', 'error');
    }
  };

  const updateSubProjectStatus = async (id, status, projectId) => {
    try {
      await axios.put(
        `${API_BASE_URL}/api/subprojects/${id}/update/`,
        { status },
        { headers: getHeaders() }
      );
      await fetchSubProjects(projectId);
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to update module status', 'error');
    }
  };

  const toggleExpand = async (id) => {
    if (expandedProjectId === id) {
      setExpandedProjectId(null);
      setSelectedParentProjectId(null);
      setShowSubProjectForm(false);
      cancelEditSubProject();
      return;
    }
    setExpandedProjectId(id);
    setSelectedParentProjectId(id);
    setShowSubProjectForm(false);
    cancelEditSubProject();
    if (!localSubProjects[id]) await fetchSubProjects(id);
  };

  const resetProjectForm = () => {
    setNewProject(emptyProject);
    setShowProjectForm(false);
  };

  const getProjectProgress = (projectId) => {
    const modules = localSubProjects[projectId];
    if (!modules || modules.length === 0) return null;
    const completed = modules.filter((m) => m.status === 'COMPLETED').length;
    return Math.round((completed / modules.length) * 100);
  };

  /* ---------------- Render ---------------- */
  return (
    <>
      <style>{`
        .pi-root {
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
        .pi-root * { box-sizing: border-box; }

        /* HEADER */
        .pi-header { margin-bottom: 22px; }
        .pi-eyebrow {
          color: var(--gold); font-size: 10px; font-weight: 700;
          letter-spacing: 1.6px; margin-bottom: 7px;
        }
        .pi-title {
          margin: 0; color: var(--navy);
          font-family: Georgia, "Times New Roman", serif;
          font-size: 30px; line-height: 1.15; font-weight: 700;
        }
        .pi-subtitle { margin: 8px 0 0; color: var(--muted); font-size: 13px; }
        .pi-rule { width: 72px; height: 2px; margin-top: 16px; position: relative; border-radius: 2px; background: linear-gradient(90deg, #38b6e8, rgba(42, 154, 203, 0)); }
        .pi-rule::after { content: ""; position: absolute; left: -3px; top: -3px; width: 8px; height: 8px; background: #38b6e8; transform: rotate(45deg); box-shadow: 0 0 8px rgba(56, 182, 232, .7); }

        /* STATS */
        .pi-stats {
          display: grid; grid-template-columns: repeat(4, 1fr);
          gap: 14px; margin-bottom: 20px;
        }
        .pi-stat {
          padding: 18px; display: flex; align-items: center; gap: 14px;
          background: #fff; border: 1px solid var(--line);
          border-radius: 12px;
          box-shadow: 0 3px 12px rgba(20, 43, 62, .04);
          transition: transform .2s ease, box-shadow .2s ease;
          animation: pi-fadein .5s ease both;
        }
        .pi-stat:hover {
          transform: translateY(-3px);
          box-shadow: 0 12px 26px rgba(20, 43, 62, .09);
        }
        .pi-stat-icon {
          width: 46px; height: 46px; min-width: 46px;
          display: flex; align-items: center; justify-content: center;
          border-radius: 11px;
        }
        .pi-stat-label {
          color: var(--muted); font-size: 10px; font-weight: 700;
          letter-spacing: .8px;
        }
        .pi-stat-number {
          margin-top: 3px; color: var(--navy);
          font-family: Georgia, serif; font-size: 24px; font-weight: 700;
          line-height: 1;
        }
        .pi-stat-text { color: var(--muted); font-size: 11px; margin-top: 4px; }

        @keyframes pi-fadein {
          from { opacity: 0; transform: translateY(10px); }
          to   { opacity: 1; transform: translateY(0); }
        }

        /* CARD */
        .pi-card {
          background: #fff; border: 1px solid var(--line);
          border-radius: 14px;
          box-shadow: 0 4px 18px rgba(20, 43, 62, .05);
          overflow: hidden; margin-bottom: 20px;
        }
        .pi-card-head {
          padding: 18px 24px;
          background: linear-gradient(135deg, #0A2542 0%, #153E66 100%);
          color: #fff;
          display: flex; align-items: center; justify-content: space-between;
          gap: 12px; flex-wrap: wrap;
          position: relative; overflow: hidden;
        }
        .pi-card-head::before {
          content: ""; position: absolute;
          right: -60px; top: -60px; width: 220px; height: 220px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(201,154,50,.28), transparent 65%);
          pointer-events: none;
        }
        .pi-card-title {
          position: relative; z-index: 1;
          display: flex; align-items: center; gap: 10px;
          margin: 0; font-family: Georgia, serif; font-size: 17px; font-weight: 700;
        }
        .pi-card-title-icon {
          width: 36px; height: 36px; border-radius: 10px;
          background: rgba(201, 154, 50, .22);
          border: 1px solid rgba(201, 154, 50, .4);
          color: #F2D48A;
          display: flex; align-items: center; justify-content: center;
        }
        .pi-card-body { padding: 24px; }

        .pi-toolbar {
          padding: 18px 22px; border-bottom: 1px solid var(--line);
          display: flex; align-items: center; justify-content: space-between;
          gap: 16px; flex-wrap: wrap;
        }
        .pi-section-title {
          margin: 0; color: var(--navy);
          font-family: Georgia, serif; font-size: 17px; font-weight: 700;
          display: flex; align-items: center; gap: 10px; flex-wrap: wrap;
        }
        .pi-count-pill {
          padding: 3px 10px; border-radius: 999px;
          background: var(--gold-soft); color: #8A6A1E;
          font-size: 11px; font-weight: 600;
          font-family: "Segoe UI", sans-serif; letter-spacing: 0;
        }
        .pi-filters { display: flex; gap: 8px; flex-wrap: wrap; }
        .pi-search-wrap { position: relative; }
        .pi-search-icon {
          position: absolute; left: 12px; top: 50%;
          transform: translateY(-50%);
          color: #9CA3AF; pointer-events: none;
        }
        .pi-search {
          width: 230px; height: 40px;
          padding: 0 12px 0 36px;
          border: 1.5px solid var(--line); border-radius: 9px;
          outline: none; font-size: 12.5px; background: #fff;
          font-family: inherit;
          transition: border-color .18s ease, box-shadow .18s ease;
        }
        .pi-search:focus {
          border-color: var(--gold);
          box-shadow: 0 0 0 3px rgba(201, 154, 50, .14);
        }
        .pi-select {
          height: 40px; min-width: 140px; padding: 0 12px;
          border: 1.5px solid var(--line); border-radius: 9px;
          outline: none; color: #374151; background: #fff;
          font-size: 12.5px; cursor: pointer; font-family: inherit;
          transition: border-color .18s ease, box-shadow .18s ease;
        }
        .pi-select:focus {
          border-color: var(--gold);
          box-shadow: 0 0 0 3px rgba(201, 154, 50, .14);
        }

        /* FORM */
        .pi-form-grid {
          display: grid; gap: 16px;
        }
        .pi-form-row {
          display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 16px;
        }
        .pi-field { display: flex; flex-direction: column; gap: 6px; }
        .pi-label {
          color: #4B5563; font-size: 11.5px; font-weight: 700;
          text-transform: uppercase; letter-spacing: .5px;
        }
        .pi-label-req { color: #DC2626; margin-left: 3px; }
        .pi-input, .pi-textarea, .pi-form-select {
          width: 100%; padding: 12px 14px;
          border: 1.5px solid var(--line); border-radius: 10px;
          outline: none; color: var(--ink); background: #fff;
          font-size: 13.5px; font-family: inherit;
          transition: border-color .18s ease, box-shadow .18s ease, background .18s ease;
        }
        .pi-textarea { resize: vertical; min-height: 90px; line-height: 1.55; }
        .pi-input:focus, .pi-textarea:focus, .pi-form-select:focus {
          border-color: var(--gold);
          box-shadow: 0 0 0 3px rgba(201, 154, 50, .14);
        }

        /* BUTTONS */
        .pi-btn {
          display: inline-flex; align-items: center; gap: 8px;
          height: 42px; padding: 0 18px;
          border: none; border-radius: 10px;
          font-size: 13px; font-weight: 600; cursor: pointer;
          transition: transform .18s ease, box-shadow .18s ease, background .18s ease;
          font-family: inherit; white-space: nowrap;
        }
        .pi-btn:disabled { opacity: .6; cursor: not-allowed; }
        .pi-btn-gold {
          background: var(--gold); color: #fff;
          box-shadow: 0 6px 16px rgba(201, 154, 50, .3);
        }
        .pi-btn-gold:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 10px 22px rgba(201, 154, 50, .42);
        }
        .pi-btn-navy {
          background: var(--navy); color: #fff;
          box-shadow: 0 6px 16px rgba(15, 43, 72, .22);
        }
        .pi-btn-navy:hover:not(:disabled) {
          background: var(--navy-2);
          transform: translateY(-2px);
        }
        .pi-btn-soft {
          background: #F9FAFB; color: var(--navy);
          border: 1.5px solid var(--line);
        }
        .pi-btn-soft:hover:not(:disabled) { background: #F3F4F6; }
        .pi-btn-success {
          background: #16A34A; color: #fff;
          box-shadow: 0 6px 16px rgba(22, 163, 74, .3);
        }
        .pi-btn-success:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 10px 22px rgba(22, 163, 74, .42);
        }
        .pi-btn-purple {
          background: #7C3AED; color: #fff;
          box-shadow: 0 6px 16px rgba(124, 58, 237, .3);
        }
        .pi-btn-purple:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 10px 22px rgba(124, 58, 237, .42);
        }

        /* PROJECT LIST */
        .pi-list { display: grid; gap: 14px; }
        .pi-project {
          background: #fff; border: 1.5px solid var(--line);
          border-radius: 14px;
          box-shadow: 0 3px 12px rgba(20, 43, 62, .04);
          overflow: hidden;
          transition: border-color .2s ease, box-shadow .2s ease;
          animation: pi-fadein .4s ease both;
        }
        .pi-project:hover { border-color: #D1D5DB; }
        .pi-project.expanded {
          border-color: rgba(201, 154, 50, .5);
          box-shadow: 0 8px 26px rgba(20, 43, 62, .08);
        }

        .pi-project-header {
          padding: 18px 22px;
          display: flex; align-items: flex-start; justify-content: space-between;
          gap: 16px; flex-wrap: wrap;
          transition: background .18s ease;
        }
        .pi-project.expanded .pi-project-header { background: #FBFCFE; }

        .pi-project-info { flex: 1; min-width: 240px; }
        .pi-project-title-row {
          display: flex; align-items: center; gap: 10px;
        }
        .pi-expand-btn {
          width: 28px; height: 28px; min-width: 28px;
          border-radius: 8px; border: 1.5px solid var(--line);
          background: #fff; cursor: pointer; padding: 0;
          display: flex; align-items: center; justify-content: center;
          color: var(--muted);
          transition: all .18s ease;
        }
        .pi-expand-btn:hover {
          background: var(--gold-soft);
          border-color: var(--gold);
          color: var(--gold);
        }
        .pi-project-name {
          margin: 0; color: var(--navy);
          font-family: Georgia, serif; font-size: 18px; font-weight: 700;
          cursor: pointer;
        }
        .pi-project-desc {
          margin: 8px 0 10px 38px;
          color: var(--muted); font-size: 13px; line-height: 1.55;
        }
        .pi-project-meta {
          margin-left: 38px;
          display: flex; align-items: center; gap: 10px; flex-wrap: wrap;
        }
        .pi-badge {
          display: inline-flex; align-items: center; gap: 6px;
          padding: 5px 11px; border-radius: 999px;
          font-size: 11px; font-weight: 600;
          white-space: nowrap;
        }
        .pi-badge-dot { width: 6px; height: 6px; border-radius: 50%; }
        .pi-date-range {
          display: inline-flex; align-items: center; gap: 6px;
          color: var(--muted); font-size: 12px;
        }

        /* PROGRESS */
        .pi-progress-wrap {
          margin-left: 38px; margin-top: 12px;
          max-width: 460px;
        }
        .pi-progress-meta {
          display: flex; justify-content: space-between;
          font-size: 11.5px; color: var(--muted);
          margin-bottom: 6px; font-weight: 600;
        }
        .pi-progress-track {
          height: 8px; background: #F1F3F6;
          border-radius: 999px; overflow: hidden;
        }
        .pi-progress-fill {
          height: 100%; border-radius: 999px;
          transition: width .5s cubic-bezier(.22,.61,.36,1);
        }

        .pi-project-actions {
          display: flex; align-items: center; gap: 8px;
          flex-wrap: wrap;
        }
        .pi-project-select {
          padding: 7px 11px;
          border: 1.5px solid var(--line); border-radius: 9px;
          font-size: 12px; background: #fff;
          cursor: pointer; font-family: inherit;
          transition: border-color .18s ease;
        }
        .pi-project-select:focus {
          border-color: var(--gold);
          outline: none;
        }
        .pi-icon-btn {
          display: inline-flex; align-items: center; gap: 6px;
          height: 34px; padding: 0 12px;
          border-radius: 8px; border: 1px solid transparent;
          font-size: 12px; font-weight: 600; cursor: pointer;
          transition: all .15s ease;
          font-family: inherit;
        }
        .pi-icon-btn-edit {
          background: #FEF3C7; color: #92400E;
          border-color: #FDE68A;
        }
        .pi-icon-btn-edit:hover { background: #FDE68A; }
        .pi-icon-btn-del {
          background: #FEE2E2; color: #991B1B;
          border-color: #FECACA;
        }
        .pi-icon-btn-del:hover { background: #FECACA; }

        /* MODULES SECTION */
        .pi-modules {
          border-top: 1px solid var(--line);
          padding: 20px 22px;
          background: #FAFBFC;
        }
        .pi-modules-head {
          display: flex; align-items: center; justify-content: space-between;
          gap: 12px; flex-wrap: wrap; margin-bottom: 15px;
        }
        .pi-modules-title {
          margin: 0 0 4px; color: var(--navy);
          font-family: Georgia, serif; font-size: 16px; font-weight: 700;
          display: flex; align-items: center; gap: 8px;
        }
        .pi-modules-count {
          font-size: 12px; color: var(--muted);
        }

        /* MODULE FORM */
        .pi-module-form {
          background: #fff;
          border: 1.5px dashed #C4B5FD;
          border-radius: 12px;
          padding: 18px;
          margin-bottom: 16px;
        }
        .pi-module-form-title {
          margin: 0 0 14px;
          color: #6D28D9;
          font-family: Georgia, serif; font-size: 15px; font-weight: 700;
        }

        /* MODULE LIST */
        .pi-module-list { display: grid; gap: 10px; }
        .pi-module {
          background: #fff; border: 1px solid var(--line);
          border-radius: 11px;
          padding: 14px 16px;
          transition: border-color .18s ease, box-shadow .18s ease;
        }
        .pi-module:hover {
          border-color: rgba(201, 154, 50, .4);
          box-shadow: 0 4px 14px rgba(20, 43, 62, .05);
        }
        .pi-module-content {
          display: flex; justify-content: space-between;
          gap: 16px; flex-wrap: wrap;
        }
        .pi-module-name {
          color: var(--navy); font-size: 14px; font-weight: 700;
          margin: 0 0 4px;
        }
        .pi-module-desc {
          color: var(--muted); font-size: 12.5px;
          margin: 0 0 8px; line-height: 1.55;
        }
        .pi-module-meta {
          display: flex; align-items: center; gap: 8px; flex-wrap: wrap;
        }
        .pi-module-actions {
          display: flex; gap: 6px; align-items: center;
          flex-wrap: wrap;
        }
        .pi-module-status-select {
          padding: 6px 9px;
          border: 1.5px solid var(--line); border-radius: 8px;
          font-size: 11.5px; background: #fff;
          cursor: pointer; font-family: inherit;
        }
        .pi-module-status-select:focus {
          border-color: var(--gold); outline: none;
        }
        .pi-mini-icon-btn {
          width: 30px; height: 30px;
          border-radius: 8px; border: 1px solid transparent;
          display: flex; align-items: center; justify-content: center;
          cursor: pointer; transition: all .15s ease;
        }
        .pi-mini-icon-btn.edit {
          background: #FEF3C7; color: #92400E; border-color: #FDE68A;
        }
        .pi-mini-icon-btn.edit:hover { background: #FDE68A; }
        .pi-mini-icon-btn.del {
          background: #FEE2E2; color: #991B1B; border-color: #FECACA;
        }
        .pi-mini-icon-btn.del:hover { background: #FECACA; }

        /* EMPTY */
        .pi-empty {
          padding: 60px 20px; text-align: center; color: var(--muted);
          font-size: 13px;
          display: flex; flex-direction: column; align-items: center; gap: 12px;
          background: #fff; border: 1.5px dashed var(--line);
          border-radius: 14px;
        }
        .pi-empty-icon {
          width: 64px; height: 64px; border-radius: 50%;
          background: var(--gold-soft); color: var(--gold);
          display: flex; align-items: center; justify-content: center;
        }
        .pi-module-empty {
          background: #fff; padding: 28px 20px;
          border: 1.5px dashed var(--line);
          border-radius: 10px;
          text-align: center; color: var(--muted);
          display: flex; flex-direction: column; align-items: center; gap: 8px;
        }
        .pi-module-empty-icon {
          width: 44px; height: 44px; border-radius: 50%;
          background: var(--gold-soft); color: var(--gold);
          display: flex; align-items: center; justify-content: center;
        }

        .pi-spinner {
          width: 34px; height: 34px; border-radius: 50%;
          border: 3px solid var(--line); border-top-color: var(--gold);
          animation: pi-spin .8s linear infinite;
        }
        @keyframes pi-spin { to { transform: rotate(360deg); } }

        /* TOAST */
        .pi-toast {
          position: fixed; bottom: 26px; right: 26px; z-index: 9999;
          display: flex; align-items: center; gap: 10px;
          padding: 13px 20px; border-radius: 11px;
          font-size: 13px; font-weight: 600; color: #fff;
          box-shadow: 0 14px 34px rgba(0, 0, 0, .22);
          animation: pi-toastin .3s ease both;
        }
        .pi-toast.success { background: #16A34A; }
        .pi-toast.error   { background: #DC2626; }
        @keyframes pi-toastin {
          from { opacity: 0; transform: translateY(12px); }
          to   { opacity: 1; transform: translateY(0); }
        }

        /* RESPONSIVE */
        @media (max-width: 1050px) {
          .pi-stats { grid-template-columns: repeat(2, 1fr); }
        }
        @media (max-width: 700px) {
          .pi-stats { grid-template-columns: 1fr; }
          .pi-toolbar { flex-direction: column; align-items: stretch; }
          .pi-filters { width: 100%; }
          .pi-search { width: 100%; }
          .pi-select { flex: 1; }
          .pi-project-desc, .pi-project-meta, .pi-progress-wrap {
            margin-left: 0;
          }
          .pi-project-title-row { margin-bottom: 10px; }
        }

        @media (prefers-reduced-motion: reduce) {
          .pi-stat, .pi-project, .pi-toast, .pi-spinner { animation: none !important; }
          .pi-stat:hover, .pi-btn:hover, .pi-project:hover { transform: none; }
          .pi-progress-fill { transition: none; }
        }
      `}</style>

      <div className="pi-root">
        {/* ============ HEADER ============ */}
        <div className="pi-header">
          <div className="pi-eyebrow">YANG KHOR HUMAN RESOURCE OFFICE</div>
          <h1 className="pi-title">Project In-Hand</h1>
          <p className="pi-subtitle">
            Manage projects, modules, timelines and progress.
          </p>
          <div className="pi-rule" />
        </div>

        {/* ============ STATS ============ */}
        <div className="pi-stats">
          {stats.map((s, i) => (
            <div
              className="pi-stat"
              key={i}
              style={{ animationDelay: `${i * 0.06}s` }}
            >
              <div className="pi-stat-icon" style={{ background: s.bg, color: s.color }}>
                <Icon path={s.icon} size={22} />
              </div>
              <div>
                <div className="pi-stat-label">{s.label}</div>
                <div className="pi-stat-number">{s.value}</div>
                <div className="pi-stat-text">{s.sub}</div>
              </div>
            </div>
          ))}
        </div>

        {/* ============ CREATE PROJECT CARD ============ */}
        <div className="pi-card">
          <div className="pi-card-head">
            <h2 className="pi-card-title">
              <span className="pi-card-title-icon">
                <Icon path={icons.folder} size={18} />
              </span>
              {showProjectForm ? 'Create New Project' : 'Manage Projects'}
            </h2>
            <ThemeButton variant={showProjectForm ? 'ghost' : 'gold'} size="md" icon={<Icon path={showProjectForm ? icons.x : icons.plus} size={15} />}
              className={`pi-btn ${showProjectForm ? 'pi-btn-soft' : 'pi-btn-gold'}`}
              onClick={() => {
                if (showProjectForm) resetProjectForm();
                else {
                  cancelEditProject();
                  setShowProjectForm(true);
                }
              }}>
              {showProjectForm ? 'Cancel' : 'New Project'}
            </ThemeButton>
          </div>

          <div className="pi-card-body">
            {showProjectForm && (
              <form onSubmit={handleCreateProject} className="pi-form-grid" style={{ marginBottom: 24 }}>
                <div className="pi-field">
                  <label className="pi-label">
                    Project Name<span className="pi-label-req">*</span>
                  </label>
                  <input
                    className="pi-input"
                    placeholder="e.g. Yang Khor HRO Portal"
                    value={newProject.name}
                    onChange={(e) => handleProjectChange('name', e.target.value)}
                    required
                  />
                </div>
                <div className="pi-field">
                  <label className="pi-label">Description</label>
                  <textarea
                    className="pi-textarea"
                    placeholder="Describe the project scope and objectives…"
                    value={newProject.description}
                    onChange={(e) => handleProjectChange('description', e.target.value)}
                  />
                </div>
                <div className="pi-form-row">
                  <div className="pi-field">
                    <label className="pi-label">Start Date</label>
                    <input
                      className="pi-input"
                      type="date"
                      value={newProject.start_date}
                      onChange={(e) => handleProjectChange('start_date', e.target.value)}
                    />
                  </div>
                  <div className="pi-field">
                    <label className="pi-label">End Date</label>
                    <input
                      className="pi-input"
                      type="date"
                      value={newProject.end_date}
                      onChange={(e) => handleProjectChange('end_date', e.target.value)}
                    />
                  </div>
                  <div className="pi-field">
                    <label className="pi-label">Status</label>
                    <ThemedSelect aria-label="Project status"
                      className="pi-form-select"
                      value={newProject.status}
                      onChange={(e) => handleProjectChange('status', e.target.value)}
                    >
                      {PROJECT_STATUSES.map((s) => (
                        <option key={s.value} value={s.value}>{s.label}</option>
                      ))}
                    </ThemedSelect>
                  </div>
                </div>
                <div>
                  <ThemeButton variant="success" size="md" icon={<Icon path={icons.check} size={15} />}
                    type="submit"
                    className="pi-btn pi-btn-success"
                    disabled={savingProject}>
                    {savingProject ? 'Creating…' : 'Create Project'}
                  </ThemeButton>
                </div>
              </form>
            )}

            {/* Toolbar */}
            <div className="pi-toolbar" style={{ padding: 0, borderBottom: 'none', marginBottom: 18 }}>
              <h3 className="pi-section-title">
                <Icon path={icons.layers} size={18} />
                Your Projects
                <span className="pi-count-pill">{filteredProjects.length} shown</span>
              </h3>
              <div className="pi-filters">
                <div className="pi-search-wrap">
                  <span className="pi-search-icon">
                    <Icon path={icons.search} size={16} />
                  </span>
                  <input
                    className="pi-search"
                    placeholder="Search projects…"
                    value={projectSearch}
                    onChange={(e) => setProjectSearch(e.target.value)}
                  />
                </div>
                <ThemedSelect size="sm" aria-label="Filter by status"
                  className="pi-select"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="ALL">All Status</option>
                  {PROJECT_STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>{s.label}</option>
                  ))}
                </ThemedSelect>
              </div>
            </div>

            {/* Projects list */}
            {loading ? (
              <div className="pi-empty">
                <div className="pi-spinner" />
                Loading projects…
              </div>
            ) : filteredProjects.length === 0 ? (
              <div className="pi-empty">
                <div className="pi-empty-icon">
                  <Icon path={icons.inbox} size={28} />
                </div>
                <div style={{ fontWeight: 600, color: '#374151', fontSize: 14 }}>
                  {projectSearch || statusFilter !== 'ALL' ? 'No projects match your filters' : 'No projects yet'}
                </div>
                <div style={{ fontSize: 12 }}>
                  {projectSearch || statusFilter !== 'ALL'
                    ? 'Try adjusting your search or filter'
                    : 'Click "New Project" to create your first one'}
                </div>
              </div>
            ) : (
              <div className="pi-list">
                {filteredProjects.map((project) => {
                  const isExpanded = expandedProjectId === project.id;
                  const modules = localSubProjects[project.id] || [];
                  const progress = getProjectProgress(project.id);
                  const sMeta = getStatusMeta(project.status);

                  return (
                    <div
                      key={project.id}
                      className={`pi-project ${isExpanded ? 'expanded' : ''}`}
                    >
                      {/* Header */}
                      <div className="pi-project-header">
                        <div className="pi-project-info">
                          <div className="pi-project-title-row">
                            <button
                              className="pi-expand-btn"
                              onClick={() => toggleExpand(project.id)}
                              aria-label={isExpanded ? 'Collapse' : 'Expand'}
                            >
                              <Icon
                                path={isExpanded ? icons.chevronDown : icons.chevronRight}
                                size={14}
                              />
                            </button>
                            <h3
                              className="pi-project-name"
                              onClick={() => toggleExpand(project.id)}
                            >
                              {project.name}
                            </h3>
                          </div>

                          <p className="pi-project-desc">
                            {project.description || 'No description provided.'}
                          </p>

                          <div className="pi-project-meta">
                            <span
                              className="pi-badge"
                              style={{ background: sMeta.bg, color: sMeta.text }}
                            >
                              <span
                                className="pi-badge-dot"
                                style={{ background: sMeta.dot }}
                              />
                              {getStatusLabel(project.status, PROJECT_STATUSES)}
                            </span>
                            {(project.start_date || project.end_date) && (
                              <span className="pi-date-range">
                                <Icon path={icons.calendar} size={12} />
                                {formatDate(project.start_date)} → {formatDate(project.end_date)}
                              </span>
                            )}
                          </div>

                          {progress !== null && (
                            <div className="pi-progress-wrap">
                              <div className="pi-progress-meta">
                                <span>Module Progress</span>
                                <span>{progress}%</span>
                              </div>
                              <div className="pi-progress-track">
                                <div
                                  className="pi-progress-fill"
                                  style={{
                                    width: `${progress}%`,
                                    background:
                                      progress === 100
                                        ? 'linear-gradient(90deg, #22C55E, #16A34A)'
                                        : 'linear-gradient(90deg, #E0B04A, #C99A32)',
                                  }}
                                />
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Actions */}
                        <div className="pi-project-actions">
                          <ThemedSelect size="sm" aria-label="Project status"
                            className="pi-project-select"
                            value={project.status}
                            onChange={(e) => updateProjectStatus(project.id, e.target.value)}
                          >
                            {PROJECT_STATUSES.map((s) => (
                              <option key={s.value} value={s.value}>{s.label}</option>
                            ))}
                          </ThemedSelect>
                          <ThemeButton variant="soft" size="xs" icon={<Icon path={icons.edit} size={13} />}
                            className="pi-icon-btn pi-icon-btn-edit"
                            onClick={() => startEditProject(project)} text="Edit" />
                          <ThemeButton variant="soft-danger" size="xs" icon={<Icon path={icons.trash} size={13} />}
                            className="pi-icon-btn pi-icon-btn-del"
                            onClick={() => deleteProject(project.id)} text="Delete" />
                        </div>
                      </div>

                      {/* Edit project form */}
                      {editingProjectId === project.id && (
                        <form
                          onSubmit={handleUpdateProject}
                          className="pi-form-grid"
                          style={{
                            padding: '20px 22px',
                            borderTop: '1px solid var(--line)',
                            background: '#FFFBEB',
                          }}
                        >
                          <div style={{ marginBottom: 4 }}>
                            <h4 style={{
                              margin: 0, color: '#B77900',
                              fontFamily: 'Georgia, serif', fontSize: 15, fontWeight: 700,
                            }}>
                              Edit Project
                            </h4>
                          </div>
                          <div className="pi-field">
                            <label className="pi-label">Project Name</label>
                            <input
                              className="pi-input"
                              value={editProject.name}
                              onChange={(e) => handleEditProjectChange('name', e.target.value)}
                            />
                          </div>
                          <div className="pi-field">
                            <label className="pi-label">Description</label>
                            <textarea
                              className="pi-textarea"
                              value={editProject.description}
                              onChange={(e) => handleEditProjectChange('description', e.target.value)}
                            />
                          </div>
                          <div className="pi-form-row">
                            <div className="pi-field">
                              <label className="pi-label">Start Date</label>
                              <input
                                className="pi-input"
                                type="date"
                                value={editProject.start_date}
                                onChange={(e) => handleEditProjectChange('start_date', e.target.value)}
                              />
                            </div>
                            <div className="pi-field">
                              <label className="pi-label">End Date</label>
                              <input
                                className="pi-input"
                                type="date"
                                value={editProject.end_date}
                                onChange={(e) => handleEditProjectChange('end_date', e.target.value)}
                              />
                            </div>
                            <div className="pi-field">
                              <label className="pi-label">Status</label>
                              <ThemedSelect aria-label="Project status"
                                className="pi-form-select"
                                value={editProject.status}
                                onChange={(e) => handleEditProjectChange('status', e.target.value)}
                              >
                                {PROJECT_STATUSES.map((s) => (
                                  <option key={s.value} value={s.value}>{s.label}</option>
                                ))}
                              </ThemedSelect>
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: 10 }}>
                            <ThemeButton variant="primary" size="md" icon={<Icon path={icons.check} size={15} />}
                              type="submit"
                              className="pi-btn pi-btn-navy"
                              disabled={savingProject}>
                              {savingProject ? 'Updating…' : 'Update Project'}
                            </ThemeButton>
                            <ThemeButton variant="ghost" size="md"
                              type="button"
                              className="pi-btn pi-btn-soft"
                              onClick={cancelEditProject} text="Cancel" />
                          </div>
                        </form>
                      )}

                      {/* Modules section */}
                      {isExpanded && (
                        <div className="pi-modules">
                          <div className="pi-modules-head">
                            <div>
                              <h4 className="pi-modules-title">
                                <Icon path={icons.package} size={16} />
                                Modules / Sub-Projects
                              </h4>
                              <div className="pi-modules-count">
                                {modules.length} module{modules.length !== 1 ? 's' : ''}
                              </div>
                            </div>
                            <ThemeButton variant={showSubProjectForm && selectedParentProjectId === project.id ? 'ghost' : 'purple'} size="sm" icon={<Icon path={showSubProjectForm && selectedParentProjectId === project.id ? icons.x : icons.plus} size={14} />}
                              className={`pi-btn ${showSubProjectForm && selectedParentProjectId === project.id ? 'pi-btn-soft' : 'pi-btn-purple'}`}
                              style={{ height: 36, padding: '0 14px', fontSize: 12.5 }}
                              onClick={() => {
                                if (showSubProjectForm && selectedParentProjectId === project.id) {
                                  setShowSubProjectForm(false);
                                } else {
                                  openSubProjectForm(project.id);
                                }
                              }}>
                              {showSubProjectForm && selectedParentProjectId === project.id ? 'Cancel' : 'Add Module'}
                            </ThemeButton>
                          </div>

                          {/* Create sub-project form */}
                          {showSubProjectForm && selectedParentProjectId === project.id && (
                            <form onSubmit={handleCreateSubProject} className="pi-module-form">
                              <h5 className="pi-module-form-title">
                                Add Module to "{project.name}"
                              </h5>
                              <div className="pi-form-grid">
                                <div className="pi-field">
                                  <label className="pi-label">
                                    Module Name<span className="pi-label-req">*</span>
                                  </label>
                                  <input
                                    className="pi-input"
                                    placeholder="e.g. Authentication Module"
                                    value={newSubProject.name}
                                    onChange={(e) => handleSubProjectChange('name', e.target.value)}
                                    required
                                  />
                                </div>
                                <div className="pi-field">
                                  <label className="pi-label">Description</label>
                                  <textarea
                                    className="pi-textarea"
                                    placeholder="Describe what this module covers…"
                                    value={newSubProject.description}
                                    onChange={(e) => handleSubProjectChange('description', e.target.value)}
                                  />
                                </div>
                                <div className="pi-form-row">
                                  <div className="pi-field">
                                    <label className="pi-label">Start Date</label>
                                    <input
                                      className="pi-input"
                                      type="date"
                                      value={newSubProject.start_date}
                                      onChange={(e) => handleSubProjectChange('start_date', e.target.value)}
                                    />
                                  </div>
                                  <div className="pi-field">
                                    <label className="pi-label">End Date</label>
                                    <input
                                      className="pi-input"
                                      type="date"
                                      value={newSubProject.end_date}
                                      onChange={(e) => handleSubProjectChange('end_date', e.target.value)}
                                    />
                                  </div>
                                  <div className="pi-field">
                                    <label className="pi-label">Status</label>
                                    <ThemedSelect aria-label="Module status"
                                      className="pi-form-select"
                                      value={newSubProject.status}
                                      onChange={(e) => handleSubProjectChange('status', e.target.value)}
                                    >
                                      {SUBPROJECT_STATUSES.map((s) => (
                                        <option key={s.value} value={s.value}>{s.label}</option>
                                      ))}
                                    </ThemedSelect>
                                  </div>
                                </div>
                                <div>
                                  <ThemeButton variant="success" size="md" icon={<Icon path={icons.check} size={15} />}
                                    type="submit"
                                    className="pi-btn pi-btn-success"
                                    disabled={savingSubProject}>
                                    {savingSubProject ? 'Saving…' : 'Save Module'}
                                  </ThemeButton>
                                </div>
                              </div>
                            </form>
                          )}

                          {/* Modules list */}
                          {modules.length === 0 ? (
                            <div className="pi-module-empty">
                              <div className="pi-module-empty-icon">
                                <Icon path={icons.package} size={20} />
                              </div>
                              <div style={{ fontWeight: 600, color: '#374151', fontSize: 12.5 }}>
                                No modules yet
                              </div>
                              <div style={{ fontSize: 11.5 }}>
                                Click "Add Module" to break this project into parts
                              </div>
                            </div>
                          ) : (
                            <div className="pi-module-list">
                              {modules.map((module) => {
                                const mS = getStatusMeta(module.status);
                                const isEditing = editingSubProjectId === module.id;
                                return (
                                  <div className="pi-module" key={module.id}>
                                    {isEditing ? (
                                      <form onSubmit={handleUpdateSubProject} className="pi-form-grid">
                                        <div style={{ marginBottom: 4 }}>
                                          <h5 style={{
                                            margin: 0, color: '#B77900',
                                            fontFamily: 'Georgia, serif', fontSize: 14, fontWeight: 700,
                                          }}>
                                            Edit Module
                                          </h5>
                                        </div>
                                        <div className="pi-field">
                                          <label className="pi-label">Module Name</label>
                                          <input
                                            className="pi-input"
                                            value={editSubProject.name}
                                            onChange={(e) => handleEditSubProjectChange('name', e.target.value)}
                                          />
                                        </div>
                                        <div className="pi-field">
                                          <label className="pi-label">Description</label>
                                          <textarea
                                            className="pi-textarea"
                                            value={editSubProject.description}
                                            onChange={(e) => handleEditSubProjectChange('description', e.target.value)}
                                          />
                                        </div>
                                        <div className="pi-form-row">
                                          <div className="pi-field">
                                            <label className="pi-label">Start Date</label>
                                            <input
                                              className="pi-input"
                                              type="date"
                                              value={editSubProject.start_date}
                                              onChange={(e) => handleEditSubProjectChange('start_date', e.target.value)}
                                            />
                                          </div>
                                          <div className="pi-field">
                                            <label className="pi-label">End Date</label>
                                            <input
                                              className="pi-input"
                                              type="date"
                                              value={editSubProject.end_date}
                                              onChange={(e) => handleEditSubProjectChange('end_date', e.target.value)}
                                            />
                                          </div>
                                          <div className="pi-field">
                                            <label className="pi-label">Status</label>
                                            <ThemedSelect aria-label="Module status"
                                              className="pi-form-select"
                                              value={editSubProject.status}
                                              onChange={(e) => handleEditSubProjectChange('status', e.target.value)}
                                            >
                                              {SUBPROJECT_STATUSES.map((s) => (
                                                <option key={s.value} value={s.value}>{s.label}</option>
                                              ))}
                                            </ThemedSelect>
                                          </div>
                                        </div>
                                        <div style={{ display: 'flex', gap: 10 }}>
                                          <ThemeButton variant="primary" size="md" icon={<Icon path={icons.check} size={15} />}
                                            type="submit"
                                            className="pi-btn pi-btn-navy"
                                            disabled={savingSubProject}>
                                            {savingSubProject ? 'Updating…' : 'Update Module'}
                                          </ThemeButton>
                                          <ThemeButton variant="ghost" size="md"
                                            type="button"
                                            className="pi-btn pi-btn-soft"
                                            onClick={cancelEditSubProject} text="Cancel" />
                                        </div>
                                      </form>
                                    ) : (
                                      <div className="pi-module-content">
                                        <div style={{ flex: 1, minWidth: 220 }}>
                                          <h5 className="pi-module-name">{module.name}</h5>
                                          <p className="pi-module-desc">
                                            {module.description || 'No description provided.'}
                                          </p>
                                          <div className="pi-module-meta">
                                            <span
                                              className="pi-badge"
                                              style={{ background: mS.bg, color: mS.text }}
                                            >
                                              <span
                                                className="pi-badge-dot"
                                                style={{ background: mS.dot }}
                                              />
                                              {getStatusLabel(module.status, SUBPROJECT_STATUSES)}
                                            </span>
                                            {(module.start_date || module.end_date) && (
                                              <span className="pi-date-range">
                                                <Icon path={icons.calendar} size={12} />
                                                {formatDate(module.start_date)} → {formatDate(module.end_date)}
                                              </span>
                                            )}
                                          </div>
                                        </div>
                                        <div className="pi-module-actions">
                                          <ThemedSelect size="sm" aria-label="Module status"
                                            className="pi-module-status-select"
                                            value={module.status}
                                            onChange={(e) =>
                                              updateSubProjectStatus(module.id, e.target.value, project.id)
                                            }
                                          >
                                            {SUBPROJECT_STATUSES.map((s) => (
                                              <option key={s.value} value={s.value}>{s.label}</option>
                                            ))}
                                          </ThemedSelect>
                                          <button
                                            className="pi-mini-icon-btn edit"
                                            onClick={() => startEditSubProject(module)}
                                            title="Edit"
                                          >
                                            <Icon path={icons.edit} size={14} />
                                          </button>
                                          <button
                                            className="pi-mini-icon-btn del"
                                            onClick={() => deleteSubProject(module.id)}
                                            title="Delete"
                                          >
                                            <Icon path={icons.trash} size={14} />
                                          </button>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ============ TOAST ============ */}
      {toast && (
        <div className={`pi-toast ${toast.type}`}>
          <Icon
            path={toast.type === 'success' ? icons.check : icons.x}
            size={16}
          />
          {toast.msg}
        </div>
      )}
    </>
  );
};

export default ProjectInHand;