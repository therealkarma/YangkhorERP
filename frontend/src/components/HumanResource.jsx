import React, { useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import {
  CalendarRange, ContactRound, BriefcaseBusiness, Wallet, Award, BookOpen,
  FileSpreadsheet, CloudUpload, Download, X, RefreshCcw, CircleCheck, CircleAlert, Info, ClipboardCheck,
  ChevronLeft, ChevronRight,
} from 'lucide-react';
import ThemeButton from './ThemeButton';
import { appAlert, appConfirm } from './AppDialog';
import { API_ORIGIN } from '../config';

// Human Resource page (sidebar: Departments > Human Resource).
// comingSoon: true keeps a tab visible with a "Soon" badge; clicking it shows a
// "coming soon" message. Remove the flag when that tab's page is ready.
const HR_TABS = [
  { id: 'leave', label: 'Leave Management', icon: CalendarRange },
  { id: 'records', label: 'Staff Records', icon: ContactRound, comingSoon: true },
  { id: 'recruitment', label: 'Recruitment', icon: BriefcaseBusiness, comingSoon: true },
  { id: 'payroll', label: 'Payroll', icon: Wallet, comingSoon: true },
  { id: 'performance', label: 'Performance', icon: Award, comingSoon: true },
  { id: 'policies', label: 'HR Policies', icon: BookOpen, comingSoon: true },
];
const TAB_KEY = 'hro_nav_hr_tab';

const showComingSoon = (feature) => appAlert({
  tone: 'info',
  title: `${feature} is coming soon`,
  message: "We're putting the finishing touches on this feature. It will be available here shortly.",
  confirmText: 'Got it',
});

const authHeaders = () => ({ Authorization: `Bearer ${localStorage.getItem('access_token')}` });
const fmt = (n) => (n === null || n === undefined ? '—' : Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 }));
const fileSize = (b) => (b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(1)} MB`);
const ACCEPT = '.xlsx,.csv';
const PAGE_SIZE = 10; // rows per page in the preview / result table
const okType = (f) => /\.(xlsx|csv)$/i.test(f?.name || '');

const STATUS_META = {
  update: { label: 'Update', cls: 'up' },
  unchanged: { label: 'No change', cls: 'same' },
  skipped: { label: 'Skipped', cls: 'skip' },
  error: { label: 'Error', cls: 'err' },
};

const errorText = async (err, fallback) => {
  const data = err?.response?.data;
  if (data instanceof Blob) {
    try { return JSON.parse(await data.text()).error || fallback; } catch { return fallback; }
  }
  return data?.error || data?.detail || fallback;
};

const Change = ({ v }) => {
  if (!v) return <span className="hr-muted">—</span>;
  const diff = Number(v.new) - Number(v.current);
  if (diff === 0) return <span className="hr-change"><strong>{fmt(v.new)}</strong><span className="hr-same">no change</span></span>;
  return (
    <span className="hr-change">
      <span className="hr-old">{fmt(v.current)}</span>
      <span className="hr-arrow" aria-hidden="true">→</span>
      <strong>{fmt(v.new)}</strong>
      {diff !== 0 && <span className={`hr-diff ${diff > 0 ? 'pos' : 'neg'}`}>{diff > 0 ? '+' : ''}{fmt(diff)}</span>}
    </span>
  );
};

const LeaveUploadTab = () => {
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState('');          // 'preview' | 'apply' | 'xlsx' | 'csv'
  const [result, setResult] = useState(null);    // server response (preview or applied)
  const [page, setPage] = useState(1);

  const pick = (f) => {
    if (!f) return;
    if (!okType(f)) {
      appAlert({ tone: 'warning', title: 'Unsupported file', message: 'Please choose an Excel (.xlsx) or CSV (.csv) file.' });
      return;
    }
    setFile(f);
    setResult(null);
    setPage(1);
  };

  const clearFile = () => {
    setFile(null);
    setResult(null);
    if (inputRef.current) inputRef.current.value = '';
  };


  const send = async (dryRun) => {
    const body = new FormData();
    body.append('file', file);
    body.append('dry_run', dryRun ? 'true' : 'false');
    const res = await axios.post(`${API_ORIGIN}/api/hr/leave-balances/import/`, body, { headers: authHeaders() });
    return res.data;
  };

  const preview = async () => {
    if (!file) return;
    setBusy('preview');
    try {
      setResult(await send(true));
      setPage(1);
    } catch (err) {
      setResult(null);
      appAlert({ tone: 'error', title: 'Could not read the file', message: await errorText(err, 'The file could not be checked. Please try again.') });
    } finally {
      setBusy('');
    }
  };

  const apply = async () => {
    if (!file || !result) return;
    const n = result.summary.update;
    const ok = await appConfirm({
      tone: 'warning',
      title: `Update leave balances for ${n} ${n === 1 ? 'employee' : 'employees'}?`,
      message: 'Their casual and annual leave balances will be set to the numbers in the file. Approved leave history is not changed.',
      confirmText: 'Apply update',
      cancelText: 'Cancel',
    });
    if (!ok) return;
    setBusy('apply');
    try {
      const data = await send(false);
      setResult(data);
      setPage(1);
      appAlert({
        tone: 'success',
        title: 'Leave balances updated',
        message: `${data.summary.update} ${data.summary.update === 1 ? 'employee was' : 'employees were'} updated.`
          + (data.summary.errors ? ` ${data.summary.errors} row(s) had problems and were left out.` : ''),
      });
    } catch (err) {
      appAlert({ tone: 'error', title: 'Update failed', message: await errorText(err, 'Nothing was changed. Please try again.') });
    } finally {
      setBusy('');
    }
  };

  const download = async (type) => {
    setBusy(type);
    try {
      const res = await axios.get(`${API_ORIGIN}/api/hr/leave-balances/template/`, {
        params: { type }, headers: authHeaders(), responseType: 'blob',
      });
      const name = /filename="([^"]+)"/.exec(res.headers['content-disposition'] || '')?.[1]
        || `leave_balances.${type}`;
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (err) {
      appAlert({ tone: 'error', title: 'Download failed', message: await errorText(err, 'The export could not be downloaded.') });
    } finally {
      setBusy('');
    }
  };

  const allRows = result?.rows || [];
  const pageCount = Math.max(1, Math.ceil(allRows.length / PAGE_SIZE));
  const curPage = Math.min(page, pageCount);
  const rows = useMemo(
    () => allRows.slice((curPage - 1) * PAGE_SIZE, curPage * PAGE_SIZE),
    [allRows, curPage],
  );
  // page buttons: first, last and the pages around the current one
  const pageList = useMemo(() => {
    const out = [];
    for (let p = 1; p <= pageCount; p += 1) {
      if (p === 1 || p === pageCount || Math.abs(p - curPage) <= 1) out.push(p);
      else if (out[out.length - 1] !== '…') out.push('…');
    }
    return out;
  }, [pageCount, curPage]);

  const s = result?.summary;
  const applied = result && !result.dry_run;

  return (
    <div className="hr-leave">
      <div className="hr-card hr-intro">
        <div className="hr-intro-icon"><FileSpreadsheet size={26} strokeWidth={1.7} aria-hidden="true" /></div>
        <div className="hr-intro-text">
          <h2>Bulk leave balance update</h2>
          <p>
            Upload an Excel or CSV sheet to update the <strong>casual</strong> and <strong>annual (accumulated)</strong> leave
            balance of every employee at once. You will see a preview of every change before anything is saved.
          </p>
        </div>
      </div>

      <div className="hr-steps">
        {/* Step 1 */}
        <section className="hr-card hr-step">
          <div className="hr-step-head"><span className="hr-step-no">1</span><h3>Export current balances</h3></div>
          <p className="hr-step-sub">
            Exports every staff member live from the database with their <em>current</em> balances. Edit the two yellow
            columns and keep the <code>username</code> column so each row can be matched.
          </p>
          <div className="hr-step-actions">
            <ThemeButton variant="success" size="sm" icon={Download}
              loading={busy === 'xlsx'} disabled={!!busy} onClick={() => download('xlsx')}>
              Export Excel
            </ThemeButton>
            <ThemeButton variant="primary" size="sm" icon={Download}
              loading={busy === 'csv'} disabled={!!busy} onClick={() => download('csv')}>
              Export CSV
            </ThemeButton>
          </div>
          <div className="hr-format">
            <div className="hr-format-title"><Info size={14} aria-hidden="true" /> Columns the upload understands</div>
            <table>
              <tbody>
                <tr><td><code>username</code></td><td>Login name <span className="hr-req">required*</span></td></tr>
                <tr><td><code>casual_leave_balance</code></td><td>Casual leave days left</td></tr>
                <tr><td><code>annual_leave_balance</code></td><td>Annual / accumulated leave days left</td></tr>
                <tr><td><code>name</code>, <code>email</code>, <code>department</code>…</td><td>For reading only, never changed</td></tr>
              </tbody>
            </table>
            <p>*or <code>employee_id</code> (CID) / <code>email</code>. Leave a balance cell empty to keep it as it is.</p>
          </div>
        </section>

        {/* Step 2 */}
        <section className="hr-card hr-step">
          <div className="hr-step-head"><span className="hr-step-no">2</span><h3>Upload and check</h3></div>

          <p className="hr-step-sub">
            Upload the edited sheet. Each number becomes that employee's new balance, and you can check every change before saving.
          </p>

          {!file ? (
            <div
              className={`hr-drop${dragging ? ' drag' : ''}`}
              role="button"
              tabIndex={0}
              onClick={() => inputRef.current?.click()}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inputRef.current?.click(); } }}
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => { e.preventDefault(); setDragging(false); pick(e.dataTransfer.files?.[0]); }}
            >
              <CloudUpload size={34} strokeWidth={1.5} aria-hidden="true" />
              <strong>Drop the .xlsx or .csv file here</strong>
              <span>or click to browse · up to 2 MB</span>
            </div>
          ) : (
            <div className="hr-file">
              <FileSpreadsheet size={22} strokeWidth={1.7} aria-hidden="true" />
              <div className="hr-file-meta">
                <strong title={file.name}>{file.name}</strong>
                <span>{fileSize(file.size)}</span>
              </div>
              <button type="button" className="hr-file-x" onClick={clearFile} disabled={!!busy} aria-label="Remove file">
                <X size={16} />
              </button>
            </div>
          )}
          <input ref={inputRef} type="file" accept={ACCEPT} hidden onChange={(e) => pick(e.target.files?.[0])} />

          <div className="hr-step-actions">
            <ThemeButton variant="primary" icon={ClipboardCheck}
              loading={busy === 'preview'} loadingText="Checking…" disabled={!file || !!busy} onClick={preview}>
              Preview changes
            </ThemeButton>
            <ThemeButton variant="success" icon={CircleCheck}
              loading={busy === 'apply'} loadingText="Updating…"
              disabled={!result || !result.dry_run || !s?.update || !!busy} onClick={apply}>
              Apply {result?.dry_run && s?.update ? `(${s.update})` : ''}
            </ThemeButton>
          </div>
          {result?.dry_run && s && !s.update && (
            <p className="hr-note"><Info size={14} aria-hidden="true" /> Nothing to update — every matched balance is already the same.</p>
          )}
        </section>
      </div>

      {result && (
        <section className="hr-card hr-results">
          <div className="hr-results-head">
            <div>
              <h3>
                {applied
                  ? <><CircleCheck size={18} className="hr-ok" aria-hidden="true" /> Update complete</>
                  : 'Preview'}
              </h3>
              <p className="hr-step-sub">
                {result.file}
                {applied ? ' · saved' : ' · nothing saved yet'}
              </p>
            </div>
            {applied && (
              <ThemeButton variant="ghost" size="sm" icon={RefreshCcw} onClick={clearFile}>
                Upload another file
              </ThemeButton>
            )}
          </div>

          <div className="hr-table-wrap">
            <table className="hr-table">
              <thead>
                <tr>
                  <th className="num">Row</th>
                  <th>Employee</th>
                  <th>Casual leave</th>
                  <th>Annual leave</th>
                  <th>Status</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 && (
                  <tr><td colSpan={6} className="hr-empty">The file has no employee rows.</td></tr>
                )}
                {rows.map((r) => {
                  const meta = STATUS_META[r.status] || STATUS_META.error;
                  return (
                    <tr key={r.row} className={`st-${meta.cls}`}>
                      <td className="num hr-muted">{r.row}</td>
                      <td>
                        <div className="hr-emp">{r.name || r.identifier || '—'}</div>
                        {r.username && <div className="hr-emp-sub">@{r.username}</div>}
                        {!r.username && r.name && r.identifier && <div className="hr-emp-sub">{r.identifier}</div>}
                      </td>
                      <td><Change v={r.casual} /></td>
                      <td><Change v={r.annual} /></td>
                      <td><span className={`hr-pill ${meta.cls}`}>{applied && r.status === 'update' ? 'Updated' : meta.label}</span></td>
                      <td className="hr-msg">
                        {r.status === 'error' && <CircleAlert size={13} aria-hidden="true" />} {r.message}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {allRows.length > 0 && (
            <div className="hr-pager">
              <span className="hr-pager-info">
                Showing {(curPage - 1) * PAGE_SIZE + 1}–{Math.min(curPage * PAGE_SIZE, allRows.length)} of {allRows.length} rows
              </span>
              {pageCount > 1 && (
                <nav className="hr-pager-btns" aria-label="Table pages">
                  <button type="button" className="hr-pg" onClick={() => setPage(curPage - 1)} disabled={curPage === 1} aria-label="Previous page">
                    <ChevronLeft size={15} />
                  </button>
                  {pageList.map((p, i) => (p === '…'
                    ? <span key={`gap${i}`} className="hr-pg-gap">…</span>
                    : (
                      <button key={p} type="button" className={`hr-pg${p === curPage ? ' on' : ''}`}
                        onClick={() => setPage(p)} aria-current={p === curPage ? 'page' : undefined}>
                        {p}
                      </button>
                    )))}
                  <button type="button" className="hr-pg" onClick={() => setPage(curPage + 1)} disabled={curPage === pageCount} aria-label="Next page">
                    <ChevronRight size={15} />
                  </button>
                </nav>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
};

const HumanResource = () => {
  const ready = (id) => HR_TABS.some((t) => t.id === id && !t.comingSoon);
  const [tab, setTab] = useState(() => {
    const saved = sessionStorage.getItem(TAB_KEY);
    return ready(saved) ? saved : 'leave';
  });
  useEffect(() => { sessionStorage.setItem(TAB_KEY, tab); }, [tab]);
  const openTab = (t) => (t.comingSoon ? showComingSoon(t.label) : setTab(t.id));

  const onKeyDown = (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const focusedId = document.activeElement?.id?.replace('hr-tab-', '');
    const from = HR_TABS.findIndex((t) => t.id === (focusedId || tab));
    const next = HR_TABS[(from + (e.key === 'ArrowRight' ? 1 : -1) + HR_TABS.length) % HR_TABS.length];
    if (!next.comingSoon) setTab(next.id);
    document.getElementById(`hr-tab-${next.id}`)?.focus();
  };

  return (
    <div className="hr-page">
      <style>{HR_CSS}</style>
      <div className="hro-tabs hr-tabs" role="tablist" aria-label="Human Resource" onKeyDown={onKeyDown}>
        {HR_TABS.map((t) => (
          <button
            key={t.id}
            id={`hr-tab-${t.id}`}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            aria-controls={`hr-tabpanel-${t.id}`}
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
      <div key={tab} className="hro-tab-panel" role="tabpanel" id={`hr-tabpanel-${tab}`} aria-labelledby={`hr-tab-${tab}`}>
        {tab === 'leave' && <LeaveUploadTab />}
      </div>
    </div>
  );
};

const HR_CSS = `
.hr-page{--hr-indigo:#2d358b;--hr-sky:#2a9acb;--hr-gold:#C99A32;--hr-navy:#0F2B48;--hr-line:#e3e7f1;--hr-muted:#6b7390}
.hr-tabs{flex-wrap:wrap}
/* phones: one swipeable row of tabs instead of a tall stacked list */
@media (max-width:760px){.hr-tabs{flex-wrap:nowrap;display:flex;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch}.hr-tabs::-webkit-scrollbar{display:none}.hr-tabs .hro-tab{flex:0 0 auto}}
.hr-leave{display:flex;flex-direction:column;gap:18px}
.hr-card{background:#fff;border:1px solid var(--hr-line);border-radius:14px;padding:20px 22px;box-shadow:0 4px 18px rgba(20,43,62,.05)}
.hr-intro{display:flex;gap:16px;align-items:center;border-top:3px solid var(--hr-sky);
  background:linear-gradient(120deg,#fff 60%,rgba(42,154,203,.06))}
.hr-intro-icon{width:52px;height:52px;flex:0 0 52px;border-radius:14px;display:flex;align-items:center;justify-content:center;
  color:#fff;background:linear-gradient(135deg,var(--hr-indigo),var(--hr-sky));box-shadow:0 6px 16px rgba(45,53,139,.25)}
.hr-intro h2{margin:0 0 4px;color:var(--hr-navy);font:700 18px Georgia,serif}
.hr-intro p{margin:0;color:var(--hr-muted);font-size:13px;line-height:1.55}
.hr-steps{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}
.hr-step{display:flex;flex-direction:column;gap:14px}
.hr-step-head{display:flex;align-items:center;gap:10px}
.hr-step-head h3{margin:0;color:var(--hr-navy);font-size:15px;font-weight:700}
.hr-step-no{width:26px;height:26px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;
  background:rgba(201,154,50,.14);color:#8A6A1E;font-weight:800;font-size:13px;border:1px solid rgba(201,154,50,.35)}
.hr-step-sub{margin:0;color:var(--hr-muted);font-size:12.5px;line-height:1.55}
.hr-step-actions{display:flex;gap:10px;flex-wrap:wrap}
.hr-page code{font:600 11.5px ui-monospace,Consolas,monospace;color:var(--hr-indigo);background:rgba(45,53,139,.06);
  padding:1px 6px;border-radius:5px}
.hr-format{border:1px dashed #d5dbea;border-radius:10px;padding:12px 14px;background:#fafbfe}
.hr-format-title{display:flex;align-items:center;gap:6px;font-size:12px;font-weight:700;color:var(--hr-navy);margin-bottom:6px}
.hr-format table{width:100%;border-collapse:collapse;font-size:12px}
.hr-format td{padding:5px 4px;border-bottom:1px solid #eef1f7;color:#454c68;vertical-align:top}
.hr-format td:first-child{white-space:nowrap;width:1%;padding-right:14px}
.hr-format p{margin:8px 0 0;font-size:11.5px;color:var(--hr-muted)}
.hr-req{color:#b45309;font-size:10.5px;font-weight:700;margin-left:4px}
.hr-drop{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;text-align:center;
  padding:26px 16px;border:2px dashed #c9d2e8;border-radius:12px;background:#fafbfe;color:var(--hr-muted);cursor:pointer;
  transition:border-color .2s,background .2s,transform .2s}
.hr-drop svg{color:var(--hr-sky)}
.hr-drop strong{color:var(--hr-navy);font-size:13.5px}
.hr-drop span{font-size:12px}
.hr-drop:hover,.hr-drop:focus-visible,.hr-drop.drag{border-color:var(--hr-sky);background:rgba(42,154,203,.06);outline:none}
.hr-drop.drag{transform:scale(1.01)}
.hr-file{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:12px;border:1px solid rgba(21,128,61,.3);
  background:rgba(21,128,61,.05);color:#15803d}
.hr-file-meta{flex:1;min-width:0;display:flex;flex-direction:column}
.hr-file-meta strong{color:var(--hr-navy);font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.hr-file-meta span{color:var(--hr-muted);font-size:11.5px}
.hr-file-x{width:30px;height:30px;border-radius:8px;border:1px solid var(--hr-line);background:#fff;color:#6b7280;cursor:pointer;
  display:inline-flex;align-items:center;justify-content:center}
.hr-file-x:hover{color:#b91c1c;border-color:#fca5a5}
.hr-note{display:flex;align-items:center;gap:6px;margin:0;font-size:12px;color:#8A6A1E}
.hr-results{display:flex;flex-direction:column;gap:14px}
.hr-results-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap}
.hr-results-head h3{margin:0 0 2px;color:var(--hr-navy);font-size:15px;display:flex;align-items:center;gap:6px}
.hr-ok{color:#15803d}
.hr-table-wrap{overflow:auto;border:1px solid var(--hr-line);border-radius:12px}
.hr-table{width:100%;border-collapse:collapse;font-size:12.5px;min-width:760px}
.hr-table thead th{position:sticky;top:0;z-index:1;background:#f6f8fc;text-align:left;padding:10px 12px;color:var(--hr-muted);
  font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:.6px;border-bottom:1px solid var(--hr-line)}
.hr-table td{padding:10px 12px;border-bottom:1px solid #eef1f7;vertical-align:middle;color:#2c3350}
.hr-table tbody tr:last-child td{border-bottom:none}
.hr-table tbody tr:hover td{background:#fafbfe}
.hr-table tr.st-err td{background:rgba(185,28,28,.03)}
.hr-table .num{text-align:right;width:56px}
.hr-emp{font-weight:600;color:var(--hr-navy)}
.hr-emp-sub{font-size:11px;color:var(--hr-muted)}
.hr-muted{color:var(--hr-muted)}
.hr-change{display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
.hr-old{color:var(--hr-muted);text-decoration:line-through;text-decoration-color:rgba(107,115,144,.45)}
.hr-arrow{color:#9aa0bf}
.hr-diff{font-size:10.5px;font-weight:700;padding:1px 6px;border-radius:999px}
.hr-diff.pos{color:#15803d;background:rgba(21,128,61,.1)}
.hr-diff.neg{color:#b91c1c;background:rgba(185,28,28,.08)}
.hr-pill{display:inline-block;padding:3px 10px;border-radius:999px;font-size:11px;font-weight:700;white-space:nowrap}
.hr-pill.up{background:#dcfce7;color:#166534}
.hr-pill.same{background:rgba(42,154,203,.12);color:#1f6f96}
.hr-pill.skip{background:rgba(201,154,50,.16);color:#8A6A1E}
.hr-pill.err{background:#fee2e2;color:#991b1b}
.hr-msg{color:#4b5270;font-size:12px}
.hr-table tr.st-err .hr-msg{color:#991b1b}
.hr-msg svg{vertical-align:-2px}
.hr-same{font-size:10.5px;color:var(--hr-muted);font-style:italic}
.hr-pager{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
.hr-pager-info{font-size:12px;color:var(--hr-muted)}
.hr-pager-btns{display:flex;align-items:center;gap:6px}
.hr-pg{min-width:32px;height:32px;padding:0 8px;border-radius:8px;border:1px solid var(--hr-line);background:#fff;
  color:#3a4170;font-size:12.5px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;
  transition:background .15s,border-color .15s,color .15s}
.hr-pg:hover:not(:disabled){border-color:var(--hr-sky);color:var(--hr-indigo);background:rgba(42,154,203,.06)}
.hr-pg.on{background:linear-gradient(135deg,var(--hr-indigo),var(--hr-sky));border-color:transparent;color:#fff}
.hr-pg:disabled{opacity:.4;cursor:not-allowed}
.hr-pg:focus-visible{outline:2px solid var(--hr-sky);outline-offset:2px}
.hr-pg-gap{color:var(--hr-muted);padding:0 2px}
.hr-empty{text-align:center;color:var(--hr-muted);padding:26px !important}
@media (max-width:900px){.hr-steps{grid-template-columns:1fr}}
@media (max-width:520px){.hr-intro{align-items:flex-start}}
@media (prefers-reduced-motion:reduce){.hr-drop,.hr-pg{transition:none}.hr-drop.drag{transform:none}}
`;

export default HumanResource;
