/**
 * Themed replacements for window.alert / confirm / prompt.
 *
 *   appAlert('Group created successfully.')                     // tone guessed from the text
 *   appAlert({ title: 'Saved', message: '…', tone: 'success' })
 *   if (await appConfirm({ title: 'Delete file?', message: '…', tone: 'danger', confirmText: 'Delete' })) { … }
 *   const reason = await appPrompt({ title: 'Fail test', message: 'Describe the issue', multiline: true });  // null if cancelled
 *
 * <DialogHost /> is mounted once in App.jsx. Dialogs queue, so two calls in a row show one after the other.
 */
import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, XCircle, AlertTriangle, Info, Trash2, HelpCircle, X } from 'lucide-react';

const TONES = {
  success: { icon: CheckCircle2, title: 'Success' },
  error: { icon: XCircle, title: 'Something went wrong' },
  warning: { icon: AlertTriangle, title: 'Please check' },
  info: { icon: Info, title: 'Notice' },
  danger: { icon: Trash2, title: 'Are you sure?' },
  question: { icon: HelpCircle, title: 'Please confirm' },
};

const guessTone = (text = '') => {
  const t = text.toLowerCase();
  if (/(fail|error|could not|couldn't|unable|denied|invalid|not available|unavailable|not support)/.test(t)) return 'error';
  if (/(success|saved|created|updated|deleted|done|sent|uploaded)/.test(t)) return 'success';
  if (/(please|required|must|enter|select)/.test(t)) return 'warning';
  return 'info';
};

let queue = [];
let seq = 0;
const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn(queue[0] || null));

const open = (kind, opts) => new Promise((resolve) => {
  const o = typeof opts === 'string' ? { message: opts } : { ...(opts || {}) };
  if (!listeners.size) { // host not mounted: fall back to the browser so nothing is lost
    if (kind === 'confirm') resolve(window.confirm(o.message || o.title));
    else if (kind === 'prompt') resolve(window.prompt(o.message || o.title, o.defaultValue || ''));
    else { window.alert(o.message || o.title); resolve(true); }
    return;
  }
  const tone = o.tone || (kind === 'confirm' ? 'question' : kind === 'prompt' ? 'info' : guessTone(`${o.title || ''} ${o.message || ''}`));
  queue.push({ id: ++seq, kind, ...o, tone, resolve });
  if (queue.length === 1) emit();
});

const close = (value) => {
  const d = queue.shift();
  if (d) d.resolve(value);
  emit();
};

export const appAlert = (opts) => open('alert', opts);
export const appConfirm = (opts) => open('confirm', opts);
export const appPrompt = (opts) => open('prompt', opts);

export const DialogHost = () => {
  const [dlg, setDlg] = useState(null);
  const [value, setValue] = useState('');
  const [touched, setTouched] = useState(false);
  const primaryRef = useRef(null);
  const cancelRef = useRef(null);
  const inputRef = useRef(null);
  const lastFocus = useRef(null);

  useEffect(() => {
    listeners.add(setDlg);
    setDlg(queue[0] || null);
    return () => { listeners.delete(setDlg); };
  }, []);

  useEffect(() => {
    if (!dlg) return undefined;
    lastFocus.current = document.activeElement;
    setValue(dlg.defaultValue || '');
    setTouched(false);
    const t = setTimeout(() => {
      if (dlg.kind === 'prompt') inputRef.current?.focus();
      else if (dlg.tone === 'danger') cancelRef.current?.focus(); // safer default for destructive actions
      else primaryRef.current?.focus();
    }, 30);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      clearTimeout(t);
      document.body.style.overflow = prevOverflow;
      if (lastFocus.current && document.contains(lastFocus.current)) lastFocus.current.focus?.();
    };
  }, [dlg]);

  if (!dlg) return null;

  const tone = TONES[dlg.tone] ? dlg.tone : 'info';
  const Icon = TONES[tone].icon;
  const isAlert = dlg.kind === 'alert';
  const required = dlg.kind === 'prompt' && dlg.required !== false;
  const invalid = required && !value.trim();
  const cancelValue = dlg.kind === 'confirm' ? false : dlg.kind === 'prompt' ? null : true;

  const confirm = () => {
    if (dlg.kind === 'prompt') {
      if (invalid) { setTouched(true); inputRef.current?.focus(); return; }
      close(value.trim());
    } else close(true);
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(cancelValue); } // don't also close the page's own modal
    if (e.key === 'Enter' && dlg.kind === 'prompt' && !dlg.multiline) { e.preventDefault(); confirm(); }
    if (e.key === 'Enter' && dlg.kind === 'prompt' && dlg.multiline && (e.ctrlKey || e.metaKey)) { e.preventDefault(); confirm(); }
    if (e.key === 'Tab') { // keep focus inside the dialog
      const items = [...e.currentTarget.querySelectorAll('button, textarea, input')].filter((el) => !el.disabled);
      if (!items.length) return;
      const first = items[0]; const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  };

  const InputTag = dlg.multiline ? 'textarea' : 'input';

  return (
    <div className="adg-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) close(cancelValue); }}>
      <style>{CSS}</style>
      <div
        key={dlg.id} className={`adg-box adg-${tone}`} role="alertdialog" aria-modal="true"
        aria-labelledby={`adg-title-${dlg.id}`} aria-describedby={dlg.message ? `adg-msg-${dlg.id}` : undefined}
        onKeyDown={onKeyDown}
      >
        <div className="adg-band" />
        <button type="button" className="adg-x" onClick={() => close(cancelValue)} aria-label="Close"><X size={16} /></button>
        <div className="adg-icon"><Icon size={26} strokeWidth={2.2} /></div>
        <h2 id={`adg-title-${dlg.id}`} className="adg-title">{dlg.title || TONES[tone].title}</h2>
        {dlg.message && <p id={`adg-msg-${dlg.id}`} className="adg-msg">{dlg.message}</p>}

        {dlg.kind === 'prompt' && (
          <div className="adg-field">
            <InputTag
              ref={inputRef} value={value} rows={dlg.multiline ? 3 : undefined}
              placeholder={dlg.placeholder || ''} maxLength={dlg.maxLength || 1000}
              onChange={(e) => setValue(e.target.value)}
              aria-invalid={touched && invalid} aria-label={dlg.label || dlg.title || 'Your answer'}
              className={touched && invalid ? 'bad' : ''}
            />
            {touched && invalid && <small className="adg-err">{dlg.requiredMessage || 'This field is required.'}</small>}
          </div>
        )}

        <div className={`adg-actions${isAlert ? ' single' : ''}`}>
          {!isAlert && (
            <button type="button" ref={cancelRef} className="adg-btn adg-ghost" onClick={() => close(cancelValue)}>
              {dlg.cancelText || 'Cancel'}
            </button>
          )}
          <button type="button" ref={primaryRef} className={`adg-btn adg-primary${tone === 'danger' ? ' danger' : ''}`} onClick={confirm}>
            {dlg.confirmText || dlg.okText || (isAlert ? 'OK' : dlg.kind === 'prompt' ? 'Submit' : 'Confirm')}
          </button>
        </div>
      </div>
    </div>
  );
};

const CSS = `
.adg-overlay { position:fixed; inset:0; z-index:4000; display:flex; align-items:center; justify-content:center; padding:20px;
  background:rgba(15,23,42,.48); backdrop-filter:blur(4px); animation:adg-fade .16s ease; font-family:"Segoe UI",Roboto,Helvetica,Arial,sans-serif; }
.adg-overlay * { box-sizing:border-box; }
.adg-box { --c1:#2d358b; --c2:#2a9acb; --soft:#E6F5FB; --ink:#1f7fae;
  position:relative; width:100%; max-width:430px; padding:30px 28px 24px; text-align:center; background:#fff; border-radius:20px; overflow:hidden;
  box-shadow:0 30px 80px rgba(15,23,42,.35), 0 0 0 1px rgba(45,53,139,.06); animation:adg-pop .24s cubic-bezier(.2,.9,.3,1.2); }
.adg-success { --c1:#0f766e; --c2:#22c55e; --soft:#E7F8EF; --ink:#15803d; }
.adg-error, .adg-danger { --c1:#b91c1c; --c2:#f43f5e; --soft:#FEECEE; --ink:#b91c1c; }
.adg-warning { --c1:#b7791f; --c2:#e8b923; --soft:#FCF5E7; --ink:#a16207; }
.adg-band { position:absolute; inset:0 0 auto; height:4px; background:linear-gradient(90deg,var(--c1),var(--c2)); }
.adg-x { position:absolute; top:14px; right:14px; width:32px; height:32px; display:grid; place-items:center; border:0; border-radius:9px; background:transparent; color:#9CA3AF; cursor:pointer; }
.adg-x:hover { background:#F3F4F6; color:#374151; }
.adg-icon { width:62px; height:62px; margin:4px auto 14px; display:grid; place-items:center; border-radius:50%; color:var(--ink);
  background:var(--soft); box-shadow:0 0 0 8px color-mix(in srgb, var(--soft) 55%, transparent); position:relative; }
.adg-icon::after { content:""; position:absolute; inset:-4px; border-radius:50%; border:1.5px dashed color-mix(in srgb, var(--c2) 45%, transparent); animation:adg-spin 14s linear infinite; }
.adg-title { margin:0; color:#0F2B48; font-family:Georgia,"Times New Roman",serif; font-size:21px; line-height:1.25; font-weight:700; }
.adg-msg { margin:9px 0 0; color:#4B5563; font-size:14px; line-height:1.55; white-space:pre-line; word-break:break-word; }
.adg-field { margin-top:16px; text-align:left; }
.adg-field input, .adg-field textarea { width:100%; padding:11px 13px; border:1px solid #E5E7EB; border-radius:11px; font:inherit; font-size:14px; color:#1F2A37; resize:vertical; transition:border-color .15s, box-shadow .15s; }
.adg-field input:focus, .adg-field textarea:focus { outline:0; border-color:#2a9acb; box-shadow:0 0 0 3px rgba(42,154,203,.16); }
.adg-field .bad { border-color:#f87171; }
.adg-err { display:block; margin-top:6px; color:#b91c1c; font-size:12px; }
.adg-actions { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:22px; }
.adg-actions.single { grid-template-columns:1fr; }
.adg-btn { height:44px; border-radius:11px; font:inherit; font-size:14px; font-weight:700; cursor:pointer; transition:transform .15s, box-shadow .15s, background .15s; }
.adg-btn:focus-visible { outline:2px solid #2a9acb; outline-offset:2px; }
.adg-ghost { border:1px solid #E5E7EB; background:#fff; color:#374151; }
.adg-ghost:hover { border-color:#2a9acb; color:#1f7fae; }
.adg-primary { border:0; color:#fff; background:linear-gradient(100deg,#2d358b,#2f5ea8 55%,#2a9acb); box-shadow:0 10px 20px rgba(45,53,139,.26); }
.adg-success .adg-primary { background:linear-gradient(100deg,#0f766e,#16a34a); box-shadow:0 10px 20px rgba(22,163,74,.24); }
.adg-error .adg-primary, .adg-primary.danger { background:linear-gradient(100deg,#b91c1c,#e11d48); box-shadow:0 10px 20px rgba(225,29,72,.24); }
.adg-warning .adg-primary { background:linear-gradient(100deg,#b7791f,#e8b923); box-shadow:0 10px 20px rgba(232,185,35,.28); }
.adg-primary:hover { transform:translateY(-1px); }
@keyframes adg-fade { from { opacity:0; } }
@keyframes adg-pop { from { opacity:0; transform:translateY(14px) scale(.96); } }
@keyframes adg-spin { to { transform:rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .adg-overlay, .adg-box, .adg-icon::after { animation:none; } .adg-primary:hover { transform:none; } }
`;

export default DialogHost;
