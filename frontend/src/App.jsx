import React, { useState, Suspense, lazy, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, useNavigate } from 'react-router-dom';
import axios from 'axios';
import '@fontsource/orbitron/latin-700.css';
import {
  LayoutDashboard, UserRound, UserCog, Building2, CalendarClock, ListChecks,
  MessagesSquare, NotebookPen, FolderKanban, FileUp, ScrollText, LogOut, ChevronDown, CalendarRange, Send,
  UsersRound,
} from 'lucide-react';

import LoginPage from './components/LoginPage';
import ForgotPassword from './components/ForgotPassword';
import VerifyOTP from './components/VerifyOTP';
import UserManagement from './components/UserManagement';
import Attendance from './components/Attendance';
import MyAttendance from './components/MyAttendance';
import TaskManagement from './components/TaskManagement';
import MoM from './components/MOM';
import LeaveApplication from './components/LeaveApplication';
import DocumentUpload from './components/DocumentUpload';
import ProjectInHand from './components/ProjectInHand';
import ChangePassword from './components/ChangePassword';
import QRCheckIn from './components/QRCheckIn';
import MyProfile from './components/MyProfile';
import Dashboard from './components/Dashboard';
import OfficeOrder from './components/OfficeOrder';
import NotificationBell from './components/NotificationBell';
import Dispatch from './components/Dispatch';
import HumanResource from './components/HumanResource';
import SessionGuard from './components/SessionGuard';
import { defaultAvatar } from './components/UserAvatar';
import { DialogHost, appAlert } from './components/AppDialog';
import { API_ORIGIN } from './config';
import companyLogo from './assets/yangkhor-logo.jpeg';

const Chat = lazy(() => import('./components/Chat'));

// Bundled with the app so the logo shows even when yangkhor.com is unreachable.
const LOGO_URL = companyLogo;
const API_BASE_URL = API_ORIGIN;

// --- MENU CONFIGURATION ---
const ROLE_MENU_ACCESS = {
  'ADMIN': ['dashboard', 'user-management', 'departments', 'attendance', 'leaves', 'tasks', 'dispatch', 'chat', 'mom', 'project management', 'documents', 'my-profile', 'office order'],
  'CEO': ['dashboard', 'user-management', 'departments', 'attendance', 'leaves', 'tasks', 'dispatch', 'chat', 'mom', 'project management', 'documents', 'my-profile', 'office order'],
  'CTO': ['dashboard', 'user-management', 'departments', 'attendance', 'leaves', 'tasks', 'dispatch', 'chat', 'mom', 'project management', 'documents', 'my-profile', 'office order'],
  'GM': ['dashboard', 'user-management', 'departments', 'attendance', 'leaves', 'tasks', 'dispatch', 'chat', 'mom', 'project management', 'documents', 'my-profile', 'office order'],
  'HR_HEAD': ['dashboard', 'user-management', 'departments', 'attendance', 'leaves', 'tasks', 'dispatch', 'chat', 'mom', 'project management', 'documents', 'my-profile', 'office order'],
  'SYSTEM_ANALYST': ['dashboard', 'departments', 'attendance', 'leaves', 'tasks', 'dispatch', 'chat', 'my-profile'],
  'SERVICE_MGR': ['dashboard', 'departments', 'attendance', 'leaves', 'tasks', 'dispatch', 'chat', 'my-profile'],
  'BUSINESS_ANALYST_HEAD': ['dashboard', 'departments', 'attendance', 'leaves', 'tasks', 'dispatch', 'chat', 'my-profile'],
  'INFRA_ANALYST': ['dashboard', 'departments', 'attendance', 'leaves', 'tasks', 'dispatch', 'chat', 'my-profile'],
  // regular staff: no Dispatch register (management roles above keep it)
  'DEFAULT': ['dashboard', 'attendance', 'leaves', 'tasks', 'chat', 'my-profile']
};

// Who sees "Human Resource" inside the Departments dropdown (also needs 'departments' above).
// The backend checks the same roles before any leave balance is changed.
const HR_PAGE_ROLES = ['ADMIN', 'CEO', 'CTO', 'GM', 'HR_HEAD', 'HRO'];

const ROLE_DEPT_MAP = {
  'SYSTEM_ANALYST': 'Application',
  'SERVICE_MGR': 'BI & Data Science',
  'BUSINESS_ANALYST_HEAD': 'Business and Marketing',
  'HR_HEAD': 'HR and Admin',
  'INFRA_ANALYST': 'Network and Infrastructure'
};

const baseMenuItems = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'my-profile', label: 'My Profile', icon: UserRound },
  { id: 'user-management', label: 'User Management', icon: UserCog, adminOnly: true },
  { id: 'departments', label: 'Departments', icon: Building2, adminOnly: true },
  { id: 'attendance', label: 'Attendance & Leave', icon: CalendarClock },
  // { id: 'leaves', label: 'Leave Application', icon: CalendarDays },
  { id: 'tasks', label: 'Task Management', icon: ListChecks },
  { id: 'dispatch', label: 'Dispatch', icon: Send },
  { id: 'chat', label: 'Team Chat', icon: MessagesSquare },
  { id: 'mom', label: 'Minutes of Meeting', icon: NotebookPen, adminOnly: true },
  { id: 'project management', label: 'Project In-Hand', icon: FolderKanban, adminOnly: true },
  { id: 'documents', label: 'Document Upload', icon: FileUp, adminOnly: true },
  { id: 'office order', label: 'Office Orders', icon: ScrollText, adminOnly: true},
];

// --- Sub-Component for Department Dropdown ---
// extraItems: fixed links shown above the department list, e.g. Human Resource.
const DepartmentSubmenu = ({ onSelect, allowedDepts, extraItems = [] }) => {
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

  const extras = extraItems.map((x) => (
    <button
      key={x.id}
      type="button"
      className={`hro-submenu-item hro-submenu-feature${x.active ? ' active' : ''}`}
      onClick={x.onClick}
      aria-current={x.active ? 'page' : undefined}
    >
      <x.icon size={15} strokeWidth={1.9} className="hro-submenu-icon" aria-hidden="true" />
      <span className="hro-submenu-label">{x.label}</span>
    </button>
  ));

  if (loading) {
    return (
      <>
        {extras.length > 0 && <div className="hro-submenu">{extras}</div>}
        <div className="hro-submenu-loading">
          <span className="hro-submenu-spinner" />
          Loading…
        </div>
      </>
    );
  }
  if (departments.length === 0 && extras.length === 0) return null;

  return (
    <div className="hro-submenu">
      {extras}
      {extras.length > 0 && departments.length > 0 && <div className="hro-submenu-sep" role="presentation">Departments</div>}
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

// --- Remember where the user was, so a page refresh keeps them there ---
// sessionStorage: survives a reload of this tab, cleared on sign out / new tab.
const NAV_KEYS = {
  module: 'hro_active_module',
  deptId: 'hro_dept_id',
  deptName: 'hro_dept_name',
  attendanceTab: 'hro_attendance_tab',
};
const readNav = (key) => {
  try { return sessionStorage.getItem(key); } catch { return null; }
};
const writeNav = (key, value) => {
  try {
    if (value === null || value === undefined || value === '') sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, String(value));
  } catch { /* storage unavailable: just don't persist */ }
};
const clearNav = () => Object.values(NAV_KEYS).forEach((k) => writeNav(k, null));

// The saved page, if this role may still open it; otherwise the dashboard.
const initialModule = () => {
  const saved = readNav(NAV_KEYS.module);
  if (!saved) return 'dashboard';
  const r = localStorage.getItem('user_role') || 'User';
  const allowed = ROLE_MENU_ACCESS[r] || ROLE_MENU_ACCESS['DEFAULT'];
  // Human Resource lives in the Departments dropdown: same access rule plus the HR roles
  if (saved === 'human-resource') {
    return allowed.includes('departments') && HR_PAGE_ROLES.includes(r) ? saved : 'dashboard';
  }
  if (saved === 'department-users') {
    if (!allowed.includes('departments')) return 'dashboard';
    return readNav(NAV_KEYS.deptId) ? saved : 'departments';
  }
  return allowed.includes(saved) ? saved : 'dashboard';
};

// --- Attendance + Leave Management, shown as tabs on the Attendance page ---
// comingSoon: true keeps the tab visible with a "Soon" badge; clicking it shows a
// "coming soon" message instead of opening it. Remove the flag when the page is ready.
const ATTENDANCE_TABS = [
  { id: 'attendance', label: 'Attendance', icon: CalendarClock },
  { id: 'leave', label: 'Leave Management', icon: CalendarRange },
];
const isTabReady = (id) => ATTENDANCE_TABS.some((t) => t.id === id && !t.comingSoon);

// Themed "coming soon" popup, reusable for any feature that isn't switched on yet.
const showComingSoon = (feature) => appAlert({
  tone: 'info',
  title: `${feature} is coming soon`,
  message: "We're putting the finishing touches on this feature. It will be available here shortly.",
  confirmText: 'Got it',
});

const AttendanceHub = ({ role }) => {
  const [tab, setTab] = useState(() =>
    isTabReady(readNav(NAV_KEYS.attendanceTab)) ? readNav(NAV_KEYS.attendanceTab) : 'attendance'
  );
  const openTab = (t) => (t.comingSoon ? showComingSoon(t.label) : setTab(t.id));
  useEffect(() => { writeNav(NAV_KEYS.attendanceTab, tab); }, [tab]);
  useEffect(() => {
    const openLeave = () => (isTabReady('leave') ? setTab('leave') : showComingSoon('Leave Management'));
    window.addEventListener('hro-open-leave-tab', openLeave);
    return () => window.removeEventListener('hro-open-leave-tab', openLeave);
  }, []);

  const onKeyDown = (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    // arrows move focus across all tabs; a ready tab opens, a "Soon" tab just takes focus
    const focusedId = document.activeElement?.id?.replace('hro-tab-', '');
    const from = ATTENDANCE_TABS.findIndex((t) => t.id === (focusedId || tab));
    const next = ATTENDANCE_TABS[(from + (e.key === 'ArrowRight' ? 1 : -1) + ATTENDANCE_TABS.length) % ATTENDANCE_TABS.length];
    if (!next.comingSoon) setTab(next.id);
    document.getElementById(`hro-tab-${next.id}`)?.focus();
  };

  return (
    <>
      <div className="hro-tabs" role="tablist" aria-label="Attendance and leave" onKeyDown={onKeyDown}>
        {ATTENDANCE_TABS.map((t) => (
          <button
            key={t.id}
            id={`hro-tab-${t.id}`}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            aria-controls={`hro-tabpanel-${t.id}`}
            tabIndex={tab === t.id ? 0 : -1}
            className={`hro-tab${tab === t.id ? ' active' : ''}${t.comingSoon ? ' soon' : ''}`}
            onClick={() => openTab(t)}
            title={t.comingSoon ? `${t.label} is coming soon` : undefined}
          >
            <t.icon size={17} strokeWidth={1.9} aria-hidden="true" />
            {t.label}
            {t.comingSoon && <span className="hro-tab-soon">Soon</span>}
          </button>
        ))}
      </div>
      <div
        key={tab}
        className="hro-tab-panel"
        role="tabpanel"
        id={`hro-tabpanel-${tab}`}
        aria-labelledby={`hro-tab-${tab}`}
      >
        {tab === 'attendance'
          ? (['ADMIN'].includes(role) ? <Attendance /> : <MyAttendance />)
          : <LeaveApplication />}
      </div>
    </>
  );
};

const AdminDashboard = () => {
  const navigate = useNavigate();
  const [activeModule, setActiveModule] = useState(initialModule);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [deptDropdownOpen, setDeptDropdownOpen] = useState(false);
  // red badge on Team Chat: unread messages (Chat also sends live updates via 'hro-chat-unread')
  const [chatUnread, setChatUnread] = useState(0);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      if (document.visibilityState !== 'visible' || !localStorage.getItem('access_token')) return;
      try {
        const res = await axios.get(`${API_BASE_URL}/api/chat/unread/`, {
          headers: { Authorization: `Bearer ${localStorage.getItem('access_token')}` },
        });
        if (alive) setChatUnread(res.data.total_unread || 0);
      } catch { /* keep the last count */ }
    };
    const onLive = (e) => setChatUnread(Number(e.detail) || 0);
    load();
    const id = setInterval(load, 15000);
    window.addEventListener('focus', load);
    window.addEventListener('hro-chat-unread', onLive);
    return () => { alive = false; clearInterval(id); window.removeEventListener('focus', load); window.removeEventListener('hro-chat-unread', onLive); };
  }, []);
  const [selectedDeptId, setSelectedDeptId] = useState(() => readNav(NAV_KEYS.deptId));
  const [selectedDeptName, setSelectedDeptName] = useState(() => readNav(NAV_KEYS.deptName) || '');

  useEffect(() => { writeNav(NAV_KEYS.module, activeModule); }, [activeModule]);
  useEffect(() => {
    writeNav(NAV_KEYS.deptId, selectedDeptId);
    writeNav(NAV_KEYS.deptName, selectedDeptName);
  }, [selectedDeptId, selectedDeptName]);
  const [userAllowedDept, setUserAllowedDept] = useState(null);

  const role = localStorage.getItem('user_role') || 'User';
  let fullName = localStorage.getItem('username');

  if (!fullName || fullName === 'User' || fullName === 'Guest') {
    fullName = 'Employee';
  }

  // Profile photo shown in the sidebar and top bar. Kept as a /media/... path so it
  // works from any address the app is opened on; refreshed from the server on load
  // and whenever My Profile saves a new photo ("hro-profile-updated").
  const [profilePic, setProfilePic] = useState(() => localStorage.getItem('user_profile_pic'));
  useEffect(() => {
    let alive = true;
    const sync = async () => {
      try {
        const res = await axios.get(`${API_BASE_URL}/api/my-profile/`, {
          headers: { Authorization: `Bearer ${localStorage.getItem('access_token')}` },
        });
        if (!alive) return;
        const pic = res.data.profile_picture || null;
        // gender picks the default avatar when there is no photo
        if (res.data.gender) { localStorage.setItem('user_gender', res.data.gender); setMyGender(res.data.gender); }
        if (pic) localStorage.setItem('user_profile_pic', pic);
        else localStorage.removeItem('user_profile_pic');
        setProfilePic(pic);
      } catch { /* keep what we have */ }
    };
    sync();
    window.addEventListener('hro-profile-updated', sync);
    return () => { alive = false; window.removeEventListener('hro-profile-updated', sync); };
  }, []);

  const [myGender, setMyGender] = useState(() => localStorage.getItem('user_gender'));
  const getProfileImage = () => {
    if (!profilePic) return null;
    const i = profilePic.indexOf('/media/');
    const path = i >= 0 ? profilePic.slice(i) : profilePic;
    return /^https?:/.test(path) ? path : `${API_BASE_URL}${path}`;
  };

  // Notification click: open Attendance & Leave on the Leave tab.
  const openLeaveFromNotification = () => {
    if (!isTabReady('leave')) { showComingSoon('Leave Management'); return; }
    writeNav(NAV_KEYS.attendanceTab, 'leave');
    if (activeModule === 'attendance') window.dispatchEvent(new Event('hro-open-leave-tab'));
    else { setActiveModule('attendance'); setSidebarOpen(false); }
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
  // Human Resource sits inside the Departments dropdown, so it is not a top-level menu item
  const canSeeHR = allowedMenuIds.includes('departments') && HR_PAGE_ROLES.includes(role);
  const topTitle = activeModule === 'human-resource' ? 'Human Resource' : activeItem?.label;

  const handleLogout = () => {
    clearNav();
    localStorage.clear();
    window.location.href = '/';
  };

  const selectModule = (id) => {
    setActiveModule(id);
    setSidebarOpen(false);
    // keep the Departments dropdown open while its Human Resource page is shown
    if (id !== 'departments' && id !== 'department-users' && id !== 'human-resource') setDeptDropdownOpen(false);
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
      case 'human-resource': return canSeeHR ? <HumanResource /> : <div className="hro-loading">You do not have access to this page.</div>;
      case 'department-users': return <DepartmentUsersView deptId={selectedDeptId} deptName={selectedDeptName} currentUserRole={role} />;
      // case 'attendance': return ['ADMIN', 'CEO', 'CTO', 'GM', 'HR_HEAD'].includes(role) ? <Attendance /> : <MyAttendance />;
      case 'attendance': return <AttendanceHub role={role} />;

      case 'leaves': return <LeaveApplication />;
      case 'tasks': return <TaskManagement />;
      case 'chat': return <Suspense fallback={<div className="hro-loading">Loading…</div>}><Chat /></Suspense>;
      case 'mom': return <MoM />;
      case 'project management': return <ProjectInHand />;
      case 'documents': return <DocumentUpload />;
      case 'office order': return <OfficeOrder />;
      case 'dispatch': return <Dispatch />;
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
        .hro-brand-link{
          display:flex;align-items:center;gap:12px;
          margin:-6px -8px;padding:6px 8px;border:0;border-radius:12px;
          background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer;
          transition:background .2s ease;
        }
        .hro-brand-link > span{display:flex;flex-direction:column}
        .hro-brand-link:hover{background:rgba(42,154,203,.07)}
        .hro-brand-link:hover .hro-logo{transform:rotate(-8deg) scale(1.05)}
        .hro-brand-link:focus-visible{outline:2px solid #2a9acb;outline-offset:2px}
        .hro-logo{
          transition:transform .3s ease;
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
          width:23px;flex:0 0 23px;display:inline-flex;align-items:center;justify-content:center;
          color:#d4a63a;font-size:16px;
          transition:color .2s ease,transform .2s ease;
        }
        .hro-menu-chevron{margin-left:auto;opacity:.6;transition:transform .25s ease,opacity .2s ease}
        .hro-menu-badge{margin-left:auto;min-width:20px;height:20px;padding:0 6px;border-radius:999px;background:#e11d48;color:#fff;
          font:800 11px/20px "Segoe UI",sans-serif;text-align:center;box-shadow:0 2px 6px rgba(225,29,72,.35);animation:hro-badge-in .25s ease both}
        @keyframes hro-badge-in{from{transform:scale(.4);opacity:0}to{transform:scale(1);opacity:1}}
        .hro-menu-chevron.open{transform:rotate(180deg);opacity:1}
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
        /* Human Resource (fixed link at the top of the Departments dropdown) */
        .hro-submenu-icon{flex:0 0 15px;color:var(--gold);transition:transform .18s ease}
        .hro-submenu-feature{font-weight:600}
        .hro-submenu-feature:hover .hro-submenu-icon{transform:scale(1.15)}
        .hro-submenu-feature.active{background:rgba(201,154,50,.18);color:#fff}
        .hro-submenu-sep{padding:8px 14px 4px 42px;font-size:9.5px;font-weight:700;letter-spacing:.8px;
          text-transform:uppercase;color:rgba(255,255,255,.45)}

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
        /* ================= BRAND SHELL — light, Yang Khor logo palette (all pages) ================= */
        .hro-shell{
          --yk-indigo:#2d358b;--yk-indigo-deep:#1f2566;--yk-sky:#2a9acb;--yk-sky-bright:#38b6e8;
          --yk-gold:#e8b923;--yk-gold-deep:#b98d0f;
          --yk-ink:#1b2150;--yk-muted:#5f668f;--yk-line:rgba(45,53,139,.12);
          --yk-mono:"SF Mono","Fira Code",Menlo,Consolas,monospace;
        }
        /* Sidebar */
        .hro-shell .hro-sidebar{
          background:
            radial-gradient(420px 260px at 0% 100%,rgba(42,154,203,.08),transparent 70%),
            linear-gradient(180deg,#ffffff 0%,#f8f9fe 55%,#f1f4fc 100%);
          color:var(--yk-ink);
          border-right:1px solid var(--yk-line);
          box-shadow:6px 0 26px rgba(31,37,102,.07);
        }
        .hro-shell .hro-sidebar::before{background:linear-gradient(180deg,transparent,rgba(232,185,35,.55),rgba(42,154,203,.45),transparent)}
        .hro-shell .hro-brand{border-bottom-color:var(--yk-line)}
        .hro-shell .hro-brand::after{background:linear-gradient(90deg,transparent,var(--yk-gold),var(--yk-sky),transparent);opacity:.7}
        .hro-shell .hro-logo{
          background:#fff;border:0;
          box-shadow:0 0 0 2px var(--yk-indigo),0 0 0 4px rgba(232,185,35,.55),0 6px 16px rgba(45,53,139,.22);
        }
        .hro-shell .hro-brand-name{font:700 16px "Orbitron","Segoe UI",sans-serif;letter-spacing:2px;color:var(--yk-indigo)}
        .hro-shell .hro-brand-title{color:var(--yk-sky);font-family:var(--yk-mono);letter-spacing:2px}
        .hro-shell .hro-nav-label{color:var(--yk-muted);font-family:var(--yk-mono);letter-spacing:2.4px}
        .hro-shell .hro-nav-label::after{background:linear-gradient(90deg,rgba(232,185,35,.6),rgba(42,154,203,.25),transparent)}
        .hro-shell .hro-nav::-webkit-scrollbar-thumb{background:rgba(45,53,139,.16)}
        .hro-shell .hro-nav::-webkit-scrollbar-thumb:hover{background:rgba(42,154,203,.5)}
        .hro-shell .hro-menu{color:#3a4170;border:1px solid transparent}
        .hro-shell .hro-menu::before{background:var(--yk-gold);box-shadow:0 0 8px rgba(232,185,35,.7)}
        .hro-shell .hro-menu:hover{background:rgba(42,154,203,.08);color:var(--yk-indigo)}
        .hro-shell .hro-menu.active{
          background:linear-gradient(100deg,var(--yk-indigo) 0%,#2f5ea8 55%,var(--yk-sky) 100%);
          border-color:rgba(255,255,255,.18);color:#fff;font-weight:600;
          box-shadow:0 8px 20px rgba(45,53,139,.28),inset 0 1px 0 rgba(255,255,255,.18);
        }
        .hro-shell .hro-menu.active::before{width:4px}
        .hro-shell .hro-menu-icon{color:var(--yk-indigo)}
        .hro-shell .hro-menu:hover .hro-menu-icon{color:var(--yk-sky)}
        .hro-shell .hro-menu.active .hro-menu-icon{color:#fff;filter:drop-shadow(0 0 4px rgba(255,255,255,.45))}
        .hro-shell .hro-menu-chevron{color:var(--yk-indigo)}
        .hro-shell .hro-menu.active .hro-menu-chevron{color:#fff}
        .hro-shell .hro-submenu-item{color:#3a4170;border-bottom-color:var(--yk-line)}
        .hro-shell .hro-submenu-item:hover{background:rgba(42,154,203,.08);color:var(--yk-indigo)}
        .hro-shell .hro-submenu-dot{background:rgba(232,185,35,.7)}
        .hro-shell .hro-submenu-item:hover .hro-submenu-dot{background:var(--yk-gold)}
        .hro-shell .hro-submenu-icon{color:var(--yk-sky)}
        .hro-shell .hro-submenu-feature.active{background:rgba(42,154,203,.12);color:var(--yk-indigo);
          box-shadow:inset 3px 0 0 var(--yk-sky)}
        .hro-shell .hro-submenu-sep{color:var(--yk-muted)}
        .hro-shell .hro-submenu-loading{color:var(--yk-muted)}
        .hro-shell .hro-submenu-spinner{border-color:rgba(45,53,139,.15);border-top-color:var(--yk-sky)}
        .hro-shell .hro-sidebar-bottom{border-top-color:var(--yk-line);background:linear-gradient(180deg,transparent,rgba(45,53,139,.04))}
        .hro-shell .hro-avatar{background:rgba(45,53,139,.08);color:var(--yk-indigo);border:2px solid rgba(232,185,35,.7);box-shadow:0 3px 10px rgba(45,53,139,.16)}
        .hro-shell .hro-user-name{color:var(--yk-ink)}
        .hro-shell .hro-user-role{color:var(--yk-muted);font-family:var(--yk-mono);letter-spacing:1.4px}
        .hro-shell .hro-user-role::before{background:#10b981;box-shadow:0 0 6px rgba(16,185,129,.7)}
        .hro-shell .hro-logout{border-color:rgba(45,53,139,.35);color:var(--yk-indigo);font-family:var(--yk-mono);letter-spacing:1.6px;background:#fff}
        .hro-shell .hro-logout:hover{background:linear-gradient(100deg,var(--yk-indigo),var(--yk-sky));border-color:transparent;color:#fff;box-shadow:0 8px 18px rgba(45,53,139,.25)}
        /* Top bar */
        .hro-shell .hro-topbar{
          background:rgba(255,255,255,.9);border-bottom:1px solid var(--yk-line);
          box-shadow:0 6px 20px rgba(31,37,102,.05);
          -webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);
        }
        .hro-shell .hro-topbar::after{
          content:"";position:absolute;left:0;right:0;bottom:-1px;height:2px;
          background:linear-gradient(90deg,var(--yk-indigo),var(--yk-sky) 45%,var(--yk-gold) 75%,transparent);
          opacity:.55;pointer-events:none;
        }
        .hro-shell .hro-top-title{color:var(--yk-indigo);font:700 17px "Orbitron","Segoe UI",sans-serif;letter-spacing:1.4px}
        .hro-shell .hro-top-sub{color:var(--yk-sky);font-family:var(--yk-mono);letter-spacing:1.4px}
        .hro-shell .hro-date{background:rgba(42,154,203,.08);border-color:rgba(42,154,203,.3);color:var(--yk-indigo);font-family:var(--yk-mono);letter-spacing:1px}
        .hro-shell .hro-date::before{background:var(--yk-gold);box-shadow:0 0 6px rgba(232,185,35,.8)}
        .hro-shell .hro-top-avatar{background:rgba(45,53,139,.08);color:var(--yk-indigo);border-color:rgba(232,185,35,.7)}
        .hro-shell .hro-top-avatar:hover{border-color:var(--yk-gold);box-shadow:0 6px 16px rgba(45,53,139,.22)}
        .hro-shell .hro-mobile{color:var(--yk-indigo)}
        .hro-shell .hro-loading::before{border-top-color:var(--yk-sky)}

        /* Dashboard-only canvas (sci-fi grid) */
        body:has(.hro-scifi){background:#f3f8fc}
        .hro-scifi{
          background:
            radial-gradient(1100px 520px at 88% -8%,rgba(42,154,203,.10),transparent 60%),
            radial-gradient(900px 480px at 8% 108%,rgba(45,53,139,.07),transparent 60%),
            linear-gradient(180deg,#f7fbfe 0%,#eef4fb 100%);
        }
        .hro-scifi .hro-main{
          background-image:
            linear-gradient(rgba(42,154,203,.055) 1px,transparent 1px),
            linear-gradient(90deg,rgba(42,154,203,.055) 1px,transparent 1px);
          background-size:44px 44px;
        }

        /* Attendance & Leave tabs */
        .hro-tabs{
          display:inline-flex;gap:6px;padding:5px;margin-bottom:24px;
          background:#fff;border:1px solid var(--yk-line);border-radius:13px;
          box-shadow:0 4px 16px rgba(31,37,102,.06);
          max-width:100%;overflow-x:auto;
        }
        .hro-tab{
          position:relative;display:inline-flex;align-items:center;gap:9px;
          height:42px;padding:0 18px;border:0;border-radius:9px;
          background:transparent;color:#3a4170;
          font-size:13px;font-weight:600;white-space:nowrap;cursor:pointer;
          transition:background .2s ease,color .2s ease,box-shadow .2s ease;
        }
        .hro-tab svg{color:var(--yk-indigo);transition:color .2s ease}
        .hro-tab:hover{background:rgba(42,154,203,.08);color:var(--yk-indigo)}
        .hro-tab:hover svg{color:var(--yk-sky)}
        .hro-tab:focus-visible{outline:2px solid var(--yk-sky);outline-offset:2px}
        .hro-tab.active{
          background:linear-gradient(100deg,var(--yk-indigo) 0%,#2f5ea8 55%,var(--yk-sky) 100%);
          color:#fff;box-shadow:0 8px 18px rgba(45,53,139,.26);
        }
        .hro-tab.active svg{color:#fff}
        .hro-tab.active::after{
          content:"";position:absolute;left:18px;right:18px;bottom:5px;height:2px;border-radius:2px;
          background:var(--yk-gold);box-shadow:0 0 6px rgba(232,185,35,.8);
        }
        .hro-tab-panel{animation:hro-fadein .3s ease both}
        .hro-tab.soon{color:#7b819f}
        .hro-tab.soon svg{color:#9aa0bf}
        .hro-tab-soon{
          display:inline-flex;align-items:center;height:19px;padding:0 7px;border-radius:999px;
          background:linear-gradient(100deg,#FCF5E7,#F7EBCF);border:1px solid #F0E1BF;color:#8A6A1E;
          font-size:9.5px;font-weight:800;letter-spacing:.7px;text-transform:uppercase;
        }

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
          /* phones: keep the page title on one line next to the menu button */
          .hro-shell .hro-top-title{font-size:14px;letter-spacing:.6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        }

        @media (prefers-reduced-motion: reduce){
          .hro-submenu,
          .hro-panel,
          .hro-tab-panel,
          .hro-mobile-overlay,
          .hro-submenu-spinner,
          .hro-loading::before{animation:none !important}
          .hro-menu,
          .hro-menu::before,
          .hro-submenu-item,
          .hro-menu-icon,
          .hro-top-avatar,
          .hro-tab,
          .hro-logo,
          .hro-brand-link,
          .hro-logout{transition:none}
          .hro-menu:hover,
          .hro-submenu-item:hover,
          .hro-top-avatar:hover,
          .hro-logout:hover{transform:none}
        }
      `}</style>

      <div className={`hro-app hro-shell${activeModule === 'dashboard' ? ' hro-scifi' : ''}`}>
        {sidebarOpen && (
          <div
            className="hro-mobile-overlay"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        <aside className={`hro-sidebar ${sidebarOpen ? 'open' : ''}`}>
          <div className="hro-brand">
            <button
              type="button"
              className="hro-brand-link"
              onClick={() => selectModule('dashboard')}
              title="Go to Dashboard"
              aria-label="Yang Khor Human Resource Office, go to Dashboard"
            >
              <img src={LOGO_URL} className="hro-logo" alt="" />
              <span>
                <span className="hro-brand-name">YANG KHOR</span>
                <span className="hro-brand-title">HUMAN RESOURCE OFFICE</span>
              </span>
            </button>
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
                  <span className="hro-menu-icon">
                    <item.icon size={18} strokeWidth={1.8} aria-hidden="true" />
                  </span>
                  <span>{item.label}</span>
                  {item.id === 'chat' && chatUnread > 0 && (
                    <span className="hro-menu-badge" aria-label={`${chatUnread} unread messages`}>
                      {chatUnread > 99 ? '99+' : chatUnread}
                    </span>
                  )}
                  {item.id === 'departments' && (
                    <ChevronDown
                      size={15}
                      aria-hidden="true"
                      className={`hro-menu-chevron${deptDropdownOpen ? ' open' : ''}`}
                    />
                  )}
                </button>
                {item.id === 'departments' && deptDropdownOpen && (
                  <DepartmentSubmenu
                    onSelect={handleSelectDepartment}
                    allowedDepts={userAllowedDept}
                    extraItems={canSeeHR ? [{
                      id: 'human-resource', label: 'Human Resource', icon: UsersRound,
                      active: activeModule === 'human-resource',
                      onClick: () => selectModule('human-resource'),
                    }] : []}
                  />
                )}
              </React.Fragment>
            ))}
          </nav>

          <div className="hro-sidebar-bottom">
            <div className="hro-user">
              <div className="hro-avatar">
                <img src={getProfileImage() || defaultAvatar(myGender)} alt="Profile" />
              </div>
              <div style={{ minWidth: 0 }}>
                <div className="hro-user-name">{fullName}</div>
                <div className="hro-user-role">{role}</div>
              </div>
            </div>
            <button className="hro-logout" onClick={handleLogout}>
              <LogOut size={15} strokeWidth={2} aria-hidden="true" />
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
                  {topTitle || 'Dashboard'}
                </div>
                <div className="hro-top-sub">
                  Yang Khor Human Resource Office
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
              <NotificationBell onOpen={openLeaveFromNotification} />
              <div
                className="hro-top-avatar"
                onClick={() => {
                  setActiveModule('my-profile');
                  setSidebarOpen(false);
                }}
                style={{ cursor: 'pointer' }}
                title="View My Profile"
              >
                <img src={getProfileImage() || defaultAvatar(myGender)} alt="Profile" />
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
      <DialogHost />
      {/* idle timeout warning and automatic sign-out (signed-in pages only) */}
      <SessionGuard />
    </Router>
  );
}

export default App;