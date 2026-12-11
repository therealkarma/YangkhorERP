import React, { useState, useEffect, useMemo, useRef } from 'react';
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
  users: <><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></>,
  check: <><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><path d="M22 4L12 14.01l-3-3" /></>,
  x: <><circle cx="12" cy="12" r="10" /><path d="M15 9l-6 6" /><path d="M9 9l6 6" /></>,
  grid: <><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /></>,
  plus: <><path d="M12 5v14" /><path d="M5 12h14" /></>,
  search: <><circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" /></>,
  edit: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></>,
  power: <><path d="M18.36 6.64a9 9 0 1 1-12.73 0" /><path d="M12 2v10" /></>,
  folder: <><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" /></>,
  file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /></>,
  eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="M7 10l5 5 5-5" /><path d="M12 15V3" /></>,
  back: <><path d="M19 12H5" /><path d="M12 19l-7-7 7-7" /></>,
  home: <><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><path d="M9 22V12h6v10" /></>,
  mail: <><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" /><path d="M22 6l-10 7L2 6" /></>,
  shield: <><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></>,
  briefcase: <><rect x="2" y="7" width="20" height="14" rx="2" /><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" /></>,
  calendar: <><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4" /><path d="M8 2v4" /><path d="M3 10h18" /></>,
  id: <><rect x="2" y="5" width="20" height="14" rx="2" /><circle cx="8" cy="12" r="2" /><path d="M14 10h6" /><path d="M14 14h6" /></>,
  smartphone: <><rect x="5" y="2" width="14" height="20" rx="2" ry="2" /><path d="M12 18h.01" /></>, // New Icon
};

/* ------------------------------------------------------------------ */
/*  HELPERS                                                            */
/* ------------------------------------------------------------------ */
const initials = (u) =>
  ((u?.first_name?.charAt(0) || '') + (u?.last_name?.charAt(0) || '') ||
    u?.username?.charAt(0) || 'U').toUpperCase();

const formatRole = (role = '') =>
  role.replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase());

const getStatusColor = (status) => {
  switch (status) {
    case 'REGULAR':
      return { bg: '#DCFCE7', text: '#166534', dot: '#22C55E' };
    case 'INTERNSHIP':
      return { bg: '#FEF3C7', text: '#92400E', dot: '#F59E0B' };
    case 'PROBATION':
      return { bg: '#FEE2E2', text: '#991B1B', dot: '#EF4444' };
    default:
      return { bg: '#F3F4F6', text: '#374151', dot: '#9CA3AF' };
  }
};

/* ------------------------------------------------------------------ */
/*  MAIN COMPONENT                                                     */
/* ------------------------------------------------------------------ */
const UserManagement = () => {
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [viewingUser, setViewingUser] = useState(null);

  const [userFiles, setUserFiles] = useState([]);
  const [userFilePath, setUserFilePath] = useState('');

  const [editPreviewImage, setEditPreviewImage] = useState(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  const fileInputRef = useRef(null);

  const emptyForm = {
    username: '',
    first_name: '',
    last_name: '',
    email: '',
    role: 'DEVELOPER',
    gender: 'MALE',
    is_active: true,
    department_id: '',
    employment_status: 'PROBATION',
    cid_number: '',
    phone_mac_address: '', // Added
  };

  const [formData, setFormData] = useState(emptyForm);

  useEffect(() => {
    fetchUsers();
    fetchDepartments();
  }, []);

  useEffect(() => {
    if (viewingUser) fetchUserFiles();
  }, [viewingUser, userFilePath]);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3200);
  };

  /* ---------------- API ---------------- */
  const fetchUsers = async () => {
    const token = localStorage.getItem('access_token');
    try {
      const res = await axios.get(`${API_BASE_URL}/api/admin/users/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setUsers(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchDepartments = async () => {
    const token = localStorage.getItem('access_token');
    if (!token) return;
    try {
      const res = await axios.get(`${API_BASE_URL}/api/employees/departments/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setDepartments(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('Error fetching departments:', err);
    }
  };

  const fetchUserFiles = async () => {
    if (!viewingUser) return;
    const token = localStorage.getItem('access_token');
    try {
      const res = await axios.get(
        `${API_BASE_URL}/api/admin/users/${viewingUser.id}/files/?path=${userFilePath}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setUserFiles(res.data);
    } catch (err) {
      console.error('Error fetching user files:', err);
    }
  };

  const handleOpenUserFolder = (folderPath) => setUserFilePath(folderPath);
  const handleGoBackUserRoot = () => setUserFilePath('');

  const handleEditImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setEditPreviewImage(URL.createObjectURL(file));
      setFormData({ ...formData, profile_picture: file });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem('access_token');
    let payload;
    let headers = { Authorization: `Bearer ${token}` };

    if (formData.profile_picture instanceof File) {
      payload = new FormData();
      Object.keys(formData).forEach((key) => {
        if (key !== 'profile_picture') payload.append(key, formData[key]);
      });
      payload.append('profile_picture', formData.profile_picture);
      headers['Content-Type'] = 'multipart/form-data';
    } else {
      payload = { ...formData };
      if (!payload.department_id) delete payload.department_id;
      delete payload.profile_picture;
    }

    const url = editingUser
      ? `${API_BASE_URL}/api/admin/users/${editingUser.id}/`
      : `${API_BASE_URL}/api/admin/users/`;
    const method = editingUser ? 'put' : 'post';

    try {
      setSaving(true);
      await axios[method](url, payload, { headers });
      showToast(
        editingUser
          ? 'Employee updated successfully'
          : 'Employee created — credentials sent via email',
        'success'
      );
      resetForm();
      await fetchUsers();
    } catch (err) {
      showToast(err.response?.data?.error || 'Operation failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (user) => {
    setEditingUser(user);
    setFormData({
      username: user.username || '',
      first_name: user.first_name || '',
      last_name: user.last_name || '',
      email: user.email || '',
      role: user.role || 'DEVELOPER',
      gender: user.gender || 'MALE',
      is_active: user.is_active,
      department_id: user.department_id || '',
      employment_status: user.employment_status || 'PROBATION',
      cid_number: user.cid_number || '',
      phone_mac_address: user.phone_mac_address || '', // Added
    });
    setEditPreviewImage(
      user.profile_picture ? `${API_BASE_URL}${user.profile_picture}` : null
    );
    setShowForm(true);
  };

  const handleViewDetails = (user) => {
    setViewingUser(user);
    setUserFilePath('');
  };

  const toggleStatus = async (id, currentStatus) => {
    const token = localStorage.getItem('access_token');
    try {
      await axios.put(
        `${API_BASE_URL}/api/admin/users/${id}/`,
        { is_active: !currentStatus },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      showToast('Account status updated', 'success');
      await fetchUsers();
    } catch (err) {
      showToast('Failed to update status', 'error');
    }
  };

  const resetForm = () => {
    setShowForm(false);
    setEditingUser(null);
    setFormData(emptyForm);
    setEditPreviewImage(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  /* ---------------- Derived ---------------- */
  const filteredUsers = useMemo(() => {
    const term = search.trim().toLowerCase();
    return users.filter((u) => {
      const matchesSearch =
        !term ||
        `${u.first_name || ''} ${u.last_name || ''}`.toLowerCase().includes(term) ||
        (u.username || '').toLowerCase().includes(term) ||
        (u.email || '').toLowerCase().includes(term) ||
        (u.cid_number || '').toLowerCase().includes(term) ||
        (u.phone_mac_address || '').toLowerCase().includes(term);
      const matchesRole = roleFilter === 'ALL' || u.role === roleFilter;
      const matchesStatus =
        statusFilter === 'ALL' ||
        (statusFilter === 'ACTIVE' && u.is_active) ||
        (statusFilter === 'INACTIVE' && !u.is_active);
      return matchesSearch && matchesRole && matchesStatus;
    });
  }, [users, search, roleFilter, statusFilter]);

  const roles = [...new Set(users.map((u) => u.role).filter(Boolean))];
  const active = users.filter((u) => u.is_active).length;
  const inactive = users.length - active;

  const statCards = [
    { label: 'TOTAL USERS', value: users.length, sub: 'Registered employees', icon: icons.users, color: '#C99A32', bg: '#FCF5E7' },
    { label: 'ACTIVE USERS', value: active, sub: 'Currently active', icon: icons.check, color: '#16A34A', bg: '#DCFCE7' },
    { label: 'INACTIVE USERS', value: inactive, sub: 'Access disabled', icon: icons.x, color: '#DC2626', bg: '#FEE2E2' },
    { label: 'ROLES', value: roles.length, sub: 'Assigned system roles', icon: icons.grid, color: '#2563EB', bg: '#DBEAFE' },
  ];

  /* ---------------- Render ---------------- */
  return (
    <>
      <style>{`
        .um-root {
          --gold: #C99A32;
          --gold-soft: #FCF5E7;
          --navy: #0F2B48;
          --navy-2: #163E64;
          --ink: #1F2A37;
          --muted: #6B7280;
          --line: #E5E7EB;
          --bg: #F6F7FB;
          font-family: "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
          color: var(--ink);
          padding: 8px 4px 60px;
        }
        .um-root * { box-sizing: border-box; }

        /* ---------------- HEADER ---------------- */
        .um-header {
          display: flex; justify-content: space-between; align-items: flex-start;
          gap: 20px; margin-bottom: 22px; flex-wrap: wrap;
        }
        .um-eyebrow {
          color: var(--gold); font-size: 10px; font-weight: 700;
          letter-spacing: 1.6px; margin-bottom: 7px;
        }
        .um-title {
          margin: 0; color: var(--navy);
          font-family: Georgia, "Times New Roman", serif;
          font-size: 30px; line-height: 1.15; font-weight: 700;
        }
        .um-subtitle { margin: 8px 0 0; color: var(--muted); font-size: 13px; }
        .um-rule {
          width: 54px; height: 3px; background: var(--gold);
          margin-top: 16px; position: relative;
        }
        .um-rule::after {
          content: ""; position: absolute; right: -6px; top: -3px;
          width: 8px; height: 8px; border: 1px solid var(--gold);
          transform: rotate(45deg);
        }

        .um-create {
          display: inline-flex; align-items: center; gap: 8px;
          height: 44px; padding: 0 20px; border: 0; border-radius: 10px;
          background: var(--navy); color: #fff;
          font-size: 13px; font-weight: 600; cursor: pointer;
          box-shadow: 0 8px 20px rgba(15, 43, 72, .22);
          transition: transform .18s ease, box-shadow .18s ease, background .18s ease;
        }
        .um-create:hover {
          background: var(--navy-2);
          transform: translateY(-2px);
          box-shadow: 0 12px 26px rgba(15, 43, 72, .3);
        }

        /* ---------------- STATS ---------------- */
        .um-stats {
          display: grid; grid-template-columns: repeat(4, 1fr);
          gap: 14px; margin-bottom: 20px;
        }
        .um-stat {
          position: relative; overflow: hidden;
          padding: 18px; display: flex; align-items: center; gap: 14px;
          background: #fff; border: 1px solid var(--line);
          border-radius: 12px;
          box-shadow: 0 3px 12px rgba(20, 43, 62, .04);
          transition: transform .2s ease, box-shadow .2s ease;
          animation: um-fadein .5s ease both;
        }
        .um-stat:hover {
          transform: translateY(-3px);
          box-shadow: 0 12px 26px rgba(20, 43, 62, .09);
        }
        .um-stat-icon {
          width: 46px; height: 46px; min-width: 46px;
          display: flex; align-items: center; justify-content: center;
          border-radius: 11px;
        }
        .um-stat-label {
          color: var(--muted); font-size: 10px; font-weight: 700;
          letter-spacing: .8px;
        }
        .um-stat-number {
          margin-top: 3px; color: var(--navy);
          font-family: Georgia, serif; font-size: 24px; font-weight: 700;
          line-height: 1;
        }
        .um-stat-text { color: var(--muted); font-size: 11px; margin-top: 4px; }

        @keyframes um-fadein {
          from { opacity: 0; transform: translateY(10px); }
          to   { opacity: 1; transform: translateY(0); }
        }

        /* ---------------- CARD ---------------- */
        .um-card {
          background: #fff; border: 1px solid var(--line);
          border-radius: 14px;
          box-shadow: 0 4px 18px rgba(20, 43, 62, .05);
          overflow: hidden;
        }
        .um-toolbar {
          padding: 18px 22px; border-bottom: 1px solid var(--line);
          display: flex; align-items: center; justify-content: space-between;
          gap: 16px; flex-wrap: wrap;
        }
        .um-section-title {
          margin: 0; color: var(--navy);
          font-family: Georgia, serif; font-size: 17px; font-weight: 700;
          display: flex; align-items: center; gap: 10px;
        }
        .um-count-pill {
          padding: 3px 10px; border-radius: 999px;
          background: var(--gold-soft); color: #8A6A1E;
          font-size: 11px; font-weight: 600;
          font-family: "Segoe UI", sans-serif;
          letter-spacing: 0;
        }
        .um-filters { display: flex; gap: 8px; flex-wrap: wrap; }

        .um-search-wrap { position: relative; }
        .um-search-icon {
          position: absolute; left: 12px; top: 50%;
          transform: translateY(-50%);
          color: #9CA3AF; pointer-events: none;
        }
        .um-search {
          width: 260px; height: 40px;
          padding: 0 12px 0 36px;
          border: 1.5px solid var(--line); border-radius: 9px;
          outline: none; font-size: 12.5px; background: #fff;
          transition: border-color .18s ease, box-shadow .18s ease;
        }
        .um-search:focus {
          border-color: var(--gold);
          box-shadow: 0 0 0 3px rgba(201, 154, 50, .14);
        }
        .um-select {
          height: 40px; min-width: 130px; padding: 0 12px;
          border: 1.5px solid var(--line); border-radius: 9px;
          outline: none; color: #374151; background: #fff;
          font-size: 12.5px; cursor: pointer;
          transition: border-color .18s ease, box-shadow .18s ease;
        }
        .um-select:focus {
          border-color: var(--gold);
          box-shadow: 0 0 0 3px rgba(201, 154, 50, .14);
        }

        /* ---------------- TABLE ---------------- */
        .um-table-wrap { overflow-x: auto; }
        .um-table { width: 100%; min-width: 1150px; border-collapse: collapse; } /* Increased min-width */
        .um-table thead th {
          padding: 13px 16px; background: #F9FAFB;
          color: var(--muted);
          font-size: 10.5px; font-weight: 700;
          text-align: left; text-transform: uppercase; letter-spacing: .6px;
          border-bottom: 1px solid var(--line);
          white-space: nowrap;
        }
        .um-table tbody td {
          padding: 14px 16px;
          border-bottom: 1px solid #F1F3F6;
          vertical-align: middle; font-size: 13px;
        }
        .um-table tbody tr {
          transition: background .15s ease, transform .15s ease;
          cursor: pointer;
        }
        .um-table tbody tr:hover { background: #FBFCFE; }
        .um-table tbody tr:last-child td { border-bottom: none; }

        .um-employee { display: flex; align-items: center; gap: 12px; min-width: 220px; }
        .um-avatar {
          width: 40px; height: 40px; min-width: 40px;
          display: flex; align-items: center; justify-content: center;
          border-radius: 50%; overflow: hidden;
          background: var(--gold-soft); color: var(--navy);
          border: 2px solid #EAD9B4;
          font-size: 13px; font-weight: 700;
        }
        .um-avatar img { width: 100%; height: 100%; object-fit: cover; }
        .um-name { color: var(--navy); font-size: 13px; font-weight: 600; }
        .um-username { margin-top: 3px; color: #9CA3AF; font-size: 11px; }

        .um-email { color: #4B5563; font-size: 12.5px; }
        .um-role {
          display: inline-flex; padding: 5px 10px;
          border-radius: 6px;
          background: #EFF6FF; color: #1D4ED8;
          font-size: 11px; font-weight: 600;
          white-space: nowrap;
        }
        .um-dept { color: #6B7280; font-size: 12.5px; font-style: italic; }

        .um-cid {
          display: inline-flex; align-items: center; gap: 6px;
          padding: 4px 9px; border-radius: 6px;
          background: #F3F4F6; color: #374151;
          font-family: "SF Mono", Menlo, Consolas, monospace;
          font-size: 11.5px; letter-spacing: .3px;
        }
        .um-cid-empty { color: #D1D5DB; font-style: italic; font-size: 12px; }

        .um-status-badge {
          display: inline-flex; align-items: center; gap: 6px;
          padding: 5px 10px; border-radius: 999px;
          font-size: 11px; font-weight: 600;
          white-space: nowrap;
        }
        .um-status-dot {
          width: 6px; height: 6px; border-radius: 50%;
        }
        .um-status-badge.active   { background: #DCFCE7; color: #166534; }
        .um-status-badge.inactive { background: #FEE2E2; color: #991B1B; }

        .emp-badge {
          display: inline-flex; align-items: center; gap: 6px;
          padding: 4px 10px; border-radius: 6px;
          font-size: 10.5px; font-weight: 700;
          letter-spacing: .3px;
          white-space: nowrap;
        }

        .um-actions { display: flex; gap: 6px; white-space: nowrap; }
        .um-action {
          display: inline-flex; align-items: center; gap: 5px;
          height: 32px; padding: 0 11px;
          border: 1px solid transparent; border-radius: 7px;
          font-size: 11.5px; font-weight: 600; cursor: pointer;
          transition: all .15s ease;
        }
        .um-action-edit {
          background: #EFF6FF; color: #1D4ED8;
          border-color: #BFDBFE;
        }
        .um-action-edit:hover { background: #DBEAFE; }
        .um-action-deactivate {
          background: #FEF3C7; color: #92400E;
          border-color: #FDE68A;
        }
        .um-action-deactivate:hover { background: #FDE68A; }
        .um-action-activate {
          background: #DCFCE7; color: #166534;
          border-color: #BBF7D0;
        }
        .um-action-activate:hover { background: #BBF7D0; }

        .um-empty, .um-loading {
          padding: 60px 20px; text-align: center; color: var(--muted);
          font-size: 13px;
          display: flex; flex-direction: column; align-items: center; gap: 12px;
        }
        .um-empty-icon {
          width: 60px; height: 60px; border-radius: 50%;
          background: var(--gold-soft); color: var(--gold);
          display: flex; align-items: center; justify-content: center;
        }
        .um-spinner {
          width: 34px; height: 34px; border-radius: 50%;
          border: 3px solid var(--line); border-top-color: var(--gold);
          animation: um-spin .8s linear infinite;
        }
        @keyframes um-spin { to { transform: rotate(360deg); } }

        /* ---------------- MODAL ---------------- */
        .um-overlay {
          position: fixed; inset: 0; z-index: 999;
          display: flex; align-items: center; justify-content: center;
          padding: 20px;
          background: rgba(3, 19, 34, .6);
          backdrop-filter: blur(4px);
          animation: um-overlay-in .25s ease both;
        }
        @keyframes um-overlay-in {
          from { opacity: 0; }
          to   { opacity: 1; }
        }
        .um-modal {
          width: min(780px, 100%);
          max-height: 92vh; overflow-y: auto;
          background: #fff; border-radius: 16px;
          box-shadow: 0 30px 80px rgba(0, 0, 0, .32);
          animation: um-modal-in .3s cubic-bezier(.22,.61,.36,1) both;
        }
        .um-modal-lg { width: min(900px, 100%); }
        @keyframes um-modal-in {
          from { opacity: 0; transform: translateY(20px) scale(.98); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }

        .um-modal-head {
          position: relative; overflow: hidden;
          padding: 22px 26px;
          display: flex; align-items: center; justify-content: space-between;
          gap: 16px;
          background: linear-gradient(135deg, #0A2542 0%, #153E66 100%);
          color: #fff;
        }
        .um-modal-head::before {
          content: ""; position: absolute;
          right: -60px; top: -60px; width: 220px; height: 220px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(201,154,50,.28), transparent 65%);
          pointer-events: none;
        }
        .um-modal-head-inner { position: relative; z-index: 1; }
        .um-modal-eyebrow {
          color: #D6AB4B; font-size: 9.5px; font-weight: 700;
          letter-spacing: 1.4px; margin-bottom: 5px;
        }
        .um-modal-title {
          margin: 0; font-family: Georgia, serif;
          font-size: 20px; font-weight: 700; line-height: 1.2;
        }
        .um-close {
          position: relative; z-index: 1;
          width: 34px; height: 34px;
          border: 1px solid rgba(255, 255, 255, .24);
          border-radius: 9px; background: rgba(255,255,255,.08);
          color: #fff; font-size: 20px; line-height: 1;
          cursor: pointer; transition: background .18s ease, transform .18s ease;
          display: flex; align-items: center; justify-content: center;
        }
        .um-close:hover { background: rgba(255, 255, 255, .18); transform: rotate(90deg); }

        .um-modal-body { padding: 24px 26px; }

        .um-note {
          margin-bottom: 20px; padding: 12px 15px;
          border-left: 3px solid var(--gold);
          border-radius: 6px;
          background: var(--gold-soft);
          color: #766440; font-size: 12px; line-height: 1.55;
        }

        .um-form { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
        .um-field { display: flex; flex-direction: column; gap: 6px; }
        .um-field.full { grid-column: 1 / -1; }
        .um-field label {
          color: #4B5563; font-size: 11.5px; font-weight: 700;
          text-transform: uppercase; letter-spacing: .5px;
        }
        .um-field input, .um-field select {
          width: 100%; height: 42px; padding: 0 13px;
          border: 1.5px solid var(--line); border-radius: 9px;
          outline: none; color: var(--ink); background: #fff;
          font-size: 13px; font-family: inherit;
          transition: border-color .18s ease, box-shadow .18s ease, background .18s ease;
        }
        .um-field input:focus, .um-field select:focus {
          border-color: var(--gold);
          box-shadow: 0 0 0 3px rgba(201, 154, 50, .14);
        }
        .um-field input[readonly] {
          background: #F9FAFB; color: #6B7280; cursor: not-allowed;
        }

        .um-avatar-edit-wrap {
          text-align: center; margin-bottom: 22px;
        }
        .um-avatar-edit {
          position: relative; width: 96px; height: 96px;
          margin: 0 auto; border-radius: 50%; overflow: hidden;
          background: var(--gold-soft); border: 3px solid var(--gold);
          display: flex; align-items: center; justify-content: center;
          font-size: 30px; font-weight: 700; color: var(--navy);
        }
        .um-avatar-edit img { width: 100%; height: 100%; object-fit: cover; }
        .um-avatar-edit-btn {
          position: absolute; right: -2px; bottom: -2px;
          width: 34px; height: 34px; border-radius: 50%;
          background: var(--gold); color: #fff;
          border: 3px solid #fff;
          display: flex; align-items: center; justify-content: center;
          cursor: pointer; transition: transform .2s ease;
        }
        .um-avatar-edit-btn:hover { transform: scale(1.1); }

        .um-modal-foot {
          padding: 18px 26px;
          display: flex; justify-content: flex-end; gap: 10px;
          border-top: 1px solid var(--line);
          background: #FAFBFC;
          border-bottom-left-radius: 16px; border-bottom-right-radius: 16px;
        }
        .um-btn {
          display: inline-flex; align-items: center; gap: 8px;
          height: 42px; padding: 0 20px;
          border-radius: 10px; border: none;
          font-size: 13px; font-weight: 600; cursor: pointer;
          transition: transform .18s ease, box-shadow .18s ease, background .18s ease;
        }
        .um-btn:disabled { opacity: .65; cursor: not-allowed; }
        .um-btn-cancel {
          background: #fff; color: #4B5563; border: 1.5px solid var(--line);
        }
        .um-btn-cancel:hover:not(:disabled) { background: #F9FAFB; }
        .um-btn-submit {
          background: var(--gold); color: #fff;
          box-shadow: 0 6px 18px rgba(201, 154, 50, .34);
        }
        .um-btn-submit:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 10px 24px rgba(201, 154, 50, .45);
        }

        /* ---------------- VIEW DETAILS ---------------- */
        .um-profile-hero {
          text-align: center;
          padding-bottom: 22px; margin-bottom: 22px;
          border-bottom: 1px solid var(--line);
        }
        .um-profile-avatar {
          position: relative;
          width: 110px; height: 110px; margin: 0 auto 14px;
          border-radius: 50%; overflow: hidden;
          background: var(--gold-soft); border: 4px solid var(--gold);
          display: flex; align-items: center; justify-content: center;
          font-size: 36px; font-weight: 700; color: var(--navy);
          box-shadow: 0 10px 26px rgba(201, 154, 50, .28);
        }
        .um-profile-avatar img { width: 100%; height: 100%; object-fit: cover; }
        .um-profile-name {
          margin: 0; color: var(--navy);
          font-family: Georgia, serif; font-size: 22px; font-weight: 700;
        }
        .um-profile-role {
          margin-top: 6px;
          display: inline-flex; align-items: center; gap: 6px;
          padding: 5px 12px; border-radius: 999px;
          background: var(--gold-soft); color: #8A6A1E;
          font-size: 11.5px; font-weight: 600;
        }

        .um-detail-grid {
          display: grid; grid-template-columns: 1fr 1fr;
          gap: 16px; margin-bottom: 22px;
        }
        .um-detail-item {
          padding: 13px 15px;
          background: #FAFBFC;
          border: 1px solid var(--line); border-radius: 10px;
        }
        .um-detail-label {
          display: flex; align-items: center; gap: 6px;
          font-size: 10.5px; color: var(--muted);
          text-transform: uppercase; font-weight: 700;
          letter-spacing: .5px; margin-bottom: 6px;
        }
        .um-detail-value {
          font-size: 13.5px; color: var(--ink); font-weight: 500;
          word-break: break-word;
        }

        .um-detail-section { margin-top: 20px; }
        .um-detail-section-title {
          display: flex; align-items: center; gap: 8px;
          font-size: 12px; color: var(--muted);
          text-transform: uppercase; font-weight: 700;
          letter-spacing: .6px; margin-bottom: 10px;
        }
        .um-detail-text {
          padding: 14px 16px;
          background: #FAFBFC; border: 1px solid var(--line);
          border-radius: 10px;
          font-size: 13px; color: #374151; line-height: 1.6;
          white-space: pre-wrap; word-break: break-word;
        }

        /* File manager inside view modal */
        .um-file-section {
          margin-top: 26px;
          padding-top: 22px;
          border-top: 1px solid var(--line);
        }
        .um-file-head {
          display: flex; align-items: center; justify-content: space-between;
          margin-bottom: 14px; gap: 12px; flex-wrap: wrap;
        }
        .um-file-title {
          display: flex; align-items: center; gap: 10px;
          margin: 0; color: var(--navy);
          font-family: Georgia, serif; font-size: 16px; font-weight: 700;
        }
        .um-file-title-icon {
          width: 34px; height: 34px; border-radius: 9px;
          background: var(--gold-soft); color: var(--gold);
          display: flex; align-items: center; justify-content: center;
        }
        .um-file-back {
          display: inline-flex; align-items: center; gap: 6px;
          padding: 7px 12px; border-radius: 8px;
          background: #F3F4F6; color: #374151;
          border: none; font-size: 12px; font-weight: 600; cursor: pointer;
          transition: background .15s ease;
        }
        .um-file-back:hover { background: #E5E7EB; }

        .um-file-table-wrap {
          border: 1px solid var(--line); border-radius: 11px;
          overflow: hidden;
        }
        .um-file-table {
          width: 100%; border-collapse: collapse; font-size: 13px;
        }
        .um-file-table thead th {
          padding: 11px 16px; background: #F9FAFB;
          color: var(--muted);
          font-size: 10.5px; font-weight: 700;
          text-align: left; text-transform: uppercase; letter-spacing: .6px;
          border-bottom: 1px solid var(--line);
        }
        .um-file-table tbody td {
          padding: 12px 16px;
          border-bottom: 1px solid #F1F3F6;
          vertical-align: middle;
        }
        .um-file-table tbody tr:last-child td { border-bottom: none; }
        .um-file-table tbody tr:hover { background: #FBFCFE; }

        .um-file-name {
          display: inline-flex; align-items: center; gap: 10px;
          font-weight: 600; color: var(--ink);
        }
        .um-file-icon {
          width: 30px; height: 30px; border-radius: 8px;
          display: flex; align-items: center; justify-content: center;
          flex: 0 0 30px;
        }
        .um-file-icon.folder { background: var(--gold-soft); color: var(--gold); }
        .um-file-icon.file   { background: #EAF2FB; color: #2C6FB5; }
        .um-file-link {
          color: var(--navy); cursor: pointer;
          text-decoration: none; font-weight: 600;
          transition: color .15s ease;
        }
        .um-file-link:hover { color: var(--gold); text-decoration: underline; }
        .um-file-badge {
          display: inline-block; padding: 3px 9px; border-radius: 999px;
          font-size: 10.5px; font-weight: 600;
        }
        .um-file-badge.folder { background: var(--gold-soft); color: #8A6A1E; }
        .um-file-badge.file   { background: #EAF2FB; color: #2C6FB5; }

        .um-file-actions { display: inline-flex; gap: 6px; }
        .um-file-btn {
          width: 30px; height: 30px; border-radius: 8px;
          border: 1px solid var(--line); background: #fff;
          display: inline-flex; align-items: center; justify-content: center;
          color: var(--muted); text-decoration: none;
          cursor: pointer; transition: all .15s ease;
        }
        .um-file-btn:hover { transform: translateY(-1px); }
        .um-file-btn.view:hover  { background: #EAF2FB; color: #2C6FB5; border-color: #BFD9F3; }
        .um-file-btn.down:hover  { background: #E8F6EC; color: #1F8A4C; border-color: #B6E0C2; }

        .um-file-empty {
          padding: 34px 20px; text-align: center; color: var(--muted);
          display: flex; flex-direction: column; align-items: center; gap: 8px;
        }
        .um-file-empty-icon {
          width: 46px; height: 46px; border-radius: 50%;
          background: var(--gold-soft); color: var(--gold);
          display: flex; align-items: center; justify-content: center;
        }

        /* ---------------- TOAST ---------------- */
        .um-toast {
          position: fixed; bottom: 26px; right: 26px; z-index: 9999;
          display: flex; align-items: center; gap: 10px;
          padding: 13px 20px; border-radius: 11px;
          font-size: 13px; font-weight: 600; color: #fff;
          box-shadow: 0 14px 34px rgba(0, 0, 0, .22);
          animation: um-toastin .3s ease both;
        }
        .um-toast.success { background: #16A34A; }
        .um-toast.error   { background: #DC2626; }
        @keyframes um-toastin {
          from { opacity: 0; transform: translateY(12px); }
          to   { opacity: 1; transform: translateY(0); }
        }

        /* ---------------- RESPONSIVE ---------------- */
        @media (max-width: 1050px) {
          .um-stats { grid-template-columns: repeat(2, 1fr); }
        }
        @media (max-width: 700px) {
          .um-header { flex-direction: column; align-items: stretch; }
          .um-create { width: 100%; justify-content: center; }
          .um-stats { grid-template-columns: 1fr; }
          .um-filters { width: 100%; }
          .um-search { width: 100%; }
          .um-select { flex: 1; }
          .um-form { grid-template-columns: 1fr; }
          .um-field.full { grid-column: auto; }
          .um-detail-grid { grid-template-columns: 1fr; }
          .um-modal-body { padding: 20px; }
        }

        @media (prefers-reduced-motion: reduce) {
          .um-stat, .um-modal, .um-overlay, .um-toast, .um-spinner { animation: none !important; }
          .um-stat:hover, .um-create:hover, .um-btn-submit:hover { transform: none; }
        }
      `}</style>

      <div className="um-root">
        {/* ============ HEADER ============ */}
        <div className="um-header">
          <div>
            <div className="um-eyebrow">YANGKHOR HUMAN RESOURCE OFFICE</div>
            <h1 className="um-title">User Management</h1>
            <p className="um-subtitle">
              Manage employee accounts, roles and system access.
            </p>
            <div className="um-rule" />
          </div>
          <button
            className="um-create"
            onClick={() => {
              resetForm();
              setShowForm(true);
            }}
          >
            <Icon path={icons.plus} size={16} />
            Create New User
          </button>
        </div>

        {/* ============ STATS ============ */}
        <div className="um-stats">
          {statCards.map((s, i) => (
            <div
              className="um-stat"
              key={i}
              style={{ animationDelay: `${i * 0.06}s` }}
            >
              <div
                className="um-stat-icon"
                style={{ background: s.bg, color: s.color }}
              >
                <Icon path={s.icon} size={22} />
              </div>
              <div>
                <div className="um-stat-label">{s.label}</div>
                <div className="um-stat-number">{s.value}</div>
                <div className="um-stat-text">{s.sub}</div>
              </div>
            </div>
          ))}
        </div>

        {/* ============ TABLE CARD ============ */}
        <div className="um-card">
          <div className="um-toolbar">
            <h2 className="um-section-title">
              Employees
              <span className="um-count-pill">{filteredUsers.length} shown</span>
            </h2>
            <div className="um-filters">
              <div className="um-search-wrap">
                <span className="um-search-icon">
                  <Icon path={icons.search} size={16} />
                </span>
                <input
                  className="um-search"
                  placeholder="Search name, email, CID…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <select
                className="um-select"
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
              >
                <option value="ALL">All Roles</option>
                {roles.map((r) => (
                  <option key={r} value={r}>
                    {formatRole(r)}
                  </option>
                ))}
              </select>
              <select
                className="um-select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="ALL">All Status</option>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="um-loading">
              <div className="um-spinner" />
              Loading employee records…
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="um-empty">
              <div className="um-empty-icon">
                <Icon path={icons.users} size={28} />
              </div>
              <div style={{ fontWeight: 600, color: '#374151' }}>
                No employee records found
              </div>
              <div style={{ fontSize: 12 }}>
                Try adjusting your search or filters
              </div>
            </div>
          ) : (
            <div className="um-table-wrap">
              <table className="um-table">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Department</th>
                    <th>CID No.</th>
                    <th>Phone MAC</th> {/* NEW COLUMN */}
                    <th>Emp. Status</th>
                    <th>Account</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((u) => {
                    const sc = getStatusColor(u.employment_status);
                    return (
                      <tr
                        key={u.id}
                        onClick={() => handleViewDetails(u)}
                      >
                        <td>
                          <div className="um-employee">
                            <div className="um-avatar">
                              {u.profile_picture ? (
                                <img
                                  src={`${API_BASE_URL}${u.profile_picture}`}
                                  alt=""
                                />
                              ) : (
                                <span>{initials(u)}</span>
                              )}
                            </div>
                            <div>
                              <div className="um-name">
                                {u.first_name} {u.last_name}
                              </div>
                              <div className="um-username">@{u.username}</div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className="um-email">{u.email}</span>
                        </td>
                        <td>
                          <span className="um-role">{formatRole(u.role)}</span>
                        </td>
                        <td>
                          <span className="um-dept">
                            {u.department_name || 'Unassigned'}
                          </span>
                        </td>
                        <td>
                          {u.cid_number ? (
                            <span className="um-cid">
                              <Icon path={icons.id} size={12} />
                              {u.cid_number}
                            </span>
                          ) : (
                            <span className="um-cid-empty">—</span>
                          )}
                        </td>
                        {/* NEW CELL FOR PHONE MAC */}
                        <td>
                          {u.phone_mac_address ? (
                            <span className="um-cid">
                              <Icon path={icons.smartphone} size={12} />
                              {u.phone_mac_address}
                            </span>
                          ) : (
                            <span className="um-cid-empty">—</span>
                          )}
                        </td>
                        <td>
                          <span
                            className="emp-badge"
                            style={{ background: sc.bg, color: sc.text }}
                          >
                            <span
                              style={{
                                width: 6,
                                height: 6,
                                borderRadius: '50%',
                                background: sc.dot,
                              }}
                            />
                            {u.employment_status || 'PROBATION'}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`um-status-badge ${
                              u.is_active ? 'active' : 'inactive'
                            }`}
                          >
                            <span
                              className="um-status-dot"
                              style={{
                                background: u.is_active ? '#16A34A' : '#DC2626',
                              }}
                            />
                            {u.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td onClick={(e) => e.stopPropagation()}>
                          <div className="um-actions">
                            <button
                              className="um-action um-action-edit"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleEdit(u);
                              }}
                            >
                              <Icon path={icons.edit} size={13} />
                              Edit
                            </button>
                            <button
                              className={`um-action ${
                                u.is_active
                                  ? 'um-action-deactivate'
                                  : 'um-action-activate'
                              }`}
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleStatus(u.id, u.is_active);
                              }}
                            >
                              <Icon path={icons.power} size={13} />
                              {u.is_active ? 'Deactivate' : 'Activate'}
                            </button>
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

        {/* ============ VIEW DETAILS MODAL ============ */}
        {viewingUser && (
          <div
            className="um-overlay"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setViewingUser(null);
            }}
          >
            <div className="um-modal um-modal-lg">
              <div className="um-modal-head">
                <div className="um-modal-head-inner">
                  <div className="um-modal-eyebrow">YANGKHOR HRO · EMPLOYEE PROFILE</div>
                  <h2 className="um-modal-title">
                    {viewingUser.first_name} {viewingUser.last_name}
                  </h2>
                </div>
                <button
                  className="um-close"
                  onClick={() => setViewingUser(null)}
                  aria-label="Close"
                >
                  ×
                </button>
              </div>

              <div className="um-modal-body">
                {/* Profile hero */}
                <div className="um-profile-hero">
                  <div className="um-profile-avatar">
                    {viewingUser.profile_picture ? (
                      <img
                        src={`${API_BASE_URL}${viewingUser.profile_picture}`}
                        alt="Profile"
                      />
                    ) : (
                      <span>{initials(viewingUser)}</span>
                    )}
                  </div>
                  <h3 className="um-profile-name">
                    {viewingUser.first_name} {viewingUser.last_name}
                  </h3>
                  <span className="um-profile-role">
                    <Icon path={icons.briefcase} size={12} />
                    {formatRole(viewingUser.role)}
                  </span>
                </div>

                {/* Details grid */}
                <div className="um-detail-grid">
                  <DetailItem
                    icon={icons.mail}
                    label="Email"
                    value={viewingUser.email}
                  />
                  <DetailItem
                    icon={icons.id}
                    label="CID Number"
                    value={viewingUser.cid_number || '—'}
                  />
                  <DetailItem
                    icon={icons.smartphone}
                    label="Phone MAC"
                    value={viewingUser.phone_mac_address || '—'}
                  />
                  <DetailItem
                    icon={icons.briefcase}
                    label="Department"
                    value={viewingUser.department_name || '—'}
                  />
                  <DetailItem
                    icon={icons.shield}
                    label="Employment Status"
                    value={
                      <span
                        className="emp-badge"
                        style={{
                          background: getStatusColor(viewingUser.employment_status).bg,
                          color: getStatusColor(viewingUser.employment_status).text,
                        }}
                      >
                        {viewingUser.employment_status || 'PROBATION'}
                      </span>
                    }
                  />
                  <DetailItem
                    icon={icons.calendar}
                    label="Date of Birth"
                    value={viewingUser.date_of_birth || '—'}
                  />
                  <DetailItem
                    icon={icons.users}
                    label="Gender"
                    value={viewingUser.gender || '—'}
                  />
                  <DetailItem
                    icon={icons.users}
                    label="Marital Status"
                    value={
                      viewingUser.marital_status
                        ? formatRole(viewingUser.marital_status)
                        : '—'
                    }
                  />
                  <DetailItem
                    icon={icons.shield}
                    label="Qualification"
                    value={viewingUser.qualification || '—'}
                  />
                  <DetailItem
                    icon={icons.calendar}
                    label="Year of Joining"
                    value={viewingUser.year_of_joining || '—'}
                  />
                  <DetailItem
                    icon={icons.calendar}
                    label="Experience (Years)"
                    value={viewingUser.current_experience_years || '—'}
                  />
                  <DetailItem
                    icon={icons.home}
                    label="Present Address"
                    value={viewingUser.present_address || '—'}
                  />
                  <DetailItem
                    icon={icons.home}
                    label="Permanent Address"
                    value={viewingUser.permanent_address || '—'}
                  />
                </div>

                <div className="um-detail-section">
                  <div className="um-detail-section-title">
                    <Icon path={icons.briefcase} size={13} />
                    Past Job Experience
                  </div>
                  <div className="um-detail-text">
                    {viewingUser.past_experience || 'No past experience recorded.'}
                  </div>
                </div>

                <div className="um-detail-section">
                  <div className="um-detail-section-title">
                    <Icon path={icons.file} size={13} />
                    Bio Data / Personal Notes
                  </div>
                  <div className="um-detail-text">
                    {viewingUser.bio_data || 'No bio data recorded.'}
                  </div>
                </div>

                {/* File manager */}
                <div className="um-file-section">
                  <div className="um-file-head">
                    <h4 className="um-file-title">
                      <span className="um-file-title-icon">
                        <Icon path={icons.folder} size={17} />
                      </span>
                      Documents & Files
                    </h4>
                    {userFilePath && (
                      <button className="um-file-back" onClick={handleGoBackUserRoot}>
                        <Icon path={icons.back} size={13} />
                        Back to Root
                      </button>
                    )}
                  </div>

                  <div className="um-file-table-wrap">
                    <table className="um-file-table">
                      <thead>
                        <tr>
                          <th>Name</th>
                          <th style={{ width: 100 }}>Type</th>
                          <th style={{ width: 120 }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {userFiles.length === 0 ? (
                          <tr>
                            <td colSpan="3">
                              <div className="um-file-empty">
                                <div className="um-file-empty-icon">
                                  <Icon path={icons.folder} size={22} />
                                </div>
                                <div style={{ fontWeight: 600, color: '#374151' }}>
                                  No files uploaded
                                </div>
                                <div style={{ fontSize: 12 }}>
                                  This employee hasn't added any documents yet
                                </div>
                              </div>
                            </td>
                          </tr>
                        ) : (
                          userFiles.map((item, idx) => (
                            <tr key={idx}>
                              <td>
                                <span className="um-file-name">
                                  <span
                                    className={`um-file-icon ${
                                      item.is_folder ? 'folder' : 'file'
                                    }`}
                                  >
                                    <Icon
                                      path={item.is_folder ? icons.folder : icons.file}
                                      size={15}
                                    />
                                  </span>
                                  {item.is_folder ? (
                                    <span
                                      className="um-file-link"
                                      onClick={() => handleOpenUserFolder(item.path)}
                                    >
                                      {item.name}
                                    </span>
                                  ) : (
                                    <span>{item.name}</span>
                                  )}
                                </span>
                              </td>
                              <td>
                                <span
                                  className={`um-file-badge ${
                                    item.is_folder ? 'folder' : 'file'
                                  }`}
                                >
                                  {item.is_folder ? 'Folder' : 'File'}
                                </span>
                              </td>
                              <td>
                                {!item.is_folder && (
                                  <div className="um-file-actions">
                                    <a
                                      className="um-file-btn view"
                                      href={`${API_BASE_URL}/media/${item.path}`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      title="View"
                                    >
                                      <Icon path={icons.eye} size={14} />
                                    </a>
                                    <a
                                      className="um-file-btn down"
                                      href={`${API_BASE_URL}/media/${item.path}`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      download
                                      title="Download"
                                    >
                                      <Icon path={icons.download} size={14} />
                                    </a>
                                  </div>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============ CREATE / EDIT MODAL ============ */}
        {showForm && (
          <div
            className="um-overlay"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) resetForm();
            }}
          >
            <div className="um-modal">
              <div className="um-modal-head">
                <div className="um-modal-head-inner">
                  <div className="um-modal-eyebrow">YANGKHOR HRO · USER ACCOUNT</div>
                  <h2 className="um-modal-title">
                    {editingUser ? 'Edit Employee' : 'Create New Employee'}
                  </h2>
                </div>
                <button className="um-close" onClick={resetForm} aria-label="Close">
                  ×
                </button>
              </div>

              <div className="um-modal-body">
                {!editingUser && (
                  <div className="um-note">
                    <strong>Heads up:</strong> A secure password will be
                    automatically generated and sent to the employee's email
                    address after the account is created.
                  </div>
                )}

                {/* Avatar preview (edit only) */}
                {editingUser && (
                  <div className="um-avatar-edit-wrap">
                    <div className="um-avatar-edit">
                      {editPreviewImage ? (
                        <img src={editPreviewImage} alt="Preview" />
                      ) : (
                        <span>{initials(formData)}</span>
                      )}
                      <div
                        className="um-avatar-edit-btn"
                        onClick={() => fileInputRef.current?.click()}
                        title="Change photo"
                      >
                        <Icon path={icons.edit} size={14} />
                      </div>
                    </div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleEditImageChange}
                      style={{ display: 'none' }}
                    />
                    <div
                      style={{
                        fontSize: 11,
                        color: '#6B7280',
                        marginTop: 10,
                      }}
                    >
                      Click the pencil icon to change the profile picture
                    </div>
                  </div>
                )}

                <form id="employee-form" className="um-form" onSubmit={handleSubmit}>
                  <div className="um-field">
                    <label>Username</label>
                    <input
                      placeholder="Enter username"
                      value={formData.username}
                      onChange={(e) =>
                        setFormData({ ...formData, username: e.target.value })
                      }
                      required
                      readOnly={!!editingUser}
                    />
                  </div>
                  <div className="um-field">
                    <label>Email Address</label>
                    <input
                      type="email"
                      placeholder="employee@yangkhor.com"
                      value={formData.email}
                      onChange={(e) =>
                        setFormData({ ...formData, email: e.target.value })
                      }
                      required
                    />
                  </div>
                  <div className="um-field">
                    <label>First Name</label>
                    <input
                      placeholder="Enter first name"
                      value={formData.first_name}
                      onChange={(e) =>
                        setFormData({ ...formData, first_name: e.target.value })
                      }
                      required
                    />
                  </div>
                  <div className="um-field">
                    <label>Last Name</label>
                    <input
                      placeholder="Enter last name"
                      value={formData.last_name}
                      onChange={(e) =>
                        setFormData({ ...formData, last_name: e.target.value })
                      }
                      required
                    />
                  </div>

                  <div className="um-field">
                    <label>CID Number</label>
                    <input
                      type="text"
                      placeholder="Enter CID Number"
                      value={formData.cid_number}
                      onChange={(e) =>
                        setFormData({ ...formData, cid_number: e.target.value })
                      }
                    />
                  </div>

                  {/* NEW FIELD FOR PHONE MAC */}
                  <div className="um-field">
                    <label>Phone MAC Address</label>
                    <input
                      type="text"
                      placeholder="e.g. 00:1A:2B:3C:4D:5E"
                      value={formData.phone_mac_address}
                      onChange={(e) =>
                        setFormData({ ...formData, phone_mac_address: e.target.value })
                      }
                    />
                  </div>

                  <div className="um-field">
                    <label>Department</label>
                    <select
                      value={formData.department_id}
                      onChange={(e) =>
                        setFormData({ ...formData, department_id: e.target.value })
                      }
                    >
                      <option value="">Select Department</option>
                      {departments.map((dept) => (
                        <option key={dept.id} value={dept.id}>
                          {dept.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="um-field">
                    <label>Employment Status</label>
                    <select
                      value={formData.employment_status}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          employment_status: e.target.value,
                        })
                      }
                    >
                      <option value="PROBATION">Probation</option>
                      <option value="INTERNSHIP">Internship</option>
                      <option value="REGULAR">Regular</option>
                    </select>
                  </div>

                  <div className="um-field">
                    <label>System Role</label>
                    <select
                      value={formData.role}
                      onChange={(e) =>
                        setFormData({ ...formData, role: e.target.value })
                      }
                    >
                      <option value="ADMIN">Admin (Super User)</option>
                      <option value="CEO">Chief Executive Officer</option>
                      <option value="CTO">Chief Technical Officer</option>
                      <option value="HR_HEAD">Human Resource Head</option>
                      <option value="ACCOUNTS">Accounts</option>
                      <option value="PROCUREMENT">Procurement</option>
                      <option value="ADMIN_STAFF">Admin</option>
                      <option value="GM">General Manager</option>
                      <option value="SYSTEM_ANALYST">System Analyst</option>
                      <option value="LEAD_DEV">Lead Software Developers</option>
                      <option value="DEVELOPER">Developers</option>
                      <option value="SERVICE_MGR">Service Manager</option>
                      <option value="DATA_ANALYST">Data Analyst</option>
                      <option value="BI_ANALYST">BI Analyst</option>
                      <option value="INFRA_ANALYST">
                        System Infrastructure Analyst
                      </option>
                      <option value="NET_ADMIN">Network Administrator</option>
                      <option value="CYBER_SEC">Cyber Security Analyst</option>
                      <option value="BUSINESS_ANALYST_HEAD">
                        Business Analyst-Head
                      </option>
                      <option value="LEAD_BUSINESS_ANALYST">
                        Lead Business Analyst
                      </option>
                      <option value="BUSINESS_ANALYST">Business Analyst</option>
                      <option value="QA_TESTER">QA/System Tester</option>
                    </select>
                  </div>

                  <div className="um-field">
                    <label>Gender</label>
                    <select
                      value={formData.gender}
                      onChange={(e) =>
                        setFormData({ ...formData, gender: e.target.value })
                      }
                    >
                      <option value="MALE">Male</option>
                      <option value="FEMALE">Female</option>
                      <option value="OTHER">Other</option>
                    </select>
                  </div>

                  <div className="um-field full">
                    <label>Account Status</label>
                    <select
                      value={String(formData.is_active)}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          is_active: e.target.value === 'true',
                        })
                      }
                    >
                      <option value="true">Active</option>
                      <option value="false">Inactive</option>
                    </select>
                  </div>
                </form>
              </div>

              <div className="um-modal-foot">
                <button className="um-btn um-btn-cancel" onClick={resetForm}>
                  Cancel
                </button>
                <button
                  className="um-btn um-btn-submit"
                  type="submit"
                  form="employee-form"
                  disabled={saving}
                >
                  <Icon path={icons.check} size={15} />
                  {saving
                    ? 'Saving…'
                    : editingUser
                    ? 'Update Employee'
                    : 'Create & Send Credentials'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Toast */}
        {toast && (
          <div className={`um-toast ${toast.type}`}>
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


const DetailItem = ({ icon, label, value }) => (
  <div className="um-detail-item">
    <div className="um-detail-label">
      {icon && <Icon path={icon} size={12} />}
      {label}
    </div>
    <div className="um-detail-value">{value}</div>
  </div>
);

export default UserManagement;