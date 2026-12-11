import React, { useState, Suspense, lazy, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, useNavigate } from 'react-router-dom';
import axios from 'axios';

import LoginPage from './components/LoginPage';
import ForgotPassword from './components/ForgotPassword';
import VerifyOTP from './components/VerifyOTP';
import UserManagement from './components/UserManagement';
import Attendance from './components/Attendance';
import MyAttendance from './components/MyAttendance';
import TaskManagement from './components/TaskManagement';
import MoM from './components/MoM';
import LeaveApplication from './components/LeaveApplication';
import DocumentUpload from './components/DocumentUpload';
import ProjectInHand from './components/ProjectInHand';
import ChangePassword from './components/ChangePassword';
import QRCheckIn from './components/QRCheckIn';
import MyProfile from './components/MyProfile';
import Dashboard from './components/Dashboard';
import OfficeOrder from './components/OfficeOrder';

const Chat = lazy(() => import('./components/Chat'));

const LOGO_URL = "https://www.yangkhor.com/assets/logo.png";
const API_BASE_URL = "http://127.0.0.1:8000";

// --- MENU CONFIGURATION ---
const ROLE_MENU_ACCESS = {
  'ADMIN': ['dashboard', 'user-management', 'departments', 'attendance', 'leaves', 'tasks', 'chat', 'mom', 'project management', 'documents', 'my-profile', 'office order'],
  'CEO': ['dashboard', 'user-management', 'departments', 'attendance', 'leaves', 'tasks', 'chat', 'mom', 'project management', 'documents', 'my-profile', 'office order'],
  'CTO': ['dashboard', 'user-management', 'departments', 'attendance', 'leaves', 'tasks', 'chat', 'mom', 'project management', 'documents', 'my-profile', 'office order'],
  'GM': ['dashboard', 'user-management', 'departments', 'attendance', 'leaves', 'tasks', 'chat', 'mom', 'project management', 'documents', 'my-profile', 'office order'],
  'HR_HEAD': ['dashboard', 'user-management', 'departments', 'attendance', 'leaves', 'tasks', 'chat', 'mom', 'project management', 'documents', 'my-profile', 'office order'],
  'SYSTEM_ANALYST': ['dashboard', 'departments', 'attendance', 'leaves', 'tasks', 'chat', 'my-profile'],
  'SERVICE_MGR': ['dashboard', 'departments', 'attendance', 'leaves', 'tasks', 'chat', 'my-profile'],
  'BUSINESS_ANALYST_HEAD': ['dashboard', 'departments', 'attendance', 'leaves', 'tasks', 'chat', 'my-profile'],
  'INFRA_ANALYST': ['dashboard', 'departments', 'attendance', 'leaves', 'tasks', 'chat', 'my-profile'],
  'DEFAULT': ['dashboard', 'attendance', 'leaves', 'tasks', 'chat', 'my-profile']
};

const ROLE_DEPT_MAP = {
  'SYSTEM_ANALYST': 'Application',
  'SERVICE_MGR': 'BI & Data Science',
  'BUSINESS_ANALYST_HEAD': 'Business and Marketing',
  'HR_HEAD': 'HR and Admin',
  'INFRA_ANALYST': 'Network and Infrastructure'
};

const baseMenuItems = [
  { id: 'dashboard', label: 'Dashboard', icon: '▦' },
  { id: 'my-profile', label: 'My Profile', icon: '👤' },
  { id: 'user-management', label: 'User Management', icon: '♟', adminOnly: true },
  { id: 'departments', label: 'Departments', icon: '🏢', adminOnly: true },
  { id: 'attendance', label: 'Attendance', icon: '◷' },
  // { id: 'leaves', label: 'Leave Application', icon: '▤' },
  { id: 'tasks', label: 'Task Management', icon: '✓' },
  { id: 'chat', label: 'Team Chat', icon: '◌' },
  { id: 'mom', label: 'Minutes of Meeting', icon: '▥', adminOnly: true },
  { id: 'project management', label: 'Project In-Hand', icon: '□', adminOnly: true },
  { id: 'documents', label: 'Document Upload', icon: '▱', adminOnly: true },
  { id: 'office order', label: 'Office Orders', icon: '📄', adminOnly: true},
];

// --- Sub-Component for Department Dropdown ---
const DepartmentSubmenu = ({ onSelect, allowedDepts }) => {
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (allowedDepts && allowedDepts.length > 0) {
      setDepartments(allowedDepts);
      setLoading(false);
      return;
    }
    const fetchDepts = async () => {
      try {
        const token = localStorage.getItem('access_token');
        const res = await axios.get(`${API_BASE_URL}/api/employees/departments/`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setDepartments(res.data);
      } catch (err) {
        console.error("Failed to fetch departments", err);
      } finally {
        setLoading(false);
      }
    };
    fetchDepts();
  }, [allowedDepts]);

  if (loading) {
    return (
      <div className="hro-submenu-loading">
        <span className="hro-submenu-spinner" />
        Loading…
      </div>
    );
  }
  if (departments.length === 0) return null;

  return (
    <div className="hro-submenu">
      {departments.map(dept => (
        <button
          key={dept.id}
          className="hro-submenu-item"
          onClick={() => onSelect(dept.id, dept.name)}
        >
          <span className="hro-submenu-dot" />
          <span className="hro-submenu-label">{dept.name}</span>
        </button>
      ))}
    </div>
  );
};

// --- Component to Show Users in a Specific Department ---
const DepartmentUsersView = ({ deptId, deptName, currentUserRole }) => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentDeptName, setCurrentDeptName] = useState(deptName || 'Department');

  const isAdminForDept = (role, deptNameStr) => {
    if (['ADMIN', 'CEO', 'CTO', 'GM', 'HR_HEAD'].includes(role)) return true;
    const dName = deptNameStr ? deptNameStr.toLowerCase() : '';
    if (dName.includes('application')) return role === 'SYSTEM_ANALYST';
    if (dName.includes('bi') || dName.includes('data')) return role === 'SERVICE_MGR';
    if (dName.includes('business') || dName.includes('marketing')) return role === 'BUSINESS_ANALYST_HEAD';
    if (dName.includes('hr') || dName.includes('admin')) return role === 'HR_HEAD';
    if (dName.includes('network') || dName.includes('infrastructure')) return role === 'INFRA_ANALYST';
    return false;
  };

  const canManage = isAdminForDept(currentUserRole, currentDeptName);

  const getEmpStatusColor = (status) => {
    switch (status) {
      case 'REGULAR': return { bg: '#d1fae5', text: '#065f46' };
      case 'INTERNSHIP': return { bg: '#fef3c7', text: '#92400e' };
      case 'PROBATION': return { bg: '#fee2e2', text: '#991b1b' };
      default: return { bg: '#f3f4f6', text: '#374151' };
    }
  };

  useEffect(() => {
    const fetchUsers = async () => {
      setLoading(true);
      try {
        const token = localStorage.getItem('access_token');
        const res = await axios.get(`${API_BASE_URL}/api/admin/users/?department_id=${deptId}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setUsers(res.data);
        if (!deptName && res.data.length > 0) setCurrentDeptName(res.data[0].department_name || 'Department');
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchUsers();
  }, [deptId, deptName]);

  if (loading) return <div className="hro-loading">Loading…</div>;

  return (
    <div className="hro-panel">
      <div className="duv-head">
        <div>
          <h2>{currentDeptName} - Team Members</h2>
          <p className="hro-panel-sub">Users assigned to this department</p>
        </div>
        <span className="duv-count">{users.length} member{users.length !== 1 ? 's' : ''}</span>
      </div>

      {users.length === 0 ? (
        <div className="duv-empty">
          <div className="duv-empty-icon">👥</div>
          <div style={{ fontWeight: 600, color: '#374151' }}>No users found</div>
          <div style={{ fontSize: 12 }}>No members are assigned to this department yet.</div>
        </div>
      ) : (
        <div style={{ overflowX: 'auto', marginTop: '20px' }}>
          <table className="hro-table duv-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th>Employee</th>
                <th>Username</th>
                <th>Role</th>
                <th>Emp. Status</th>
                <th>Attendance</th>
                <th>Account Status</th>
              </tr>
            </thead>
            <tbody>
              {users.map(user => (
                <tr key={user.id}>
                  <td>
                    <div className="duv-name">{user.first_name} {user.last_name}</div>
                    <div className="duv-email">{user.email}</div>
                  </td>
                  <td className="duv-username">@{user.username}</td>
                  <td>
                    <span className="duv-role-pill">
                      {user.role.replace(/_/g, ' ')}
                    </span>
                  </td>
                  <td>
                    <span
                      className="duv-emp-badge"
                      style={{
                        backgroundColor: getEmpStatusColor(user.employment_status).bg,
                        color: getEmpStatusColor(user.employment_status).text,
                      }}
                    >
                      {user.employment_status || 'PROBATION'}
                    </span>
                  </td>
                  <td>
                    <span
                      className="duv-attendance"
                      style={{
                        color:
                          user.attendance_status === 'PRESENT' ? '#3b9d1e' :
                          user.attendance_status === 'LATE' ? '#f59e0b' :
                          user.attendance_status === 'ABSENT' ? '#ef4444' : '#666'
                      }}
                    >
                      <span
                        className="duv-att-dot"
                        style={{
                          background:
                            user.attendance_status === 'PRESENT' ? '#3b9d1e' :
                            user.attendance_status === 'LATE' ? '#f59e0b' :
                            user.attendance_status === 'ABSENT' ? '#ef4444' : '#c4c4c4'
                        }}
                      />
                      {user.attendance_status === 'NOT_CHECKED_IN' ? 'Not Checked In' : user.attendance_status}
                    </span>
                  </td>
                  <td>
                    <span className={`duv-acc ${user.is_active ? 'active' : 'inactive'}`}>
                      <span className="duv-acc-dot" />
                      {user.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

const AdminDashboard = () => {
  const navigate = useNavigate();
  const [activeModule, setActiveModule] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [deptDropdownOpen, setDeptDropdownOpen] = useState(false);
  const [selectedDeptId, setSelectedDeptId] = useState(null);
  const [selectedDeptName, setSelectedDeptName] = useState('');
  const [userAllowedDept, setUserAllowedDept] = useState(null);

  const role = localStorage.getItem('user_role') || 'User';
  let fullName = localStorage.getItem('username');

  if (!fullName || fullName === 'User' || fullName === 'Guest') {
    fullName = 'Employee';
  }

  const getProfileImage = () => {
    const storedPic = localStorage.getItem('user_profile_pic');
    if (storedPic) {
      return storedPic.startsWith('http') ? storedPic : `${API_BASE_URL}${storedPic}`;
    }
    return null;
  };

  useEffect(() => {
    if (['ADMIN', 'CEO', 'CTO', 'GM', 'HR_HEAD'].includes(role)) {
      setUserAllowedDept(null);
    } else {
      const targetDeptName = ROLE_DEPT_MAP[role];
      if (targetDeptName) {
        const fetchMyDept = async () => {
          try {
            const token = localStorage.getItem('access_token');
            const res = await axios.get(`${API_BASE_URL}/api/employees/departments/`, {
              headers: { Authorization: `Bearer ${token}` }
            });
            const myDept = res.data.find(d => d.name === targetDeptName);
            if (myDept) setUserAllowedDept([myDept]);
          } catch (e) { console.error(e); }
        };
        fetchMyDept();
      } else {
        setUserAllowedDept(null);
      }
    }
  }, [role]);

  const allowedMenuIds = ROLE_MENU_ACCESS[role] || ROLE_MENU_ACCESS['DEFAULT'];
  const visibleMenuItems = baseMenuItems.filter((item) => allowedMenuIds.includes(item.id));
  const activeItem = visibleMenuItems.find((item) => item.id === activeModule) || visibleMenuItems[0];

  const handleLogout = () => {
    localStorage.clear();
    window.location.href = '/';
  };

  const selectModule = (id) => {
    setActiveModule(id);
    setSidebarOpen(false);
    if (id !== 'departments' && id !== 'department-users') setDeptDropdownOpen(false);
  };

  const toggleDeptDropdown = () => {
    setDeptDropdownOpen(!deptDropdownOpen);
    setActiveModule('departments');
  };

  const handleSelectDepartment = (deptId, deptName) => {
    setSelectedDeptId(deptId);
    setSelectedDeptName(deptName);
    setActiveModule('department-users');
    setDeptDropdownOpen(false);
    setSidebarOpen(false);
  };

  const renderContent = () => {
    switch (activeModule) {
      case 'dashboard':
        return <Dashboard />;

      case 'my-profile':
        return <MyProfile />;

      case 'user-management': return <UserManagement />;
      case 'departments': return (
        <div className="hro-panel">
          <h2>Departments Overview</h2>
          <p className="hro-panel-sub">
            Please select a specific department from the sidebar menu.
          </p>
        </div>
      );
      case 'department-users': return <DepartmentUsersView deptId={selectedDeptId} deptName={selectedDeptName} currentUserRole={role} />;
      // case 'attendance': return ['ADMIN', 'CEO', 'CTO', 'GM', 'HR_HEAD'].includes(role) ? <Attendance /> : <MyAttendance />;
      case 'attendance': return ['ADMIN'].includes(role) ? <Attendance /> : <MyAttendance />;

      case 'leaves': return <LeaveApplication />;
      case 'tasks': return <TaskManagement />;
      case 'chat': return <Suspense fallback={<div className="hro-loading">Loading…</div>}><Chat /></Suspense>;
      case 'mom': return <MoM />;
      case 'project management': return <ProjectInHand />;
      case 'documents': return <DocumentUpload />;
      case 'office order': return <OfficeOrder />;
      default: return <div className="hro-loading">Select a module.</div>;
    }
  };

  return (
    <>
      <style>{`
        :root{
          --navy:#092a48;
          --dark:#061d34;
          --gold:#c99a32;
          --gold-soft:#faf3e5;
          --bg:#f4f6f8;
          --text:#263746;
          --muted:#7b8791;
          --border:#e3e8ec;
        }
        *{box-sizing:border-box}
        body{margin:0;font-family:"Segoe UI",Roboto,Arial,sans-serif;background:var(--bg);color:var(--text)}
        button{font-family:inherit}

        .hro-app{min-height:100vh;background:var(--bg)}

        /* ================= SIDEBAR ================= */
        .hro-sidebar{
          position:fixed;inset:0 auto 0 0;width:270px;z-index:50;
          display:flex;flex-direction:column;
          background:linear-gradient(180deg,#071f36 0%,#092a48 55%,#071e34 100%);
          color:#fff;
          box-shadow:4px 0 22px rgba(0,0,0,.14);
          transition:transform .25s cubic-bezier(.22,.61,.36,1);
        }
        .hro-sidebar::before{
          content:"";position:absolute;right:0;top:0;bottom:0;width:1px;
          background:linear-gradient(180deg,transparent,rgba(201,154,50,.35),transparent);
          pointer-events:none;
        }

        .hro-brand{
          height:91px;padding:20px 22px;
          display:flex;align-items:center;gap:12px;
          border-bottom:1px solid rgba(255,255,255,.09);
          position:relative;
        }
        .hro-brand::after{
          content:"";position:absolute;left:22px;right:22px;bottom:-1px;height:1px;
          background:linear-gradient(90deg,transparent,rgba(201,154,50,.4),transparent);
        }
        .hro-logo{
          width:48px;height:48px;border-radius:50%;object-fit:contain;
          background:rgba(255,255,255,.04);
          padding:3px;
          border:1px solid rgba(201,154,50,.35);
        }
        .hro-brand-name{font:700 20px Georgia,serif;letter-spacing:.6px}
        .hro-brand-title{
          margin-top:4px;color:#d4a63a;font-size:8px;font-weight:700;letter-spacing:1.25px;
        }

        .hro-nav{flex:1;padding:22px 14px;overflow-y:auto}
        .hro-nav::-webkit-scrollbar{width:6px}
        .hro-nav::-webkit-scrollbar-track{background:transparent}
        .hro-nav::-webkit-scrollbar-thumb{background:rgba(255,255,255,.12);border-radius:3px}
        .hro-nav::-webkit-scrollbar-thumb:hover{background:rgba(201,154,50,.5)}

        .hro-nav-label{
          margin:0 14px 14px;
          color:rgba(255,255,255,.42);
          font-size:9px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;
          display:flex;align-items:center;gap:8px;
        }
        .hro-nav-label::after{
          content:"";flex:1;height:1px;background:rgba(255,255,255,.08);
        }

        /* Menu buttons */
        .hro-menu{
          position:relative;
          width:100%;min-height:47px;margin-bottom:5px;padding:0 14px;
          display:flex;align-items:center;gap:12px;
          border:0;border-radius:9px;
          background:transparent;color:rgba(255,255,255,.75);
          font-size:12.5px;font-weight:500;text-align:left;cursor:pointer;
          transition:background .2s ease,color .2s ease,transform .2s ease,padding .2s ease;
        }
        .hro-menu::before{
          content:"";position:absolute;left:0;top:50%;transform:translateY(-50%);
          width:0;height:60%;background:var(--gold);border-radius:0 4px 4px 0;
          transition:width .25s cubic-bezier(.22,.61,.36,1);
        }
        .hro-menu:hover{
          background:rgba(255,255,255,.07);color:#fff;
          padding-left:18px;
        }
        .hro-menu:hover::before{width:4px}
        .hro-menu.active{
          background:linear-gradient(90deg,rgba(201,151,46,.95),rgba(213,168,62,.95));
          color:#fff;
          box-shadow:0 8px 20px rgba(201,151,46,.32);
        }
        .hro-menu.active::before{width:0}
        .hro-menu.active .hro-menu-icon{color:#fff}
        .hro-menu-icon{
          width:23px;text-align:center;color:#d4a63a;font-size:16px;
          transition:color .2s ease,transform .2s ease;
        }
        .hro-menu:hover .hro-menu-icon{transform:scale(1.1)}

        /* Submenu */
        .hro-submenu{
          margin-top:-2px;margin-bottom:10px;
          padding-left:8px;
          background:transparent;
          border-radius:0 0 8px 8px;
          overflow:hidden;
          animation:hro-slide-down .25s ease both;
        }
        @keyframes hro-slide-down{
          from{opacity:0;transform:translateY(-4px)}
          to{opacity:1;transform:translateY(0)}
        }
        .hro-submenu-item{
          width:100%;padding:11px 14px 11px 42px;
          background:transparent;color:rgba(255,255,255,.82);
          font-size:12px;font-weight:500;text-align:left;cursor:pointer;
          border:none;border-bottom:1px solid rgba(255,255,255,.06);
          border-radius:7px;
          display:flex;align-items:center;gap:10px;
          transition:all .18s ease;
          position:relative;
        }
        .hro-submenu-item:last-child{border-bottom:none}
        .hro-submenu-item:hover{
          background:rgba(201,154,50,.15);
          color:#fff;
          padding-left:46px;
        }
        .hro-submenu-dot{
          width:6px;height:6px;border-radius:50%;
          background:rgba(201,154,50,.6);
          flex:0 0 6px;
          transition:background .18s ease,transform .18s ease;
        }
        .hro-submenu-item:hover .hro-submenu-dot{
          background:var(--gold);
          transform:scale(1.3);
        }
        .hro-submenu-label{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

        .hro-submenu-loading{
          padding:12px 20px;
          display:flex;align-items:center;gap:8px;
          color:rgba(255,255,255,.55);font-size:11px;
        }
        .hro-submenu-spinner{
          width:12px;height:12px;border-radius:50%;
          border:2px solid rgba(255,255,255,.15);
          border-top-color:var(--gold);
          animation:hro-spin .8s linear infinite;
        }
        @keyframes hro-spin{to{transform:rotate(360deg)}}

        /* Bottom user area */
        .hro-sidebar-bottom{
          padding:15px;
          border-top:1px solid rgba(255,255,255,.09);
          background:linear-gradient(180deg,transparent,rgba(0,0,0,.15));
        }
        .hro-user{
          display:flex;align-items:center;gap:10px;
          padding:8px 10px 14px;
        }
        .hro-avatar{
          width:38px;height:38px;border-radius:50%;
          display:flex;align-items:center;justify-content:center;
          background:#f8edda;color:var(--navy);
          font-weight:700;font-size:13px;
          overflow:hidden;
          border:1px solid rgba(201,154,50,.5);
          box-shadow:0 3px 8px rgba(0,0,0,.15);
        }
        .hro-avatar img{width:100%;height:100%;object-fit:cover}
        .hro-user-name{
          font-size:12px;font-weight:600;
          max-width:170px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
          color:#fff;
        }
        .hro-user-role{
          margin-top:3px;
          color:rgba(255,255,255,.5);
          font-size:9.5px;letter-spacing:.5px;text-transform:uppercase;
          display:inline-flex;align-items:center;gap:5px;
        }
        .hro-user-role::before{
          content:"";width:5px;height:5px;border-radius:50%;background:var(--gold);
        }

        .hro-logout{
          width:100%;height:42px;
          border:1px solid rgba(210,166,58,.45);border-radius:9px;
          background:transparent;color:#e3bd63;
          font-size:11.5px;font-weight:700;letter-spacing:.4px;cursor:pointer;
          transition:all .2s ease;
          display:flex;align-items:center;justify-content:center;gap:8px;
        }
        .hro-logout:hover{
          background:rgba(201,154,50,.15);
          border-color:var(--gold);
          color:#fff;
          transform:translateY(-1px);
          box-shadow:0 6px 14px rgba(201,154,50,.2);
        }

        /* ================= MAIN AREA ================= */
        .hro-main{
          width:calc(100% - 270px);min-height:100vh;margin-left:270px;
          display:flex;flex-direction:column;
        }

        /* Topbar */
        .hro-topbar{
          height:78px;padding:0 34px;
          display:flex;align-items:center;justify-content:space-between;
          background:#fff;border-bottom:1px solid var(--border);
          box-shadow:0 1px 3px rgba(9,42,72,.03);
          position:sticky;top:0;z-index:20;
        }
        .hro-top-left{display:flex;align-items:center;gap:0}
        .hro-top-title{color:var(--navy);font:700 20px Georgia,serif}
        .hro-top-sub{margin-top:4px;color:var(--muted);font-size:10px;letter-spacing:.3px}
        .hro-top-right{display:flex;align-items:center;gap:14px}
        .hro-date{
          color:#87919a;font-size:11px;font-weight:600;
          padding:6px 12px;border-radius:999px;
          background:#f4f6f8;border:1px solid var(--border);
          display:flex;align-items:center;gap:6px;
        }
        .hro-date::before{
          content:"";width:6px;height:6px;border-radius:50%;
          background:var(--gold);
          box-shadow:0 0 6px rgba(201,154,50,.6);
        }
        .hro-top-avatar{
          width:38px;height:38px;border-radius:50%;
          display:flex;align-items:center;justify-content:center;
          background:var(--gold-soft);color:var(--navy);
          font-size:13px;font-weight:700;
          border:2px solid #eadbbd;
          overflow:hidden;
          transition:transform .2s ease,box-shadow .2s ease,border-color .2s ease;
        }
        .hro-top-avatar:hover{
          transform:scale(1.06);
          border-color:var(--gold);
          box-shadow:0 6px 16px rgba(201,154,50,.28);
        }
        .hro-top-avatar img{width:100%;height:100%;object-fit:cover;border-radius:50%}

        .hro-content{padding:34px;flex:1}
        .hro-home{max-width:1400px}

        /* Panel */
        .hro-panel{
          padding:24px;
          border:1px solid var(--border);border-radius:14px;
          background:#fff;
          box-shadow:0 4px 18px rgba(20,43,62,.05);
          animation:hro-fadein .4s ease both;
        }
        @keyframes hro-fadein{
          from{opacity:0;transform:translateY(8px)}
          to{opacity:1;transform:translateY(0)}
        }
        .hro-panel h2{margin:0;color:var(--navy);font:700 18px Georgia,serif}
        .hro-panel-sub{margin:6px 0 0;color:#929aa2;font-size:12px}

        .hro-loading{
          padding:60px 24px;border-radius:14px;
          background:#fff;color:var(--muted);
          text-align:center;font-size:13px;
          display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;
          border:1px solid var(--border);
        }
        .hro-loading::before{
          content:"";width:34px;height:34px;border-radius:50%;
          border:3px solid var(--border);border-top-color:var(--gold);
          animation:hro-spin .8s linear infinite;
        }

        /* ================= DEPARTMENT USERS VIEW ================= */
        .duv-head{
          display:flex;justify-content:space-between;align-items:flex-start;
          gap:16px;flex-wrap:wrap;margin-bottom:8px;
          padding-bottom:18px;border-bottom:1px solid var(--border);
        }
        .duv-count{
          padding:6px 14px;border-radius:999px;
          background:var(--gold-soft);color:#8A6A1E;
          font-size:11.5px;font-weight:700;
          border:1px solid #F0E1BF;
        }
        .duv-empty{
          padding:56px 20px;text-align:center;color:var(--muted);
          display:flex;flex-direction:column;align-items:center;gap:10px;
        }
        .duv-empty-icon{
          width:60px;height:60px;border-radius:50%;
          background:var(--gold-soft);color:var(--gold);
          display:flex;align-items:center;justify-content:center;
          font-size:26px;
        }

        .duv-table thead th{
          text-align:left;padding:12px 14px;
          color:var(--muted);font-size:10.5px;font-weight:700;
          text-transform:uppercase;letter-spacing:.6px;
          border-bottom:1px solid var(--border);
          background:#F9FAFB;
        }
        .duv-table tbody td{
          padding:14px;border-bottom:1px solid #F1F3F6;
          vertical-align:middle;font-size:12.5px;color:#4B5563;
        }
        .duv-table tbody tr{transition:background .15s ease}
        .duv-table tbody tr:hover{background:#FBFCFE}
        .duv-table tbody tr:last-child td{border-bottom:none}

        .duv-name{font-weight:700;color:var(--navy);font-size:13px}
        .duv-email{font-size:11px;color:#9CA3AF;margin-top:2px}
        .duv-username{
          font-family:"SF Mono",Menlo,Consolas,monospace;
          font-size:11.5px;color:#6B7280;
        }
        .duv-role-pill{
          display:inline-block;padding:4px 10px;border-radius:999px;
          background:#EFF6FF;color:#1D4ED8;
          font-size:10.5px;font-weight:700;letter-spacing:.2px;
          white-space:nowrap;
        }
        .duv-emp-badge{
          display:inline-block;padding:4px 10px;border-radius:6px;
          font-size:10px;font-weight:700;letter-spacing:.3px;
        }
        .duv-attendance{
          display:inline-flex;align-items:center;gap:6px;
          font-size:11.5px;font-weight:700;
        }
        .duv-att-dot{
          width:7px;height:7px;border-radius:50%;
          box-shadow:0 0 5px currentColor;
        }
        .duv-acc{
          display:inline-flex;align-items:center;gap:6px;
          font-size:11.5px;font-weight:700;
        }
        .duv-acc.active{color:#16A34A}
        .duv-acc.inactive{color:#B91C1C}
        .duv-acc-dot{
          width:8px;height:8px;border-radius:50%;
          background:currentColor;
          box-shadow:0 0 6px currentColor;
        }

        /* Mobile */
        .hro-mobile{display:none}
        .hro-mobile-overlay{
          position:fixed;inset:0;z-index:40;
          background:rgba(3,19,34,.55);
          backdrop-filter:blur(3px);
          animation:hro-fadein .2s ease both;
        }

        @media(max-width:1100px){
          .hro-content{padding:24px}
        }
        @media(max-width:760px){
          .hro-sidebar{transform:translateX(-100%)}
          .hro-sidebar.open{transform:translateX(0)}
          .hro-main{width:100%;margin-left:0}
          .hro-topbar{height:67px;padding:0 17px}
          .hro-mobile{
            display:inline-flex;width:36px;height:36px;margin-right:10px;
            align-items:center;justify-content:center;
            border:1px solid #e0e5e9;border-radius:9px;background:#fff;
            color:var(--navy);cursor:pointer;font-size:16px;
            transition:background .18s ease;
          }
          .hro-mobile:hover{background:var(--gold-soft)}
          .hro-content{padding:22px 16px}
          .hro-date{display:none}
        }

        @media (prefers-reduced-motion: reduce){
          .hro-submenu,
          .hro-panel,
          .hro-mobile-overlay,
          .hro-submenu-spinner,
          .hro-loading::before{animation:none !important}
          .hro-menu,
          .hro-menu::before,
          .hro-submenu-item,
          .hro-menu-icon,
          .hro-top-avatar,
          .hro-logout{transition:none}
          .hro-menu:hover,
          .hro-submenu-item:hover,
          .hro-top-avatar:hover,
          .hro-logout:hover{transform:none}
        }
      `}</style>

      <div className="hro-app">
        {sidebarOpen && (
          <div
            className="hro-mobile-overlay"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        <aside className={`hro-sidebar ${sidebarOpen ? 'open' : ''}`}>
          <div className="hro-brand">
            <img src={LOGO_URL} className="hro-logo" alt="Yangkhor HRO" />
            <div>
              <div className="hro-brand-name">YANGKHOR</div>
              <div className="hro-brand-title">HUMAN RESOURCE OFFICE</div>
            </div>
          </div>

          <nav className="hro-nav">
            <div className="hro-nav-label">Main Menu</div>
            {visibleMenuItems.map(item => (
              <React.Fragment key={item.id}>
                <button
                  key={item.id}
                  className={`hro-menu ${activeModule === item.id ? 'active' : ''}`}
                  onClick={() => {
                    if (item.id === 'departments') {
                      toggleDeptDropdown();
                    } else {
                      selectModule(item.id);
                    }
                  }}
                >
                  <span className="hro-menu-icon">{item.icon}</span>
                  <span>{item.label}</span>
                </button>
                {item.id === 'departments' && deptDropdownOpen && (
                  <DepartmentSubmenu
                    onSelect={handleSelectDepartment}
                    allowedDepts={userAllowedDept}
                  />
                )}
              </React.Fragment>
            ))}
          </nav>

          <div className="hro-sidebar-bottom">
            <div className="hro-user">
              <div className="hro-avatar">
                {getProfileImage() ? (
                  <img src={getProfileImage()} alt="Profile" />
                ) : (
                  fullName.charAt(0).toUpperCase()
                )}
              </div>
              <div style={{ minWidth: 0 }}>
                <div className="hro-user-name">{fullName}</div>
                <div className="hro-user-role">{role}</div>
              </div>
            </div>
            <button className="hro-logout" onClick={handleLogout}>
              Sign Out
            </button>
          </div>
        </aside>

        <section className="hro-main">
          <header className="hro-topbar">
            <div className="hro-top-left">
              <button
                className="hro-mobile"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open menu"
              >
                ☰
              </button>
              <div>
                <div className="hro-top-title">
                  {activeItem?.label || 'Dashboard'}
                </div>
                <div className="hro-top-sub">
                  Yangkhor Human Resource Office
                </div>
              </div>
            </div>
            <div className="hro-top-right">
              <div className="hro-date">
                {new Date().toLocaleDateString('en-GB', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                })}
              </div>
              <div
                className="hro-top-avatar"
                onClick={() => {
                  setActiveModule('my-profile');
                  setSidebarOpen(false);
                }}
                style={{ cursor: 'pointer' }}
                title="View My Profile"
              >
                {getProfileImage() ? (
                  <img src={getProfileImage()} alt="Profile" />
                ) : (
                  fullName.charAt(0).toUpperCase()
                )}
              </div>
            </div>
          </header>

          <main className="hro-content">{renderContent()}</main>
        </section>
      </div>
    </>
  );
};

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<LoginPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/verify-otp" element={<VerifyOTP />} />
        <Route path="/change-password" element={<ChangePassword />} />
        <Route path="/checkin" element={<QRCheckIn />} />
        <Route path="/dashboard" element={<AdminDashboard />} />
      </Routes>
    </Router>
  );
}

export default App;