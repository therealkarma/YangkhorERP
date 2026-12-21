import React, { useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import {
  X, Search, Check, Paperclip, UserRound, MapPin, Phone, CalendarDays, Send, ChevronDown, Info,
} from 'lucide-react';
import { API_ORIGIN } from '../config';
import ESignature from './ESignature';
import ThemeButton from './ThemeButton';
import { defaultAvatar } from './UserAvatar';
import companyLogo from '../assets/yangkhor-logo.jpeg';

// Bundled with the app so the logo shows even when yangkhor.com is unreachable.
const LOGO_URL = companyLogo;

// Order and wording follow the "Leave Request and Approval Form".
const LEAVE_TYPES = [
  { value: 'CASUAL', label: 'Casual Leave' },
  { value: 'MATERNITY', label: 'Maternity Leave', evidence: true, gender: 'FEMALE' },
  { value: 'PATERNITY', label: 'Paternity Leave', evidence: true, gender: 'MALE' },
  { value: 'MEDICAL', label: 'Medical Leave', evidence: true },
  { value: 'ANNUAL', label: 'Annual / Earned Leave' },
  { value: 'PREPARATORY', label: 'Preparatory Leave' },
  { value: 'OTHER', label: 'Any other leave' },
];

const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem('access_token')}` } });
const mediaUrl = (src) => (!src ? null : /^https?:/.test(src) ? src : `${API_ORIGIN}${src}`);
const initials = (name = '') =>
  name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || '?';

// Calendar days from start to end, both included.
const daysBetween = (a, b) => {
  if (!a || !b) return '';
  const d = (new Date(`${b}T00:00:00`) - new Date(`${a}T00:00:00`)) / 86400000;
  return d >= 0 ? String(d + 1) : '';
};

const todayLong = () =>
  new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

const css = `
.lrf-overlay { position: fixed; inset: 0; z-index: 1200; display: flex; align-items: flex-start; justify-content: center;
  padding: 28px 16px; overflow-y: auto; background: rgba(15, 20, 60, .55); backdrop-filter: blur(3px); animation: lrf-fade .2s ease both; }
@keyframes lrf-fade { from { opacity: 0; } to { opacity: 1; } }
.lrf-modal { position: relative; width: 100%; max-width: 880px; background: #fff; border-radius: 18px; overflow: hidden;
  box-shadow: 0 30px 80px rgba(10, 14, 50, .35); animation: lrf-rise .25s ease both; font-family: "Segoe UI", Roboto, Arial, sans-serif; color: #1f2a37; }
@keyframes lrf-rise { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
.lrf-head { display: flex; align-items: center; gap: 16px; padding: 20px 26px; border-bottom: 1px solid rgba(45, 53, 139, .12);
  background: linear-gradient(180deg, #fff, #f6f8fe); position: relative; }
.lrf-head::after { content: ""; position: absolute; left: 0; right: 0; bottom: -1px; height: 3px; background: linear-gradient(90deg, #2d358b, #2a9acb 55%, #e8b923); }
.lrf-logo { width: 56px; height: 56px; border-radius: 50%; object-fit: contain; background: #fff; box-shadow: 0 0 0 2px #2d358b, 0 0 0 4px rgba(232, 185, 35, .55); }
.lrf-org { flex: 1; min-width: 0; }
.lrf-org-name { color: #2a9acb; font-weight: 800; letter-spacing: 1.2px; font-size: 15px; }
.lrf-org-sub { color: #5f668f; font-size: 11.5px; margin-top: 2px; }
.lrf-title { margin: 6px 0 0; color: #1b2150; font-size: 18px; font-weight: 800; letter-spacing: .4px; }
.lrf-close { width: 38px; height: 38px; border-radius: 10px; border: 1px solid rgba(45, 53, 139, .18); background: #fff; color: #2d358b;
  display: inline-flex; align-items: center; justify-content: center; cursor: pointer; align-self: flex-start; }
.lrf-close:hover { background: rgba(42, 154, 203, .08); }
.lrf-body { padding: 22px 26px 8px; display: grid; gap: 22px; }
.lrf-sec-title { margin: 0 0 12px; display: flex; align-items: center; gap: 8px; color: #2d358b; font-size: 11px; font-weight: 800;
  letter-spacing: 1.4px; text-transform: uppercase; }
.lrf-sec-title::after { content: ""; flex: 1; height: 1px; background: linear-gradient(90deg, rgba(45, 53, 139, .2), transparent); }
.lrf-grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
.lrf-grid3 { display: grid; grid-template-columns: 1fr 1fr 150px; gap: 14px; }
.lrf-field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.lrf-label { color: #4b5563; font-size: 11.5px; font-weight: 700; letter-spacing: .4px; text-transform: uppercase; }
.lrf-label em { color: #dc2626; font-style: normal; }
.lrf-input, .lrf-textarea { width: 100%; padding: 11px 13px; border: 1.5px solid #e5e7eb; border-radius: 10px; background: #fff; color: #1f2a37;
  font-size: 13.5px; font-family: inherit; outline: none; transition: border-color .16s ease, box-shadow .16s ease; }
.lrf-input:focus, .lrf-textarea:focus { border-color: #2a9acb; box-shadow: 0 0 0 3px rgba(42, 154, 203, .15); }
.lrf-input[readonly] { background: #f6f8fe; color: #1b2150; font-weight: 600; border-color: rgba(45, 53, 139, .12); }
.lrf-textarea { min-height: 86px; resize: vertical; line-height: 1.55; }
.lrf-hint { color: #8a90b0; font-size: 11px; }
.lrf-types { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 10px; }
.lrf-type { position: relative; display: flex; align-items: center; gap: 10px; padding: 11px 12px; border-radius: 11px; cursor: pointer;
  border: 1.5px solid #e5e7eb; background: #fff; transition: border-color .16s ease, background .16s ease, box-shadow .16s ease; }
.lrf-type:hover { border-color: rgba(42, 154, 203, .55); }
.lrf-type input { position: absolute; opacity: 0; pointer-events: none; }
.lrf-type-box { width: 20px; height: 20px; flex: 0 0 20px; border-radius: 6px; border: 1.5px solid #c3c8df; display: inline-flex;
  align-items: center; justify-content: center; color: #fff; transition: background .16s ease, border-color .16s ease; }
.lrf-type-text { display: flex; flex-direction: column; gap: 2px; font-size: 13px; font-weight: 600; color: #1b2150; }
.lrf-type-text small { color: #b45309; font-size: 10.5px; font-weight: 600; }
.lrf-type.on { border-color: #2d358b; background: rgba(45, 53, 139, .05); box-shadow: 0 6px 14px rgba(45, 53, 139, .1); }
.lrf-type.on .lrf-type-box { background: linear-gradient(135deg, #2d358b, #2a9acb); border-color: transparent; }
.lrf-type:has(input:focus-visible) { outline: 2px solid #2a9acb; outline-offset: 2px; }
.lrf-upload { display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-radius: 11px; border: 1.5px dashed #f0c674;
  background: #fffbeb; cursor: pointer; }
.lrf-upload.ok { border-color: #22c55e; background: #f0fdf4; }
.lrf-upload input { display: none; }
.lrf-upload span { flex: 1; min-width: 0; font-size: 12.5px; color: #92400e; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.lrf-upload.ok span { color: #166534; }
.lrf-picker { position: relative; }
.lrf-search { position: relative; }
.lrf-search svg { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: #8a90b0; pointer-events: none; }
.lrf-search .lrf-input { padding-left: 38px; }
.lrf-list { position: absolute; z-index: 5; left: 0; right: 0; top: calc(100% + 6px); max-height: 280px; overflow-y: auto; margin: 0; padding: 6px;
  list-style: none; background: #fff; border: 1px solid rgba(45, 53, 139, .15); border-radius: 12px; box-shadow: 0 18px 40px rgba(31, 37, 102, .18); }
.lrf-opt { display: flex; align-items: center; gap: 11px; padding: 9px 10px; border-radius: 9px; cursor: pointer; }
.lrf-opt.active, .lrf-opt:hover { background: rgba(42, 154, 203, .09); }
.lrf-av { width: 36px; height: 36px; flex: 0 0 36px; border-radius: 50%; overflow: hidden; display: inline-flex; align-items: center; justify-content: center;
  background: rgba(45, 53, 139, .09); color: #2d358b; font-size: 12px; font-weight: 800; border: 2px solid rgba(232, 185, 35, .6); }
.lrf-av img { width: 100%; height: 100%; object-fit: cover; }
.lrf-opt-main { min-width: 0; display: flex; flex-direction: column; }
.lrf-opt-name { color: #1b2150; font-size: 13px; font-weight: 600; }
.lrf-opt-sub { color: #8a90b0; font-size: 11.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.lrf-opt-none { padding: 14px; text-align: center; color: #8a90b0; font-size: 12.5px; }
.lrf-chosen { display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-radius: 12px; background: rgba(45, 53, 139, .04);
  border: 1px solid rgba(45, 53, 139, .14); margin-bottom: 12px; }
.lrf-chosen .lrf-av { width: 44px; height: 44px; flex-basis: 44px; font-size: 14px; }
.lrf-change { margin-left: auto; height: 34px; padding: 0 14px; border-radius: 9px; border: 1px solid rgba(45, 53, 139, .3); background: #fff;
  color: #2d358b; font-size: 12px; font-weight: 600; cursor: pointer; font-family: inherit; }
.lrf-change:hover { background: rgba(42, 154, 203, .08); }
.lrf-icon-field { position: relative; }
.lrf-icon-field svg { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: #8a90b0; pointer-events: none; }
.lrf-icon-field .lrf-input { padding-left: 36px; }
.lrf-signs { display: grid; grid-template-columns: 1fr 1fr; gap: 34px; padding: 6px 4px 2px; }
.lrf-balance { display: flex; gap: 10px; align-items: flex-start; padding: 12px 14px; border-radius: 11px; background: rgba(42, 154, 203, .07);
  color: #1b2150; font-size: 12.5px; line-height: 1.55; }
.lrf-balance svg { color: #2a9acb; flex: 0 0 auto; margin-top: 2px; }
.lrf-balance strong.neg { color: #dc2626; }
.lrf-error { padding: 10px 14px; border-radius: 10px; background: #fef2f2; border: 1px solid #fecaca; color: #b91c1c; font-size: 12.5px; }
.lrf-foot { position: sticky; bottom: 0; display: flex; justify-content: flex-end; gap: 10px; padding: 16px 26px; margin-top: 14px;
  background: rgba(255, 255, 255, .96); border-top: 1px solid rgba(45, 53, 139, .1); }
.lrf-btn { height: 44px; padding: 0 20px; border-radius: 11px; font-size: 13.5px; font-weight: 700; cursor: pointer; font-family: inherit;
  display: inline-flex; align-items: center; gap: 8px; }
.lrf-btn.ghost { border: 1px solid #e5e7eb; background: #fff; color: #4b5563; }
.lrf-btn.ghost:hover { background: #f9fafb; }
.lrf-btn.primary { border: 0; color: #fff; background: linear-gradient(100deg, #2d358b, #2f5ea8 55%, #2a9acb); box-shadow: 0 10px 22px rgba(45, 53, 139, .28); }
.lrf-btn.primary:disabled { opacity: .6; cursor: not-allowed; box-shadow: none; }
@media (max-width: 720px) {
  .lrf-grid2, .lrf-grid3, .lrf-signs { grid-template-columns: 1fr; }
  .lrf-head { padding: 16px; } .lrf-body { padding: 18px 16px 6px; } .lrf-foot { padding: 14px 16px; }
}
@media (prefers-reduced-motion: reduce) { .lrf-overlay, .lrf-modal { animation: none; } }
`;

const Avatar = ({ person }) => (
  <span className="lrf-av" aria-hidden="true">
    {/* photo, or the default picture for the person's gender */}
    <img src={person?.profile_picture ? mediaUrl(person.profile_picture) : defaultAvatar(person?.gender)} alt="" />
  </span>
);

/**
 * Leave Request and Approval Form (modal).
 * Props: open, onClose(), onSubmitted(createdLeave), balance (from /api/leaves/balance/), gender
 */
const LeaveRequestForm = ({ open, onClose, onSubmitted, balance, gender }) => {
  const [me, setMe] = useState(null);
  const [people, setPeople] = useState([]);
  const [peopleError, setPeopleError] = useState('');

  const [addressedTo, setAddressedTo] = useState('HR & Admin');
  const [leaveType, setLeaveType] = useState('CASUAL');
  const [otherType, setOtherType] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [days, setDays] = useState('');
  const [daysTouched, setDaysTouched] = useState(false);
  const [reason, setReason] = useState('');
  const [file, setFile] = useState(null);

  const [handover, setHandover] = useState(null);
  const [handoverAddress, setHandoverAddress] = useState('');
  const [handoverPhone, setHandoverPhone] = useState('');
  const [query, setQuery] = useState('');
  const [listOpen, setListOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const firstFieldRef = useRef(null);
  const searchRef = useRef(null);
  const pickerRef = useRef(null);

  const myId = String(localStorage.getItem('user_id') || '');

  // Load my details and the colleague list when the form opens.
  useEffect(() => {
    if (!open) return undefined;
    let alive = true;
    axios.get(`${API_ORIGIN}/api/my-profile/`, auth())
      .then((r) => alive && setMe(r.data))
      .catch(() => alive && setMe(null));
    axios.get(`${API_ORIGIN}/api/employees/directory/`, auth())
      .then((r) => { if (alive) { setPeople(Array.isArray(r.data) ? r.data : []); setPeopleError(''); } })
      .catch(() => alive && setPeopleError('Could not load the staff list. Close and try again.'));
    const t = window.setTimeout(() => firstFieldRef.current?.focus(), 60);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { alive = false; window.clearTimeout(t); document.body.style.overflow = prevOverflow; };
  }, [open]);

  // Esc closes (unless the staff list is open, then it closes the list first).
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      if (listOpen) { setListOpen(false); return; }
      if (!submitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, listOpen, submitting, onClose]);

  // Close the staff list when clicking elsewhere.
  useEffect(() => {
    if (!listOpen) return undefined;
    const onDown = (e) => { if (!pickerRef.current?.contains(e.target)) setListOpen(false); };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [listOpen]);

  // Total follows the dates until the user types their own (e.g. 0.5 days).
  useEffect(() => {
    if (!daysTouched) setDays(daysBetween(startDate, endDate));
  }, [startDate, endDate, daysTouched]);

  const types = LEAVE_TYPES.filter((t) => !t.gender || t.gender === gender);
  const typeMeta = LEAVE_TYPES.find((t) => t.value === leaveType) || LEAVE_TYPES[0];

  const candidates = useMemo(() => {
    const q = query.trim().toLowerCase();
    return people
      .filter((p) => String(p.id) !== myId)
      .filter((p) => !q || [p.name, p.username, p.designation, p.department, p.email, p.phone]
        .some((v) => String(v || '').toLowerCase().includes(q)));
  }, [people, query, myId]);

  const colleagueCount = people.filter((p) => String(p.id) !== myId).length;

  useEffect(() => { setActiveIdx(0); }, [query]);

  const choose = (p) => {
    setHandover(p);
    setHandoverAddress(p.address || '');
    setHandoverPhone(p.phone || '');
    setQuery('');
    setListOpen(false);
  };

  const onSearchKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setListOpen(true); setActiveIdx((i) => Math.min(i + 1, candidates.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActiveIdx((i) => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter') { if (listOpen && candidates[activeIdx]) { e.preventDefault(); choose(candidates[activeIdx]); } }
  };

  const reset = () => {
    setLeaveType('CASUAL'); setOtherType(''); setStartDate(''); setEndDate(''); setDays(''); setDaysTouched(false);
    setReason(''); setFile(null); setHandover(null); setHandoverAddress(''); setHandoverPhone(''); setQuery(''); setError('');
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (leaveType === 'OTHER' && !otherType.trim()) return setError('Please specify the type of leave.');
    if (!startDate || !endDate) return setError('Please choose the start and end dates.');
    if (endDate < startDate) return setError('The end date cannot be before the start date.');
    if (!(Number(days) > 0)) return setError('Total days must be more than 0.');
    if (typeMeta.evidence && !file) return setError(`Please attach evidence for ${typeMeta.label.toLowerCase()}.`);
    if (!reason.trim()) return setError('Please give a reason for your leave.');
    if (!handover) return setError('Please choose who your tasks are handed over to.');

    const fd = new FormData();
    fd.append('addressed_to', addressedTo);
    fd.append('leave_type', leaveType);
    if (leaveType === 'OTHER') fd.append('other_leave_type', otherType.trim());
    fd.append('start_date', startDate);
    fd.append('end_date', endDate);
    fd.append('number_of_days', days);
    fd.append('reason', reason.trim());
    fd.append('handover_to', handover.id);
    fd.append('handover_address', handoverAddress.trim());
    fd.append('handover_phone', handoverPhone.trim());
    if (file) fd.append('document', file);

    setSubmitting(true);
    try {
      const res = await axios.post(`${API_ORIGIN}/api/leaves/create/`, fd, {
        headers: { ...auth().headers, 'Content-Type': 'multipart/form-data' },
      });
      reset();
      onSubmitted?.(res.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not submit your leave request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) return null;

  const myName = me ? `${me.first_name || ''} ${me.last_name || ''}`.trim() || localStorage.getItem('username') : localStorage.getItem('username') || '';
  const casual = balance?.casual;
  const casualLeft = casual ? Number(casual.limit || 0) - Number(casual.taken || 0) : null;
  const fmt = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

  return (
    <div className="lrf-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget && !submitting) onClose(); }}>
      <style>{css}</style>
      <form className="lrf-modal" role="dialog" aria-modal="true" aria-labelledby="lrf-title" onSubmit={submit} noValidate>
        <header className="lrf-head">
          <img className="lrf-logo" src={LOGO_URL} alt="" />
          <div className="lrf-org">
            <div className="lrf-org-name">YANG KHOR PRIVATE LIMITED</div>
            <div className="lrf-org-sub">3rd Floor, New Building, NPPF Complex, Rabten Lam · +975 2 335375</div>
            <h2 className="lrf-title" id="lrf-title">Leave Request and Approval Form</h2>
          </div>
          <button type="button" className="lrf-close" onClick={onClose} disabled={submitting} aria-label="Close form">
            <X size={18} />
          </button>
        </header>

        <div className="lrf-body">
          {/* To / From */}
          <section>
            <h3 className="lrf-sec-title">To &amp; From</h3>
            <div className="lrf-grid2">
              <label className="lrf-field">
                <span className="lrf-label">To</span>
                <input ref={firstFieldRef} className="lrf-input" value={addressedTo} maxLength={120}
                  onChange={(e) => setAddressedTo(e.target.value)} />
              </label>
              <div />
              <label className="lrf-field">
                <span className="lrf-label">From — Name</span>
                <input className="lrf-input" value={myName} readOnly />
              </label>
              <label className="lrf-field">
                <span className="lrf-label">Designation</span>
                <input className="lrf-input" value={me?.designation || ''} placeholder="Loading…" readOnly />
              </label>
            </div>
          </section>

          {/* Leave type */}
          <section>
            <h3 className="lrf-sec-title">Kindly grant me leave as follows</h3>
            <div className="lrf-types" role="radiogroup" aria-label="Type of leave">
              {types.map((t) => (
                <label key={t.value} className={`lrf-type${leaveType === t.value ? ' on' : ''}`}>
                  <input type="radio" name="leave_type" value={t.value} checked={leaveType === t.value}
                    onChange={() => { setLeaveType(t.value); setError(''); }} />
                  <span className="lrf-type-box">{leaveType === t.value && <Check size={14} strokeWidth={3} />}</span>
                  <span className="lrf-type-text">
                    {t.label}
                    {t.evidence && <small>Attach evidence</small>}
                  </span>
                </label>
              ))}
            </div>
            {leaveType === 'OTHER' && (
              <label className="lrf-field" style={{ marginTop: 12 }}>
                <span className="lrf-label">Specify the leave <em>*</em></span>
                <input className="lrf-input" value={otherType} maxLength={120} placeholder="e.g. Study leave"
                  onChange={(e) => setOtherType(e.target.value)} />
              </label>
            )}
          </section>

          {/* Duration */}
          <section>
            <h3 className="lrf-sec-title">Duration</h3>
            <div className="lrf-grid3">
              <label className="lrf-field">
                <span className="lrf-label">Start date <em>*</em></span>
                <input type="date" className="lrf-input" value={startDate}
                  onChange={(e) => { setStartDate(e.target.value); if (endDate && e.target.value > endDate) setEndDate(e.target.value); }} />
              </label>
              <label className="lrf-field">
                <span className="lrf-label">End date <em>*</em></span>
                <input type="date" className="lrf-input" value={endDate} min={startDate || undefined}
                  onChange={(e) => setEndDate(e.target.value)} />
              </label>
              <label className="lrf-field">
                <span className="lrf-label">Total days <em>*</em></span>
                <input type="number" className="lrf-input" min="0.5" step="0.5" value={days}
                  onChange={(e) => { setDays(e.target.value); setDaysTouched(true); }} />
              </label>
            </div>
            <div className="lrf-hint" style={{ marginTop: 6 }}>
              Total is counted from the dates. Change it for half days.
              {daysTouched && (
                <> {' '}<button type="button" className="lrf-change" style={{ height: 24, padding: '0 8px', marginLeft: 6 }}
                  onClick={() => setDaysTouched(false)}>Recalculate</button></>
              )}
            </div>
            {typeMeta.evidence && (
              <label className={`lrf-upload${file ? ' ok' : ''}`} style={{ marginTop: 12 }}>
                <Paperclip size={18} aria-hidden="true" />
                <span>{file ? file.name : `Attach evidence for ${typeMeta.label.toLowerCase()} (PDF or image)`}</span>
                <input type="file" accept=".pdf,image/*" onChange={(e) => setFile(e.target.files?.[0] || null)} />
              </label>
            )}
          </section>

          {/* Reason */}
          <section>
            <h3 className="lrf-sec-title">Reason</h3>
            <textarea className="lrf-textarea" value={reason} maxLength={2000} aria-label="Reason for leave"
              placeholder="Briefly explain the reason for your leave…" onChange={(e) => setReason(e.target.value)} />
          </section>

          {/* Task handed over to */}
          <section>
            <h3 className="lrf-sec-title">Task handed over to</h3>
            {handover && (
              <div className="lrf-chosen">
                <Avatar person={handover} />
                <div className="lrf-opt-main">
                  <span className="lrf-opt-name">{handover.name}</span>
                  <span className="lrf-opt-sub">{[handover.designation, handover.department].filter(Boolean).join(' · ')}</span>
                </div>
                <button type="button" className="lrf-change"
                  onClick={() => { setHandover(null); window.setTimeout(() => searchRef.current?.focus(), 0); }}>
                  Change
                </button>
              </div>
            )}
            {!handover && (
              <div className="lrf-picker" ref={pickerRef}>
                <div className="lrf-search">
                  <Search size={16} />
                  <input
                    ref={searchRef}
                    className="lrf-input"
                    placeholder={colleagueCount ? `Search ${colleagueCount} colleagues by name, designation or department…` : 'Search colleagues…'}
                    value={query}
                    onChange={(e) => { setQuery(e.target.value); setListOpen(true); }}
                    onFocus={() => setListOpen(true)}
                    onKeyDown={onSearchKey}
                    role="combobox"
                    aria-expanded={listOpen}
                    aria-controls="lrf-people"
                    aria-autocomplete="list"
                    aria-activedescendant={listOpen && candidates[activeIdx] ? `lrf-p-${candidates[activeIdx].id}` : undefined}
                  />
                  <ChevronDown size={16} style={{ left: 'auto', right: 12 }} />
                </div>
                {listOpen && (
                  <ul className="lrf-list" id="lrf-people" role="listbox">
                    {peopleError ? (
                      <li className="lrf-opt-none">{peopleError}</li>
                    ) : candidates.length === 0 ? (
                      <li className="lrf-opt-none">{people.length ? 'No colleague matches your search.' : 'Loading staff…'}</li>
                    ) : candidates.map((p, i) => (
                      <li key={p.id} id={`lrf-p-${p.id}`} role="option" aria-selected={i === activeIdx}
                        className={`lrf-opt${i === activeIdx ? ' active' : ''}`}
                        onMouseEnter={() => setActiveIdx(i)}
                        onMouseDown={(e) => { e.preventDefault(); choose(p); }}>
                        <Avatar person={p} />
                        <span className="lrf-opt-main">
                          <span className="lrf-opt-name">{p.name}</span>
                          <span className="lrf-opt-sub">{[p.designation, p.department].filter(Boolean).join(' · ') || `@${p.username}`}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            <div className="lrf-grid2" style={{ marginTop: 12 }}>
              <label className="lrf-field">
                <span className="lrf-label">Name</span>
                <span className="lrf-icon-field">
                  <UserRound size={15} />
                  <input className="lrf-input" value={handover?.name || ''} placeholder="Choose a colleague above" readOnly />
                </span>
              </label>
              <label className="lrf-field">
                <span className="lrf-label">Phone No.</span>
                <span className="lrf-icon-field">
                  <Phone size={15} />
                  <input className="lrf-input" value={handoverPhone} maxLength={20} placeholder="Phone number"
                    onChange={(e) => setHandoverPhone(e.target.value)} disabled={!handover} />
                </span>
              </label>
              <label className="lrf-field" style={{ gridColumn: '1 / -1' }}>
                <span className="lrf-label">Address</span>
                <span className="lrf-icon-field">
                  <MapPin size={15} />
                  <input className="lrf-input" value={handoverAddress} maxLength={255} placeholder="Address"
                    onChange={(e) => setHandoverAddress(e.target.value)} disabled={!handover} />
                </span>
              </label>
            </div>
          </section>

          {/* Signatures */}
          <section>
            <h3 className="lrf-sec-title">Signatures</h3>
            <div className="lrf-signs">
              <ESignature name={myName} src={me?.e_signature} role="Signature of Applicant" date={todayLong()} />
              <ESignature name={handover?.name} src={handover?.e_signature} role="Signature of Task Taken Over by"
                placeholder="Choose a colleague to take over your tasks" />
            </div>
          </section>

          {casual && (
            <div className="lrf-balance">
              <CalendarDays size={16} aria-hidden="true" />
              <span>
                Until today, {todayLong()}, the applicant has{' '}
                <strong className={casualLeft < 0 ? 'neg' : ''}>{fmt(casualLeft)}</strong> days of casual leave balance.
              </span>
            </div>
          )}

          {error && <div className="lrf-error" role="alert"><Info size={14} style={{ verticalAlign: -2, marginRight: 6 }} />{error}</div>}
        </div>

        <footer className="lrf-foot">
          <ThemeButton variant="ghost" size="md" type="button" className="lrf-btn ghost" onClick={onClose} disabled={submitting} text="Cancel" />
          <ThemeButton variant="primary" size="md" icon={Send} type="submit" className="lrf-btn primary" disabled={submitting}>
            {submitting ? 'Submitting…' : 'Submit Request'}
          </ThemeButton>
        </footer>
      </form>
    </div>
  );
};

export default LeaveRequestForm;
