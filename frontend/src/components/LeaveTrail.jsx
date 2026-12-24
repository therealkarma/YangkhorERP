/**
 * Leave approval progress: Requested -> Task handler notified -> HR review -> CEO review -> Result.
 *
 *   <LeaveTrail leave={app} onClose={() => setTrail(null)} />
 *
 * Also exports the status helpers the leave tables use, so every table words a stage the same way.
 */
import React, { useEffect } from 'react';
import {
  X, Send, Handshake, ShieldCheck, Crown, CheckCircle2, XCircle, Clock3, MinusCircle,
} from 'lucide-react';

/* ---------------- shared status helpers ---------------- */
const TONES = {
  hr: { bg: '#FEF3C7', text: '#92400E', dot: '#F59E0B', border: '#FDE68A' },
  ceo: { bg: '#E0F2FE', text: '#075985', dot: '#0EA5E9', border: '#BAE6FD' },
  ok: { bg: '#DCFCE7', text: '#166534', dot: '#22C55E', border: '#BBF7D0' },
  no: { bg: '#FEE2E2', text: '#991B1B', dot: '#EF4444', border: '#FECACA' },
};

/** Where the request is now, worded for people: "Awaiting HR", "Rejected by HR", ... */
export const leaveStatus = (app = {}) => {
  if (app.status === 'APPROVED') return { key: 'APPROVED', label: 'Approved', tone: TONES.ok };
  if (app.status === 'REJECTED') {
    const by = app.ceo_decision === 'REJECTED' ? 'CEO' : app.hr_decision === 'REJECTED' ? 'HR' : '';
    return { key: 'REJECTED', label: by ? `Rejected by ${by}` : 'Rejected', tone: TONES.no };
  }
  if (app.stage === 'CEO') return { key: 'AWAITING_CEO', label: 'Awaiting CEO', tone: TONES.ceo };
  return { key: 'AWAITING_HR', label: 'Awaiting HR', tone: TONES.hr };
};

export const StatusPill = ({ app, className = 'lv-status' }) => {
  const s = leaveStatus(app);
  return (
    <span className={className} style={{ background: s.tone.bg, color: s.tone.text, border: `1px solid ${s.tone.border}` }}>
      <span className="lv-status-dot" style={{ background: s.tone.dot }} />
      {s.label}
    </span>
  );
};

/* ---------------- tracker modal ---------------- */
const fmtDateTime = (v) => {
  if (!v) return '';
  try {
    return new Date(v).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch { return ''; }
};
const fmtDate = (v) => {
  if (!v) return '—';
  try { return new Date(`${v}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }); } catch { return v; }
};

// state: done | rejected | current | waiting | skipped
const STATE_ICON = { done: CheckCircle2, rejected: XCircle, current: Clock3, waiting: Clock3, skipped: MinusCircle };

const reviewStep = (decision, isCurrent, skipped) => {
  if (decision === 'APPROVED') return 'done';
  if (decision === 'REJECTED') return 'rejected';
  if (skipped) return 'skipped';
  return isCurrent ? 'current' : 'waiting';
};

const LeaveTrail = ({ leave, onClose }) => {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!leave) return null;
  const applicant = leave.applicant?.name || leave.employee_name || 'Employee';
  const handler = leave.handover_to_detail?.name;
  const pending = leave.status === 'PENDING';
  const hrRejected = leave.hr_decision === 'REJECTED';
  const typeLabel = leave.leave_type === 'OTHER' && leave.other_leave_type ? leave.other_leave_type : (leave.leave_type_label || leave.leave_type);
  const days = Number(leave.number_of_days);

  const steps = [
    {
      icon: Send, title: 'Leave requested', state: 'done',
      who: applicant, when: fmtDateTime(leave.created_at),
      note: leave.reason,
    },
    {
      icon: Handshake, title: 'Task handler notified', state: handler ? 'done' : 'skipped',
      who: handler || 'No task handler chosen',
      sub: handler ? 'Takes over the tasks while the employee is away' : '',
    },
    {
      icon: ShieldCheck, title: 'HR review',
      state: reviewStep(leave.hr_decision, pending && leave.stage === 'HR', false),
      who: leave.hr_by_name, when: fmtDateTime(leave.hr_at), note: leave.hr_comment,
      waitText: 'Waiting for HR to approve or reject',
    },
    {
      icon: Crown, title: 'CEO review',
      state: reviewStep(leave.ceo_decision, pending && leave.stage === 'CEO', hrRejected || (!pending && !leave.ceo_decision)),
      who: leave.ceo_by_name, when: fmtDateTime(leave.ceo_at), note: leave.ceo_comment,
      waitText: leave.stage === 'HR' && pending ? 'Reached after HR approves' : 'Waiting for the CEO to approve or reject',
      skipText: hrRejected ? 'Not needed: HR rejected the request' : 'Decided without a CEO review',
    },
  ];
  const s = leaveStatus(leave);

  return (
    <div className="ltr-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <style>{CSS}</style>
      <div className="ltr-modal" role="dialog" aria-modal="true" aria-labelledby="ltr-title">
        <div className="ltr-head">
          <div>
            <div className="ltr-eyebrow">LEAVE PROGRESS</div>
            <h3 id="ltr-title" className="ltr-title">{applicant} · {typeLabel}</h3>
            <div className="ltr-sub">
              {fmtDate(leave.start_date)} → {fmtDate(leave.end_date)} · {Number.isFinite(days) ? days : leave.number_of_days} day{days === 1 ? '' : 's'}
            </div>
          </div>
          <button type="button" className="ltr-x" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>

        <ol className="ltr-steps">
          {steps.map((st, i) => {
            const StateIcon = STATE_ICON[st.state];
            const StepIcon = st.icon;
            return (
              <li key={i} className={`ltr-step is-${st.state}`}>
                <span className="ltr-node"><StepIcon size={16} /></span>
                <div className="ltr-body">
                  <div className="ltr-row">
                    <span className="ltr-step-title">{st.title}</span>
                    <span className={`ltr-tag is-${st.state}`}>
                      <StateIcon size={12} />
                      {{ done: st.icon === ShieldCheck || st.icon === Crown ? 'Approved' : 'Done', rejected: 'Rejected', current: 'In progress', waiting: 'Not yet', skipped: 'Skipped' }[st.state]}
                    </span>
                  </div>
                  {(st.state === 'current' || st.state === 'waiting') && st.waitText && <div className="ltr-muted">{st.waitText}</div>}
                  {st.state === 'skipped' && st.skipText && <div className="ltr-muted">{st.skipText}</div>}
                  {st.who && st.state !== 'current' && st.state !== 'waiting' && (
                    <div className="ltr-who">{st.who}{st.when && <span className="ltr-when"> · {st.when}</span>}</div>
                  )}
                  {st.sub && <div className="ltr-muted">{st.sub}</div>}
                  {st.note && <blockquote className="ltr-note">{st.note}</blockquote>}
                </div>
              </li>
            );
          })}
        </ol>

        <div className="ltr-foot">
          <span className="ltr-foot-label">Result</span>
          <span className="ltr-result" style={{ background: s.tone.bg, color: s.tone.text, border: `1px solid ${s.tone.border}` }}>
            <span className="ltr-dot" style={{ background: s.tone.dot }} />{s.label}
          </span>
        </div>
      </div>
    </div>
  );
};

const CSS = `
.ltr-overlay { position: fixed; inset: 0; z-index: 9000; display: flex; align-items: center; justify-content: center; padding: 20px;
  background: rgba(15, 43, 72, .42); backdrop-filter: blur(3px); animation: ltr-fade .18s ease both; }
.ltr-modal { width: min(560px, 100%); max-height: calc(100vh - 40px); overflow: auto; background: #fff; border-radius: 16px;
  box-shadow: 0 30px 70px rgba(15, 43, 72, .28);
  background: linear-gradient(90deg, #2d358b, #2a9acb) top / 100% 3px no-repeat, #fff; animation: ltr-pop .22s cubic-bezier(.22,.61,.36,1) both;
  font-family: "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #1F2A37; }
.ltr-head { display: flex; justify-content: space-between; gap: 14px; padding: 22px 24px 16px; border-bottom: 1px solid #F1F3F6; }
.ltr-eyebrow { color: #C99A32; font-size: 10px; font-weight: 700; letter-spacing: 1.6px; margin-bottom: 6px; }
.ltr-title { margin: 0; color: #0F2B48; font-family: Georgia, "Times New Roman", serif; font-size: 19px; font-weight: 700; }
.ltr-sub { margin-top: 5px; color: #6B7280; font-size: 12.5px; }
.ltr-x { width: 34px; height: 34px; flex: 0 0 34px; border-radius: 10px; border: 1px solid #E5E7EB; background: #fff; color: #6B7280;
  display: flex; align-items: center; justify-content: center; cursor: pointer; }
.ltr-x:hover { color: #0F2B48; border-color: #2a9acb; }
.ltr-steps { list-style: none; margin: 0; padding: 18px 24px 6px; }
.ltr-step { position: relative; display: flex; gap: 14px; padding-bottom: 18px; }
.ltr-step:not(:last-child)::before { content: ""; position: absolute; left: 17px; top: 38px; bottom: 2px; width: 2px; background: #E5E7EB; border-radius: 2px; }
.ltr-step.is-done:not(:last-child)::before { background: linear-gradient(#2d358b, #2a9acb); }
.ltr-node { width: 36px; height: 36px; flex: 0 0 36px; border-radius: 11px; display: flex; align-items: center; justify-content: center;
  background: #F3F4F6; color: #9CA3AF; }
.ltr-step.is-done .ltr-node { background: linear-gradient(135deg, #2d358b, #2a9acb); color: #fff; box-shadow: 0 6px 14px rgba(45,53,139,.22); }
.ltr-step.is-rejected .ltr-node { background: #FEE2E2; color: #DC2626; }
.ltr-step.is-current .ltr-node { background: #FEF3C7; color: #B45309; box-shadow: 0 0 0 4px rgba(245,158,11,.15); }
.ltr-body { flex: 1; min-width: 0; padding-top: 2px; }
.ltr-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.ltr-step-title { font-weight: 700; color: #0F2B48; font-size: 13.5px; }
.ltr-tag { display: inline-flex; align-items: center; gap: 5px; padding: 3px 9px; border-radius: 999px; font-size: 11px; font-weight: 700; }
.ltr-tag.is-done { background: #DCFCE7; color: #166534; }
.ltr-tag.is-rejected { background: #FEE2E2; color: #991B1B; }
.ltr-tag.is-current { background: #FEF3C7; color: #92400E; }
.ltr-tag.is-waiting, .ltr-tag.is-skipped { background: #F3F4F6; color: #6B7280; }
.ltr-who { margin-top: 4px; font-size: 12.5px; color: #374151; font-weight: 600; }
.ltr-when { color: #9CA3AF; font-weight: 500; }
.ltr-muted { margin-top: 4px; font-size: 12px; color: #9CA3AF; }
.ltr-note { margin: 8px 0 0; padding: 9px 12px; border-left: 3px solid #2a9acb; background: #F5FAFD; border-radius: 0 9px 9px 0;
  font-size: 12.5px; color: #374151; white-space: pre-wrap; word-break: break-word; }
.ltr-step.is-rejected .ltr-note { border-left-color: #EF4444; background: #FEF6F6; }
.ltr-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 14px 24px 20px; border-top: 1px solid #F1F3F6; }
.ltr-foot-label { color: #6B7280; font-size: 11px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; }
.ltr-result { display: inline-flex; align-items: center; gap: 7px; padding: 6px 13px; border-radius: 999px; font-size: 12.5px; font-weight: 700; }
.ltr-dot { width: 7px; height: 7px; border-radius: 50%; }
@keyframes ltr-fade { from { opacity: 0; } }
@keyframes ltr-pop { from { opacity: 0; transform: translateY(10px) scale(.98); } }
@media (prefers-reduced-motion: reduce) { .ltr-overlay, .ltr-modal { animation: none; } }
`;

export default LeaveTrail;
