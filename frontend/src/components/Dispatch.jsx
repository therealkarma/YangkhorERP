import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import {
  Send, Plus, Search, Paperclip, ChevronLeft, ChevronRight, X, CalendarDays, FileText,
  UserRound, Trash2, Save, Inbox, Hash, Layers, CalendarRange, Loader2, CheckCircle2, AlertCircle, RotateCcw,
  Building2, Tags,
} from 'lucide-react';
import { API_ORIGIN } from '../config';
import { appConfirm } from './AppDialog';
import ThemedSelect from './ThemedSelect';
import ThemeButton from './ThemeButton';

const sameNumber = (a, b) => (a || '').replace(/\s+/g, '').toLowerCase() === (b || '').replace(/\s+/g, '').toLowerCase();

const PAGE_SIZE = 15;

// ISO document ID (YKPL Document ID Register): YKPL/DEPT/TYPE/YYYY/MM/NNN ("/" is the separator).
// Year and month come from the dispatch date; NNN is the running number from the server.
const COMPANY_CODE = 'YKPL';
const DEPT_KEY = 'hro_dispatch_department';
const TYPE_KEY = 'hro_dispatch_doc_type';
const composeDocId = (dept, type, dateISO, seq) => {
  const [y, m] = (dateISO || todayISO()).split('-');
  return `${COMPANY_CODE}/${dept}/${type}/${y}/${m}/${String(seq).padStart(3, '0')}`;
};
// "YKPL/ADM/REC/2026/12/305" -> { dept, type, seq }; null for old YangKhor/2026/305 numbers
const docIdParts = (num) => {
  const m = /^\s*YKPL\s*[/-]\s*([A-Z]{2,5})\s*[/-]\s*([A-Z]{2,5})\s*[/-]\s*\d{4}\s*[/-]\s*\d{1,2}\s*[/-]\s*(\d{1,6})\s*$/i.exec(num || '');
  return m ? { dept: m[1].toUpperCase(), type: m[2].toUpperCase(), seq: Number(m[3]) } : null;
};
const auth = (extra = {}) => ({ headers: { Authorization: `Bearer ${localStorage.getItem('access_token')}`, ...extra } });
const fileUrl = (src) => (!src ? null : /^https?:/.test(src) ? src : `${API_ORIGIN}${src}`);
const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const fmtDate = (iso) => {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};
const apiError = (err, fallback) => err?.response?.data?.error || err?.response?.data?.detail || fallback;

// "phub.dorji@yangkhor.com" -> "Phub Dorji" for senders who have no account yet
const nameFromEmail = (email) => (email || '').split('@')[0].split(/[._-]+/).filter(Boolean)
  .map((p) => p[0].toUpperCase() + p.slice(1)).join(' ');
const senderOf = (row) => (row.uploaded_by
  ? { name: row.uploaded_by.name, email: row.uploaded_by.email, linked: true }
  : { name: nameFromEmail(row.uploaded_by_email) || 'Unknown', email: row.uploaded_by_email, linked: false });
const initials = (name) => name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || '?';

// 1 … 4 5 [6] 7 8 … 47
const pageList = (page, total) => {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set([1, total, page - 1, page, page + 1]);
  if (page <= 3) [2, 3, 4].forEach((p) => pages.add(p));
  if (page >= total - 2) [total - 3, total - 2, total - 1].forEach((p) => pages.add(p));
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const out = [];
  sorted.forEach((p, i) => {
    if (i && p - sorted[i - 1] > 1) out.push(`gap-${p}`);
    out.push(p);
  });
  return out;
};

/* ------------------------------------------------------------------ form modal */
const DispatchModal = ({ mode, item, options, onClose, onSaved, onDeleted }) => {
  const isNew = mode === 'new';
  const editable = isNew || item?.can_edit;
  const [number, setNumber] = useState(isNew ? '' : item.dispatch_number);
  // ISO document ID: department and document type pickers (new entries, and edits of YKPL numbers)
  const departments = options?.departments || [];
  const docTypes = options?.doc_types || [];
  const itemParts = isNew ? null : docIdParts(item.dispatch_number);
  const [dept, setDept] = useState(() => (isNew ? localStorage.getItem(DEPT_KEY) || 'ADM' : itemParts?.dept || ''));
  const [docType, setDocType] = useState(() => (isNew ? localStorage.getItem(TYPE_KEY) || 'REC' : itemParts?.type || ''));
  const showPickers = isNew || !!itemParts;
  const [numberLoading, setNumberLoading] = useState(isNew);
  const [suggested, setSuggested] = useState('');
  // idle | checking | ok | taken | invalid
  const [numberState, setNumberState] = useState({ status: 'idle', message: '' });
  const numberRef = useRef(null);
  const [date, setDate] = useState(isNew ? todayISO() : item.dispatch_date || '');
  const [details, setDetails] = useState(isNew ? '' : item.details || '');
  const [file, setFile] = useState(null);
  const [removeFile, setRemoveFile] = useState(false);
  const [me, setMe] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const detailsRef = useRef(null);
  const fileRef = useRef(null);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !saving) onClose(); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [onClose, saving]);

  // ISO document ID: running number for a new entry (the department/type/date are filled in below)
  const [nextSeq, setNextSeq] = useState(null);
  const fetchNext = useCallback(() => axios.get(`${API_ORIGIN}/api/dispatches/next-number/`,
    { ...auth(), params: { department: dept, doc_type: docType, date } })
    .then((r) => { setNextSeq(r.data.sequence); return r.data; }), [dept, docType, date]);

  useEffect(() => {
    if (!isNew) return;
    detailsRef.current?.focus();
    fetchNext()
      .then((d) => { setNumber(d.dispatch_number); setSuggested(d.dispatch_number); })
      .catch(() => setNumber(''))
      .finally(() => setNumberLoading(false));
    axios.get(`${API_ORIGIN}/api/my-profile/`, auth())
      .then((r) => {
        const p = r.data || {};
        setMe(`${p.first_name || ''} ${p.last_name || ''}`.trim() || p.username || localStorage.getItem('username') || '');
      })
      .catch(() => setMe(localStorage.getItem('username') || ''));
  }, [isNew]); // eslint-disable-line react-hooks/exhaustive-deps

  // ISO document ID: picking a department / type or changing the date rebuilds the number
  // (new entry: with the next running number; edit: keeping this entry's own number)
  const rebuildNumber = (nextDept, nextType, nextDate) => {
    if (!showPickers || !nextDept || !nextType) return;
    const seq = isNew ? nextSeq : itemParts?.seq;
    if (!seq) return;
    const id = composeDocId(nextDept, nextType, nextDate, seq);
    setNumber(id);
    if (isNew) setSuggested(id);
    setError('');
  };
  const pickDept = (v) => { setDept(v); if (isNew) localStorage.setItem(DEPT_KEY, v); rebuildNumber(v, docType, date); };
  const pickType = (v) => { setDocType(v); if (isNew) localStorage.setItem(TYPE_KEY, v); rebuildNumber(dept, v, date); };
  const pickDate = (v) => { setDate(v); rebuildNumber(dept, docType, v); };
  // when the running number arrives late, apply it to whatever department/type is picked by then
  useEffect(() => { if (isNew && nextSeq) rebuildNumber(dept, docType, date); }, [nextSeq]); // eslint-disable-line react-hooks/exhaustive-deps

  // Live check: is the typed number well-formed and not used yet?
  const original = isNew ? '' : item.dispatch_number;
  useEffect(() => {
    if (!editable || numberLoading) return undefined;
    const value = number.trim();
    if (!value) { setNumberState({ status: 'invalid', message: 'Enter a dispatch number, e.g. YKPL/ADM/REC/2026/12/305.' }); return undefined; }
    if (!isNew && sameNumber(value, original)) { setNumberState({ status: 'idle', message: '' }); return undefined; }
    setNumberState({ status: 'checking', message: '' });
    let alive = true;
    const t = setTimeout(() => {
      const params = { number: value };
      if (!isNew) params.exclude = item.id;
      axios.get(`${API_ORIGIN}/api/dispatches/check-number/`, { ...auth(), params })
        .then(({ data }) => {
          if (!alive) return;
          if (!data.valid) setNumberState({ status: 'invalid', message: data.message });
          else if (!data.available) setNumberState({ status: 'taken', message: data.message });
          else setNumberState({ status: 'ok', message: 'Available' });
        })
        .catch(() => alive && setNumberState({ status: 'idle', message: '' })); // the server re-checks on save
    }, 350);
    return () => { alive = false; clearTimeout(t); };
  }, [number, numberLoading, editable, isNew, original, item]);

  const applyNextNumber = async () => {
    try {
      const data = await fetchNext();
      setSuggested(data.dispatch_number);
      setNumber(data.dispatch_number);
      setError('');
    } catch { /* keep what the user typed */ }
  };

  const pickFile = (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (f.size > 10 * 1024 * 1024) { setError('File is larger than 10 MB.'); return; }
    setError('');
    setFile(f);
    setRemoveFile(false);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (['invalid', 'taken'].includes(numberState.status)) {
      numberRef.current?.focus(); // the message is already shown under the number
      return;
    }
    if (!details.trim()) { setError('Please describe what is being dispatched.'); detailsRef.current?.focus(); return; }
    const fd = new FormData();
    if (isNew || !sameNumber(number, original)) fd.append('dispatch_number', number.trim());
    // ISO document ID: the server rebuilds the number from these if none is sent
    if (isNew) { fd.append('department', dept); fd.append('doc_type', docType); }
    fd.append('details', details.trim());
    fd.append('dispatch_date', date || '');
    if (file) fd.append('file', file);
    if (!isNew && removeFile && !file) fd.append('remove_file', 'true');
    setSaving(true);
    setError('');
    try {
      const res = isNew
        ? await axios.post(`${API_ORIGIN}/api/dispatches/`, fd, auth())
        : await axios.patch(`${API_ORIGIN}/api/dispatches/${item.id}/`, fd, auth());
      onSaved(res.data, isNew);
    } catch (err) {
      const data = err?.response?.data || {};
      const numberProblem = data.code === 'duplicate' || data.code === 'invalid_number';
      if (!numberProblem) setError(apiError(err, 'Could not save this dispatch. Please try again.'));
      if (numberProblem) {
        setNumberState({ status: data.code === 'duplicate' ? 'taken' : 'invalid', message: data.error });
        if (data.next_number) setSuggested(data.next_number);
        numberRef.current?.focus();
      }
      setSaving(false);
    }
  };

  const remove = async () => {
    const ok = await appConfirm({
      tone: 'danger',
      title: `Delete ${item.dispatch_number}?`,
      message: 'This entry will be removed from the dispatch register. This cannot be undone.',
      confirmText: 'Delete',
    });
    if (!ok) return;
    setSaving(true);
    try {
      await axios.delete(`${API_ORIGIN}/api/dispatches/${item.id}/`, auth());
      onDeleted(item);
    } catch (err) {
      setError(apiError(err, 'Could not delete this dispatch.'));
      setSaving(false);
    }
  };

  const sender = isNew ? { name: me || '…', email: '' } : senderOf(item);
  const existingFile = !isNew && item.file && !removeFile ? item : null;

  return (
    <div className="dp-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget && !saving) onClose(); }}>
      <form className="dp-modal" role="dialog" aria-modal="true" aria-labelledby="dp-modal-title" onSubmit={submit}>
        <header className="dp-modal-head">
          <div className="dp-modal-icon"><Send size={20} /></div>
          <div>
            <h2 id="dp-modal-title">{isNew ? 'New Dispatch' : 'Dispatch Details'}</h2>
            <p>{isNew ? 'Record an outgoing letter or document in the register.' : editable ? 'Review or update this register entry.' : 'Register entry (read only).'}</p>
          </div>
          <button type="button" className="dp-icon-btn" onClick={onClose} disabled={saving} aria-label="Close"><X size={18} /></button>
        </header>

        <div className="dp-modal-body">
          <div className="dp-ticket">
            <label className="dp-ticket-label" htmlFor="dp-number-input"><Hash size={13} /> Dispatch Number {editable && <em>*</em>}</label>
            <div className="dp-ticket-number">
              {numberLoading ? <span className="dp-skel" /> : editable ? (
                <input
                  id="dp-number-input" ref={numberRef} className={`dp-ticket-input is-${numberState.status}`}
                  value={number} onChange={(e) => { setNumber(e.target.value); setError(''); }}
                  spellCheck={false} autoComplete="off" maxLength={40} placeholder="YKPL/ADM/REC/2026/12/305"
                  aria-invalid={['invalid', 'taken'].includes(numberState.status)}
                  aria-describedby="dp-number-status"
                />
              ) : (number || '—')}
            </div>
            {editable && !numberLoading && (
              <div className="dp-number-row">
                <span id="dp-number-status" className={`dp-number-status is-${numberState.status}`} aria-live="polite">
                  {numberState.status === 'checking' && <><Loader2 size={13} className="dp-spin" /> Checking…</>}
                  {numberState.status === 'ok' && <><CheckCircle2 size={13} /> {numberState.message}</>}
                  {['taken', 'invalid'].includes(numberState.status) && <><AlertCircle size={13} /> {numberState.message}</>}
                </span>
                {suggested && !sameNumber(number, suggested) && (isNew || numberState.status === 'taken') && (
                  <button type="button" className="dp-link-btn" onClick={applyNextNumber}>
                    <RotateCcw size={12} /> Use next number
                  </button>
                )}
              </div>
            )}
          </div>

          {/* ISO document ID: YKPL/<department>/<type>/<year>/<month>/<running number> */}
          {showPickers && (
            <div className="dp-grid">
              <div className="dp-field">
                <span><Building2 size={13} /> Department {editable && <em>*</em>}</span>
                <ThemedSelect value={dept} onChange={(e) => pickDept(e.target.value)} disabled={!editable} aria-label="Department">
                  {departments.map((d) => <option key={d.code} value={d.code}>{d.code} · {d.label}</option>)}
                </ThemedSelect>
              </div>
              <div className="dp-field">
                <span><Tags size={13} /> Document Type {editable && <em>*</em>}</span>
                <ThemedSelect value={docType} onChange={(e) => pickType(e.target.value)} disabled={!editable} aria-label="Document type">
                  {docTypes.map((t) => <option key={t.code} value={t.code}>{t.code} · {t.label}</option>)}
                </ThemedSelect>
              </div>
            </div>
          )}
          {showPickers && editable && (
            <p className="dp-id-hint">
              Year and month come from the dispatch date. The last number keeps counting up whatever the department or type.
            </p>
          )}

          <div className="dp-grid">
            <label className="dp-field">
              <span><CalendarDays size={13} /> Dispatch Date</span>
              <input type="date" value={date} onChange={(e) => pickDate(e.target.value)} disabled={!editable} max="2099-12-31" />
            </label>
            <div className="dp-field">
              <span><UserRound size={13} /> Dispatched By</span>
              <div className="dp-readonly">
                {sender.name}
                {sender.email && <small>{sender.email}</small>}
              </div>
            </div>
          </div>

          <label className="dp-field">
            <span><FileText size={13} /> Details {editable && <em>*</em>}</span>
            <textarea
              ref={detailsRef} rows={4} value={details} maxLength={2000} disabled={!editable}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="e.g. Letter to GovTech Agency for the eCMS AMC renewal"
            />
            {editable && <small className="dp-count">{details.length}/2000</small>}
          </label>

          <div className="dp-field">
            <span><Paperclip size={13} /> Attachment</span>
            <div className="dp-file-row">
              {file ? (
                <span className="dp-file-chip"><Paperclip size={13} />{file.name}
                  <button type="button" onClick={() => setFile(null)} aria-label="Remove selected file"><X size={12} /></button>
                </span>
              ) : existingFile ? (
                <span className="dp-file-chip">
                  <a href={fileUrl(existingFile.file)} target="_blank" rel="noreferrer"><Paperclip size={13} />{existingFile.file_name}</a>
                  {editable && <button type="button" onClick={() => setRemoveFile(true)} aria-label="Remove attachment"><X size={12} /></button>}
                </span>
              ) : (
                <span className="dp-muted">No file attached</span>
              )}
              {editable && (
                <>
                  <ThemeButton variant="ghost" size="md" type="button" className="dp-ghost-btn" onClick={() => fileRef.current?.click()}>
                    {file || existingFile ? 'Replace' : 'Attach file'}
                  </ThemeButton>
                  <input ref={fileRef} type="file" hidden accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png" onChange={pickFile} />
                </>
              )}
            </div>
            {editable && <small className="dp-hint">PDF, Word, Excel or image · max 10 MB</small>}
          </div>

          {error && <div className="dp-error" role="alert">{error}</div>}
        </div>

        <footer className="dp-modal-foot">
          {!isNew && item.can_delete && (
            <ThemeButton variant="soft-danger" size="md" icon={Trash2} type="button" className="dp-danger-btn" onClick={remove} disabled={saving} text="Delete" />
          )}
          <span className="dp-spacer" />
          <ThemeButton variant="ghost" size="md" type="button" className="dp-ghost-btn" onClick={onClose} disabled={saving}>{editable ? 'Cancel' : 'Close'}</ThemeButton>
          {editable && (
            <ThemeButton
              type="submit" className="dp-primary-btn" icon={isNew ? Send : Save}
              text={isNew ? 'Save Dispatch' : 'Save Changes'} loading={saving}
            />
          )}
        </footer>
      </form>
    </div>
  );
};

/* ------------------------------------------------------------------ page */
const Dispatch = () => {
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [year, setYear] = useState('');
  const [mine, setMine] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState('');
  const [highlight, setHighlight] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => { setSearch(searchInput.trim()); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const load = useCallback(() => {
    setLoading(true);
    const params = { page, page_size: PAGE_SIZE };
    if (search) params.search = search;
    if (year) params.year = year;
    if (mine) params.mine = 1;
    return axios.get(`${API_ORIGIN}/api/dispatches/`, { ...auth(), params })
      .then((r) => { setData(r.data); setError(''); if (r.data.page !== page) setPage(r.data.page); })
      .catch((err) => setError(apiError(err, 'Could not load the dispatch register.')))
      .finally(() => setLoading(false));
  }, [page, search, year, mine]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const closeModal = useCallback(() => setModal(null), []);

  const handleSaved = (row, isNew) => {
    setModal(null);
    setToast(isNew ? `Saved as ${row.dispatch_number}` : `${row.dispatch_number} updated`);
    setHighlight(row.id);
    if (isNew && (page !== 1 || search || year || mine)) {
      setSearchInput(''); setSearch(''); setYear(''); setMine(false); setPage(1);
    } else {
      load();
    }
  };

  const handleDeleted = (row) => {
    setModal(null);
    setToast(`${row.dispatch_number} deleted`);
    load();
  };

  const rows = data?.results || [];
  const stats = data?.stats;
  const from = data && data.count ? (data.page - 1) * data.page_size + 1 : 0;
  const to = data ? Math.min(data.page * data.page_size, data.count) : 0;
  const pages = useMemo(() => (data ? pageList(data.page, data.total_pages) : []), [data]);
  const filtered = Boolean(search || year || mine);

  const openRow = (row) => setModal({ mode: 'view', item: row });

  return (
    <>
      <style>{CSS}</style>
      <div className="dp-root">
        <div className="dp-header">
          <div>
            <div className="dp-eyebrow">YANG KHOR HUMAN RESOURCE OFFICE</div>
            <h1 className="dp-title">Dispatch Register</h1>
            <p className="dp-subtitle">Record outgoing letters by dispatch number. Click a row to see its details.</p>
            <div className="dp-rule" />
          </div>
          <ThemeButton variant="primary" size="lg" icon={Plus} type="button" className="dp-new-btn" onClick={() => setModal({ mode: 'new' })} text="New Dispatch" />
        </div>

        <div className="dp-stats">
          <div className="dp-stat"><div className="dp-stat-icon"><Layers size={18} /></div><div><span>Total Dispatches</span><strong>{stats ? stats.total.toLocaleString() : '—'}</strong></div></div>
          <div className="dp-stat"><div className="dp-stat-icon sky"><CalendarRange size={18} /></div><div><span>This Year</span><strong>{stats ? stats.this_year.toLocaleString() : '—'}</strong></div></div>
          <div className="dp-stat"><div className="dp-stat-icon gold"><UserRound size={18} /></div><div><span>Sent by Me</span><strong>{stats ? stats.mine.toLocaleString() : '—'}</strong></div></div>
          <div className="dp-stat next"><div className="dp-stat-icon"><Hash size={18} /></div><div><span>Next Number</span><strong className="dp-mono">{stats ? (stats.next_sequence ? `No. ${String(stats.next_sequence).padStart(3, '0')}` : stats.next_number) : '—'}</strong></div></div>
        </div>

        <div className="dp-card">
          <div className="dp-toolbar">
            <div className="dp-search">
              <Search size={16} />
              <input
                type="search" value={searchInput} onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search number, details or sender…" aria-label="Search dispatches"
              />
            </div>
            <ThemedSelect size="sm" className="dp-select" value={year} onChange={(e) => { setYear(e.target.value); setPage(1); }} aria-label="Filter by year">
              <option value="">All years</option>
              {(data?.years || []).map((y) => <option key={y} value={y}>{y}</option>)}
            </ThemedSelect>
            <label className={`dp-toggle${mine ? ' on' : ''}`}>
              <input type="checkbox" checked={mine} onChange={(e) => { setMine(e.target.checked); setPage(1); }} />
              <UserRound size={14} /> Only mine
            </label>
          </div>

          {error && <div className="dp-error dp-error-bar" role="alert">{error} <ThemeButton variant="ghost" size="xs" onClick={load} text="Retry" /></div>}

          <div className={`dp-table-wrap${loading && data ? ' is-loading' : ''}`}>
            <table className="dp-table yk-stack">
              <thead>
                <tr>
                  <th style={{ width: 56 }}>#</th>
                  <th style={{ width: 250 }}>Dispatch No.</th>
                  <th style={{ width: 130 }}>Date</th>
                  <th>Details</th>
                  <th style={{ width: 230 }}>Dispatched By</th>
                  <th style={{ width: 70 }} aria-label="Attachment"><Paperclip size={13} /></th>
                </tr>
              </thead>
              <tbody>
                {!data && loading && Array.from({ length: 6 }).map((_, i) => (
                  <tr key={`sk-${i}`} className="dp-skel-row"><td colSpan={6}><span className="dp-skel" /></td></tr>
                ))}
                {data && rows.length === 0 && (
                  <tr><td colSpan={6}>
                    <div className="dp-empty"><Inbox size={34} />
                      <strong>{filtered ? 'No dispatches match your filters' : 'No dispatches yet'}</strong>
                      <span>{filtered ? 'Try a different search or year.' : 'Click “New Dispatch” to record the first one.'}</span>
                    </div>
                  </td></tr>
                )}
                {rows.map((row, i) => {
                  const s = senderOf(row);
                  return (
                    <tr
                      key={row.id} tabIndex={0} className={highlight === row.id ? 'dp-flash' : ''}
                      onClick={() => openRow(row)}
                      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openRow(row); } }}
                    >
                      <td data-label="#" className="dp-muted">{from + i}</td>
                      <td className="yk-stack-head"><span className="dp-number">{row.dispatch_number}</span></td>
                      <td data-label="Date" className={row.dispatch_date ? '' : 'dp-muted'}>{fmtDate(row.dispatch_date)}</td>
                      <td data-label="Details"><div className={`dp-details${row.details ? '' : ' dp-muted'}`}>{row.details || 'No details recorded'}</div></td>
                      <td data-label="Dispatched By">
                        <div className="dp-sender">
                          <span className={`dp-avatar${s.linked ? '' : ' ghost'}`}>{initials(s.name)}</span>
                          <div><strong>{s.name}</strong><small>{s.email}</small></div>
                        </div>
                      </td>
                      <td data-label="Attachment">
                        {row.file ? (
                          <a className="dp-attach" href={fileUrl(row.file)} target="_blank" rel="noreferrer"
                             onClick={(e) => e.stopPropagation()} title={row.file_name} aria-label={`Open ${row.file_name}`}>
                            <Paperclip size={14} />
                          </a>
                        ) : <span className="dp-muted">—</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {data && data.count > 0 && (
            <div className="dp-pager">
              <span className="dp-pager-info">Showing <strong>{from}–{to}</strong> of <strong>{data.count.toLocaleString()}</strong></span>
              <nav className="dp-pages" aria-label="Pagination">
                <button type="button" onClick={() => setPage(data.page - 1)} disabled={data.page <= 1} aria-label="Previous page"><ChevronLeft size={16} /></button>
                {pages.map((p) => (typeof p === 'string'
                  ? <span key={p} className="dp-gap">…</span>
                  : <button type="button" key={p} className={p === data.page ? 'active' : ''} aria-current={p === data.page ? 'page' : undefined} onClick={() => setPage(p)}>{p}</button>))}
                <button type="button" onClick={() => setPage(data.page + 1)} disabled={data.page >= data.total_pages} aria-label="Next page"><ChevronRight size={16} /></button>
              </nav>
            </div>
          )}
        </div>
      </div>

      {modal && (
        <DispatchModal mode={modal.mode} item={modal.item} options={{ departments: data?.departments, doc_types: data?.doc_types }}
          onClose={closeModal} onSaved={handleSaved} onDeleted={handleDeleted} />
      )}
      {toast && <div className="dp-toast" role="status"><Send size={15} /> {toast}</div>}
    </>
  );
};

const CSS = `
.dp-root { --navy:#0F2B48; --indigo:#2d358b; --sky:#2a9acb; --sky-2:#38b6e8; --gold:#C99A32; --ink:#1F2A37; --muted:#6B7280; --line:#E5E7EB;
  font-family:"Segoe UI",Roboto,Helvetica,Arial,sans-serif; color:var(--ink); padding:8px 4px 60px; }
.dp-root *, .dp-overlay * { box-sizing:border-box; }
.dp-header { display:flex; justify-content:space-between; align-items:flex-start; gap:16px; flex-wrap:wrap; margin-bottom:22px; }
.dp-eyebrow { color:var(--gold); font-size:10px; font-weight:700; letter-spacing:1.6px; margin-bottom:7px; }
.dp-title { margin:0; color:var(--navy); font-family:Georgia,"Times New Roman",serif; font-size:30px; line-height:1.15; font-weight:700; }
.dp-subtitle { margin:8px 0 0; color:var(--muted); font-size:13px; }
.dp-rule { width:72px; height:2px; margin-top:16px; position:relative; border-radius:2px; background:linear-gradient(90deg,#38b6e8,rgba(42,154,203,0)); }
.dp-rule::after { content:""; position:absolute; left:-3px; top:-3px; width:8px; height:8px; background:#38b6e8; transform:rotate(45deg); box-shadow:0 0 8px rgba(56,182,232,.7); }
.dp-new-btn, .dp-primary-btn { display:inline-flex; align-items:center; gap:9px; border:0; border-radius:11px; background:linear-gradient(100deg,#2d358b,#2f5ea8 55%,#2a9acb); color:#fff; font-weight:700; cursor:pointer; font-family:inherit; box-shadow:0 10px 22px rgba(45,53,139,.28); transition:transform .18s ease, box-shadow .18s ease; }
.dp-new-btn { height:46px; padding:0 22px; margin-top:6px; font-size:13px; letter-spacing:.6px; text-transform:uppercase; }
.dp-new-btn:hover, .dp-primary-btn:hover:not(:disabled) { transform:translateY(-2px); box-shadow:0 14px 28px rgba(45,53,139,.34); }
.dp-new-btn:focus-visible, .dp-primary-btn:focus-visible { outline:2px solid var(--sky); outline-offset:3px; }

.dp-stats { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:16px; margin-bottom:22px; }
.dp-stat { display:flex; align-items:center; gap:14px; padding:18px; background:#fff; border:1px solid var(--line); border-radius:14px; box-shadow:0 4px 18px rgba(20,43,62,.05); position:relative; overflow:hidden; }
.dp-stat::before { content:""; position:absolute; inset:0 0 auto; height:3px; background:linear-gradient(90deg,#2d358b,#2a9acb); }
.dp-stat-icon { flex:none; width:40px; height:40px; border-radius:11px; display:grid; place-items:center; color:var(--indigo); background:#EEF0FB; }
.dp-stat-icon.sky { color:#1f7fae; background:#E6F5FB; }
.dp-stat-icon.gold { color:#a87b16; background:#FCF5E7; }
.dp-stat span { display:block; color:var(--muted); font-size:10.5px; font-weight:700; text-transform:uppercase; letter-spacing:.6px; }
.dp-stat strong { display:block; margin-top:3px; color:var(--navy); font-size:22px; font-weight:700; }
.dp-stat.next { background:linear-gradient(120deg,#f6f8ff,#eef8fd); }
.dp-mono { font-family:"Cascadia Mono",Consolas,monospace; font-size:15px !important; letter-spacing:.2px; }

.dp-card { background:#fff; border:1px solid var(--line); border-radius:14px; box-shadow:0 4px 18px rgba(20,43,62,.05); overflow:hidden; }
.dp-toolbar { display:flex; gap:12px; align-items:center; padding:16px; border-bottom:1px solid var(--line); flex-wrap:wrap; }
.dp-search { flex:1 1 280px; display:flex; align-items:center; gap:9px; height:40px; padding:0 13px; border:1px solid var(--line); border-radius:10px; color:var(--muted); background:#FAFBFC; transition:border-color .15s, box-shadow .15s; }
.dp-search:focus-within { border-color:var(--sky); box-shadow:0 0 0 3px rgba(42,154,203,.15); background:#fff; }
.dp-search input { flex:1; border:0; outline:0; background:transparent; font:inherit; font-size:13px; color:var(--ink); }
.dp-select { height:40px; padding:0 12px; border:1px solid var(--line); border-radius:10px; font:inherit; font-size:13px; color:var(--ink); background:#fff; cursor:pointer; }
.dp-select:focus { outline:0; border-color:var(--sky); box-shadow:0 0 0 3px rgba(42,154,203,.15); }
.dp-toggle { display:inline-flex; align-items:center; gap:7px; height:40px; padding:0 14px; border:1px solid var(--line); border-radius:10px; font-size:13px; color:var(--muted); cursor:pointer; user-select:none; }
.dp-toggle input { position:absolute; opacity:0; pointer-events:none; }
.dp-toggle.on { color:var(--indigo); border-color:#c7cbef; background:#EEF0FB; font-weight:600; }
.dp-toggle:focus-within { box-shadow:0 0 0 3px rgba(42,154,203,.15); }

.dp-table-wrap { overflow-x:auto; transition:opacity .15s; }
.dp-table-wrap.is-loading { opacity:.55; pointer-events:none; }
.dp-table { width:100%; min-width:860px; border-collapse:collapse; }
.dp-table thead th { padding:12px 16px; background:#F9FAFB; color:var(--muted); font-size:10.5px; font-weight:700; text-align:left; text-transform:uppercase; letter-spacing:.6px; border-bottom:1px solid var(--line); white-space:nowrap; }
.dp-table tbody td { padding:13px 16px; border-bottom:1px solid #F1F3F6; vertical-align:middle; font-size:13px; color:#4B5563; }
.dp-table tbody tr { cursor:pointer; transition:background .15s ease; }
.dp-table tbody tr:hover { background:#F5F9FD; }
.dp-table tbody tr:focus-visible { outline:2px solid var(--sky); outline-offset:-2px; background:#F5F9FD; }
.dp-table tbody tr.dp-skel-row, .dp-table tbody tr.dp-skel-row:hover { cursor:default; background:none; }
.dp-table tbody tr:last-child td { border-bottom:none; }
.dp-number { display:inline-block; padding:4px 9px; border-radius:7px; background:#EEF0FB; color:var(--indigo); font-family:"Cascadia Mono",Consolas,monospace; font-size:12px; font-weight:600; white-space:nowrap; }
.dp-details { display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; color:var(--ink); line-height:1.45; white-space:pre-line; }
.dp-muted { color:#9CA3AF; }
.dp-sender { display:flex; align-items:center; gap:10px; min-width:0; }
.dp-sender strong { display:block; color:var(--ink); font-size:13px; font-weight:600; }
.dp-sender small { display:block; color:var(--muted); font-size:11px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:170px; }
.dp-avatar { flex:none; width:32px; height:32px; border-radius:50%; display:grid; place-items:center; font-size:11px; font-weight:700; color:#fff; background:linear-gradient(135deg,#2d358b,#2a9acb); }
.dp-avatar.ghost { color:var(--indigo); background:#EEF0FB; }
.dp-attach { display:inline-grid; place-items:center; width:30px; height:30px; border-radius:8px; color:var(--sky); background:#E6F5FB; }
.dp-attach:hover { background:#d3eef9; }
.dp-flash { animation:dp-flash 2.2s ease; }
@keyframes dp-flash { 0%,40% { background:#FFF7DD; } 100% { background:transparent; } }
.dp-empty { display:flex; flex-direction:column; align-items:center; gap:6px; padding:46px 0; color:var(--muted); text-align:center; }
.dp-empty svg { color:#C5CBD6; margin-bottom:4px; }
.dp-empty strong { color:var(--ink); font-size:14px; }
.dp-skel { display:block; height:14px; border-radius:6px; background:linear-gradient(90deg,#eef1f5,#f8f9fb,#eef1f5); background-size:200% 100%; animation:dp-shimmer 1.2s linear infinite; }
@keyframes dp-shimmer { to { background-position:-200% 0; } }

.dp-pager { display:flex; justify-content:space-between; align-items:center; gap:12px; padding:14px 16px; border-top:1px solid var(--line); flex-wrap:wrap; background:#FCFDFE; }
.dp-pager-info { font-size:12.5px; color:var(--muted); }
.dp-pager-info strong { color:var(--ink); }
.dp-pages { display:flex; align-items:center; gap:5px; flex-wrap:wrap; }
.dp-pages button { min-width:34px; height:34px; padding:0 8px; display:inline-grid; place-items:center; border:1px solid var(--line); border-radius:9px; background:#fff; color:var(--ink); font:inherit; font-size:13px; font-weight:600; cursor:pointer; transition:all .15s; }
.dp-pages button:hover:not(:disabled):not(.active) { border-color:var(--sky); color:var(--sky); }
.dp-pages button:focus-visible { outline:2px solid var(--sky); outline-offset:2px; }
.dp-pages button.active { border-color:transparent; color:#fff; background:linear-gradient(100deg,#2d358b,#2a9acb); box-shadow:0 6px 14px rgba(45,53,139,.25); }
.dp-pages button:disabled { opacity:.4; cursor:not-allowed; }
.dp-gap { padding:0 4px; color:var(--muted); }

.dp-error { padding:11px 14px; border-radius:10px; background:#FEF2F2; border:1px solid #FECACA; color:#B91C1C; font-size:13px; }
.dp-error-bar { margin:14px 16px 0; display:flex; justify-content:space-between; align-items:center; }
.dp-error-bar button { border:0; background:none; color:#B91C1C; font-weight:700; cursor:pointer; text-decoration:underline; }

.dp-overlay { position:fixed; inset:0; z-index:1200; display:flex; align-items:center; justify-content:center; padding:20px; background:rgba(15,23,42,.5); backdrop-filter:blur(3px); animation:dp-fade .18s ease; font-family:"Segoe UI",Roboto,Helvetica,Arial,sans-serif; }
.dp-modal { width:100%; max-width:620px; max-height:calc(100vh - 40px); display:flex; flex-direction:column; background:#fff; border-radius:18px; overflow:hidden; box-shadow:0 30px 80px rgba(15,23,42,.35); animation:dp-pop .22s cubic-bezier(.2,.9,.3,1.2); }
@keyframes dp-fade { from { opacity:0; } }
@keyframes dp-pop { from { opacity:0; transform:translateY(12px) scale(.98); } }
.dp-modal-head { display:flex; align-items:center; gap:14px; padding:20px 22px; border-bottom:1px solid var(--line); background:linear-gradient(120deg,#f7f8ff,#eef8fd); }
.dp-modal-head h2 { margin:0; color:#0F2B48; font-family:Georgia,"Times New Roman",serif; font-size:21px; }
.dp-modal-head p { margin:3px 0 0; color:#6B7280; font-size:12.5px; }
.dp-modal-head > div:nth-child(2) { flex:1; }
.dp-modal-icon { flex:none; width:42px; height:42px; border-radius:12px; display:grid; place-items:center; color:#fff; background:linear-gradient(135deg,#2d358b,#2a9acb); box-shadow:0 8px 18px rgba(45,53,139,.3); }
.dp-icon-btn { flex:none; width:36px; height:36px; display:grid; place-items:center; border:1px solid #E5E7EB; border-radius:10px; background:#fff; color:#6B7280; cursor:pointer; }
.dp-icon-btn:hover:not(:disabled) { color:#0F2B48; border-color:#c7cbef; }
.dp-modal-body { padding:20px 22px; overflow-y:auto; display:flex; flex-direction:column; gap:16px; }
.dp-ticket { position:relative; padding:16px 18px; border-radius:14px; border:1.5px dashed #b9c6ea; background:repeating-linear-gradient(135deg,#fbfcff 0 10px,#f6f8fe 10px 20px); }
.dp-ticket-label { display:flex; align-items:center; gap:5px; color:#6B7280; font-size:10.5px; font-weight:700; letter-spacing:.7px; text-transform:uppercase; }
.dp-ticket-number { margin-top:6px; min-height:30px; display:flex; align-items:center; color:#2d358b; font-family:"Cascadia Mono",Consolas,monospace; font-size:clamp(16px, 4.4vw, 22px); font-weight:700; letter-spacing:.4px; }
.dp-ticket-number .dp-skel { width:220px; height:22px; }
.dp-ticket-label em { color:#DC2626; font-style:normal; }
.dp-ticket-input { width:100%; padding:2px 0 4px; border:0; border-bottom:2px dashed transparent; background:transparent; outline:0;
  color:#2d358b; font-family:"Cascadia Mono",Consolas,monospace; font-size:24px; font-weight:700; letter-spacing:.4px; transition:border-color .15s; }
.dp-ticket-input:hover { border-bottom-color:#c7cbef; }
.dp-ticket-input:focus { border-bottom-color:#2a9acb; }
.dp-ticket-input.is-taken, .dp-ticket-input.is-invalid { color:#b91c1c; border-bottom-color:#f87171; }
.dp-ticket-input::placeholder { color:#b9c1d9; }
.dp-number-row { display:flex; align-items:center; justify-content:space-between; gap:10px; min-height:20px; margin-top:6px; flex-wrap:wrap; }
.dp-number-status { display:inline-flex; align-items:center; gap:5px; font-size:12px; font-weight:600; color:#6B7280; }
.dp-number-status.is-ok { color:#15803d; }
.dp-number-status.is-taken, .dp-number-status.is-invalid { color:#b91c1c; }
.dp-link-btn { display:inline-flex; align-items:center; gap:5px; padding:4px 10px; border:1px solid #c7cbef; border-radius:999px; background:#fff; color:#2d358b; font:inherit; font-size:11.5px; font-weight:700; cursor:pointer; }
.dp-link-btn:hover { background:#EEF0FB; }
.dp-link-btn:focus-visible { outline:2px solid #2a9acb; outline-offset:2px; }
.dp-grid { display:grid; grid-template-columns:1fr 1fr; gap:14px; }
.dp-field { display:flex; flex-direction:column; gap:6px; position:relative; }
.dp-field > span { display:flex; align-items:center; gap:6px; color:#374151; font-size:11.5px; font-weight:700; letter-spacing:.3px; text-transform:uppercase; }
.dp-field > span svg { color:#2a9acb; }
.dp-id-hint { margin:-4px 0 0; color:#6B7280; font-size:11.5px; line-height:1.5; }
.dp-field em { color:#DC2626; font-style:normal; }
.dp-field input, .dp-field textarea { width:100%; padding:10px 12px; border:1px solid #E5E7EB; border-radius:10px; font:inherit; font-size:13.5px; color:#1F2A37; background:#fff; transition:border-color .15s, box-shadow .15s; }
.dp-field textarea { resize:vertical; min-height:96px; line-height:1.5; }
.dp-field input:focus, .dp-field textarea:focus { outline:0; border-color:#2a9acb; box-shadow:0 0 0 3px rgba(42,154,203,.15); }
.dp-field input:disabled, .dp-field textarea:disabled { background:#F9FAFB; color:#374151; }
.dp-readonly { min-height:42px; padding:9px 12px; border:1px solid #E5E7EB; border-radius:10px; background:#F9FAFB; font-size:13.5px; color:#1F2A37; font-weight:600; }
.dp-readonly small { display:block; font-weight:400; color:#6B7280; font-size:11px; }
.dp-count { position:absolute; right:10px; bottom:8px; color:#9CA3AF; font-size:10.5px; }
.dp-hint { color:#9CA3AF; font-size:11px; }
.dp-file-row { display:flex; align-items:center; gap:10px; flex-wrap:wrap; }
.dp-file-chip { display:inline-flex; align-items:center; gap:6px; max-width:100%; padding:6px 8px 6px 11px; border-radius:9px; background:#EEF0FB; color:#2d358b; font-size:12.5px; font-weight:600; }
.dp-file-chip a { display:inline-flex; align-items:center; gap:6px; color:inherit; text-decoration:none; overflow:hidden; text-overflow:ellipsis; }
.dp-file-chip a:hover { text-decoration:underline; }
.dp-file-chip button { display:grid; place-items:center; width:20px; height:20px; border:0; border-radius:6px; background:rgba(45,53,139,.1); color:#2d358b; cursor:pointer; }
.dp-modal-foot { display:flex; align-items:center; gap:10px; padding:16px 22px; border-top:1px solid #E5E7EB; background:#FCFDFE; }
.dp-spacer { flex:1; }
.dp-ghost-btn { height:40px; padding:0 16px; border:1px solid #E5E7EB; border-radius:10px; background:#fff; color:#374151; font:inherit; font-size:13px; font-weight:600; cursor:pointer; }
.dp-ghost-btn:hover:not(:disabled) { border-color:#2a9acb; color:#1f7fae; }
.dp-primary-btn { height:40px; padding:0 18px; font-size:13px; }
.dp-primary-btn:disabled { opacity:.7; cursor:progress; }
.dp-danger-btn { display:inline-flex; align-items:center; gap:6px; height:40px; padding:0 14px; border:1px solid #FECACA; border-radius:10px; background:#fff; color:#B91C1C; font:inherit; font-size:13px; font-weight:600; cursor:pointer; }
.dp-danger-btn:hover:not(:disabled) { background:#FEF2F2; }
.dp-spin { animation:dp-rot .8s linear infinite; }
@keyframes dp-rot { to { transform:rotate(360deg); } }
.dp-toast { position:fixed; right:24px; bottom:24px; z-index:1300; display:flex; align-items:center; gap:8px; padding:12px 18px; border-radius:12px; background:#0F2B48; color:#fff; font-size:13px; font-weight:600; box-shadow:0 14px 34px rgba(15,23,42,.3); animation:dp-pop .25s ease; }

@media (max-width:1100px) { .dp-stats { grid-template-columns:repeat(2,minmax(0,1fr)); } }
@media (max-width:640px) {
  .dp-stats, .dp-grid { grid-template-columns:1fr; }
  .dp-new-btn { width:100%; justify-content:center; }
  .dp-pager { justify-content:center; }
}
@media (prefers-reduced-motion: reduce) {
  .dp-overlay, .dp-modal, .dp-toast, .dp-flash, .dp-skel { animation:none !important; }
  .dp-new-btn:hover, .dp-primary-btn:hover { transform:none; }
}
`;

export default Dispatch;
