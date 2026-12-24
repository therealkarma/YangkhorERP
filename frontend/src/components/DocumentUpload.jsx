import { appConfirm } from './AppDialog';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import axios from 'axios';
import { API_ORIGIN } from '../config';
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
  folderOpen: <><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" /><path d="M2 10h20" /></>,
  file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /></>,
  filePdf: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /><path d="M9 15h1a1 1 0 0 0 0-2H9v6" /><path d="M13 13h2v6h-2a2 2 0 0 1-2-2v-2a2 2 0 0 1 2-2z" /></>,
  fileImage: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /><circle cx="9" cy="14" r="1.5" /><path d="M20 18l-4-4-6 6" /></>,
  fileDoc: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /><path d="M9 13h6" /><path d="M9 17h6" /></>,
  plus: <><path d="M12 5v14" /><path d="M5 12h14" /></>,
  upload: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="M17 8l-5-5-5 5" /><path d="M12 3v12" /></>,
  download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="M7 10l5 5 5-5" /><path d="M12 15V3" /></>,
  eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  trash: <><path d="M3 6h18" /><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /></>,
  back: <><path d="M19 12H5" /><path d="M12 19l-7-7 7-7" /></>,
  home: <><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><path d="M9 22V12h6v10" /></>,
  chevronRight: <><polyline points="9 18 15 12 9 6" /></>,
  check: <><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><path d="M22 4L12 14.01l-3-3" /></>,
  x: <><circle cx="12" cy="12" r="10" /><path d="M15 9l-6 6" /><path d="M9 9l6 6" /></>,
  refresh: <><path d="M23 4v6h-6" /><path d="M1 20v-6h6" /><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10" /><path d="M1 14l4.64 4.36A9 9 0 0 0 20.49 15" /></>,
  search: <><circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" /></>,
  hardDrive: <><line x1="22" y1="12" x2="2" y2="12" /><path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" /><line x1="6" y1="16" x2="6.01" y2="16" /><line x1="10" y1="16" x2="10.01" y2="16" /></>,
  image: <><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="M21 15l-5-5L5 21" /></>,
  grid: <><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /></>,
  alert: <><circle cx="12" cy="12" r="10" /><path d="M12 8v4" /><path d="M12 16h.01" /></>,
  inbox: <><path d="M22 12h-6l-2 3h-4l-2-3H2" /><path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" /></>,
};

/* ------------------------------------------------------------------ */
/*  HELPERS                                                            */
/* ------------------------------------------------------------------ */
const getFileIcon = (name = '') => {
  const lower = name.toLowerCase();
  if (lower.match(/\.(jpg|jpeg|png|gif|bmp|webp|svg)$/)) return icons.fileImage;
  if (lower.match(/\.(pdf)$/)) return icons.filePdf;
  if (lower.match(/\.(doc|docx|txt|rtf)$/)) return icons.fileDoc;
  return icons.file;
};

const getFileType = (name = '') => {
  const ext = name.split('.').pop()?.toLowerCase();
  if (!ext) return 'FILE';
  if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg'].includes(ext)) return 'IMAGE';
  if (ext === 'pdf') return 'PDF';
  if (['doc', 'docx'].includes(ext)) return 'DOC';
  if (['xls', 'xlsx', 'csv'].includes(ext)) return 'EXCEL';
  if (['ppt', 'pptx'].includes(ext)) return 'PPT';
  if (['zip', 'rar', '7z'].includes(ext)) return 'ARCHIVE';
  return ext.toUpperCase();
};

const formatSize = (bytes) => {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};

const formatDate = (d) => {
  if (!d) return '—';
  try {
    return new Date(d).toLocaleDateString('en-GB', {
      day: '2-digit', month: 'short', year: 'numeric',
    });
  } catch {
    return d;
  }
};

/* ------------------------------------------------------------------ */
/*  MAIN COMPONENT                                                     */
/* ------------------------------------------------------------------ */
const DocumentUpload = () => {
  const [currentFolderId, setCurrentFolderId] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [newFolderName, setNewFolderName] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [breadcrumb, setBreadcrumb] = useState([{ id: null, name: 'Root' }]);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [previewName, setPreviewName] = useState('');
  const [previewType, setPreviewType] = useState('');

  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState('grid');
  const [dragging, setDragging] = useState(false);
  const [toast, setToast] = useState(null);

  const fileInputRef = useRef(null);

  useEffect(() => {
    fetchDocuments();
  }, [currentFolderId]);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3200);
  };

  const fetchDocuments = async () => {
    setLoading(true);
    try {
      const url = currentFolderId
        ? `${API_BASE_URL}/api/documents/?parent=${currentFolderId}`
        : `${API_BASE_URL}/api/documents/`;
      const response = await axios.get(url, {
        headers: { Authorization: `Bearer ${localStorage.getItem('access_token')}` },
      });
      setDocuments(Array.isArray(response.data) ? response.data : []);
    } catch (err) {
      console.error('Error fetching documents:', err);
      showToast('Failed to load documents', 'error');
    } finally {
      setLoading(false);
    }
  };

  const createFolder = async () => {
    if (!newFolderName.trim()) return showToast('Please enter a folder name', 'error');
    setCreating(true);
    try {
      await axios.post(
        `${API_BASE_URL}/api/documents/create/`,
        { name: newFolderName.trim(), type: 'FOLDER', parent: currentFolderId },
        { headers: { Authorization: `Bearer ${localStorage.getItem('access_token')}` } }
      );
      setNewFolderName('');
      fetchDocuments();
      showToast('Folder created', 'success');
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to create folder', 'error');
    } finally {
      setCreating(false);
    }
  };

  const uploadFile = async (fileToUpload = selectedFile) => {
    if (!fileToUpload) return;
    setUploading(true);
    const formData = new FormData();
    formData.append('file', fileToUpload);
    formData.append('name', fileToUpload.name);
    formData.append('type', 'FILE');
    if (currentFolderId) formData.append('parent', currentFolderId);

    try {
      await axios.post(`${API_BASE_URL}/api/documents/create/`, formData, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('access_token')}`,
          'Content-Type': 'multipart/form-data',
        },
      });
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      fetchDocuments();
      showToast('File uploaded successfully', 'success');
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to upload file', 'error');
    } finally {
      setUploading(false);
    }
  };

  const deleteDocument = async (id, name) => {
    if (!(await appConfirm({ tone: 'danger', title: 'Delete document?', message: `"${name}" will be permanently removed.`, confirmText: 'Delete' }))) return;
    try {
      await axios.delete(`${API_BASE_URL}/api/documents/${id}/delete/`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('access_token')}` },
      });
      fetchDocuments();
      showToast('Document deleted', 'success');
    } catch (err) {
      showToast('Failed to delete document', 'error');
    }
  };

  const navigateToFolder = (folderId, folderName) => {
    setCurrentFolderId(folderId);
    setBreadcrumb([...breadcrumb, { id: folderId, name: folderName }]);
    setSearch('');
  };

  const navigateUp = () => {
    if (breadcrumb.length > 1) {
      const newBreadcrumb = breadcrumb.slice(0, -1);
      setBreadcrumb(newBreadcrumb);
      setCurrentFolderId(newBreadcrumb[newBreadcrumb.length - 1].id);
    }
  };

  const navigateToCrumb = (index) => {
    const newBreadcrumb = breadcrumb.slice(0, index + 1);
    setBreadcrumb(newBreadcrumb);
    setCurrentFolderId(newBreadcrumb[newBreadcrumb.length - 1].id);
  };

  const openPreview = (doc) => {
    setPreviewUrl(doc.file_url || doc.url);
    setPreviewName(doc.name);
    setPreviewType(getFileType(doc.name));
  };

  const closePreview = () => {
    setPreviewUrl(null);
    setPreviewName('');
    setPreviewType('');
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) {
      setSelectedFile(file);
      uploadFile(file);
    }
  };

  /* ---------------- Derived ---------------- */
  const filteredDocs = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return documents;
    return documents.filter((d) => (d.name || '').toLowerCase().includes(term));
  }, [documents, search]);

  const folders = documents.filter((d) => d.type === 'FOLDER');
  const files = documents.filter((d) => d.type !== 'FOLDER');

  const stats = [
    { label: 'TOTAL ITEMS', value: documents.length, sub: 'In this folder', icon: icons.hardDrive, color: '#C99A32', bg: '#FCF5E7' },
    { label: 'FOLDERS', value: folders.length, sub: 'Sub-directories', icon: icons.folder, color: '#3B82F6', bg: '#DBEAFE' },
    { label: 'FILES', value: files.length, sub: 'Documents', icon: icons.file, color: '#16A34A', bg: '#DCFCE7' },
    { label: 'CURRENT PATH', value: breadcrumb.length, sub: breadcrumb[breadcrumb.length - 1]?.name || 'Root', icon: icons.home, color: '#8B5CF6', bg: '#EDE9FE', isPath: true },
  ];

  /* ---------------- Render ---------------- */
  return (
    <>
      <style>{`
        .du-root {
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
        .du-root * { box-sizing: border-box; }

        /* HEADER */
        .du-header {
          display: flex; justify-content: space-between; align-items: flex-start;
          gap: 20px; margin-bottom: 22px; flex-wrap: wrap;
        }
        .du-eyebrow {
          color: var(--gold); font-size: 10px; font-weight: 700;
          letter-spacing: 1.6px; margin-bottom: 7px;
        }
        .du-title {
          margin: 0; color: var(--navy);
          font-family: Georgia, "Times New Roman", serif;
          font-size: 30px; line-height: 1.15; font-weight: 700;
        }
        .du-subtitle { margin: 8px 0 0; color: var(--muted); font-size: 13px; }
        .du-rule { width: 72px; height: 2px; margin-top: 16px; position: relative; border-radius: 2px; background: linear-gradient(90deg, #38b6e8, rgba(42, 154, 203, 0)); }
        .du-rule::after { content: ""; position: absolute; left: -3px; top: -3px; width: 8px; height: 8px; background: #38b6e8; transform: rotate(45deg); box-shadow: 0 0 8px rgba(56, 182, 232, .7); }

        /* STATS */
        .du-stats {
          display: grid; grid-template-columns: repeat(4, 1fr);
          gap: 14px; margin-bottom: 20px;
        }
        .du-stat {
          padding: 18px; display: flex; align-items: center; gap: 14px;
          background: #fff; border: 1px solid var(--line);
          border-radius: 12px;
          box-shadow: 0 3px 12px rgba(20, 43, 62, .04);
          transition: transform .2s ease, box-shadow .2s ease;
          animation: du-fadein .5s ease both;
        }
        .du-stat:hover {
          transform: translateY(-3px);
          box-shadow: 0 12px 26px rgba(20, 43, 62, .09);
        }
        .du-stat-icon {
          width: 46px; height: 46px; min-width: 46px;
          display: flex; align-items: center; justify-content: center;
          border-radius: 11px;
        }
        .du-stat-label {
          color: var(--muted); font-size: 10px; font-weight: 700;
          letter-spacing: .8px;
        }
        .du-stat-number {
          margin-top: 3px; color: var(--navy);
          font-family: Georgia, serif; font-size: 24px; font-weight: 700;
          line-height: 1;
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
          max-width: 160px;
        }
        .du-stat-number.path {
          font-size: 14px; font-family: "Segoe UI", sans-serif;
        }
        .du-stat-text { color: var(--muted); font-size: 11px; margin-top: 4px; }

        @keyframes du-fadein {
          from { opacity: 0; transform: translateY(10px); }
          to   { opacity: 1; transform: translateY(0); }
        }

        /* BREADCRUMB */
        .du-breadcrumb-bar {
          display: flex; align-items: center; justify-content: space-between;
          gap: 12px; padding: 14px 18px;
          background: #fff; border: 1px solid var(--line);
          border-radius: 12px; margin-bottom: 18px;
          flex-wrap: wrap;
          box-shadow: 0 3px 12px rgba(20, 43, 62, .04);
        }
        .du-breadcrumb {
          display: flex; align-items: center; gap: 4px;
          flex-wrap: wrap; min-width: 0;
        }
        .du-crumb {
          display: inline-flex; align-items: center; gap: 6px;
          padding: 5px 11px; border-radius: 999px;
          background: transparent; border: none;
          color: var(--muted); font-size: 12.5px; font-weight: 500;
          cursor: pointer;
          transition: all .15s ease;
          font-family: inherit;
          max-width: 180px;
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        }
        .du-crumb:hover { background: #F3F4F6; color: var(--navy); }
        .du-crumb.active {
          background: var(--gold-soft); color: #8A6A1E;
          font-weight: 700;
        }
        .du-crumb-sep { color: #D1D5DB; display: inline-flex; }

        .du-breadcrumb-actions {
          display: flex; gap: 8px; align-items: center;
        }
        .du-back-btn {
          display: inline-flex; align-items: center; gap: 6px;
          height: 36px; padding: 0 14px;
          border: 1.5px solid var(--line); border-radius: 9px;
          background: #fff; color: var(--navy);
          font-size: 12.5px; font-weight: 600; cursor: pointer;
          transition: all .18s ease;
          font-family: inherit;
        }
        .du-back-btn:hover:not(:disabled) {
          background: var(--gold-soft);
          border-color: var(--gold);
          color: #8A6A1E;
        }
        .du-back-btn:disabled {
          opacity: .45; cursor: not-allowed;
          background: #fff; border-color: var(--line); color: var(--muted);
        }

        /* TOOLBAR */
        .du-toolbar {
          padding: 18px 22px;
          background: #fff; border: 1px solid var(--line);
          border-radius: 14px;
          box-shadow: 0 4px 18px rgba(20, 43, 62, .05);
          margin-bottom: 20px;
          display: flex; align-items: flex-end;
          gap: 14px; flex-wrap: wrap;
        }
        .du-toolbar-group {
          display: flex; gap: 8px; align-items: flex-end;
          flex-wrap: wrap;
        }
        .du-field { display: flex; flex-direction: column; gap: 6px; }
        .du-label {
          color: #4B5563; font-size: 11.5px; font-weight: 700;
          text-transform: uppercase; letter-spacing: .5px;
        }
        .du-input {
          height: 42px; padding: 0 14px;
          border: 1.5px solid var(--line); border-radius: 10px;
          outline: none; color: var(--ink); background: #fff;
          font-size: 13px; font-family: inherit;
          transition: border-color .18s ease, box-shadow .18s ease;
        }
        .du-input:focus {
          border-color: var(--gold);
          box-shadow: 0 0 0 3px rgba(201, 154, 50, .14);
        }

        .du-btn {
          display: inline-flex; align-items: center; gap: 8px;
          height: 42px; padding: 0 18px;
          border: none; border-radius: 10px;
          font-size: 13px; font-weight: 600; cursor: pointer;
          transition: transform .18s ease, box-shadow .18s ease, background .18s ease;
          font-family: inherit;
          white-space: nowrap;
        }
        .du-btn:disabled { opacity: .6; cursor: not-allowed; }
        .du-btn-gold {
          background: var(--gold); color: #fff;
          box-shadow: 0 6px 16px rgba(201, 154, 50, .3);
        }
        .du-btn-gold:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 10px 22px rgba(201, 154, 50, .42);
        }
        .du-btn-navy {
          background: var(--navy); color: #fff;
          box-shadow: 0 6px 16px rgba(15, 43, 72, .22);
        }
        .du-btn-navy:hover:not(:disabled) {
          background: var(--navy-2);
          transform: translateY(-2px);
        }
        .du-btn-soft {
          background: var(--gold-soft); color: #8A6A1E;
          border: 1.5px solid #F0E1BF;
        }
        .du-btn-soft:hover:not(:disabled) { background: #F7EBCF; }

        /* DROPZONE */
        .du-dropzone {
          flex: 1; min-width: 260px;
          display: flex; align-items: center; gap: 12px;
          height: 42px; padding: 0 14px;
          border: 2px dashed #D6DBE1; border-radius: 10px;
          background: #FAFBFC; cursor: pointer;
          transition: all .18s ease;
          font-size: 12.5px; color: var(--muted);
        }
        .du-dropzone:hover, .du-dropzone.dragging {
          border-color: var(--gold);
          background: var(--gold-soft);
          color: #8A6A1E;
        }
        .du-dropzone.has-file {
          border-color: #22C55E;
          background: #F0FDF4;
          color: #166534;
        }
        .du-dropzone input { display: none; }
        .du-dropzone-icon {
          display: inline-flex;
          color: inherit;
          flex: 0 0 auto;
        }
        .du-dropzone-text {
          flex: 1;
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        }
        .du-dropzone-text strong { font-weight: 700; }

        /* SEARCH */
        .du-search-wrap {
          position: relative; margin-left: auto;
        }
        .du-search-icon {
          position: absolute; left: 12px; top: 50%;
          transform: translateY(-50%);
          color: #9CA3AF; pointer-events: none;
        }
        .du-search {
          width: 220px; height: 42px;
          padding: 0 12px 0 36px;
          border: 1.5px solid var(--line); border-radius: 10px;
          outline: none; font-size: 12.5px;
          background: #fff; font-family: inherit;
          transition: border-color .18s ease, box-shadow .18s ease;
        }
        .du-search:focus {
          border-color: var(--gold);
          box-shadow: 0 0 0 3px rgba(201, 154, 50, .14);
        }

        /* VIEW TOGGLE */
        .du-view-toggle {
          display: inline-flex; padding: 3px;
          border: 1.5px solid var(--line); border-radius: 10px;
          background: #fff;
        }
        .du-view-btn {
          width: 36px; height: 36px;
          border: none; border-radius: 8px;
          background: transparent; color: var(--muted);
          cursor: pointer; display: flex;
          align-items: center; justify-content: center;
          transition: all .18s ease;
        }
        .du-view-btn:hover { background: #F9FAFB; color: var(--navy); }
        .du-view-btn.active {
          background: var(--gold-soft); color: #8A6A1E;
        }

        /* FILE CARD GRID */
        .du-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
          gap: 16px;
          animation: du-fadein .4s ease both;
        }
        .du-tile {
          position: relative; overflow: hidden;
          padding: 18px 14px 16px;
          background: #fff; border: 1.5px solid var(--line);
          border-radius: 14px;
          box-shadow: 0 3px 12px rgba(20, 43, 62, .04);
          transition: transform .2s ease, box-shadow .2s ease, border-color .2s ease;
          cursor: pointer;
        }
        .du-tile:hover {
          transform: translateY(-4px);
          border-color: rgba(201, 154, 50, .5);
          box-shadow: 0 14px 30px rgba(20, 43, 62, .11);
        }
        .du-tile-icon {
          width: 56px; height: 56px;
          margin: 0 auto 12px;
          display: flex; align-items: center; justify-content: center;
          border-radius: 14px;
          transition: transform .25s ease;
        }
        .du-tile:hover .du-tile-icon { transform: scale(1.08); }
        .du-tile-icon.folder { background: var(--gold-soft); color: var(--gold); }
        .du-tile-icon.file   { background: #EAF2FB; color: #2C6FB5; }
        .du-tile-icon.image  { background: #DCFCE7; color: #16A34A; }
        .du-tile-icon.pdf    { background: #FEE2E2; color: #DC2626; }
        .du-tile-icon.doc    { background: #DBEAFE; color: #2563EB; }
        .du-tile-icon.excel  { background: #D1FAE5; color: #059669; }
        .du-tile-icon.ppt    { background: #FFEDD5; color: #EA580C; }
        .du-tile-icon.archive { background: #EDE9FE; color: #7C3AED; }

        .du-tile-name {
          color: var(--navy); font-size: 13px; font-weight: 600;
          text-align: center;
          margin: 0 0 6px;
          word-break: break-word;
          display: -webkit-box;
          WebkitLineClamp: 2;
          WebkitBoxOrient: 'vertical';
          line-clamp: 2;
          box-orient: vertical;
          overflow: hidden;
          min-height: 34px;
        }
        .du-tile-meta {
          display: flex; align-items: center; justify-content: center;
          gap: 8px; font-size: 10.5px; color: var(--muted);
        }
        .du-tile-badge {
          padding: 2px 8px; border-radius: 999px;
          background: #F3F4F6; color: #4B5563;
          font-size: 9.5px; font-weight: 700;
          letter-spacing: .3px;
        }
        .du-tile-actions {
          position: absolute; top: 10px; right: 10px;
          display: flex; gap: 4px;
          opacity: 0;
          transition: opacity .18s ease;
        }
        .du-tile:hover .du-tile-actions { opacity: 1; }
        .du-icon-btn {
          width: 28px; height: 28px;
          border-radius: 8px; border: none;
          display: flex; align-items: center; justify-content: center;
          cursor: pointer;
          transition: all .15s ease;
          background: rgba(255,255,255,.95);
          box-shadow: 0 2px 6px rgba(0,0,0,.08);
        }
        .du-icon-btn:hover { transform: scale(1.1); }
        .du-icon-btn.view { color: #2C6FB5; }
        .du-icon-btn.view:hover { background: #EAF2FB; }
        .du-icon-btn.download { color: #16A34A; }
        .du-icon-btn.download:hover { background: #DCFCE7; }
        .du-icon-btn.del { color: #DC2626; }
        .du-icon-btn.del:hover { background: #FEE2E2; }

        /* LIST VIEW */
        .du-list {
          border: 1px solid var(--line); border-radius: 12px;
          overflow: hidden; background: #fff;
          animation: du-fadein .4s ease both;
        }
        .du-list table { width: 100%; border-collapse: collapse; }
        .du-list thead th {
          padding: 12px 16px; background: #F9FAFB;
          color: var(--muted);
          font-size: 10.5px; font-weight: 700;
          text-align: left; text-transform: uppercase; letter-spacing: .6px;
          border-bottom: 1px solid var(--line);
          white-space: nowrap;
        }
        .du-list tbody td {
          padding: 14px 16px;
          border-bottom: 1px solid #F1F3F6;
          vertical-align: middle; font-size: 13px;
        }
        .du-list tbody tr:last-child td { border-bottom: none; }
        .du-list tbody tr { transition: background .15s ease; cursor: pointer; }
        .du-list tbody tr:hover { background: #FBFCFE; }

        .du-list-name {
          display: flex; align-items: center; gap: 12px;
          min-width: 240px;
        }
        .du-list-icon {
          width: 36px; height: 36px; min-width: 36px;
          display: flex; align-items: center; justify-content: center;
          border-radius: 9px;
        }
        .du-list-icon.folder { background: var(--gold-soft); color: var(--gold); }
        .du-list-icon.file   { background: #EAF2FB; color: #2C6FB5; }
        .du-list-icon.image  { background: #DCFCE7; color: #16A34A; }
        .du-list-icon.pdf    { background: #FEE2E2; color: #DC2626; }
        .du-list-icon.doc    { background: #DBEAFE; color: #2563EB; }
        .du-list-icon.excel  { background: #D1FAE5; color: #059669; }
        .du-list-icon.ppt    { background: #FFEDD5; color: #EA580C; }
        .du-list-icon.archive { background: #EDE9FE; color: #7C3AED; }

        .du-list-name-text {
          color: var(--navy); font-weight: 600; font-size: 13px;
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        }

        .du-badge {
          display: inline-block; padding: 3px 9px; border-radius: 999px;
          background: #F3F4F6; color: #4B5563;
          font-size: 10px; font-weight: 700; letter-spacing: .3px;
        }

        .du-row-actions {
          display: flex; gap: 6px; justify-content: flex-end;
        }
        .du-row-btn {
          display: inline-flex; align-items: center; gap: 5px;
          height: 30px; padding: 0 10px;
          border-radius: 8px; border: 1px solid transparent;
          font-size: 11.5px; font-weight: 600; cursor: pointer;
          transition: all .15s ease;
          font-family: inherit;
          text-decoration: none;
        }
        .du-row-btn.view { background: #EAF2FB; color: #2C6FB5; border-color: #BFD9F3; }
        .du-row-btn.view:hover { background: #DBEAFE; }
        .du-row-btn.download { background: #DCFCE7; color: #166534; border-color: #BBF7D0; }
        .du-row-btn.download:hover { background: #BBF7D0; }
        .du-row-btn.del { background: #FEE2E2; color: #991B1B; border-color: #FECACA; }
        .du-row-btn.del:hover { background: #FECACA; }

        /* EMPTY */
        .du-empty {
          padding: 70px 20px; text-align: center; color: var(--muted);
          font-size: 13px;
          display: flex; flex-direction: column; align-items: center; gap: 12px;
          background: #fff; border: 1.5px dashed var(--line);
          border-radius: 14px;
        }
        .du-empty-icon {
          width: 64px; height: 64px; border-radius: 50%;
          background: var(--gold-soft); color: var(--gold);
          display: flex; align-items: center; justify-content: center;
        }
        .du-spinner {
          width: 34px; height: 34px; border-radius: 50%;
          border: 3px solid var(--line); border-top-color: var(--gold);
          animation: du-spin .8s linear infinite;
        }
        @keyframes du-spin { to { transform: rotate(360deg); } }

        /* PREVIEW MODAL */
        .du-overlay {
          position: fixed; inset: 0; z-index: 9999;
          display: flex; align-items: center; justify-content: center;
          padding: 24px;
          background: rgba(3, 19, 34, .82);
          backdrop-filter: blur(6px);
          animation: du-overlay-in .25s ease both;
        }
        @keyframes du-overlay-in { from { opacity: 0; } to { opacity: 1; } }

        .du-preview {
          width: min(1000px, 100%);
          max-height: 92vh;
          background: #fff; border-radius: 16px;
          box-shadow: 0 30px 80px rgba(0,0,0,.4);
          display: flex; flex-direction: column;
          overflow: hidden;
          animation: du-modal-in .3s cubic-bezier(.22,.61,.36,1) both;
        }
        @keyframes du-modal-in {
          from { opacity: 0; transform: translateY(20px) scale(.98); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
        .du-preview-head {
          padding: 18px 24px;
          background: linear-gradient(135deg, #0A2542 0%, #153E66 100%);
          color: #fff;
          display: flex; align-items: center; justify-content: space-between;
          gap: 16px; flex-wrap: wrap;
          position: relative; overflow: hidden;
        }
        .du-preview-head::before {
          content: ""; position: absolute;
          right: -60px; top: -60px; width: 200px; height: 200px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(201,154,50,.28), transparent 65%);
          pointer-events: none;
        }
        .du-preview-title-wrap {
          position: relative; z-index: 1;
          display: flex; align-items: center; gap: 14px;
          min-width: 0; flex: 1;
        }
        .du-preview-icon {
          width: 42px; height: 42px; min-width: 42px;
          display: flex; align-items: center; justify-content: center;
          border-radius: 11px;
          background: rgba(201, 154, 50, .22);
          border: 1px solid rgba(201, 154, 50, .4);
          color: #F2D48A;
        }
        .du-preview-title {
          margin: 0;
          font-family: Georgia, serif; font-size: 17px; font-weight: 700;
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        }
        .du-preview-sub {
          margin-top: 3px;
          font-size: 11.5px; color: rgba(255,255,255,.65);
          font-family: "Segoe UI", sans-serif; font-weight: 500;
        }
        .du-preview-actions {
          position: relative; z-index: 1;
          display: flex; gap: 8px;
        }
        .du-preview-btn {
          display: inline-flex; align-items: center; gap: 6px;
          height: 36px; padding: 0 14px;
          border-radius: 9px; border: 1px solid rgba(255,255,255,.22);
          background: rgba(255,255,255,.1); color: #fff;
          font-size: 12.5px; font-weight: 600;
          cursor: pointer; text-decoration: none;
          transition: background .18s ease;
          font-family: inherit;
        }
        .du-preview-btn:hover { background: rgba(255,255,255,.2); }
        .du-preview-btn.gold {
          background: var(--gold); border-color: var(--gold);
          color: #fff;
        }
        .du-preview-btn.gold:hover { background: #B88A28; }

        .du-preview-body {
          padding: 24px;
          overflow: auto;
          background: #F6F7FB;
          flex: 1;
          display: flex; align-items: center; justify-content: center;
          min-height: 300px;
        }
        .du-preview-body iframe {
          width: 100%; height: 72vh;
          border: none; border-radius: 10px;
          background: #fff;
          box-shadow: 0 4px 16px rgba(0,0,0,.08);
        }
        .du-preview-body img {
          max-width: 100%; max-height: 72vh;
          border-radius: 10px;
          box-shadow: 0 4px 16px rgba(0,0,0,.1);
        }
        .du-preview-fallback {
          text-align: center;
          padding: 40px 20px;
          background: #fff; border-radius: 12px;
          border: 1px solid var(--line);
          max-width: 480px;
        }
        .du-preview-fallback-icon {
          width: 72px; height: 72px; border-radius: 50%;
          background: var(--gold-soft); color: var(--gold);
          display: flex; align-items: center; justify-content: center;
          margin: 0 auto 18px;
        }
        .du-preview-fallback h4 {
          margin: 0 0 8px; color: var(--navy);
          font-family: Georgia, serif; font-size: 17px; font-weight: 700;
        }
        .du-preview-fallback p {
          margin: 0 0 20px; color: var(--muted); font-size: 12.5px;
        }

        /* TOAST */
        .du-toast {
          position: fixed; bottom: 26px; right: 26px; z-index: 9999;
          display: flex; align-items: center; gap: 10px;
          padding: 13px 20px; border-radius: 11px;
          font-size: 13px; font-weight: 600; color: #fff;
          box-shadow: 0 14px 34px rgba(0, 0, 0, .22);
          animation: du-toastin .3s ease both;
        }
        .du-toast.success { background: #16A34A; }
        .du-toast.error   { background: #DC2626; }
        @keyframes du-toastin {
          from { opacity: 0; transform: translateY(12px); }
          to   { opacity: 1; transform: translateY(0); }
        }

        /* RESPONSIVE */
        @media (max-width: 1050px) {
          .du-stats { grid-template-columns: repeat(2, 1fr); }
        }
        @media (max-width: 700px) {
          .du-stats { grid-template-columns: 1fr; }
          .du-toolbar { flex-direction: column; align-items: stretch; }
          .du-toolbar-group { width: 100%; }
          /* stacked toolbar: the groups' inline flex-basis would otherwise turn into a tall empty height */
          .du-toolbar-group { flex: 0 0 auto !important; flex-wrap: nowrap; }
          .du-toolbar-group .du-field { flex: 1 1 auto; min-width: 0; }
          .du-toolbar-group .du-input { width: 100% !important; }
          .du-search-wrap { margin-left: 0; width: 100%; }
          .du-search { width: 100%; }
          .du-dropzone { min-width: 0; }
          .du-grid { grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); }
          .du-breadcrumb-bar { flex-direction: column; align-items: stretch; }
          .du-breadcrumb-actions { justify-content: flex-end; }
        }

        @media (prefers-reduced-motion: reduce) {
          .du-stat, .du-grid, .du-list, .du-overlay, .du-preview, .du-toast, .du-spinner {
            animation: none !important;
          }
          .du-stat:hover, .du-tile:hover, .du-btn:hover, .du-tile:hover .du-tile-icon {
            transform: none;
          }
        }
      `}</style>

      <div className="du-root">
        {/* ============ HEADER ============ */}
        <div className="du-header">
          <div>
            <div className="du-eyebrow">YANG KHOR HUMAN RESOURCE OFFICE</div>
            <h1 className="du-title">Document Library</h1>
            <p className="du-subtitle">
              Organize, upload and preview files across your organisation.
            </p>
            <div className="du-rule" />
          </div>
        </div>

        {/* ============ STATS ============ */}
        <div className="du-stats">
          {stats.map((s, i) => (
            <div
              className="du-stat"
              key={i}
              style={{ animationDelay: `${i * 0.06}s` }}
            >
              <div className="du-stat-icon" style={{ background: s.bg, color: s.color }}>
                <Icon path={s.icon} size={22} />
              </div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="du-stat-label">{s.label}</div>
                <div className={`du-stat-number ${s.isPath ? 'path' : ''}`}>
                  {s.value}
                </div>
                <div className="du-stat-text">{s.sub}</div>
              </div>
            </div>
          ))}
        </div>

        {/* ============ BREADCRUMB ============ */}
        <div className="du-breadcrumb-bar">
          <div className="du-breadcrumb">
            {breadcrumb.map((crumb, index) => (
              <React.Fragment key={crumb.id || 'root'}>
                {index > 0 && (
                  <span className="du-crumb-sep">
                    <Icon path={icons.chevronRight} size={12} />
                  </span>
                )}
                <button
                  className={`du-crumb ${index === breadcrumb.length - 1 ? 'active' : ''}`}
                  onClick={() => navigateToCrumb(index)}
                >
                  {index === 0 ? (
                    <>
                      <Icon path={icons.home} size={13} />
                      {crumb.name}
                    </>
                  ) : (
                    <>
                      <Icon path={icons.folder} size={13} />
                      {crumb.name}
                    </>
                  )}
                </button>
              </React.Fragment>
            ))}
          </div>

          <div className="du-breadcrumb-actions">
            <ThemeButton variant="ghost" size="sm" icon={<Icon path={icons.back} size={14} />}
              className="du-back-btn"
              onClick={navigateUp}
              disabled={breadcrumb.length <= 1} text="Up" />
            <ThemeButton variant="ghost" size="sm" icon={<Icon path={icons.refresh} size={14} />} className="du-back-btn" onClick={fetchDocuments} text="Refresh" />
          </div>
        </div>

        {/* ============ TOOLBAR ============ */}
        <div className="du-toolbar">
          <div className="du-toolbar-group" style={{ flex: '0 1 auto' }}>
            <div className="du-field">
              <label className="du-label">New Folder</label>
              <input
                className="du-input"
                type="text"
                placeholder="Folder name"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && createFolder()}
                style={{ width: 200 }}
              />
            </div>
            <ThemeButton variant="soft-gold" size="md" icon={<Icon path={icons.plus} size={15} />}
              className="du-btn du-btn-soft"
              onClick={createFolder}
              disabled={creating || !newFolderName.trim()}>
              {creating ? 'Creating…' : 'Create'}
            </ThemeButton>
          </div>

          <div className="du-toolbar-group" style={{ flex: '1 1 300px' }}>
            <div
              className={`du-dropzone ${dragging ? 'dragging' : ''} ${selectedFile ? 'has-file' : ''}`}
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
            >
              <span className="du-dropzone-icon">
                <Icon path={selectedFile ? icons.check : icons.upload} size={16} />
              </span>
              <span className="du-dropzone-text">
                {selectedFile ? (
                  <>Ready to upload: <strong>{selectedFile.name}</strong></>
                ) : (
                  <>Click or drop a file to upload</>
                )}
              </span>
              <input
                ref={fileInputRef}
                type="file"
                onChange={(e) => setSelectedFile(e.target.files[0])}
              />
            </div>
            <ThemeButton variant="primary" size="md" icon={<Icon path={icons.upload} size={15} />}
              className="du-btn du-btn-gold"
              onClick={() => uploadFile()}
              disabled={uploading || !selectedFile}>
              {uploading ? 'Uploading…' : 'Upload'}
            </ThemeButton>
          </div>

          <div className="du-search-wrap">
            <span className="du-search-icon">
              <Icon path={icons.search} size={16} />
            </span>
            <input
              className="du-search"
              placeholder="Search files…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="du-view-toggle">
            <button
              className={`du-view-btn ${viewMode === 'grid' ? 'active' : ''}`}
              onClick={() => setViewMode('grid')}
              title="Grid view"
            >
              <Icon path={icons.grid} size={16} />
            </button>
            <button
              className={`du-view-btn ${viewMode === 'list' ? 'active' : ''}`}
              onClick={() => setViewMode('list')}
              title="List view"
            >
              <Icon path={icons.file} size={16} />
            </button>
          </div>
        </div>

        {/* ============ CONTENT ============ */}
        {loading ? (
          <div className="du-empty">
            <div className="du-spinner" />
            Loading documents…
          </div>
        ) : filteredDocs.length === 0 ? (
          <div className="du-empty">
            <div className="du-empty-icon">
              <Icon path={icons.inbox} size={30} />
            </div>
            <div style={{ fontWeight: 600, color: '#374151', fontSize: 14 }}>
              {search ? 'No matching files' : 'This folder is empty'}
            </div>
            <div style={{ fontSize: 12 }}>
              {search ? 'Try a different search term' : 'Create a folder or upload a file to get started'}
            </div>
          </div>
        ) : viewMode === 'grid' ? (
          <div className="du-grid">
            {filteredDocs.map((doc) => {
              const isFolder = doc.type === 'FOLDER';
              const fileType = isFolder ? 'folder' : getFileType(doc.name);
              const iconPath = isFolder ? icons.folder : getFileIcon(doc.name);
              return (
                <div
                  className="du-tile"
                  key={doc.id}
                  onClick={() => {
                    if (isFolder) navigateToFolder(doc.id, doc.name);
                    else openPreview(doc);
                  }}
                >
                  <div className="du-tile-actions">
                    {!isFolder && (
                      <button
                        className="du-icon-btn view"
                        onClick={(e) => { e.stopPropagation(); openPreview(doc); }}
                        title="Preview"
                      >
                        <Icon path={icons.eye} size={13} />
                      </button>
                    )}
                    {!isFolder && (
                      <a
                        className="du-icon-btn download"
                        href={doc.file_url || doc.url}
                        download
                        onClick={(e) => e.stopPropagation()}
                        title="Download"
                      >
                        <Icon path={icons.download} size={13} />
                      </a>
                    )}
                    <button
                      className="du-icon-btn del"
                      onClick={(e) => { e.stopPropagation(); deleteDocument(doc.id, doc.name); }}
                      title="Delete"
                    >
                      <Icon path={icons.trash} size={13} />
                    </button>
                  </div>

                  <div className={`du-tile-icon ${fileType.toLowerCase()}`}>
                    <Icon path={iconPath} size={26} />
                  </div>

                  <p className="du-tile-name" title={doc.name}>{doc.name}</p>

                  <div className="du-tile-meta">
                    {isFolder ? (
                      <span className="du-tile-badge">FOLDER</span>
                    ) : (
                      <>
                        <span className="du-tile-badge">{fileType}</span>
                        {doc.size && <span>{formatSize(doc.size)}</span>}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="du-list">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th style={{ width: 110 }}>Type</th>
                  <th style={{ width: 110 }}>Size</th>
                  <th style={{ width: 140 }}>Uploaded</th>
                  <th style={{ width: 200, textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredDocs.map((doc) => {
                  const isFolder = doc.type === 'FOLDER';
                  const fileType = isFolder ? 'folder' : getFileType(doc.name);
                  const iconPath = isFolder ? icons.folder : getFileIcon(doc.name);
                  return (
                    <tr
                      key={doc.id}
                      onClick={() => {
                        if (isFolder) navigateToFolder(doc.id, doc.name);
                        else openPreview(doc);
                      }}
                    >
                      <td>
                        <div className="du-list-name">
                          <span className={`du-list-icon ${fileType.toLowerCase()}`}>
                            <Icon path={iconPath} size={18} />
                          </span>
                          <span className="du-list-name-text" title={doc.name}>
                            {doc.name}
                          </span>
                        </div>
                      </td>
                      <td>
                        <span className="du-badge">
                          {isFolder ? 'FOLDER' : fileType}
                        </span>
                      </td>
                      <td style={{ color: '#6B7280', fontSize: 12.5 }}>
                        {isFolder ? '—' : formatSize(doc.size)}
                      </td>
                      <td style={{ color: '#6B7280', fontSize: 12.5 }}>
                        {formatDate(doc.created_at || doc.uploaded_at)}
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <div className="du-row-actions">
                          {!isFolder && (
                            <>
                              <ThemeButton variant="soft" size="xs" icon={<Icon path={icons.eye} size={12} />}
                                className="du-row-btn view"
                                onClick={() => openPreview(doc)} text="View" />
                              <a
                                className="du-row-btn download"
                                href={doc.file_url || doc.url}
                                download
                              >
                                <Icon path={icons.download} size={12} />
                                Download
                              </a>
                            </>
                          )}
                          <ThemeButton variant="soft-danger" size="xs" icon={<Icon path={icons.trash} size={12} />}
                            className="du-row-btn del"
                            onClick={() => deleteDocument(doc.id, doc.name)} text="Delete" />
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

      {/* ============ PREVIEW MODAL ============ */}
      {previewUrl && (
        <div
          className="du-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closePreview();
          }}
        >
          <div className="du-preview">
            <div className="du-preview-head">
              <div className="du-preview-title-wrap">
                <div className="du-preview-icon">
                  <Icon path={getFileIcon(previewName)} size={20} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <h3 className="du-preview-title" title={previewName}>
                    {previewName}
                  </h3>
                  <div className="du-preview-sub">
                    File preview · {previewType}
                  </div>
                </div>
              </div>
              <div className="du-preview-actions">
                <a
                  className="du-preview-btn gold"
                  href={previewUrl}
                  download={previewName}
                >
                  <Icon path={icons.download} size={14} />
                  Download
                </a>
                <button
                  className="du-preview-btn"
                  onClick={closePreview}
                  aria-label="Close"
                >
                  <Icon path={icons.x} size={16} />
                  Close
                </button>
              </div>
            </div>

            <div className="du-preview-body">
              {previewType === 'PDF' ? (
                <iframe src={previewUrl} title="PDF Preview" />
              ) : previewType === 'IMAGE' ? (
                <img src={previewUrl} alt={previewName} />
              ) : (
                <div className="du-preview-fallback">
                  <div className="du-preview-fallback-icon">
                    <Icon path={icons.file} size={32} />
                  </div>
                  <h4>Preview not available</h4>
                  <p>
                    This file type can't be previewed directly in the browser.
                    Download it to open with your preferred application.
                  </p>
                  <a
                    className="du-btn du-btn-gold"
                    href={previewUrl}
                    download={previewName}
                    style={{ display: 'inline-flex' }}
                  >
                    <Icon path={icons.download} size={15} />
                    Download File
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ============ TOAST ============ */}
      {toast && (
        <div className={`du-toast ${toast.type}`}>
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

export default DocumentUpload;