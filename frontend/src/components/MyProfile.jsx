import React, { useState, useEffect, useRef, useMemo } from 'react';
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
  user: <><circle cx="12" cy="7" r="4" /><path d="M4.5 21c.5-4.1 3-6.2 7.5-6.2s7 2.1 7.5 6.2" /></>,
  edit: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></>,
  camera: <><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" /><circle cx="12" cy="13" r="4" /></>,
  save: <><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" /><path d="M17 21v-8H7v8" /><path d="M7 3v5h8" /></>,
  close: <><path d="M18 6L6 18" /><path d="M6 6l12 12" /></>,
  folder: <><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" /></>,
  file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /></>,
  fileImage: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /><circle cx="9" cy="14" r="1.5" /><path d="M20 18l-4-4-6 6" /></>,
  filePdf: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /><path d="M9 15h1a1 1 0 0 0 0-2H9v6" /><path d="M13 13h2v6h-2a2 2 0 0 1-2-2v-2a2 2 0 0 1 2-2z" /></>,
  fileDoc: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /><path d="M9 13h6" /><path d="M9 17h6" /></>,
  upload: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="M17 8l-5-5-5 5" /><path d="M12 3v12" /></>,
  download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="M7 10l5 5 5-5" /><path d="M12 15V3" /></>,
  eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  trash: <><path d="M3 6h18" /><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /></>,
  plus: <><path d="M12 5v14" /><path d="M5 12h14" /></>,
  back: <><path d="M19 12H5" /><path d="M12 19l-7-7 7-7" /></>,
  home: <><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><path d="M9 22V12h6v10" /></>,
  shield: <><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></>,
  check: <><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><path d="M22 4L12 14.01l-3-3" /></>,
  alert: <><circle cx="12" cy="12" r="10" /><path d="M12 8v4" /><path d="M12 16h.01" /></>,
  sparkle: <><path d="M12 3l1.6 5.4L19 10l-5.4 1.6L12 17l-1.6-5.4L5 10l5.4-1.6z" /></>,
  trending: <><polyline points="23 6 13.5 15.5 8.5 10.5 1 18" /><polyline points="17 6 23 6 23 12" /></>,
  briefcase: <><rect x="2" y="7" width="20" height="14" rx="2" /><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" /></>,
  calendar: <><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4" /><path d="M8 2v4" /><path d="M3 10h18" /></>,
  mail: <><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" /><path d="M22 6l-10 7L2 6" /></>,
  phone: <><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" /></>,
  mapPin: <><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" /></>,
};

const getFileIcon = (name = '') => {
  const lower = name.toLowerCase();
  if (lower.match(/\.(jpg|jpeg|png|gif|bmp|webp|svg)$/)) return icons.fileImage;
  if (lower.match(/\.(pdf)$/)) return icons.filePdf;
  if (lower.match(/\.(doc|docx|txt|rtf)$/)) return icons.fileDoc;
  return icons.file;
};

const formatSize = (bytes) => {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};

/* ------------------------------------------------------------------ */
/*  MAIN COMPONENT                                                     */
/* ------------------------------------------------------------------ */
const MyProfile = () => {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [formData, setFormData] = useState({});
  const [previewImage, setPreviewImage] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  const fileInputRef = useRef(null);
  const avatarInputRef = useRef(null);

  const token = localStorage.getItem('access_token');

  const [files, setFiles] = useState([]);
  const [currentPath, setCurrentPath] = useState('');
  const [newFolderName, setNewFolderName] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (token) {
      fetchProfile();
      fetchFiles();
    } else {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (token) fetchFiles();
  }, [currentPath]);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchProfile = async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/api/my-profile/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setProfile(res.data);
      setFormData(res.data);
      if (res.data.profile_picture) {
        const fullUrl = `${API_BASE_URL}${res.data.profile_picture}`;
        setPreviewImage(fullUrl);
        localStorage.setItem('user_profile_pic', fullUrl);
      } else {
        setPreviewImage(null);
        localStorage.removeItem('user_profile_pic');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchFiles = async () => {
    try {
      const res = await axios.get(
        `${API_BASE_URL}/api/my-profile/files/?path=${currentPath}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setFiles(res.data);
    } catch (err) {
      console.error('Error fetching files:', err);
    }
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setPreviewImage(URL.createObjectURL(file));
      setFormData({ ...formData, profile_picture: file });
    }
  };

  // const handleSave = async () => {
  //   setSaving(true);
  //   const formDataUpload = new FormData();
    
  //   Object.keys(formData).forEach((key) => {
  //     if (formData[key] != null && formData[key] !== '') {
  //       if (key === 'year_of_joining' && typeof formData[key] === 'string' && formData[key].includes('-')) {
  //          formDataUpload.append(key, formData[key].split('-')[0]);
  //       }
  //       // Special handling for Experience: Ensure it's a valid number
  //       else if (key === 'current_experience_years') {
  //            formDataUpload.append(key, parseFloat(formData[key]) || 0);
  //       }
  //       else if (key !== 'profile_picture') {
  //         formDataUpload.append(key, formData[key]);
  //       }
  //     }
  //   });

  //   if (formData.profile_picture instanceof File) {
  //     formDataUpload.append('profile_picture', formData.profile_picture);
  //   }

  //   try {
  //     await axios.put(`${API_BASE_URL}/api/my-profile/`, formDataUpload, {
  //       headers: {
  //         Authorization: `Bearer ${token}`,
  //         'Content-Type': 'multipart/form-data',
  //       },
  //     });
  //     showToast('Profile updated successfully', 'success');
  //     setEditing(false);
  //     fetchProfile();
  //   } catch (err) {
  //     console.error(err);
  //     // Show detailed error if available
  //     const errMsg = err.response?.data ? JSON.stringify(err.response.data) : 'Failed to update profile';
  //     showToast(errMsg, 'error');
  //   } finally {
  //     setSaving(false);
  //   }
  // };

    const handleSave = async () => {
    setSaving(true);
    const formDataUpload = new FormData();
    
    Object.keys(formData).forEach((key) => {
      // Skip null/undefined values
      if (formData[key] != null && formData[key] !== '') {
        
        // Special handling for Experience: Ensure it's a valid number
        if (key === 'current_experience_years') {
             formDataUpload.append(key, parseFloat(formData[key]) || 0);
        }
        // Special handling for Year of Joining: Ensure it's a string
        else if (key === 'year_of_joining') {
             // If it's already a string like "2023-01-01", send it.
             // If it's just a year number (from old data), convert it to a date string.
             let yoj = formData[key];
             if (typeof yoj === 'number' || (typeof yoj === 'string' && yoj.length === 4)) {
                 // Convert 2023 to 2023-01-01
                 yoj = `${yoj}-01-01`;
             }
             formDataUpload.append(key, yoj);
        }
        else if (key !== 'profile_picture') {
          formDataUpload.append(key, formData[key]);
        }
      }
    });

    if (formData.profile_picture instanceof File) {
      formDataUpload.append('profile_picture', formData.profile_picture);
    }

    try {
      await axios.put(`${API_BASE_URL}/api/my-profile/`, formDataUpload, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data',
        },
      });
      showToast('Profile updated successfully', 'success');
      setEditing(false);
      fetchProfile();
    } catch (err) {
      console.error(err);
      showToast(err.response?.data?.error || 'Failed to update profile', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setEditing(false);
    setFormData(profile);
    if (profile.profile_picture) {
      setPreviewImage(`${API_BASE_URL}${profile.profile_picture}`);
    } else {
      setPreviewImage(null);
    }
  };

  const handleCreateFolder = async () => {
    if (!newFolderName.trim()) return;
    try {
      await axios.post(
        `${API_BASE_URL}/api/my-profile/files/`,
        { action: 'create_folder', folder_name: newFolderName, path: currentPath },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setNewFolderName('');
      fetchFiles();
      showToast('Folder created', 'success');
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to create folder', 'error');
    }
  };

  const handleUploadFile = async () => {
    if (!selectedFile) return;
    setUploading(true);
    const formDataUpload = new FormData();
    formDataUpload.append('action', 'upload_file');
    formDataUpload.append('file', selectedFile);
    formDataUpload.append('path', currentPath);
    try {
      await axios.post(`${API_BASE_URL}/api/my-profile/files/`, formDataUpload, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data',
        },
      });
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      fetchFiles();
      showToast('File uploaded', 'success');
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to upload file', 'error');
    } finally {
      setUploading(false);
    }
  };
const handleDelete = async (filePath) => {
  if (!window.confirm("Are you sure?")) return;
  let cleanPath = filePath;
  const userPrefix = `user_uploads/${localStorage.getItem('user_id')}/`;
  if (cleanPath.startsWith(userPrefix)) {
      cleanPath = cleanPath.substring(userPrefix.length);
  }

  try {
    await axios.delete(`${API_BASE_URL}/api/my-profile/files/?path=${encodeURIComponent(cleanPath)}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    showToast('Deleted successfully', 'success');
    fetchFiles(); 
  } catch (err) {
    console.error(err);
    showToast(err.response?.data?.error || 'Failed to delete', 'error');
  }
};

  const handleOpenFolder = (folderPath) => setCurrentPath(folderPath);

  const handleGoBack = () => {
    const parts = currentPath.split('/').filter(Boolean);
    if (parts.length > 0) {
      parts.pop();
      setCurrentPath(parts.join('/'));
    } else {
      setCurrentPath('');
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) setSelectedFile(file);
  };

  const initials = profile?.first_name
    ? `${profile.first_name.charAt(0)}${profile.last_name?.charAt(0) || ''}`.toUpperCase()
    : 'U';

  const breadcrumb = currentPath
    ? currentPath.replace(/user_uploads\/\d+\/?/, '').split('/').filter(Boolean)
    : [];

  const folders = useMemo(() => files.filter((f) => f.is_folder), [files]);
  const fileItems = useMemo(() => files.filter((f) => !f.is_folder), [files]);
  const totalSize = useMemo(
    () => fileItems.reduce((sum, f) => sum + (f.size || 0), 0),
    [fileItems]
  );

  if (!token)
    return (
      <div className="mp-state">
        <div className="mp-state-icon">
          <Icon path={icons.shield} size={30} />
        </div>
        <h2 style={{ margin: 0, color: '#0F2B48', fontFamily: 'Georgia, serif', fontSize: 22 }}>
          Please Log In
        </h2>
        <p style={{ fontSize: 13 }}>You need to log in to view your profile.</p>
      </div>
    );

  if (loading)
    return (
      <div className="mp-state">
        <div className="mp-spinner" />
        <p>Loading your profile…</p>
      </div>
    );

  return (
    <>
      <style>{`
        .mp-root {
          --gold: #C99A32;
          --gold-2: #B88A28;
          --gold-soft: #FCF5E7;
          --navy: #0F2B48;
          --navy-2: #163E64;
          --ink: #1F2A37;
          --muted: #6B7280;
          --line: #E5E7EB;
          --bg: #F6F7FB;
          font-family: "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
          color: var(--ink);
          max-width: 1080px;
          margin: 0 auto;
          padding: 24px 18px 60px;
          position: relative;
        }
        .mp-root * { box-sizing: border-box; }

        /* ==================== STATE (loading / empty) ==================== */
        .mp-state {
          display: flex; flex-direction: column; align-items: center; justify-content: center;
          gap: 14px; padding: 80px 20px; color: var(--muted);
          font-size: 13px;
        }
        .mp-state-icon {
          width: 68px; height: 68px; border-radius: 50%;
          background: var(--gold-soft); color: var(--gold);
          display: flex; align-items: center; justify-content: center;
        }
        .mp-spinner {
          width: 36px; height: 36px; border-radius: 50%;
          border: 3px solid var(--line); border-top-color: var(--gold);
          animation: mp-spin .8s linear infinite;
        }
        @keyframes mp-spin { to { transform: rotate(360deg); } }

        /* ==================== HERO CARD ==================== */
        .mp-hero {
          position: relative;
          border-radius: 20px;
          padding: 36px 34px 32px;
          color: #fff;
          overflow: hidden;
          background: linear-gradient(135deg, #0A2542 0%, #0F2B48 40%, #163E64 100%);
          box-shadow:
            0 20px 50px rgba(15, 43, 72, .28),
            inset 0 1px 0 rgba(255, 255, 255, .06);
          isolation: isolate;
        }
        /* Aurora layer */
        .mp-hero::before {
          content: "";
          position: absolute; inset: -50% -20% auto auto;
          width: 560px; height: 560px; border-radius: 50%;
          background: radial-gradient(circle, rgba(201,154,50,.35), transparent 60%);
          pointer-events: none;
          animation: mp-hero-aurora 12s ease-in-out infinite;
          z-index: -1;
        }
        .mp-hero::after {
          content: "";
          position: absolute; left: -60px; bottom: -100px;
          width: 400px; height: 400px; border-radius: 50%;
          background: radial-gradient(circle, rgba(11,88,150,.4), transparent 65%);
          pointer-events: none;
          animation: mp-hero-aurora 15s ease-in-out infinite reverse;
          z-index: -1;
        }
        @keyframes mp-hero-aurora {
          0%, 100% { transform: translate(0, 0) scale(1); opacity: .9; }
          50%      { transform: translate(-30px, 20px) scale(1.1); opacity: 1; }
        }
        /* Hero grain */
        .mp-hero-grain {
          position: absolute; inset: 0;
          background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/></filter><rect width='100%' height='100%' filter='url(%23n)' opacity='0.5'/></svg>");
          opacity: .04;
          pointer-events: none;
          z-index: -1;
        }
        /* Hero sparkles */
        .mp-hero-sparkle {
          position: absolute;
          width: 4px; height: 4px; border-radius: 50%;
          background: #F2D48A;
          box-shadow: 0 0 10px 2px rgba(242, 212, 138, .9);
          animation: mp-sparkle 4s ease-in-out infinite;
          pointer-events: none;
        }
        .mp-hero-sparkle.s1 { top: 15%; left: 20%; animation-delay: 0s; }
        .mp-hero-sparkle.s2 { top: 70%; left: 75%; animation-delay: 1s; }
        .mp-hero-sparkle.s3 { top: 35%; right: 12%; animation-delay: 2s; }
        .mp-hero-sparkle.s4 { bottom: 18%; left: 45%; animation-delay: 3s; }
        @keyframes mp-sparkle {
          0%, 100% { opacity: 0; transform: scale(.4); }
          50%      { opacity: 1; transform: scale(1.2); }
        }

        .mp-hero-inner {
          position: relative; z-index: 1;
          display: flex; align-items: center; gap: 30px; flex-wrap: wrap;
        }

        /* ==================== AVATAR ==================== */
        .mp-avatar-wrap {
          position: relative;
          width: 128px; height: 128px; flex: 0 0 128px;
        }
        .mp-avatar-ring {
          position: absolute; inset: -8px; border-radius: 50%;
          background: conic-gradient(from 180deg, var(--gold), #F2D48A, transparent 55%, var(--gold));
          animation: mp-ring 8s linear infinite;
          filter: blur(0.5px);
        }
        .mp-avatar-ring-2 {
          position: absolute; inset: -16px; border-radius: 50%;
          border: 1px dashed rgba(242, 212, 138, .45);
          animation: mp-ring 20s linear infinite reverse;
        }
        @keyframes mp-ring { to { transform: rotate(360deg); } }
        .mp-avatar {
          position: relative;
          width: 100%; height: 100%; border-radius: 50%;
          overflow: hidden;
          background: linear-gradient(135deg, #0A2542, #163E64);
          border: 4px solid #0F2B48;
          display: flex; align-items: center; justify-content: center;
          font-size: 42px; font-weight: 700; color: var(--gold);
          letter-spacing: 2px;
          box-shadow: inset 0 0 30px rgba(0,0,0,.35), 0 12px 30px rgba(0,0,0,.3);
          font-family: Georgia, serif;
        }
        .mp-avatar img { width: 100%; height: 100%; object-fit: cover; }
        .mp-avatar-edit {
          position: absolute; right: 2px; bottom: 2px;
          width: 40px; height: 40px; border-radius: 50%;
          background: linear-gradient(135deg, var(--gold), var(--gold-2));
          color: #fff;
          border: 3px solid #0F2B48;
          display: flex; align-items: center; justify-content: center;
          cursor: pointer;
          transition: transform .25s cubic-bezier(.22,.61,.36,1), box-shadow .25s ease;
          box-shadow: 0 4px 14px rgba(201,154,50,.45);
        }
        .mp-avatar-edit:hover {
          transform: scale(1.12) rotate(8deg);
          box-shadow: 0 8px 22px rgba(201,154,50,.7);
        }

        /* ==================== HERO TEXT ==================== */
        .mp-hero-meta { flex: 1; min-width: 240px; }
        .mp-hero-greeting {
          font-size: 11px; font-weight: 700;
          letter-spacing: 2px; text-transform: uppercase;
          color: #F2D48A; opacity: .85;
          margin-bottom: 8px;
        }
        .mp-hero-name {
          margin: 0 0 10px;
          font-family: Georgia, "Times New Roman", serif;
          font-size: 30px; font-weight: 700;
          letter-spacing: -.3px;
          text-shadow: 0 4px 16px rgba(0,0,0,.25);
          line-height: 1.15;
        }
        .mp-hero-role {
          display: inline-flex; align-items: center; gap: 8px;
          padding: 6px 14px; border-radius: 999px;
          background: rgba(201,154,50,.22);
          border: 1px solid rgba(201,154,50,.5);
          color: #F2D48A;
          font-size: 11.5px; font-weight: 700;
          letter-spacing: .5px; text-transform: uppercase;
          backdrop-filter: blur(8px);
          box-shadow: inset 0 1px 0 rgba(255,255,255,.1);
        }
        .mp-hero-sub {
          margin: 14px 0 0;
          color: rgba(255,255,255,.78);
          font-size: 13px;
          display: flex; align-items: center; gap: 8px; flex-wrap: wrap;
        }
        .mp-hero-sub strong { color: #fff; font-weight: 700; }
        .mp-hero-sub-sep {
          width: 4px; height: 4px; border-radius: 50%;
          background: rgba(255,255,255,.35);
        }

        /* ==================== HERO ACTIONS ==================== */
        .mp-hero-actions {
          display: flex; gap: 10px; align-items: center; flex-wrap: wrap;
        }
        .mp-btn {
          display: inline-flex; align-items: center; gap: 8px;
          padding: 11px 20px; border-radius: 11px; border: none;
          font-size: 13px; font-weight: 700; cursor: pointer;
          transition: transform .22s cubic-bezier(.22,.61,.36,1), box-shadow .22s ease, background .22s ease;
          font-family: inherit;
          position: relative;
          overflow: hidden;
        }
        .mp-btn::before {
          content: "";
          position: absolute; inset: 0;
          background: linear-gradient(115deg, transparent 0%, rgba(255,255,255,.28) 50%, transparent 100%);
          transform: translateX(-100%);
          transition: transform .7s ease;
          pointer-events: none;
        }
        .mp-btn:hover:not(:disabled)::before { transform: translateX(100%); }
        .mp-btn:disabled { opacity: .6; cursor: not-allowed; }

        .mp-btn-primary {
          background: linear-gradient(135deg, var(--gold), var(--gold-2));
          color: #fff;
          box-shadow: 0 8px 22px rgba(201,154,50,.42);
        }
        .mp-btn-primary:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 14px 30px rgba(201,154,50,.55);
        }
        .mp-btn-ghost {
          background: rgba(255,255,255,.12);
          color: #fff;
          border: 1.5px solid rgba(255,255,255,.28);
          backdrop-filter: blur(8px);
        }
        .mp-btn-ghost:hover:not(:disabled) {
          background: rgba(255,255,255,.2);
          border-color: rgba(255,255,255,.4);
          transform: translateY(-2px);
        }
        .mp-btn-soft {
          background: var(--gold-soft); color: #8A6A1E;
          border: 1px solid #F0E1BF;
          box-shadow: 0 4px 12px rgba(201,154,50,.1);
        }
        .mp-btn-soft:hover:not(:disabled) {
          background: #F7EBCF;
          transform: translateY(-1px);
          box-shadow: 0 8px 20px rgba(201,154,50,.22);
        }

        /* ==================== STATS STRIP ==================== */
        .mp-stats {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 14px;
          margin-top: 20px;
        }
        @media (max-width: 720px) {
          .mp-stats { grid-template-columns: repeat(2, 1fr); }
        }
        .mp-stat {
          position: relative;
          padding: 18px 18px 16px;
          background: #fff;
          border: 1px solid var(--line);
          border-radius: 14px;
          box-shadow: 0 3px 12px rgba(20,43,62,.04);
          transition: transform .22s ease, box-shadow .22s ease, border-color .22s ease;
          overflow: hidden;
        }
        .mp-stat::before {
          content: "";
          position: absolute; top: 0; left: 0; right: 0;
          height: 3px;
          background: var(--accent, var(--gold));
          border-radius: 3px 3px 0 0;
        }
        .mp-stat:hover {
          transform: translateY(-3px);
          border-color: rgba(201, 154, 50, .4);
          box-shadow: 0 12px 26px rgba(20,43,62,.09);
        }
        .mp-stat-icon {
          width: 38px; height: 38px; border-radius: 10px;
          background: var(--accent-bg, var(--gold-soft));
          color: var(--accent, var(--gold));
          display: flex; align-items: center; justify-content: center;
          margin-bottom: 12px;
        }
        .mp-stat-label {
          font-size: 10.5px; font-weight: 700;
          letter-spacing: .8px; text-transform: uppercase;
          color: var(--muted);
        }
        .mp-stat-value {
          margin-top: 5px;
          color: var(--navy);
          font-family: Georgia, serif;
          font-size: 20px; font-weight: 700;
          line-height: 1.1;
        }
        .mp-stat-hint {
          margin-top: 4px;
          font-size: 11px; color: #9CA3AF;
        }

        /* ==================== CARDS ==================== */
        .mp-card {
          position: relative;
          background: #fff;
          border: 1px solid var(--line);
          border-radius: 16px;
          padding: 26px 26px 24px;
          margin-top: 20px;
          box-shadow: 0 4px 18px rgba(15,43,72,.05);
          animation: mp-fadein .55s ease both;
          overflow: hidden;
        }
        .mp-card::before {
          content: "";
          position: absolute; top: 0; left: 0; right: 0;
          height: 3px;
          background: linear-gradient(90deg, var(--navy), var(--gold), var(--navy));
          background-size: 200% 100%;
          opacity: 0;
          transition: opacity .3s ease;
          animation: mp-card-top 6s linear infinite;
        }
        .mp-card:hover::before { opacity: 1; }
        @keyframes mp-card-top {
          to { background-position: 200% 0; }
        }
        @keyframes mp-fadein {
          from { opacity: 0; transform: translateY(12px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .mp-card-head {
          display: flex; align-items: center; justify-content: space-between;
          gap: 14px; margin-bottom: 22px; flex-wrap: wrap;
          padding-bottom: 16px;
          border-bottom: 1px solid #F1F3F6;
        }
        .mp-card-title {
          display: flex; align-items: center; gap: 12px;
          margin: 0; font-size: 16px; font-weight: 700; color: var(--navy);
          font-family: Georgia, "Times New Roman", serif;
        }
        .mp-card-title .mp-icon-badge {
          width: 38px; height: 38px; border-radius: 11px;
          background: linear-gradient(135deg, var(--gold-soft), #F7EBCF);
          color: var(--gold);
          display: flex; align-items: center; justify-content: center;
          box-shadow: 0 4px 12px rgba(201,154,50,.2);
        }
        .mp-card-title-sub {
          font-family: "Segoe UI", sans-serif;
          font-size: 11.5px; font-weight: 500;
          color: var(--muted);
          margin-top: 2px;
          letter-spacing: 0;
        }

        /* ==================== FORM GRID ==================== */
        .mp-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
          gap: 16px 20px;
        }
        .mp-field { display: flex; flex-direction: column; gap: 7px; position: relative; }
        .mp-field-full { grid-column: 1 / -1; }
        .mp-label {
          display: flex; align-items: center; gap: 6px;
          font-size: 10.5px; font-weight: 700;
          color: var(--muted);
          text-transform: uppercase; letter-spacing: .8px;
        }
        .mp-label-icon {
          display: inline-flex; color: var(--gold);
        }
        .mp-input, .mp-select, .mp-textarea {
          width: 100%; padding: 12px 14px;
          border: 1.5px solid var(--line); border-radius: 11px;
          background: #fff; color: var(--ink); font-size: 13.5px;
          transition: all .2s ease;
          font-family: inherit;
        }
        .mp-textarea { resize: vertical; min-height: 96px; line-height: 1.55; }
        .mp-input:hover:not(:disabled), .mp-select:hover:not(:disabled), .mp-textarea:hover:not(:disabled) {
          border-color: #C4C4C4;
        }
        .mp-input:focus, .mp-select:focus, .mp-textarea:focus {
          outline: none; border-color: var(--gold);
          box-shadow: 0 0 0 4px rgba(201,154,50,.14), 0 0 18px rgba(201,154,50,.1);
          background: #FFFDF7;
        }
        .mp-input:disabled, .mp-select:disabled, .mp-textarea:disabled {
          background: #FAFBFC; color: #6B7280;
          border-color: #EEF0F3; cursor: not-allowed;
        }

        /* ==================== BREADCRUMB ==================== */
        .mp-breadcrumb {
          display: flex; align-items: center; gap: 6px; flex-wrap: wrap;
          font-size: 12.5px; color: var(--muted);
          margin-bottom: 16px;
          padding: 10px 14px;
          background: #FAFBFC;
          border: 1px solid var(--line);
          border-radius: 11px;
        }
        .mp-crumb-pill {
          display: inline-flex; align-items: center; gap: 6px;
          padding: 5px 11px; border-radius: 999px;
          background: transparent; color: #4B5563;
          font-weight: 600;
          transition: all .18s ease;
        }
        .mp-crumb-pill.home {
          background: var(--gold-soft);
          color: #8A6A1E;
          box-shadow: 0 0 0 1px #F0E1BF;
        }
        .mp-crumb-arrow { color: #C7CBD1; display: inline-flex; }

        /* ==================== FILE TOOLBAR ==================== */
        .mp-toolbar {
          display: grid;
          grid-template-columns: 1fr 1fr auto;
          gap: 14px;
          padding: 16px;
          background: linear-gradient(180deg, #FAFBFC, #FFF);
          border: 1px dashed #D6DBE1;
          border-radius: 13px;
          margin-bottom: 18px;
          align-items: end;
        }
        @media (max-width: 720px) {
          .mp-toolbar { grid-template-columns: 1fr; }
        }
        .mp-toolbar-group { display: flex; gap: 8px; align-items: end; }
        .mp-toolbar-group .mp-field { flex: 1; }

        .mp-dropzone {
          border: 2px dashed #D6DBE1;
          border-radius: 11px;
          padding: 13px 15px;
          background: #fff;
          display: flex; align-items: center; gap: 11px;
          font-size: 12.5px; color: var(--muted);
          cursor: pointer;
          transition: all .2s ease;
          position: relative;
        }
        .mp-dropzone::before {
          content: "";
          position: absolute;
          inset: 0; border-radius: 11px;
          background: radial-gradient(circle at var(--dx, 50%) var(--dy, 50%), rgba(201,154,50,.15), transparent 60%);
          opacity: 0;
          transition: opacity .2s ease;
          pointer-events: none;
        }
        .mp-dropzone:hover, .mp-dropzone.dragging {
          border-color: var(--gold);
          background: var(--gold-soft);
          color: #8A6A1E;
          transform: translateY(-1px);
          box-shadow: 0 6px 16px rgba(201,154,50,.18);
        }
        .mp-dropzone:hover::before, .mp-dropzone.dragging::before { opacity: 1; }
        .mp-dropzone input[type="file"] { display: none; }
        .mp-file-name {
          font-weight: 600; color: var(--navy);
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
          max-width: 260px;
        }

        /* ==================== FILE TABLE ==================== */
        .mp-table-wrap {
          border: 1px solid var(--line); border-radius: 13px;
          overflow: hidden; background: #fff;
        }
        .mp-table { width: 100%; border-collapse: collapse; font-size: 13px; }
        .mp-table thead th {
          text-align: left; padding: 13px 18px;
          background: linear-gradient(180deg, #F9FAFB, #F5F6F8);
          color: var(--muted);
          font-size: 10.5px; text-transform: uppercase; letter-spacing: .8px;
          font-weight: 700;
          border-bottom: 1px solid var(--line);
        }
        .mp-table tbody tr {
          transition: background .18s ease;
          position: relative;
        }
        .mp-table tbody tr:hover { background: #FBFCFE; }
        .mp-table tbody tr:hover td:first-child::before {
          content: "";
          position: absolute;
          left: 0; top: 0; bottom: 0;
          width: 3px;
          background: linear-gradient(180deg, var(--gold), #F2D48A, var(--gold));
          border-radius: 0 3px 3px 0;
        }
        .mp-table td {
          padding: 14px 18px; border-bottom: 1px solid #F1F3F6;
          vertical-align: middle;
          position: relative;
        }
        .mp-table tbody tr:last-child td { border-bottom: none; }

        .mp-item-name {
          display: inline-flex; align-items: center; gap: 12px;
          font-weight: 600; color: var(--ink);
        }
        .mp-item-icon {
          width: 36px; height: 36px; border-radius: 10px;
          display: flex; align-items: center; justify-content: center;
          flex: 0 0 36px;
          transition: transform .22s ease;
        }
        .mp-table tr:hover .mp-item-icon {
          transform: scale(1.08) rotate(-3deg);
        }
        .mp-item-icon.folder {
          background: linear-gradient(135deg, var(--gold-soft), #F7EBCF);
          color: var(--gold);
          box-shadow: 0 3px 10px rgba(201,154,50,.18);
        }
        .mp-item-icon.file {
          background: linear-gradient(135deg, #EAF2FB, #DBEAFE);
          color: #2C6FB5;
          box-shadow: 0 3px 10px rgba(44,111,181,.14);
        }
        .mp-item-icon.image {
          background: linear-gradient(135deg, #DCFCE7, #BBF7D0);
          color: #16A34A;
        }
        .mp-item-icon.pdf {
          background: linear-gradient(135deg, #FEE2E2, #FECACA);
          color: #DC2626;
        }
        .mp-folder-link {
          color: var(--navy); cursor: pointer;
          text-decoration: none; font-weight: 700;
          transition: color .15s ease;
          position: relative;
        }
        .mp-folder-link::after {
          content: "";
          position: absolute;
          left: 0; right: 0; bottom: -2px;
          height: 1.5px;
          background: var(--gold);
          transform: scaleX(0);
          transform-origin: right;
          transition: transform .25s ease;
        }
        .mp-folder-link:hover {
          color: var(--gold);
        }
        .mp-folder-link:hover::after {
          transform: scaleX(1);
          transform-origin: left;
        }

        .mp-badge {
          display: inline-block; padding: 4px 10px; border-radius: 999px;
          font-size: 10.5px; font-weight: 700;
          letter-spacing: .3px; text-transform: uppercase;
        }
        .mp-badge.folder {
          background: var(--gold-soft); color: #8A6A1E;
          border: 1px solid #F0E1BF;
        }
        .mp-badge.file {
          background: #EAF2FB; color: #2C6FB5;
          border: 1px solid #BFD9F3;
        }

        .mp-actions { display: inline-flex; gap: 6px; align-items: center; }
        .mp-icon-btn {
          width: 34px; height: 34px; border-radius: 9px;
          border: 1px solid var(--line); background: #fff;
          display: inline-flex; align-items: center; justify-content: center;
          cursor: pointer; color: var(--muted);
          transition: all .18s cubic-bezier(.22,.61,.36,1);
          text-decoration: none;
        }
        .mp-icon-btn:hover { transform: translateY(-2px); }
        .mp-icon-btn.view:hover  {
          background: #EAF2FB; color: #2C6FB5; border-color: #BFD9F3;
          box-shadow: 0 6px 14px rgba(44,111,181,.2);
        }
        .mp-icon-btn.down:hover  {
          background: #E8F6EC; color: #1F8A4C; border-color: #B6E0C2;
          box-shadow: 0 6px 14px rgba(31,138,76,.2);
        }
        .mp-icon-btn.del:hover   {
          background: #FEE2E2; color: #B91C1C; border-color: #F8B8B8;
          box-shadow: 0 6px 14px rgba(185,28,28,.2);
        }

        /* ==================== EMPTY ==================== */
        .mp-empty {
          padding: 54px 20px; text-align: center; color: var(--muted);
          display: flex; flex-direction: column; align-items: center; gap: 10px;
        }
        .mp-empty-icon {
          width: 64px; height: 64px; border-radius: 50%;
          background: linear-gradient(135deg, var(--gold-soft), #F7EBCF);
          color: var(--gold);
          display: flex; align-items: center; justify-content: center;
          box-shadow: 0 8px 20px rgba(201,154,50,.22);
          animation: mp-empty-bounce 3s ease-in-out infinite;
        }
        @keyframes mp-empty-bounce {
          0%, 100% { transform: translateY(0); }
          50%      { transform: translateY(-5px); }
        }

        /* ==================== TOAST ==================== */
        .mp-toast {
          position: fixed; bottom: 26px; right: 26px; z-index: 9999;
          display: flex; align-items: center; gap: 10px;
          padding: 13px 20px; border-radius: 12px;
          font-size: 13px; font-weight: 600; color: #fff;
          box-shadow: 0 14px 34px rgba(0,0,0,.24);
          animation: mp-toastin .35s cubic-bezier(.22,.61,.36,1) both;
          border: 1px solid rgba(255,255,255,.15);
        }
        .mp-toast.success {
          background: linear-gradient(135deg, #16A34A, #15803D);
        }
        .mp-toast.error {
          background: linear-gradient(135deg, #DC2626, #B91C1C);
        }
        @keyframes mp-toastin {
          from { opacity: 0; transform: translateY(14px) scale(.96); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }

        /* ==================== RESPONSIVE ==================== */
        @media (max-width: 720px) {
          .mp-hero { padding: 26px 22px 24px; border-radius: 16px; }
          .mp-hero-inner { flex-direction: column; text-align: center; gap: 20px; }
          .mp-hero-meta { min-width: 0; }
          .mp-hero-sub { justify-content: center; }
          .mp-hero-actions { width: 100%; justify-content: center; }
          .mp-avatar-wrap { width: 108px; height: 108px; flex: 0 0 108px; }
          .mp-avatar { font-size: 34px; }
          .mp-hero-name { font-size: 24px; }
          .mp-card { padding: 20px 18px 18px; border-radius: 14px; }
        }

        /* ==================== REDUCED MOTION ==================== */
        @media (prefers-reduced-motion: reduce) {
          .mp-avatar-ring,
          .mp-avatar-ring-2,
          .mp-spinner,
          .mp-card,
          .mp-card::before,
          .mp-toast,
          .mp-hero::before,
          .mp-hero::after,
          .mp-hero-sparkle,
          .mp-empty-icon {
            animation: none !important;
          }
          .mp-btn, .mp-btn::before, .mp-icon-btn, .mp-stat,
          .mp-dropzone, .mp-item-icon {
            transition: none;
          }
          .mp-btn:hover, .mp-icon-btn:hover, .mp-stat:hover,
          .mp-avatar-edit:hover, .mp-dropzone:hover { transform: none; }
        }
      `}</style>

      <div className="mp-root">
        {/* ============ HERO CARD ============ */}
        <div className="mp-hero">
          <div className="mp-hero-grain" aria-hidden="true" />
          <span className="mp-hero-sparkle s1" aria-hidden="true" />
          <span className="mp-hero-sparkle s2" aria-hidden="true" />
          <span className="mp-hero-sparkle s3" aria-hidden="true" />
          <span className="mp-hero-sparkle s4" aria-hidden="true" />

          <div className="mp-hero-inner">
            <div className="mp-avatar-wrap">
              <div className="mp-avatar-ring" />
              <div className="mp-avatar-ring-2" />
              <div className="mp-avatar">
                {previewImage ? (
                  <img src={previewImage} alt="Profile" />
                ) : (
                  <span>{initials}</span>
                )}
              </div>
              {editing && (
                <>
                  <div
                    className="mp-avatar-edit"
                    onClick={() => avatarInputRef.current?.click()}
                    title="Change profile picture"
                  >
                    <Icon path={icons.camera} size={16} />
                  </div>
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleImageChange}
                    style={{ display: 'none' }}
                  />
                </>
              )}
            </div>

            <div className="mp-hero-meta">
              <div className="mp-hero-greeting">Welcome Back</div>
              <h1 className="mp-hero-name">
                {profile?.first_name || profile?.last_name
                  ? `${profile.first_name || ''} ${profile.last_name || ''}`.trim()
                  : 'Your Name'}
              </h1>
              <span className="mp-hero-role">
                <Icon path={icons.user} size={12} />
                {profile?.role ? profile.role.replaceAll('_', ' ') : 'Employee'}
              </span>
              <p className="mp-hero-sub">
                {profile?.department_name ? (
                  <>
                    <span><strong>Department:</strong> {profile.department_name}</span>
                    {profile?.email && (
                      <>
                        <span className="mp-hero-sub-sep" />
                        <span><Icon path={icons.mail} size={12} style={{ verticalAlign: -2 }} /> {profile.email}</span>
                      </>
                    )}
                  </>
                ) : (
                  'Manage your personal information and documents'
                )}
              </p>
            </div>

            <div className="mp-hero-actions">
              {!editing ? (
                <button
                  className="mp-btn mp-btn-primary"
                  onClick={() => setEditing(true)}
                >
                  <Icon path={icons.edit} size={16} />
                  Edit Profile
                </button>
              ) : (
                <>
                  <button
                    className="mp-btn mp-btn-ghost"
                    onClick={handleCancel}
                    disabled={saving}
                  >
                    <Icon path={icons.close} size={16} />
                    Cancel
                  </button>
                  <button
                    className="mp-btn mp-btn-primary"
                    onClick={handleSave}
                    disabled={saving}
                  >
                    <Icon path={icons.save} size={16} />
                    {saving ? 'Saving…' : 'Save Changes'}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* ============ STATS STRIP ============ */}
        <div className="mp-stats">
          <div className="mp-stat" style={{ '--accent': '#C99A32', '--accent-bg': '#FCF5E7' }}>
            <div className="mp-stat-icon">
              <Icon path={icons.folder} size={18} />
            </div>
            <div className="mp-stat-label">Folders</div>
            <div className="mp-stat-value">{folders.length}</div>
            <div className="mp-stat-hint">In this location</div>
          </div>
          <div className="mp-stat" style={{ '--accent': '#2C6FB5', '--accent-bg': '#EAF2FB' }}>
            <div className="mp-stat-icon">
              <Icon path={icons.file} size={18} />
            </div>
            <div className="mp-stat-label">Files</div>
            <div className="mp-stat-value">{fileItems.length}</div>
            <div className="mp-stat-hint">Stored documents</div>
          </div>
          <div className="mp-stat" style={{ '--accent': '#16A34A', '--accent-bg': '#DCFCE7' }}>
            <div className="mp-stat-icon">
              <Icon path={icons.download} size={18} />
            </div>
            <div className="mp-stat-label">Total Size</div>
            <div className="mp-stat-value" style={{ fontSize: 16 }}>
              {formatSize(totalSize)}
            </div>
            <div className="mp-stat-hint">All files combined</div>
          </div>
          <div className="mp-stat" style={{ '--accent': '#8B5CF6', '--accent-bg': '#EDE9FE' }}>
            <div className="mp-stat-icon">
              <Icon path={icons.trending} size={18} />
            </div>
            <div className="mp-stat-label">Employment</div>
            <div className="mp-stat-value" style={{ fontSize: 14 }}>
              {profile?.employment_status || 'PROBATION'}
            </div>
            <div className="mp-stat-hint">{profile?.year_of_joining || 'Current role'}</div>
          </div>
        </div>

        {/* ============ PERSONAL INFORMATION ============ */}
        <div className="mp-card">
          <div className="mp-card-head">
            <h2 className="mp-card-title">
              <span className="mp-icon-badge"><Icon path={icons.user} size={18} /></span>
              <div>
                Personal Information
                <div className="mp-card-title-sub">Your basic details and contact</div>
              </div>
            </h2>
          </div>

          <div className="mp-grid">
            <div className="mp-field">
              <label className="mp-label">
                <span className="mp-label-icon"><Icon path={icons.user} size={11} /></span>
                First Name
              </label>
              <input
                className="mp-input"
                type="text"
                value={formData.first_name || ''}
                onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                disabled={!editing}
              />
            </div>
            <div className="mp-field">
              <label className="mp-label">
                <span className="mp-label-icon"><Icon path={icons.user} size={11} /></span>
                Last Name
              </label>
              <input
                className="mp-input"
                type="text"
                value={formData.last_name || ''}
                onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                disabled={!editing}
              />
            </div>
            <div className="mp-field">
              <label className="mp-label">
                <span className="mp-label-icon"><Icon path={icons.user} size={11} /></span>
                Gender
              </label>
              <select
                className="mp-select"
                value={formData.gender || ''}
                onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                disabled={!editing}
              >
                <option value="">Select Gender</option>
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
            <div className="mp-field">
              <label className="mp-label">
                <span className="mp-label-icon"><Icon path={icons.calendar} size={11} /></span>
                Date of Birth
              </label>
              <input
                className="mp-input"
                type="date"
                value={formData.date_of_birth || ''}
                onChange={(e) => setFormData({ ...formData, date_of_birth: e.target.value })}
                disabled={!editing}
              />
            </div>
            <div className="mp-field">
              <label className="mp-label">
                <span className="mp-label-icon"><Icon path={icons.mail} size={11} /></span>
                Email
              </label>
              <input
                className="mp-input"
                type="email"
                value={formData.email || ''}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                disabled={!editing}
              />
            </div>
            <div className="mp-field">
              <label className="mp-label">
                <span className="mp-label-icon"><Icon path={icons.phone} size={11} /></span>
                Phone
              </label>
              <input
                className="mp-input"
                type="text"
                value={formData.phone || ''}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                disabled={!editing}
              />
            </div>
            <div className="mp-field">
              <label className="mp-label">
                <span className="mp-label-icon"><Icon path={icons.user} size={11} /></span>
                Marital Status
              </label>
              <select
                className="mp-select"
                value={formData.marital_status || ''}
                onChange={(e) => setFormData({ ...formData, marital_status: e.target.value })}
                disabled={!editing}
              >
                <option value="">Select Status</option>
                <option value="SINGLE">Single</option>
                <option value="MARRIED">Married</option>
                <option value="DIVORCED">Divorced</option>
                <option value="WIDOWED">Widowed</option>
              </select>
            </div>
            <div className="mp-field">
              <label className="mp-label">
                <span className="mp-label-icon"><Icon path={icons.briefcase} size={11} /></span>
                Qualification
              </label>
              <select
                className="mp-select"
                value={formData.qualification || ''}
                onChange={(e) => setFormData({ ...formData, qualification: e.target.value })}
                disabled={!editing}
              >
                <option value="">Select Qualification</option>
                <option value="Master">Master</option>
                <option value="Bachelor">Bachelor</option>
                <option value="Diploma">Diploma</option>
                <option value="Certificate">Certificate</option>
                <option value="12 Pass Out">12 Pass Out</option>
                <option value="10 Pass Out">10 Pass Out</option>
              </select>
            </div>
            <div className="mp-field mp-field-full">
              <label className="mp-label">
                <span className="mp-label-icon"><Icon path={icons.mapPin} size={11} /></span>
                Present Address
              </label>
              <input
                className="mp-input"
                type="text"
                value={formData.present_address || ''}
                onChange={(e) => setFormData({ ...formData, present_address: e.target.value })}
                disabled={!editing}
              />
            </div>
            <div className="mp-field mp-field-full">
              <label className="mp-label">
                <span className="mp-label-icon"><Icon path={icons.mapPin} size={11} /></span>
                Permanent Address
              </label>
              <input
                className="mp-input"
                type="text"
                value={formData.permanent_address || ''}
                onChange={(e) => setFormData({ ...formData, permanent_address: e.target.value })}
                disabled={!editing}
              />
            </div>
          </div>
        </div>

        {/* ============ EMPLOYMENT ============ */}
        <div className="mp-card">
          <div className="mp-card-head">
            <h2 className="mp-card-title">
              <span className="mp-icon-badge"><Icon path={icons.shield} size={18} /></span>
              <div>
                Employment Details
                <div className="mp-card-title-sub">Role, department and experience</div>
              </div>
            </h2>
          </div>

          <div className="mp-grid">
            <div className="mp-field">
              <label className="mp-label">
                <span className="mp-label-icon"><Icon path={icons.briefcase} size={11} /></span>
                Role
              </label>
              <input className="mp-input" type="text" value={profile?.role || ''} disabled />
            </div>
            <div className="mp-field">
              <label className="mp-label">
                <span className="mp-label-icon"><Icon path={icons.shield} size={11} /></span>
                Department
              </label>
              <input className="mp-input" type="text" value={profile?.department_name || ''} disabled />
            </div>
            <div className="mp-field">
              <label className="mp-label">
                <span className="mp-label-icon"><Icon path={icons.trending} size={11} /></span>
                Employment Status
              </label>
              <select
                className="mp-select"
                value={formData.employment_status || 'PROBATION'}
                onChange={(e) => setFormData({ ...formData, employment_status: e.target.value })}
                disabled={!editing}
              >
                <option value="PROBATION">Probation</option>
                <option value="INTERNSHIP">Internship</option>
                <option value="REGULAR">Regular</option>
              </select>
            </div>
            
            {/* FIXED: Year of Joining Input Type changed to Number */}
            <div className="mp-field">
              <label className="mp-label">
                <span className="mp-label-icon"><Icon path={icons.calendar} size={11} /></span>
                Year of Joining
              </label>
              <input
                className="mp-input"
                type="date"
                min="1950"
                max="2100"
                placeholder="e.g. 2023"
                value={formData.year_of_joining || ''}
                onChange={(e) => setFormData({ ...formData, year_of_joining: e.target.value })}
                disabled={!editing}
              />
            </div>

            <div className="mp-field">
              <label className="mp-label">
                <span className="mp-label-icon"><Icon path={icons.trending} size={11} /></span>
                Experience (Years)
              </label>
              <input
                className="mp-input"
                type="number"
                step="0.1"
                value={formData.current_experience_years || ''}
                onChange={(e) =>
                  setFormData({ ...formData, current_experience_years: e.target.value })
                }
                disabled={!editing}
              />
            </div>
            <div className="mp-field mp-field-full">
              <label className="mp-label">
                <span className="mp-label-icon"><Icon path={icons.file} size={11} /></span>
                Past Job Experience
              </label>
              <textarea
                className="mp-textarea"
                value={formData.past_experience || ''}
                onChange={(e) => setFormData({ ...formData, past_experience: e.target.value })}
                disabled={!editing}
                placeholder="Describe your previous roles and responsibilities…"
              />
            </div>
          </div>
        </div>

        {/* ============ FILE MANAGER ============ */}
        <div className="mp-card">
          <div className="mp-card-head">
            <h2 className="mp-card-title">
              <span className="mp-icon-badge"><Icon path={icons.folder} size={18} /></span>
              <div>
                My Documents & Files
                <div className="mp-card-title-sub">
                  {folders.length} folder{folders.length !== 1 ? 's' : ''} · {fileItems.length} file{fileItems.length !== 1 ? 's' : ''}
                </div>
              </div>
            </h2>
            {currentPath && (
              <button className="mp-btn mp-btn-soft" onClick={handleGoBack}>
                <Icon path={icons.back} size={15} />
                Back
              </button>
            )}
          </div>

          {/* Breadcrumb */}
          <div className="mp-breadcrumb">
            <span className={`mp-crumb-pill ${!currentPath ? 'home' : ''}`}>
              <Icon path={icons.home} size={12} />
              Root
            </span>
            {breadcrumb.map((seg, i) => (
              <React.Fragment key={i}>
                <span className="mp-crumb-arrow">
                  <Icon path={icons.back} size={12} style={{ transform: 'rotate(180deg)' }} />
                </span>
                <span className="mp-crumb-pill">{seg}</span>
              </React.Fragment>
            ))}
          </div>

          {/* Toolbar */}
          <div className="mp-toolbar">
            <div className="mp-toolbar-group">
              <div className="mp-field">
                <label className="mp-label">New Folder</label>
                <input
                  className="mp-input"
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="e.g. Certificates"
                  onKeyDown={(e) => e.key === 'Enter' && handleCreateFolder()}
                />
              </div>
              <button className="mp-btn mp-btn-primary" onClick={handleCreateFolder}>
                <Icon path={icons.plus} size={15} />
                Create
              </button>
            </div>

            <div className="mp-toolbar-group">
              <div className="mp-field" style={{ flex: 1 }}>
                <label className="mp-label">Upload File</label>
                <div
                  className={`mp-dropzone ${dragging ? 'dragging' : ''}`}
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={handleDrop}
                >
                  <Icon path={selectedFile ? icons.check : icons.upload} size={16} />
                  <span className="mp-file-name">
                    {selectedFile ? selectedFile.name : 'Click or drop a file here'}
                  </span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    onChange={(e) => setSelectedFile(e.target.files[0])}
                  />
                </div>
              </div>
              <button
                className="mp-btn mp-btn-primary"
                onClick={handleUploadFile}
                disabled={uploading || !selectedFile}
              >
                <Icon path={icons.upload} size={15} />
                {uploading ? 'Uploading…' : 'Upload'}
              </button>
            </div>

            <div />
          </div>

          {/* Table */}
          <div className="mp-table-wrap">
            <table className="mp-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th style={{ width: '110px' }}>Type</th>
                  <th style={{ width: '110px' }}>Size</th>
                  <th style={{ width: '150px' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {files.length === 0 ? (
                  <tr>
                    <td colSpan="4">
                      <div className="mp-empty">
                        <div className="mp-empty-icon">
                          <Icon path={icons.folder} size={28} />
                        </div>
                        <div style={{ fontWeight: 700, color: '#374151', fontSize: 14 }}>
                          This folder is empty
                        </div>
                        <div style={{ fontSize: 12 }}>
                          Create a folder or upload a file to get started
                        </div>
                      </div>
                    </td>
                  </tr>
                ) : (
                  files.map((item, idx) => {
                    const iconPath = item.is_folder ? icons.folder : getFileIcon(item.name);
                    return (
                      <tr key={idx}>
                        <td>
                          <span className="mp-item-name">
                            <span className={`mp-item-icon ${item.is_folder ? 'folder' : 'file'}`}>
                              <Icon path={iconPath} size={16} />
                            </span>
                            {item.is_folder ? (
                              <span
                                className="mp-folder-link"
                                onClick={() => handleOpenFolder(item.path)}
                                title="Click to open folder"
                              >
                                {item.name}
                              </span>
                            ) : (
                              <span>{item.name}</span>
                            )}
                          </span>
                        </td>
                        <td>
                          <span className={`mp-badge ${item.is_folder ? 'folder' : 'file'}`}>
                            {item.is_folder ? 'Folder' : 'File'}
                          </span>
                        </td>
                        <td style={{ color: '#6B7280', fontSize: 12.5, fontWeight: 600 }}>
                          {item.is_folder ? '—' : formatSize(item.size)}
                        </td>
                        <td>
                          <div className="mp-actions">
                            {!item.is_folder && (
                              <>
                                <a
                                  className="mp-icon-btn view"
                                  href={`${API_BASE_URL}/media/${item.path}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="View"
                                >
                                  <Icon path={icons.eye} size={15} />
                                </a>
                                <a
                                  className="mp-icon-btn down"
                                  href={`${API_BASE_URL}/media/${item.path}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  download
                                  title="Download"
                                >
                                  <Icon path={icons.download} size={15} />
                                </a>
                              </>
                            )}
                            {/* FIXED: Called handleDelete instead of handleDeleteItem */}
                            <button
                              className="mp-icon-btn del"
                              onClick={() => handleDelete(item.path)}
                              title="Delete"
                            >
                              <Icon path={icons.trash} size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div className={`mp-toast ${toast.type}`}>
          <Icon path={toast.type === 'success' ? icons.check : icons.alert} size={16} />
          {toast.msg}
        </div>
      )}
    </>
  );
};

export default MyProfile;