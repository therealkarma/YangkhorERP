import React, { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { Bell, CalendarCheck2, CalendarX2, Handshake, Send, CheckCheck, CalendarPlus, ClipboardCheck, ArrowRightCircle } from 'lucide-react';
import { API_ORIGIN } from '../config';

// Other parts of the app fire this after an action that may create notifications.
export const refreshNotifications = () => window.dispatchEvent(new Event('hro-notifications-refresh'));

const POLL_MS = 60000;
const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem('access_token')}` } });

const KIND = {
  LEAVE_SUBMITTED: { icon: Send, tone: 'sky' },
  LEAVE_HANDOVER: { icon: Handshake, tone: 'gold' },
  LEAVE_APPROVED: { icon: CalendarCheck2, tone: 'green' },
  LEAVE_REJECTED: { icon: CalendarX2, tone: 'red' },
  // HR updated this person's leave balance (Human Resource > Leave Management upload)
  LEAVE_BALANCE_UPDATED: { icon: CalendarPlus, tone: 'sky' },
  // leave approval workflow: a request waits for your review / HR sent your request on to the CEO
  LEAVE_REVIEW: { icon: ClipboardCheck, tone: 'gold' },
  LEAVE_FORWARDED: { icon: ArrowRightCircle, tone: 'sky' },
};

const timeAgo = (iso) => {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'just now';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} hr${h > 1 ? 's' : ''} ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d} day${d > 1 ? 's' : ''} ago`;
  return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const css = `
.nb { position: relative; }
.nb-btn { position: relative; width: 40px; height: 40px; border-radius: 50%; border: 1px solid rgba(45, 53, 139, .16); background: #fff;
  color: #2d358b; display: inline-flex; align-items: center; justify-content: center; cursor: pointer;
  transition: background .18s ease, box-shadow .18s ease, border-color .18s ease; }
.nb-btn:hover, .nb-btn.open { background: rgba(42, 154, 203, .08); border-color: rgba(42, 154, 203, .5); box-shadow: 0 6px 16px rgba(45, 53, 139, .14); }
.nb-btn:focus-visible { outline: 2px solid #2a9acb; outline-offset: 2px; }
.nb-badge { position: absolute; top: -3px; right: -4px; min-width: 19px; height: 19px; padding: 0 5px; border-radius: 999px;
  background: #e11d48; color: #fff; font-size: 10.5px; font-weight: 800; line-height: 19px; text-align: center;
  border: 2px solid #fff; font-family: "Segoe UI", sans-serif; }
.nb-panel { position: absolute; right: 0; top: calc(100% + 10px); width: 380px; max-width: calc(100vw - 24px); z-index: 60;
  background: #fff; border-radius: 14px; border: 1px solid rgba(45, 53, 139, .14); box-shadow: 0 22px 50px rgba(31, 37, 102, .2);
  overflow: hidden; animation: nb-in .16s ease both; font-family: "Segoe UI", Roboto, Arial, sans-serif; }
@keyframes nb-in { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: none; } }
.nb-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 14px 16px; border-bottom: 1px solid rgba(45, 53, 139, .1); }
.nb-title { margin: 0; color: #1b2150; font-size: 15px; font-weight: 800; }
.nb-sub { color: #8a90b0; font-size: 11.5px; margin-top: 1px; }
.nb-markall { display: inline-flex; align-items: center; gap: 6px; border: 0; background: none; color: #2a9acb; font-size: 12px; font-weight: 700;
  cursor: pointer; padding: 6px 8px; border-radius: 8px; font-family: inherit; }
.nb-markall:hover { background: rgba(42, 154, 203, .08); }
.nb-markall:disabled { color: #b8bdd6; cursor: default; background: none; }
.nb-list { list-style: none; margin: 0; padding: 6px; max-height: 420px; overflow-y: auto; }
.nb-item { width: 100%; display: flex; gap: 12px; align-items: flex-start; padding: 11px 10px; border: 0; border-radius: 10px; background: none;
  text-align: left; cursor: pointer; font-family: inherit; position: relative; }
.nb-item:hover { background: rgba(42, 154, 203, .07); }
.nb-item:focus-visible { outline: 2px solid #2a9acb; outline-offset: -2px; }
.nb-item.unread { background: rgba(45, 53, 139, .04); }
.nb-ico { width: 36px; height: 36px; flex: 0 0 36px; border-radius: 10px; display: inline-flex; align-items: center; justify-content: center; }
.nb-ico.sky { background: rgba(42, 154, 203, .12); color: #1f7fae; }
.nb-ico.gold { background: rgba(232, 185, 35, .16); color: #a37b08; }
.nb-ico.green { background: #dcfce7; color: #15803d; }
.nb-ico.red { background: #fee2e2; color: #b91c1c; }
.nb-text { flex: 1; min-width: 0; }
.nb-item-title { color: #1b2150; font-size: 13px; font-weight: 600; line-height: 1.35; }
.nb-item.unread .nb-item-title { font-weight: 800; }
.nb-item-msg { color: #5f668f; font-size: 12px; line-height: 1.45; margin-top: 2px; }
.nb-time { color: #8a90b0; font-size: 11px; margin-top: 4px; }
.nb-dot { width: 8px; height: 8px; border-radius: 50%; background: #2a9acb; flex: 0 0 8px; margin-top: 6px; box-shadow: 0 0 0 3px rgba(42, 154, 203, .18); }
.nb-empty { padding: 34px 20px; text-align: center; color: #8a90b0; font-size: 12.5px; }
.nb-empty svg { color: #c3c8df; margin-bottom: 8px; }
@media (prefers-reduced-motion: reduce) { .nb-panel { animation: none; } .nb-btn { transition: none; } }
`;

/** Bell with unread badge and a dropdown list. `onOpen(notification)` is called when one is clicked. */
const NotificationBell = ({ onOpen }) => {
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const wrapRef = useRef(null);
  const btnRef = useRef(null);

  const load = useCallback(async () => {
    if (!localStorage.getItem('access_token')) return;
    try {
      const res = await axios.get(`${API_ORIGIN}/api/notifications/`, auth());
      setItems(res.data.results || []);
      setUnread(res.data.unread_count || 0);
    } catch {
      /* keep the last list; the next poll retries */
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    load();
    const id = window.setInterval(load, POLL_MS);
    const onFocus = () => load();
    window.addEventListener('focus', onFocus);
    window.addEventListener('hro-notifications-refresh', load);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('hro-notifications-refresh', load);
    };
  }, [load]);

  useEffect(() => {
    if (!open) return undefined;
    load();
    const onDown = (e) => { if (!wrapRef.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') { setOpen(false); btnRef.current?.focus(); } };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open, load]);

  const markRead = async (body) => {
    try {
      const res = await axios.post(`${API_ORIGIN}/api/notifications/`, body, auth());
      setUnread(res.data.unread_count ?? 0);
    } catch { /* ignore: the next load corrects the state */ }
  };

  const openItem = (n) => {
    if (!n.is_read) {
      setItems((list) => list.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
      setUnread((u) => Math.max(0, u - 1));
      markRead({ ids: [n.id] });
    }
    setOpen(false);
    onOpen?.(n);
  };

  const markAll = () => {
    setItems((list) => list.map((x) => ({ ...x, is_read: true })));
    setUnread(0);
    markRead({ all: true });
  };

  const label = unread ? `Notifications, ${unread} unread` : 'Notifications';

  return (
    <div className="nb" ref={wrapRef}>
      <style>{css}</style>
      <button ref={btnRef} type="button" className={`nb-btn${open ? ' open' : ''}`} onClick={() => setOpen((v) => !v)}
        aria-label={label} title={label} aria-haspopup="true" aria-expanded={open}>
        <Bell size={18} strokeWidth={2} aria-hidden="true" />
        {unread > 0 && <span className="nb-badge" aria-hidden="true">{unread > 9 ? '9+' : unread}</span>}
      </button>

      {open && (
        <div className="nb-panel" role="dialog" aria-label="Notifications">
          <div className="nb-head">
            <div>
              <h3 className="nb-title">Notifications</h3>
              <div className="nb-sub">{unread ? `${unread} unread` : 'You are all caught up'}</div>
            </div>
            <button type="button" className="nb-markall" onClick={markAll} disabled={!unread}>
              <CheckCheck size={15} aria-hidden="true" /> Mark all as read
            </button>
          </div>
          {items.length === 0 ? (
            <div className="nb-empty">
              <Bell size={30} aria-hidden="true" />
              <div>{loaded ? 'No notifications yet. Leave updates and task handovers will show up here.' : 'Loading…'}</div>
            </div>
          ) : (
            <ul className="nb-list">
              {items.map((n) => {
                const k = KIND[n.kind] || KIND.LEAVE_SUBMITTED;
                const Ico = k.icon;
                return (
                  <li key={n.id}>
                    <button type="button" className={`nb-item${n.is_read ? '' : ' unread'}`} onClick={() => openItem(n)}>
                      <span className={`nb-ico ${k.tone}`}><Ico size={18} aria-hidden="true" /></span>
                      <span className="nb-text">
                        <span className="nb-item-title" style={{ display: 'block' }}>{n.title}</span>
                        {n.message && <span className="nb-item-msg" style={{ display: 'block' }}>{n.message}</span>}
                        <span className="nb-time" style={{ display: 'block' }}>{timeAgo(n.created_at)}</span>
                      </span>
                      {!n.is_read && <span className="nb-dot" aria-label="Unread" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
