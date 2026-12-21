import React, { useState, useEffect, useMemo, useRef } from 'react';
import axios from 'axios';
import { API_ORIGIN } from '../config';
import { X, UserPlus, UserCog, UserRound, Info } from 'lucide-react';
import ThemedSelect from './ThemedSelect';
import ThemeButton from './ThemeButton';
import UserAvatar, { defaultAvatar } from './UserAvatar';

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
    { label: 'TOTAL USERS', value: users.length, sub: 'Registered employees', icon: icons.users, color: '#2d358b', bg: '#EEF0FB' },
    { label: 'ACTIVE USERS', value: active, sub: 'Currently active', icon: icons.check, color: '#15803d', bg: '#E7F8EF' },
    { label: 'INACTIVE USERS', value: inactive, sub: 'Access disabled', icon: icons.x, color: '#b91c1c', bg: '#FEECEE' },
    { label: 'ROLES', value: roles.length, sub: 'Assigned system roles', icon: icons.grid, color: '#1f7fae', bg: '#E6F5FB' },
  ];

  /* ---------------- Render ---------------- */
  return (
    <>
      <style>{`
        .um-root {
          --indigo: #2d358b; --sky: #2a9acb; --sky-2: #38b6e8;
          --gold: #C99A32; --gold-soft: #FCF5E7;
          --navy: #0F2B48; --ink: #1F2A37; --muted: #6B7280; --line: #E5E7EB;
          font-family: "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
          color: var(--ink);
          padding: 8px 4px 60px;
        }
        .um-root *, .um-overlay * { box-sizing: border-box; }

        /* ---------------- HEADER ---------------- */
        .um-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 20px; margin-bottom: 22px; flex-wrap: wrap; }
        .um-eyebrow { color: var(--gold); font-size: 10px; font-weight: 700; letter-spacing: 1.6px; margin-bottom: 7px; }
        .um-title { margin: 0; color: var(--navy); font-family: Georgia, "Times New Roman", serif; font-size: 30px; line-height: 1.15; font-weight: 700; }
        .um-subtitle { margin: 8px 0 0; color: var(--muted); font-size: 13px; }
        .um-rule { width: 72px; height: 2px; margin-top: 16px; position: relative; border-radius: 2px; background: linear-gradient(90deg, #38b6e8, rgba(42, 154, 203, 0)); }
        .um-rule::after { content: ""; position: absolute; left: -3px; top: -3px; width: 8px; height: 8px; background: #38b6e8; transform: rotate(45deg); box-shadow: 0 0 8px rgba(56, 182, 232, .7); }

        .um-create {
          display: inline-flex; align-items: center; gap: 9px; height: 46px; padding: 0 22px; margin-top: 6px;
          border: 0; border-radius: 11px; background: linear-gradient(100deg, #2d358b, #2f5ea8 55%, #2a9acb); color: #fff;
          font-family: inherit; font-size: 13px; font-weight: 700; letter-spacing: .6px; text-transform: uppercase; cursor: pointer;
          box-shadow: 0 10px 22px rgba(45, 53, 139, .28); transition: transform .18s ease, box-shadow .18s ease;
        }
        .um-create:hover { transform: translateY(-2px); box-shadow: 0 14px 28px rgba(45, 53, 139, .34); }
        .um-create:focus-visible { outline: 2px solid var(--sky); outline-offset: 3px; }

        /* ---------------- STATS ---------------- */
        .um-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; margin-bottom: 22px; }
        .um-stat {
          position: relative; overflow: hidden; padding: 18px; display: flex; align-items: center; gap: 14px;
          background: #fff; border: 1px solid var(--line); border-radius: 14px; box-shadow: 0 4px 18px rgba(20, 43, 62, .05);
          transition: transform .2s ease, box-shadow .2s ease; animation: um-fadein .5s ease both;
        }
        .um-stat::before { content: ""; position: absolute; inset: 0 0 auto; height: 3px; background: linear-gradient(90deg, #2d358b, #2a9acb); }
        .um-stat:hover { transform: translateY(-3px); box-shadow: 0 14px 28px rgba(20, 43, 62, .09); }
        .um-stat-icon { width: 44px; height: 44px; min-width: 44px; display: flex; align-items: center; justify-content: center; border-radius: 12px; }
        .um-stat-label { color: var(--muted); font-size: 10.5px; font-weight: 700; letter-spacing: .6px; }
        .um-stat-number { margin-top: 3px; color: var(--navy); font-size: 24px; font-weight: 700; line-height: 1.1; }
        .um-stat-text { color: var(--muted); font-size: 11px; margin-top: 3px; }
        @keyframes um-fadein { from { opacity: 0; transform: translateY(10px); } }

        /* ---------------- CARD + TOOLBAR ---------------- */
        .um-card { background: #fff; border: 1px solid var(--line); border-radius: 14px; box-shadow: 0 4px 18px rgba(20, 43, 62, .05); overflow: hidden; }
        .um-toolbar { padding: 16px 18px; border-bottom: 1px solid var(--line); display: flex; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap; }
        .um-section-title { margin: 0; color: var(--navy); font-family: Georgia, serif; font-size: 18px; font-weight: 700; display: flex; align-items: center; gap: 10px; }
        .um-count-pill { padding: 3px 10px; border-radius: 999px; background: #EEF0FB; color: var(--indigo); font-family: "Segoe UI", sans-serif; font-size: 11px; font-weight: 700; }
        .um-filters { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
        .um-search-wrap { position: relative; }
        .um-search-icon { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: #9CA3AF; pointer-events: none; display: flex; }
        .um-search {
          width: 270px; height: 40px; padding: 0 12px 0 36px; border: 1.5px solid #E3E7EE; border-radius: 9px; outline: none;
          font-family: inherit; font-size: 12.5px; background: #FAFBFC; color: var(--ink); transition: border-color .16s ease, box-shadow .16s ease, background .16s ease;
        }
        .um-search:focus { border-color: var(--sky); background: #fff; box-shadow: 0 0 0 3px rgba(42, 154, 203, .16); }
        .um-select { min-width: 170px; }

        /* ---------------- TABLE ---------------- */
        .um-table-wrap { overflow-x: auto; }
        .um-table { width: 100%; min-width: 1150px; border-collapse: collapse; }
        .um-table thead th { padding: 12px 16px; background: #F9FAFB; color: var(--muted); font-size: 10.5px; font-weight: 700; text-align: left; text-transform: uppercase; letter-spacing: .6px; border-bottom: 1px solid var(--line); white-space: nowrap; }
        .um-table tbody td { padding: 13px 16px; border-bottom: 1px solid #F1F3F6; vertical-align: middle; font-size: 13px; }
        .um-table tbody tr { transition: background .15s ease; cursor: pointer; }
        .um-table tbody tr:hover { background: #F5F9FD; }
        .um-table tbody tr:last-child td { border-bottom: none; }

        .um-employee { display: flex; align-items: center; gap: 12px; min-width: 220px; }
        .um-avatar {
          width: 40px; height: 40px; min-width: 40px; display: flex; align-items: center; justify-content: center; border-radius: 50%; overflow: hidden;
          background: linear-gradient(135deg, #2d358b, #2a9acb); color: #fff; font-size: 13px; font-weight: 700;
          box-shadow: 0 0 0 2px #fff, 0 0 0 4px #E6F5FB;
        }
        .um-avatar img { width: 100%; height: 100%; object-fit: cover; }
        .um-name { color: var(--navy); font-size: 13px; font-weight: 600; }
        .um-username { margin-top: 3px; color: #9CA3AF; font-size: 11px; }
        .um-email { color: #4B5563; font-size: 12.5px; word-break: break-all; }
        .um-role { display: inline-flex; padding: 5px 10px; border-radius: 7px; background: #EEF0FB; color: var(--indigo); font-size: 11px; font-weight: 700; white-space: nowrap; }
        .um-dept { color: #4B5563; font-size: 12.5px; }
        .um-cid { display: inline-flex; align-items: center; gap: 6px; padding: 4px 9px; border-radius: 7px; background: #F3F5F9; color: #374151; font-family: "Cascadia Mono", Consolas, monospace; font-size: 11.5px; letter-spacing: .3px; }
        .um-cid-empty { color: #CBD2DC; font-size: 12px; }

        .um-status-badge { display: inline-flex; align-items: center; gap: 6px; padding: 5px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; white-space: nowrap; }
        .um-status-dot { width: 6px; height: 6px; border-radius: 50%; }
        .um-status-badge.active   { background: #E7F8EF; color: #15803d; }
        .um-status-badge.inactive { background: #FEECEE; color: #b91c1c; }
        .emp-badge { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 7px; font-size: 10.5px; font-weight: 700; letter-spacing: .3px; white-space: nowrap; }

        .um-actions { display: flex; gap: 6px; white-space: nowrap; }
        .um-action {
          display: inline-flex; align-items: center; gap: 5px; height: 32px; padding: 0 11px; border: 1px solid transparent; border-radius: 8px;
          font-family: inherit; font-size: 11.5px; font-weight: 700; cursor: pointer; transition: background .15s ease, border-color .15s ease, transform .15s ease;
        }
        .um-action:hover { transform: translateY(-1px); }
        .um-action:focus-visible { outline: 2px solid var(--sky); outline-offset: 2px; }
        .um-action-edit { background: #EEF0FB; color: var(--indigo); border-color: #d5d9f3; }
        .um-action-edit:hover { background: #e2e6fa; }
        .um-action-deactivate { background: #FFF7E6; color: #a16207; border-color: #F6E0A8; }
        .um-action-deactivate:hover { background: #FDEFC8; }
        .um-action-activate { background: #E7F8EF; color: #15803d; border-color: #BBE8CC; }
        .um-action-activate:hover { background: #d3f3e1; }

        .um-empty, .um-loading { padding: 60px 20px; text-align: center; color: var(--muted); font-size: 13px; display: flex; flex-direction: column; align-items: center; gap: 12px; }
        .um-empty-icon { width: 60px; height: 60px; border-radius: 50%; background: #EEF0FB; color: var(--indigo); display: flex; align-items: center; justify-content: center; }
        .um-spinner { width: 34px; height: 34px; border-radius: 50%; border: 3px solid #E6F5FB; border-top-color: var(--sky); animation: um-spin .8s linear infinite; }
        @keyframes um-spin { to { transform: rotate(360deg); } }

        /* ---------------- MODAL ---------------- */
        .um-overlay {
          position: fixed; inset: 0; z-index: 999; display: flex; align-items: center; justify-content: center; padding: 20px;
          background: rgba(15, 23, 42, .5); backdrop-filter: blur(3px); animation: um-overlay-in .2s ease both;
          font-family: "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #1F2A37;
        }
        @keyframes um-overlay-in { from { opacity: 0; } }
        .um-modal {
          --indigo: #2d358b; --sky: #2a9acb; --gold: #C99A32; --gold-soft: #FCF5E7; --navy: #0F2B48; --ink: #1F2A37; --muted: #6B7280; --line: #E5E7EB;
          width: min(780px, 100%); max-height: calc(100vh - 40px); display: flex; flex-direction: column; overflow: hidden;
          background: #fff; border-radius: 18px; box-shadow: 0 30px 80px rgba(15, 23, 42, .35);
          animation: um-modal-in .24s cubic-bezier(.2, .9, .3, 1.15) both;
        }
        .um-modal-lg { width: min(900px, 100%); }
        @keyframes um-modal-in { from { opacity: 0; transform: translateY(14px) scale(.98); } }

        .um-modal-head {
          flex: none; position: relative; display: flex; align-items: center; gap: 14px; padding: 20px 22px;
          background: linear-gradient(120deg, #f7f8ff, #eef8fd); border-bottom: 1px solid var(--line);
        }
        .um-modal-head::after { content: ""; position: absolute; inset: 0 0 auto; height: 3px; background: linear-gradient(90deg, #2d358b, #2a9acb, #e8b923); }
        .um-modal-icon {
          flex: none; width: 46px; height: 46px; border-radius: 13px; display: grid; place-items: center; color: #fff;
          background: linear-gradient(135deg, #2d358b, #2a9acb); box-shadow: 0 8px 18px rgba(45, 53, 139, .3);
        }
        .um-modal-head-inner { flex: 1; min-width: 0; }
        .um-modal-eyebrow { color: var(--gold); font-size: 9.5px; font-weight: 700; letter-spacing: 1.4px; margin-bottom: 4px; }
        .um-modal-title { margin: 0; color: var(--navy); font-family: Georgia, serif; font-size: 21px; font-weight: 700; line-height: 1.2; overflow-wrap: anywhere; }
        .um-modal-sub { margin: 4px 0 0; color: var(--muted); font-size: 12.5px; }
        .um-close {
          flex: none; width: 38px; height: 38px; display: grid; place-items: center; border: 1px solid var(--line); border-radius: 10px;
          background: #fff; color: var(--muted); cursor: pointer; transition: color .15s ease, border-color .15s ease, transform .2s ease;
        }
        .um-close:hover { color: var(--navy); border-color: #c7cbef; transform: rotate(90deg); }
        .um-close:focus-visible { outline: 2px solid var(--sky); outline-offset: 2px; }

        .um-modal-body { flex: 1; min-height: 0; overflow-y: auto; padding: 22px 24px; overscroll-behavior: contain; }

        .um-note {
          display: flex; gap: 10px; align-items: flex-start; margin-bottom: 20px; padding: 12px 14px;
          border: 1px solid #CDEBF7; border-left: 3px solid var(--sky); border-radius: 10px; background: #F1F9FD;
          color: #2b5d78; font-size: 12.5px; line-height: 1.55;
        }
        .um-note-icon { flex: none; margin-top: 1px; color: var(--sky); }
        .um-note strong { color: #164e6c; }

        .um-form { display: grid; grid-template-columns: 1fr 1fr; gap: 16px 18px; }
        .um-field { display: flex; flex-direction: column; gap: 7px; min-width: 0; }
        .um-field.full { grid-column: 1 / -1; }
        .um-field label { color: #374151; font-size: 11.5px; font-weight: 700; text-transform: uppercase; letter-spacing: .5px; }
        .um-field input {
          width: 100%; height: 42px; padding: 0 14px; border: 1.5px solid #E3E7EE; border-radius: 10px; outline: none;
          color: var(--ink); background: #fff; font-size: 13.5px; font-family: inherit;
          transition: border-color .16s ease, box-shadow .16s ease, background .16s ease;
        }
        .um-field input:hover { border-color: #b9c3e6; }
        .um-field input:focus { border-color: var(--sky); box-shadow: 0 0 0 3px rgba(42, 154, 203, .16); }
        .um-field input::placeholder { color: #9CA3AF; }
        .um-field input[readonly] { background: #F5F6F8; color: #6B7280; cursor: not-allowed; }

        .um-avatar-edit-wrap { text-align: center; margin-bottom: 22px; }
        .um-avatar-edit {
          position: relative; width: 96px; height: 96px; margin: 0 auto; border-radius: 50%;
          background: linear-gradient(135deg, #2d358b, #2a9acb); color: #fff; box-shadow: 0 0 0 3px #fff, 0 0 0 6px #E6F5FB;
          display: flex; align-items: center; justify-content: center; font-size: 30px; font-weight: 700;
        }
        .um-avatar-edit img { width: 100%; height: 100%; object-fit: cover; border-radius: 50%; }
        .um-avatar-edit-btn {
          position: absolute; right: -2px; bottom: -2px; width: 34px; height: 34px; border-radius: 50%;
          background: linear-gradient(135deg, #2d358b, #2a9acb); color: #fff; border: 3px solid #fff;
          display: flex; align-items: center; justify-content: center; cursor: pointer; transition: transform .2s ease;
        }
        .um-avatar-edit-btn:hover { transform: scale(1.1); }

        .um-modal-foot { flex: none; padding: 16px 24px; display: flex; justify-content: flex-end; gap: 10px; border-top: 1px solid var(--line); background: #FCFDFE; }
        .um-btn {
          display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 42px; padding: 0 20px; border-radius: 10px; border: none;
          font-family: inherit; font-size: 13px; font-weight: 700; cursor: pointer; transition: transform .18s ease, box-shadow .18s ease, background .18s ease;
        }
        .um-btn:disabled { opacity: .65; cursor: not-allowed; }
        .um-btn:focus-visible { outline: 2px solid var(--sky); outline-offset: 2px; }
        .um-btn-cancel { background: #fff; color: #374151; border: 1.5px solid #E3E7EE; }
        .um-btn-cancel:hover:not(:disabled) { border-color: var(--sky); color: #1f7fae; }
        .um-btn-submit { background: linear-gradient(100deg, #2d358b, #2f5ea8 55%, #2a9acb); color: #fff; box-shadow: 0 10px 22px rgba(45, 53, 139, .26); }
        .um-btn-submit:hover:not(:disabled) { transform: translateY(-2px); box-shadow: 0 14px 28px rgba(45, 53, 139, .34); }

        /* ---------------- VIEW DETAILS ---------------- */
        .um-profile-hero { text-align: center; padding-bottom: 22px; margin-bottom: 22px; border-bottom: 1px solid var(--line); }
        .um-profile-avatar {
          position: relative; width: 108px; height: 108px; margin: 0 auto 14px; border-radius: 50%; overflow: hidden;
          background: linear-gradient(135deg, #2d358b, #2a9acb); color: #fff; box-shadow: 0 0 0 4px #fff, 0 0 0 7px #E6F5FB, 0 12px 28px rgba(45, 53, 139, .22);
          display: flex; align-items: center; justify-content: center; font-size: 36px; font-weight: 700;
        }
        .um-profile-avatar img { width: 100%; height: 100%; object-fit: cover; }
        .um-profile-name { margin: 0; color: var(--navy); font-family: Georgia, serif; font-size: 22px; font-weight: 700; }
        .um-profile-role { margin-top: 8px; display: inline-flex; align-items: center; gap: 6px; padding: 5px 12px; border-radius: 999px; background: #EEF0FB; color: var(--indigo); font-size: 11.5px; font-weight: 700; }

        .um-detail-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 22px; }
        .um-detail-item { padding: 13px 15px; background: #FAFBFD; border: 1px solid var(--line); border-radius: 11px; min-width: 0; }
        .um-detail-label { display: flex; align-items: center; gap: 6px; font-size: 10.5px; color: var(--muted); text-transform: uppercase; font-weight: 700; letter-spacing: .5px; margin-bottom: 6px; }
        .um-detail-label svg { color: var(--sky); }
        .um-detail-value { font-size: 13.5px; color: var(--ink); font-weight: 500; word-break: break-word; }
        .um-detail-section { margin-top: 20px; }
        .um-detail-section-title { display: flex; align-items: center; gap: 8px; font-size: 12px; color: var(--muted); text-transform: uppercase; font-weight: 700; letter-spacing: .6px; margin-bottom: 10px; }
        .um-detail-text { padding: 14px 16px; background: #FAFBFD; border: 1px solid var(--line); border-radius: 11px; font-size: 13px; color: #374151; line-height: 1.6; white-space: pre-wrap; word-break: break-word; }

        .um-file-section { margin-top: 26px; padding-top: 22px; border-top: 1px solid var(--line); }
        .um-file-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; gap: 12px; flex-wrap: wrap; }
        .um-file-title { display: flex; align-items: center; gap: 10px; margin: 0; color: var(--navy); font-family: Georgia, serif; font-size: 16px; font-weight: 700; }
        .um-file-title-icon { width: 34px; height: 34px; border-radius: 10px; background: #E6F5FB; color: #1f7fae; display: flex; align-items: center; justify-content: center; }
        .um-file-back { display: inline-flex; align-items: center; gap: 6px; padding: 7px 12px; border-radius: 9px; background: #EEF0FB; color: var(--indigo); border: none; font-family: inherit; font-size: 12px; font-weight: 700; cursor: pointer; transition: background .15s ease; }
        .um-file-back:hover { background: #e2e6fa; }
        .um-file-table-wrap { border: 1px solid var(--line); border-radius: 12px; overflow-x: auto; }
        .um-file-table { width: 100%; min-width: 520px; border-collapse: collapse; font-size: 13px; }
        .um-file-table thead th { padding: 11px 16px; background: #F9FAFB; color: var(--muted); font-size: 10.5px; font-weight: 700; text-align: left; text-transform: uppercase; letter-spacing: .6px; border-bottom: 1px solid var(--line); }
        .um-file-table tbody td { padding: 12px 16px; border-bottom: 1px solid #F1F3F6; vertical-align: middle; }
        .um-file-table tbody tr:last-child td { border-bottom: none; }
        .um-file-table tbody tr:hover { background: #F5F9FD; }
        .um-file-name { display: inline-flex; align-items: center; gap: 10px; font-weight: 600; color: var(--ink); }
        .um-file-icon { width: 30px; height: 30px; border-radius: 8px; display: flex; align-items: center; justify-content: center; flex: 0 0 30px; }
        .um-file-icon.folder { background: var(--gold-soft); color: var(--gold); }
        .um-file-icon.file   { background: #E6F5FB; color: #1f7fae; }
        .um-file-link { color: var(--navy); cursor: pointer; text-decoration: none; font-weight: 600; transition: color .15s ease; }
        .um-file-link:hover { color: var(--sky); text-decoration: underline; }
        .um-file-badge { display: inline-block; padding: 3px 9px; border-radius: 999px; font-size: 10.5px; font-weight: 700; }
        .um-file-badge.folder { background: var(--gold-soft); color: #8A6A1E; }
        .um-file-badge.file   { background: #E6F5FB; color: #1f7fae; }
        .um-file-actions { display: inline-flex; gap: 6px; }
        .um-file-btn { width: 30px; height: 30px; border-radius: 8px; border: 1px solid var(--line); background: #fff; display: inline-flex; align-items: center; justify-content: center; color: var(--muted); text-decoration: none; cursor: pointer; transition: all .15s ease; }
        .um-file-btn:hover { transform: translateY(-1px); }
        .um-file-btn.view:hover { background: #EEF0FB; color: var(--indigo); border-color: #d5d9f3; }
        .um-file-btn.down:hover { background: #E7F8EF; color: #15803d; border-color: #BBE8CC; }
        .um-file-empty { padding: 34px 20px; text-align: center; color: var(--muted); display: flex; flex-direction: column; align-items: center; gap: 8px; }
        .um-file-empty-icon { width: 46px; height: 46px; border-radius: 50%; background: #E6F5FB; color: #1f7fae; display: flex; align-items: center; justify-content: center; }

        /* ---------------- TOAST ---------------- */
        .um-toast {
          position: fixed; bottom: 24px; right: 24px; z-index: 9999; display: flex; align-items: center; gap: 10px; max-width: calc(100vw - 32px);
          padding: 13px 18px; border-radius: 12px; font-size: 13px; font-weight: 600; color: #fff; box-shadow: 0 14px 34px rgba(15, 23, 42, .25);
          animation: um-toastin .3s ease both;
        }
        .um-toast.success { background: linear-gradient(100deg, #0f766e, #16a34a); }
        .um-toast.error   { background: linear-gradient(100deg, #b91c1c, #e11d48); }
        @keyframes um-toastin { from { opacity: 0; transform: translateY(12px); } }

        /* ---------------- RESPONSIVE ---------------- */
        @media (max-width: 1100px) { .um-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
        @media (max-width: 900px) {
          .um-toolbar { flex-direction: column; align-items: stretch; }
          .um-filters { width: 100%; }
          .um-search-wrap { flex: 1 1 100%; }
          .um-search { width: 100%; }
          .um-select { flex: 1 1 160px; }
        }
        /* Phones / small tablets: each employee becomes a card */
        @media (max-width: 760px) {
          .um-table { min-width: 0; }
          .um-table thead { display: none; }
          .um-table, .um-table tbody { display: block; }
          .um-table tbody { padding: 12px; display: grid; gap: 12px; }
          .um-table tbody tr { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 14px; padding: 14px; border: 1px solid var(--line); border-radius: 14px; background: #fff; box-shadow: 0 2px 10px rgba(20, 43, 62, .04); }
          .um-table tbody tr:hover { background: #fff; border-color: #c7d9ee; }
          .um-table tbody td { display: flex; flex-direction: column; gap: 4px; padding: 0; border: 0 !important; min-width: 0; }
          .um-table tbody td::before { content: attr(data-label); color: var(--muted); font-size: 10px; font-weight: 700; letter-spacing: .5px; text-transform: uppercase; }
          .um-table tbody td.um-td-employee, .um-table tbody td.um-td-actions { grid-column: 1 / -1; }
          .um-table tbody td.um-td-employee::before { display: none; }
          .um-table tbody td.um-td-employee { padding-bottom: 10px; border-bottom: 1px solid #F1F3F6 !important; }
          .um-table tbody td.um-td-actions { padding-top: 10px; border-top: 1px solid #F1F3F6 !important; }
          .um-table tbody td.um-td-actions::before { display: none; }
          .um-employee { min-width: 0; }
          .um-actions { width: 100%; }
          .um-action { flex: 1; justify-content: center; height: 38px; }
        }
        @media (max-width: 700px) {
          .um-header { flex-direction: column; align-items: stretch; }
          .um-title { font-size: 26px; }
          .um-create { width: 100%; justify-content: center; }
          .um-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
          .um-stat { padding: 14px; gap: 10px; }
          .um-stat-icon { width: 38px; height: 38px; min-width: 38px; }
          .um-stat-number { font-size: 20px; }
          .um-form { grid-template-columns: 1fr; }
          .um-field.full { grid-column: auto; }
          .um-detail-grid { grid-template-columns: 1fr; }
          /* modals become bottom sheets */
          .um-overlay { padding: 0; align-items: flex-end; }
          .um-modal, .um-modal-lg { width: 100%; max-height: 94vh; border-radius: 20px 20px 0 0; animation-name: um-sheet-in; }
          .um-modal-head { padding: 18px 16px; }
          .um-modal-icon { width: 40px; height: 40px; }
          .um-modal-title { font-size: 18px; }
          .um-modal-body { padding: 18px 16px; }
          .um-modal-foot { padding: 12px 16px calc(12px + env(safe-area-inset-bottom)); }
          .um-modal-foot .um-btn { flex: 1; }
          .um-toast { left: 16px; right: 16px; bottom: 16px; }
        }
        @media (max-width: 420px) {
          .um-stats { grid-template-columns: 1fr; }
          .um-table tbody tr { grid-template-columns: 1fr; }
          .um-modal-foot { flex-direction: column-reverse; }
          .um-modal-foot .um-btn { flex: none; width: 100%; height: 46px; }
        }
        @keyframes um-sheet-in { from { transform: translateY(100%); } }

        @media (prefers-reduced-motion: reduce) {
          .um-stat, .um-modal, .um-overlay, .um-toast, .um-spinner { animation: none !important; }
          .um-stat:hover, .um-create:hover, .um-btn-submit:hover, .um-close:hover, .um-action:hover { transform: none; }
        }
      `}</style>

      <div className="um-root">
        {/* ============ HEADER ============ */}
        <div className="um-header">
          <div>
            <div className="um-eyebrow">YANG KHOR HUMAN RESOURCE OFFICE</div>
            <h1 className="um-title">User Management</h1>
            <p className="um-subtitle">
              Manage employee accounts, roles and system access.
            </p>
            <div className="um-rule" />
          </div>
          <ThemeButton variant="primary" size="lg" icon={<Icon path={icons.plus} size={16} />}
            className="um-create"
            onClick={() => {
              resetForm();
              setShowForm(true);
            }} text="Create New User" />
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
              <ThemedSelect
                className="um-select" size="sm" aria-label="Filter by role"
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
              >
                <option value="ALL">All Roles</option>
                {roles.map((r) => (
                  <option key={r} value={r}>
                    {formatRole(r)}
                  </option>
                ))}
              </ThemedSelect>
              <ThemedSelect
                className="um-select" size="sm" aria-label="Filter by account status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="ALL">All Status</option>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </ThemedSelect>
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
                        <td data-label="Employee" className="um-td-employee">
                          <div className="um-employee">
                            <div className="um-avatar">
                              <UserAvatar src={u.profile_picture} gender={u.gender} alt="" />
                            </div>
                            <div>
                              <div className="um-name">
                                {u.first_name} {u.last_name}
                              </div>
                              <div className="um-username">@{u.username}</div>
                            </div>
                          </div>
                        </td>
                        <td data-label="Email">
                          <span className="um-email">{u.email}</span>
                        </td>
                        <td data-label="Role">
                          <span className="um-role">{formatRole(u.role)}</span>
                        </td>
                        <td data-label="Department">
                          <span className="um-dept">
                            {u.department_name || 'Unassigned'}
                          </span>
                        </td>
                        <td data-label="CID No.">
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
                        <td data-label="Phone MAC">
                          {u.phone_mac_address ? (
                            <span className="um-cid">
                              <Icon path={icons.smartphone} size={12} />
                              {u.phone_mac_address}
                            </span>
                          ) : (
                            <span className="um-cid-empty">—</span>
                          )}
                        </td>
                        <td data-label="Emp. Status">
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
                        <td data-label="Account">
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
                        <td data-label="Actions" className="um-td-actions" onClick={(e) => e.stopPropagation()}>
                          <div className="um-actions">
                            <ThemeButton variant="soft" size="xs" icon={<Icon path={icons.edit} size={13} />}
                              className="um-action um-action-edit"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleEdit(u);
                              }} text="Edit" />
                            <ThemeButton variant={u.is_active ? 'soft-warning' : 'soft-success'} size="xs" icon={<Icon path={icons.power} size={13} />}
                              className={`um-action ${
                                u.is_active
                                  ? 'um-action-deactivate'
                                  : 'um-action-activate'
                              }`}
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleStatus(u.id, u.is_active);
                              }}>
                              {u.is_active ? 'Deactivate' : 'Activate'}
                            </ThemeButton>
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
            <div className="um-modal um-modal-lg" role="dialog" aria-modal="true" aria-labelledby="um-view-title">
              <div className="um-modal-head">
                <div className="um-modal-icon" aria-hidden="true"><UserRound size={21} /></div>
                <div className="um-modal-head-inner">
                  <div className="um-modal-eyebrow">YANG KHOR HRO · EMPLOYEE PROFILE</div>
                  <h2 className="um-modal-title" id="um-view-title">
                    {viewingUser.first_name} {viewingUser.last_name}
                  </h2>
                </div>
                <button
                  type="button"
                  className="um-close"
                  onClick={() => setViewingUser(null)}
                  aria-label="Close"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="um-modal-body">
                {/* Profile hero */}
                <div className="um-profile-hero">
                  <div className="um-profile-avatar">
                    <UserAvatar src={viewingUser.profile_picture} gender={viewingUser.gender} alt="Profile" />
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
                      <ThemeButton variant="soft" size="xs" icon={<Icon path={icons.back} size={13} />} className="um-file-back" onClick={handleGoBackUserRoot} text="Back to Root" />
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
            <div className="um-modal" role="dialog" aria-modal="true" aria-labelledby="um-form-title">
              <div className="um-modal-head">
                <div className="um-modal-icon" aria-hidden="true">
                  {editingUser ? <UserCog size={21} /> : <UserPlus size={21} />}
                </div>
                <div className="um-modal-head-inner">
                  <div className="um-modal-eyebrow">YANG KHOR HRO · USER ACCOUNT</div>
                  <h2 className="um-modal-title" id="um-form-title">
                    {editingUser ? 'Edit Employee' : 'Create New Employee'}
                  </h2>
                  <p className="um-modal-sub">
                    {editingUser ? 'Update account details, role and access.' : 'Set up an account, role and department for a new team member.'}
                  </p>
                </div>
                <button type="button" className="um-close" onClick={resetForm} aria-label="Close">
                  <X size={18} />
                </button>
              </div>

              <div className="um-modal-body">
                {!editingUser && (
                  <div className="um-note">
                    <Info size={16} className="um-note-icon" aria-hidden="true" />
                    <span><strong>Heads up:</strong> A secure password will be
                    automatically generated and sent to the employee's email
                    address after the account is created.</span>
                  </div>
                )}

                {/* Avatar preview (edit only) */}
                {editingUser && (
                  <div className="um-avatar-edit-wrap">
                    <div className="um-avatar-edit">
                      <img src={editPreviewImage || defaultAvatar(formData.gender)} alt="Preview" />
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
                    <ThemedSelect
                      aria-label="Department"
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
                    </ThemedSelect>
                  </div>

                  <div className="um-field">
                    <label>Employment Status</label>
                    <ThemedSelect
                      aria-label="Employment status"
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
                    </ThemedSelect>
                  </div>

                  <div className="um-field">
                    <label>System Role</label>
                    <ThemedSelect
                      aria-label="System role"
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
                    </ThemedSelect>
                  </div>

                  <div className="um-field">
                    <label>Gender</label>
                    <ThemedSelect
                      aria-label="Gender"
                      value={formData.gender}
                      onChange={(e) =>
                        setFormData({ ...formData, gender: e.target.value })
                      }
                    >
                      <option value="MALE">Male</option>
                      <option value="FEMALE">Female</option>
                      <option value="OTHER">Other</option>
                    </ThemedSelect>
                  </div>

                  <div className="um-field full">
                    <label>Account Status</label>
                    <ThemedSelect
                      aria-label="Account status"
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
                    </ThemedSelect>
                  </div>
                </form>
              </div>

              <div className="um-modal-foot">
                <ThemeButton variant="ghost" size="md" className="um-btn um-btn-cancel" onClick={resetForm} text="Cancel" />
                <ThemeButton variant="primary" size="md" icon={<Icon path={icons.check} size={15} />}
                  className="um-btn um-btn-submit"
                  type="submit"
                  form="employee-form"
                  disabled={saving}>
                  {saving
                    ? 'Saving…'
                    : editingUser
                    ? 'Update Employee'
                    : 'Create & Send Credentials'}
                </ThemeButton>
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