import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import {
  Search, Plus, ArrowLeft, Users, Paperclip, SendHorizontal, Check, CheckCheck, Clock3,
  MessagesSquare, X, FileText, Download, Trash2, ChevronDown, UsersRound, Ban, CircleAlert,
} from 'lucide-react';
import { API_ORIGIN } from '../config';
import UserAvatar, { mediaUrl } from './UserAvatar';
import ThemeButton from './ThemeButton';
import { appAlert, appConfirm } from './AppDialog';

// Team Chat: WhatsApp-style one-to-one chats (plus groups) with unread counts and
// "seen" ticks. Messages go over HTTP; the open chat is refreshed every few seconds.
const API = `${API_ORIGIN}/api/chat`;
const LIST_POLL_MS = 5000;
const CHAT_POLL_MS = 2500;
const MAX_FILE = 10 * 1024 * 1024;

const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem('access_token')}` } });
const myId = () => Number(localStorage.getItem('user_id')) || null;

const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const clock = (iso) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const listTime = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  const now = new Date();
  if (sameDay(d, now)) return clock(iso);
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (sameDay(d, y)) return 'Yesterday';
  if ((now - d) / 86400000 < 7) return d.toLocaleDateString('en-GB', { weekday: 'long' });
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: '2-digit' });
};
const dayLabel = (iso) => {
  const d = new Date(iso);
  const now = new Date();
  if (sameDay(d, now)) return 'Today';
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (sameDay(d, y)) return 'Yesterday';
  if ((now - d) / 86400000 < 7) return d.toLocaleDateString('en-GB', { weekday: 'long' });
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
};

const URL_RE = /(https?:\/\/[^\s<]+)/g;
const Linkified = ({ text }) => text.split(URL_RE).map((part, i) => (
  i % 2 === 1
    ? <a key={i} href={part} target="_blank" rel="noopener noreferrer">{part}</a>
    : <React.Fragment key={i}>{part}</React.Fragment>
));

const GroupAvatar = ({ size = 46 }) => (
  <span className="tc-group-av" style={{ width: size, height: size, flexBasis: size }} aria-hidden="true">
    <UsersRound size={Math.round(size * 0.46)} strokeWidth={1.9} />
  </span>
);

const ConvAvatar = ({ conv, size = 46 }) => (conv.is_direct && conv.peer
  ? <UserAvatar src={conv.peer.profile_picture} gender={conv.peer.gender} size={size} alt="" className="tc-av" />
  : <GroupAvatar size={size} />);

const Ticks = ({ msg, seenUpto }) => {
  if (msg.pending) return <Clock3 size={13} className="tc-tick" aria-label="Sending" />;
  if (msg.failed) return <CircleAlert size={13} className="tc-tick fail" aria-label="Not sent" />;
  return msg.id <= seenUpto
    ? <CheckCheck size={15} className="tc-tick seen" aria-label="Seen" />
    : <Check size={15} className="tc-tick" aria-label="Sent" />;
};

const Chat = () => {
  const me = myId();
  const [convs, setConvs] = useState([]);
  const [convLoaded, setConvLoaded] = useState(false);
  const [filter, setFilter] = useState('all');          // all | unread | groups
  const [query, setQuery] = useState('');
  const [panel, setPanel] = useState('chats');          // chats | new | group
  const [people, setPeople] = useState([]);
  const [peopleQuery, setPeopleQuery] = useState('');
  const [picked, setPicked] = useState([]);             // group members being chosen
  const [groupName, setGroupName] = useState('');
  const [creating, setCreating] = useState(false);

  const [activeId, setActiveId] = useState(null);
  const [activeConv, setActiveConv] = useState(null);
  const [messages, setMessages] = useState([]);
  const [msgLoading, setMsgLoading] = useState(false);
  const [seenUpto, setSeenUpto] = useState(0);
  const [reads, setReads] = useState([]);
  const [draft, setDraft] = useState('');
  const [file, setFile] = useState(null);
  const [showJump, setShowJump] = useState(false);

  const bodyRef = useRef(null);
  const inputRef = useRef(null);
  const fileRef = useRef(null);
  const lastIdRef = useRef(0);
  const activeRef = useRef(null);
  activeRef.current = activeId;

  // ---------- conversations ----------
  const loadConvs = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/conversations/`, auth());
      setConvs(res.data.results || []);
      window.dispatchEvent(new CustomEvent('hro-chat-unread', { detail: res.data.total_unread || 0 }));
    } catch { /* keep the last list */ } finally {
      setConvLoaded(true);
    }
  }, []);

  useEffect(() => {
    loadConvs();
    const tick = () => { if (document.visibilityState === 'visible') loadConvs(); };
    const id = setInterval(tick, LIST_POLL_MS);
    window.addEventListener('focus', tick);
    return () => { clearInterval(id); window.removeEventListener('focus', tick); };
  }, [loadConvs]);

  // keep the header in step with the list (name, avatar, members)
  useEffect(() => {
    if (!activeId) return;
    const c = convs.find((x) => x.id === activeId);
    if (c) setActiveConv(c);
  }, [convs, activeId]);

  // ---------- people (new chat / new group) ----------
  useEffect(() => {
    if (panel === 'chats') return undefined;
    let alive = true;
    const t = setTimeout(async () => {
      try {
        const res = await axios.get(`${API}/users/`, { ...auth(), params: { q: peopleQuery } });
        if (alive) setPeople(res.data || []);
      } catch { if (alive) setPeople([]); }
    }, 200);
    return () => { alive = false; clearTimeout(t); };
  }, [panel, peopleQuery]);

  // ---------- messages ----------
  const nearBottom = () => {
    const el = bodyRef.current;
    return !el || el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  };
  const scrollDown = (smooth = false) => requestAnimationFrame(() => {
    const el = bodyRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
    setShowJump(false);
  });

  const markRead = useCallback(async (id) => {
    try {
      await axios.post(`${API}/conversations/${id}/read/`, {}, auth());
      setConvs((list) => {
        const next = list.map((c) => (c.id === id ? { ...c, unread: 0 } : c));
        window.dispatchEvent(new CustomEvent('hro-chat-unread', { detail: next.reduce((n, c) => n + (c.unread || 0), 0) }));
        return next;
      });
    } catch { /* next poll retries */ }
  }, []);

  const applyServer = (data) => {
    setSeenUpto(data.seen_upto || 0);
    setReads(data.reads || []);
  };

  const openConv = useCallback(async (conv) => {
    setActiveId(conv.id);
    setActiveConv(conv);
    setMessages([]);
    setSeenUpto(conv.seen_upto || 0);
    setDraft('');
    setFile(null);
    setMsgLoading(true);
    lastIdRef.current = 0;
    try {
      const res = await axios.get(`${API}/conversations/${conv.id}/messages/`, auth());
      if (activeRef.current !== conv.id) return;
      const list = res.data.messages || [];
      setMessages(list);
      applyServer(res.data);
      lastIdRef.current = list.length ? list[list.length - 1].id : 0;
      scrollDown();
      markRead(conv.id);
    } catch {
      appAlert({ tone: 'error', title: 'Could not open the chat', message: 'Please try again in a moment.' });
    } finally {
      setMsgLoading(false);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [markRead]);

  // poll the open chat for new messages, seen ticks and deletions
  useEffect(() => {
    if (!activeId) return undefined;
    let busy = false;
    const tick = async () => {
      if (busy || document.visibilityState !== 'visible') return;
      busy = true;
      try {
        const res = await axios.get(`${API}/conversations/${activeId}/messages/`, {
          ...auth(), params: { after: lastIdRef.current || undefined },
        });
        if (activeRef.current !== activeId) return;
        const fresh = res.data.messages || [];
        const gone = new Set(res.data.deleted_ids || []);
        const stick = nearBottom();
        setMessages((list) => {
          const known = new Set(list.map((m) => m.id));
          const merged = list.map((m) => (gone.has(m.id) && !m.deleted
            ? { ...m, deleted: true, content: '', attachment: null } : m));
          fresh.forEach((m) => { if (!known.has(m.id)) merged.push(m); });
          return merged;
        });
        applyServer(res.data);
        if (fresh.length) {
          lastIdRef.current = Math.max(lastIdRef.current, fresh[fresh.length - 1].id);
          if (fresh.some((m) => !m.is_mine)) {
            markRead(activeId);
            if (stick) scrollDown(true); else setShowJump(true);
          }
        }
      } catch { /* try again next tick */ } finally {
        busy = false;
      }
    };
    const id = setInterval(tick, CHAT_POLL_MS);
    window.addEventListener('focus', tick);
    return () => { clearInterval(id); window.removeEventListener('focus', tick); };
  }, [activeId, markRead]);

  // ---------- sending ----------
  const send = async () => {
    const text = draft.trim();
    if ((!text && !file) || !activeId) return;
    const tempId = `tmp-${Date.now()}`;
    const optimistic = {
      id: tempId, pending: true, is_mine: true, sender_id: me, content: text, type: file ? 'file' : 'text',
      attachment: file ? { name: file.name, is_image: file.type.startsWith('image/'), url: URL.createObjectURL(file) } : null,
      timestamp: new Date().toISOString(),
    };
    setMessages((list) => [...list, optimistic]);
    setDraft('');
    const sending = file;
    setFile(null);
    if (fileRef.current) fileRef.current.value = '';
    scrollDown(true);
    try {
      let res;
      if (sending) {
        const body = new FormData();
        if (text) body.append('content', text);
        body.append('file', sending);
        res = await axios.post(`${API}/conversations/${activeId}/messages/`, body, auth());
      } else {
        res = await axios.post(`${API}/conversations/${activeId}/messages/`, { content: text }, auth());
      }
      const saved = res.data;
      lastIdRef.current = Math.max(lastIdRef.current, saved.id);
      setMessages((list) => {
        const without = list.filter((m) => m.id !== tempId && m.id !== saved.id);
        return [...without, saved];
      });
      loadConvs();
    } catch (err) {
      setMessages((list) => list.map((m) => (m.id === tempId ? { ...m, pending: false, failed: true } : m)));
      appAlert({ tone: 'error', title: 'Message not sent', message: err?.response?.data?.error || 'Check your connection and try again.' });
    }
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send();
    }
  };

  // auto-grow the message box up to 5 lines
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [draft]);

  const pickFile = (f) => {
    if (!f) return;
    if (f.size > MAX_FILE) {
      appAlert({ tone: 'warning', title: 'File too large', message: 'Files can be up to 10 MB.' });
      return;
    }
    setFile(f);
    inputRef.current?.focus();
  };

  const unsend = async (msg) => {
    const ok = await appConfirm({
      tone: 'danger', title: 'Delete this message?',
      message: 'It will be removed for everyone in this chat.', confirmText: 'Delete for everyone', cancelText: 'Cancel',
    });
    if (!ok) return;
    try {
      await axios.post(`${API}/messages/${msg.id}/unsend/`, {}, auth());
      setMessages((list) => list.map((m) => (m.id === msg.id ? { ...m, deleted: true, content: '', attachment: null } : m)));
      loadConvs();
    } catch {
      appAlert({ tone: 'error', title: 'Could not delete', message: 'Please try again.' });
    }
  };

  // ---------- starting chats ----------
  const startDirect = async (user) => {
    try {
      const res = await axios.post(`${API}/direct/`, { user_id: user.id }, auth());
      setPanel('chats');
      setPeopleQuery('');
      setConvs((list) => (list.some((c) => c.id === res.data.id) ? list : [res.data, ...list]));
      openConv(res.data);
    } catch (err) {
      appAlert({ tone: 'error', title: 'Could not start the chat', message: err?.response?.data?.error || 'Please try again.' });
    }
  };

  const createGroup = async () => {
    const name = groupName.trim();
    if (!name || picked.length === 0) return;
    setCreating(true);
    try {
      const res = await axios.post(`${API}/groups/`, { name, member_ids: [...picked, me].filter(Boolean) }, auth());
      setPanel('chats');
      setPicked([]);
      setGroupName('');
      setPeopleQuery('');
      await loadConvs();
      openConv({ id: res.data.id, is_direct: false, name, members: [], unread: 0, seen_upto: 0 });
    } catch (err) {
      appAlert({ tone: 'error', title: 'Could not create the group', message: err?.response?.data?.error || 'Please try again.' });
    } finally {
      setCreating(false);
    }
  };

  const closeChat = () => { setActiveId(null); setActiveConv(null); setMessages([]); };

  // ---------- derived ----------
  const shownConvs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return convs.filter((c) => {
      if (filter === 'unread' && !c.unread) return false;
      if (filter === 'groups' && c.is_direct) return false;
      if (!q) return true;
      return c.name.toLowerCase().includes(q) || (c.peer?.username || '').toLowerCase().includes(q);
    });
  }, [convs, filter, query]);
  const unreadChats = convs.filter((c) => c.unread).length;
  const groupCount = convs.filter((c) => !c.is_direct).length;

  const subtitle = activeConv
    ? (activeConv.is_direct
      ? (activeConv.peer?.designation || `@${activeConv.peer?.username || ''}`)
      : (activeConv.members || []).map((m) => (m.id === me ? 'You' : m.name.split(' ')[0])).join(', '))
    : '';

  const seenBy = (msg) => (activeConv && !activeConv.is_direct
    ? reads.filter((r) => r.last_read_id >= msg.id).map((r) => r.name) : []);

  const timeline = useMemo(() => {
    const out = [];
    let prevDay = '';
    let prevSender = null;
    messages.forEach((m) => {
      const day = new Date(m.timestamp).toDateString();
      if (day !== prevDay) { out.push({ kind: 'day', key: `d-${day}`, label: dayLabel(m.timestamp) }); prevSender = null; }
      out.push({ kind: 'msg', key: m.id, msg: m, first: prevSender !== m.sender_id });
      prevDay = day;
      prevSender = m.sender_id;
    });
    return out;
  }, [messages]);

  // ---------- render ----------
  return (
    <div className={`tc${activeId ? ' has-chat' : ''}`}>
      <style>{CSS}</style>

      {/* ===== left: chat list / new chat / new group ===== */}
      <aside className="tc-side" aria-label="Chats">
        {panel === 'chats' && (
          <>
            <div className="tc-side-head">
              <h2>Chats</h2>
              <button type="button" className="tc-icon-btn" onClick={() => { setPanel('new'); setPeopleQuery(''); }}
                aria-label="New chat" title="New chat">
                <Plus size={20} />
              </button>
            </div>
            <div className="tc-search">
              <Search size={16} aria-hidden="true" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search chats" aria-label="Search chats" />
              {query && <button type="button" onClick={() => setQuery('')} aria-label="Clear search"><X size={15} /></button>}
            </div>
            <div className="tc-chips" role="tablist" aria-label="Filter chats">
              {[['all', 'All', null], ['unread', 'Unread', unreadChats], ['groups', 'Groups', groupCount]].map(([id, label, n]) => (
                <button key={id} type="button" role="tab" aria-selected={filter === id}
                  className={`tc-chip${filter === id ? ' on' : ''}`} onClick={() => setFilter(id)}>
                  {label}{n ? <span>{n}</span> : null}
                </button>
              ))}
            </div>

            <ul className="tc-list">
              {!convLoaded && <li className="tc-empty">Loading chats…</li>}
              {convLoaded && shownConvs.length === 0 && (
                <li className="tc-empty">
                  <MessagesSquare size={34} strokeWidth={1.5} aria-hidden="true" />
                  {convs.length === 0
                    ? <>No chats yet.<ThemeButton size="sm" icon={Plus} onClick={() => setPanel('new')}>Start a chat</ThemeButton></>
                    : 'No chats match.'}
                </li>
              )}
              {shownConvs.map((c) => {
                const lm = c.last_message;
                return (
                  <li key={c.id}>
                    <button type="button" className={`tc-row${c.id === activeId ? ' on' : ''}${c.unread ? ' unread' : ''}`}
                      onClick={() => openConv(c)}>
                      <ConvAvatar conv={c} />
                      <span className="tc-row-main">
                        <span className="tc-row-top">
                          <span className="tc-row-name">{c.name}</span>
                          <span className="tc-row-time">{listTime(lm?.timestamp || c.activity)}</span>
                        </span>
                        <span className="tc-row-bottom">
                          <span className="tc-row-preview">
                            {lm?.is_mine && !lm.deleted && (lm.id <= c.seen_upto
                              ? <CheckCheck size={15} className="tc-tick seen" aria-label="Seen" />
                              : <Check size={15} className="tc-tick" aria-label="Sent" />)}
                            {lm?.deleted && <Ban size={13} aria-hidden="true" />}
                            {lm && !c.is_direct && !lm.is_mine && <b>{lm.sender_name}: </b>}
                            {lm ? lm.text : <i>No messages yet</i>}
                          </span>
                          {c.unread > 0 && <span className="tc-badge" aria-label={`${c.unread} unread`}>{c.unread > 99 ? '99+' : c.unread}</span>}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}

        {panel !== 'chats' && (
          <>
            <div className="tc-side-head">
              <button type="button" className="tc-icon-btn" onClick={() => { setPanel(panel === 'group' ? 'new' : 'chats'); }}
                aria-label="Back"><ArrowLeft size={20} /></button>
              <h2>{panel === 'group' ? 'New group' : 'New chat'}</h2>
            </div>
            <div className="tc-search">
              <Search size={16} aria-hidden="true" />
              <input autoFocus value={peopleQuery} onChange={(e) => setPeopleQuery(e.target.value)}
                placeholder="Search name or username" aria-label="Search people" />
            </div>
            {panel === 'new' && (
              <button type="button" className="tc-row tc-newgroup" onClick={() => { setPanel('group'); setPicked([]); }}>
                <GroupAvatar size={44} />
                <span className="tc-row-main"><span className="tc-row-name">New group</span></span>
              </button>
            )}
            {panel === 'group' && (
              <div className="tc-groupform">
                <input value={groupName} onChange={(e) => setGroupName(e.target.value)} maxLength={100}
                  placeholder="Group name" aria-label="Group name" />
                <ThemeButton size="sm" icon={Users} loading={creating} disabled={!groupName.trim() || !picked.length}
                  onClick={createGroup}>
                  Create{picked.length ? ` (${picked.length + 1})` : ''}
                </ThemeButton>
              </div>
            )}
            <div className="tc-section-label">{panel === 'group' ? 'Add members' : 'People in Yang Khor'}</div>
            <ul className="tc-list">
              {people.length === 0 && <li className="tc-empty">No people found.</li>}
              {people.map((u) => {
                const on = picked.includes(u.id);
                return (
                  <li key={u.id}>
                    <button type="button" className={`tc-row${on ? ' on' : ''}`}
                      onClick={() => (panel === 'group'
                        ? setPicked((p) => (on ? p.filter((x) => x !== u.id) : [...p, u.id]))
                        : startDirect(u))}
                      aria-pressed={panel === 'group' ? on : undefined}>
                      <UserAvatar src={u.profile_picture} gender={u.gender} size={44} alt="" className="tc-av" />
                      <span className="tc-row-main">
                        <span className="tc-row-name">{u.name}</span>
                        <span className="tc-row-preview">{u.designation || `@${u.username}`}</span>
                      </span>
                      {panel === 'group' && <span className={`tc-check${on ? ' on' : ''}`} aria-hidden="true">{on && <Check size={14} />}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </aside>

      {/* ===== right: the open chat ===== */}
      <section className="tc-main" aria-label="Conversation">
        {!activeConv ? (
          <div className="tc-welcome">
            <span className="tc-welcome-icon"><MessagesSquare size={40} strokeWidth={1.5} /></span>
            <h3>Yang Khor Team Chat</h3>
            <p>Message any colleague directly. Pick a chat on the left, or start a new one.</p>
            <ThemeButton icon={Plus} onClick={() => setPanel('new')}>New chat</ThemeButton>
          </div>
        ) : (
          <>
            <header className="tc-head">
              <button type="button" className="tc-icon-btn tc-back" onClick={closeChat} aria-label="Back to chats"><ArrowLeft size={20} /></button>
              <ConvAvatar conv={activeConv} size={42} />
              <div className="tc-head-text">
                <div className="tc-head-name">{activeConv.name}</div>
                <div className="tc-head-sub" title={subtitle}>{subtitle}</div>
              </div>
            </header>

            <div className="tc-body" ref={bodyRef} onScroll={() => { if (nearBottom()) setShowJump(false); }}>
              {msgLoading && <div className="tc-day"><span>Loading messages…</span></div>}
              {!msgLoading && messages.length === 0 && (
                <div className="tc-day"><span>No messages yet — say hello 👋</span></div>
              )}
              {timeline.map((item) => {
                if (item.kind === 'day') return <div key={item.key} className="tc-day"><span>{item.label}</span></div>;
                const m = item.msg;
                const seen = m.is_mine ? seenBy(m) : [];
                return (
                  <div key={item.key} className={`tc-msg ${m.is_mine ? 'mine' : 'theirs'}${item.first ? ' first' : ''}`}>
                    <div className={`tc-bubble${m.deleted ? ' deleted' : ''}${m.failed ? ' failed' : ''}`}>
                      {!m.is_mine && !activeConv.is_direct && item.first && <div className="tc-sender">{m.sender_name}</div>}
                      {m.deleted ? (
                        <span className="tc-deleted"><Ban size={13} aria-hidden="true" /> {m.is_mine ? 'You deleted this message' : 'This message was deleted'}</span>
                      ) : (
                        <>
                          {m.attachment && (m.attachment.is_image ? (
                            <a href={mediaUrl(m.attachment.url)} target="_blank" rel="noopener noreferrer" className="tc-img">
                              <img src={mediaUrl(m.attachment.url)} alt={m.attachment.name} />
                            </a>
                          ) : (
                            <a href={mediaUrl(m.attachment.url)} target="_blank" rel="noopener noreferrer" className="tc-file" download>
                              <FileText size={22} aria-hidden="true" />
                              <span>{m.attachment.name}</span>
                              <Download size={16} aria-hidden="true" />
                            </a>
                          ))}
                          {m.content && <span className="tc-text"><Linkified text={m.content} /></span>}
                        </>
                      )}
                      <span className="tc-meta" title={seen.length ? `Seen by ${seen.join(', ')}` : undefined}>
                        {clock(m.timestamp)}
                        {m.is_mine && !m.deleted && <Ticks msg={m} seenUpto={seenUpto} />}
                      </span>
                      {m.is_mine && !m.deleted && !m.pending && !m.failed && (
                        <button type="button" className="tc-msg-menu" onClick={() => unsend(m)} aria-label="Delete message" title="Delete for everyone">
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            {showJump && (
              <button type="button" className="tc-jump" onClick={() => scrollDown(true)} aria-label="Jump to new messages">
                <ChevronDown size={20} />
              </button>
            )}

            {file && (
              <div className="tc-attach-preview">
                {file.type.startsWith('image/')
                  ? <img src={URL.createObjectURL(file)} alt="" />
                  : <FileText size={22} aria-hidden="true" />}
                <span>{file.name}</span>
                <button type="button" onClick={() => { setFile(null); if (fileRef.current) fileRef.current.value = ''; }} aria-label="Remove attachment"><X size={16} /></button>
              </div>
            )}
            <footer className="tc-compose">
              <button type="button" className="tc-icon-btn" onClick={() => fileRef.current?.click()} aria-label="Attach a file" title="Attach a photo or file">
                <Paperclip size={20} />
              </button>
              <input ref={fileRef} type="file" hidden onChange={(e) => pickFile(e.target.files?.[0])}
                accept=".jpg,.jpeg,.png,.gif,.webp,.pdf,.doc,.docx,.xls,.xlsx,.csv,.ppt,.pptx,.txt,.zip" />
              <textarea ref={inputRef} rows={1} value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={onKeyDown}
                placeholder="Type a message" aria-label="Type a message" maxLength={4000} />
              <button type="button" className="tc-send" onClick={send} disabled={!draft.trim() && !file} aria-label="Send">
                <SendHorizontal size={19} />
              </button>
            </footer>
          </>
        )}
      </section>
    </div>
  );
};

const CSS = `
.tc{--i:#2d358b;--s:#2a9acb;--g:#C99A32;--n:#0F2B48;--line:#e3e7f1;--muted:#6b7390;--red:#e11d48;
  display:grid;grid-template-columns:minmax(300px,380px) 1fr;height:calc(100vh - 150px);min-height:520px;
  background:#fff;border:1px solid var(--line);border-radius:16px;overflow:hidden;box-shadow:0 8px 28px rgba(20,43,62,.08);
  font-family:"Segoe UI",Roboto,Arial,sans-serif}
/* side */
.tc-side{display:flex;flex-direction:column;min-height:0;border-right:1px solid var(--line);background:#fff}
.tc-side-head{display:flex;align-items:center;gap:10px;padding:16px 16px 10px}
.tc-side-head h2{margin:0;flex:1;font:700 20px Georgia,serif;color:var(--n)}
.tc-icon-btn{width:38px;height:38px;flex:0 0 38px;border-radius:50%;border:0;background:transparent;color:var(--i);cursor:pointer;
  display:inline-flex;align-items:center;justify-content:center;transition:background .15s}
.tc-icon-btn:hover{background:rgba(42,154,203,.1)}
.tc-icon-btn:focus-visible,.tc-row:focus-visible,.tc-chip:focus-visible,.tc-send:focus-visible{outline:2px solid var(--s);outline-offset:2px}
.tc-side-head .tc-icon-btn:last-child:not(:first-child){background:linear-gradient(135deg,var(--i),var(--s));color:#fff;box-shadow:0 4px 12px rgba(45,53,139,.25)}
.tc-search{margin:0 14px 10px;display:flex;align-items:center;gap:8px;padding:0 12px;height:40px;border-radius:999px;background:#f1f4f9;color:var(--muted);
  border:1px solid transparent;transition:border-color .15s,background .15s}
.tc-search:focus-within{background:#fff;border-color:rgba(42,154,203,.55)}
.tc-search input{flex:1;min-width:0;border:0;background:transparent;outline:none;font-size:13.5px;color:var(--n)}
.tc-search button{border:0;background:none;color:var(--muted);cursor:pointer;display:inline-flex;padding:2px}
.tc-chips{display:flex;gap:8px;padding:0 14px 10px;flex-wrap:wrap}
.tc-chip{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 13px;border-radius:999px;border:1px solid var(--line);background:#fff;
  color:#4b5270;font-size:12.5px;font-weight:600;cursor:pointer}
.tc-chip span{min-width:18px;height:18px;padding:0 5px;border-radius:999px;background:rgba(45,53,139,.1);font-size:10.5px;line-height:18px}
.tc-chip.on{background:rgba(42,154,203,.12);border-color:rgba(42,154,203,.5);color:var(--i)}
.tc-chip.on span{background:var(--i);color:#fff}
.tc-list{list-style:none;margin:0;padding:0 6px 8px;overflow-y:auto;flex:1;min-height:0}
.tc-row{width:100%;display:flex;align-items:center;gap:12px;padding:10px;border:0;border-radius:12px;background:none;cursor:pointer;text-align:left;font-family:inherit}
.tc-row:hover{background:#f4f7fb}
.tc-row.on{background:rgba(42,154,203,.1)}
.tc-av{border:2px solid rgba(201,154,50,.55)}
.tc-group-av{display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;border-radius:50%;color:#fff;
  background:linear-gradient(135deg,var(--i),var(--s));border:2px solid rgba(201,154,50,.55)}
.tc-row-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.tc-row-top,.tc-row-bottom{display:flex;align-items:center;gap:8px;min-width:0}
.tc-row-name{flex:1;min-width:0;font-size:14.5px;font-weight:600;color:var(--n);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tc-row-time{font-size:11.5px;color:var(--muted);white-space:nowrap}
.tc-row.unread .tc-row-time{color:var(--red);font-weight:700}
.tc-row.unread .tc-row-name{font-weight:800}
.tc-row-preview{flex:1;min-width:0;font-size:12.8px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:flex;align-items:center;gap:4px}
.tc-row-preview b{font-weight:600;color:#4b5270}
.tc-row.unread .tc-row-preview{color:#2c3350;font-weight:600}
.tc-badge{min-width:21px;height:21px;padding:0 6px;border-radius:999px;background:var(--red);color:#fff;font-size:11px;font-weight:800;line-height:21px;text-align:center;
  box-shadow:0 2px 6px rgba(225,29,72,.35)}
.tc-empty{display:flex;flex-direction:column;align-items:center;gap:10px;padding:34px 16px;color:var(--muted);font-size:13px;text-align:center}
.tc-empty svg{color:var(--s)}
.tc-section-label{padding:6px 18px;font-size:11px;font-weight:700;letter-spacing:.6px;text-transform:uppercase;color:var(--g)}
.tc-newgroup{margin:0 6px;width:calc(100% - 12px)}
.tc-groupform{display:flex;gap:8px;padding:0 14px 10px}
.tc-groupform input{flex:1;min-width:0;height:36px;padding:0 12px;border-radius:10px;border:1px solid var(--line);font-size:13px;outline:none}
.tc-groupform input:focus{border-color:var(--s)}
.tc-check{width:22px;height:22px;border-radius:50%;border:2px solid #c9d2e8;display:inline-flex;align-items:center;justify-content:center;color:#fff}
.tc-check.on{background:var(--s);border-color:var(--s)}
.tc-tick{flex:0 0 auto;color:#8a93ad}
.tc-tick.seen{color:var(--s)}
.tc-tick.fail{color:var(--red)}
/* main */
.tc-main{position:relative;display:flex;flex-direction:column;min-width:0;min-height:0;
  background-color:#eef3f8;
  background-image:radial-gradient(rgba(45,53,139,.07) 1px,transparent 1px),radial-gradient(rgba(201,154,50,.08) 1px,transparent 1px);
  background-size:22px 22px,22px 22px;background-position:0 0,11px 11px}
.tc-welcome{margin:auto;display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center;padding:30px;max-width:420px}
.tc-welcome-icon{width:92px;height:92px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;color:#fff;
  background:linear-gradient(135deg,var(--i),var(--s));box-shadow:0 14px 30px rgba(45,53,139,.25);margin-bottom:6px}
.tc-welcome h3{margin:0;font:700 22px Georgia,serif;color:var(--n)}
.tc-welcome p{margin:0 0 8px;color:var(--muted);font-size:13.5px;line-height:1.55}
.tc-head{display:flex;align-items:center;gap:12px;padding:10px 16px;background:#fff;border-bottom:1px solid var(--line)}
.tc-back{display:none}
.tc-head-text{min-width:0}
.tc-head-name{font-size:15px;font-weight:700;color:var(--n)}
.tc-head-sub{font-size:12px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:60vw}
.tc-body{flex:1;min-height:0;overflow-y:auto;padding:14px 6% 18px;display:flex;flex-direction:column;gap:2px}
.tc-day{display:flex;justify-content:center;margin:10px 0 8px}
.tc-day span{padding:5px 12px;border-radius:8px;background:#fff;color:#55607d;font-size:11.5px;font-weight:600;box-shadow:0 1px 2px rgba(20,43,62,.12)}
.tc-msg{display:flex}
.tc-msg.first{margin-top:6px}
.tc-msg.mine{justify-content:flex-end}
.tc-bubble{position:relative;max-width:min(560px,72%);padding:7px 10px 6px;border-radius:12px;font-size:14px;line-height:1.45;
  box-shadow:0 1px 2px rgba(20,43,62,.13);word-wrap:break-word;overflow-wrap:anywhere}
.tc-msg.theirs .tc-bubble{background:#fff;color:#1f2540}
.tc-msg.mine .tc-bubble{background:linear-gradient(135deg,#dbeefa,#cfe6f8);color:#14204a}
.tc-msg.theirs.first .tc-bubble{border-top-left-radius:3px}
.tc-msg.mine.first .tc-bubble{border-top-right-radius:3px}
.tc-bubble.failed{outline:1px solid rgba(225,29,72,.45)}
.tc-sender{font-size:12px;font-weight:700;color:var(--i);margin-bottom:2px}
.tc-text{white-space:pre-wrap}
.tc-text a{color:#1f6f96;text-decoration:underline}
.tc-meta{float:right;display:inline-flex;align-items:center;gap:3px;margin:6px 0 -2px 12px;font-size:10.5px;color:#7b84a0;white-space:nowrap}
.tc-deleted{display:inline-flex;align-items:center;gap:5px;font-style:italic;color:#7b84a0}
.tc-img{display:block;margin:-3px -6px 4px;border-radius:9px;overflow:hidden;max-width:320px}
.tc-img img{display:block;width:100%;max-height:320px;object-fit:cover}
.tc-file{display:flex;align-items:center;gap:10px;padding:10px;margin-bottom:4px;border-radius:9px;background:rgba(45,53,139,.06);color:var(--i);text-decoration:none;min-width:200px}
.tc-file span{flex:1;min-width:0;font-weight:600;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tc-msg-menu{position:absolute;top:4px;left:-30px;width:24px;height:24px;border-radius:50%;border:0;background:#fff;color:#b91c1c;cursor:pointer;
  display:inline-flex;align-items:center;justify-content:center;opacity:0;box-shadow:0 1px 4px rgba(20,43,62,.2);transition:opacity .15s}
.tc-msg:hover .tc-msg-menu,.tc-msg-menu:focus-visible{opacity:1}
.tc-jump{position:absolute;right:22px;bottom:84px;width:40px;height:40px;border-radius:50%;border:0;background:#fff;color:var(--i);cursor:pointer;
  box-shadow:0 4px 14px rgba(20,43,62,.22);display:inline-flex;align-items:center;justify-content:center}
.tc-attach-preview{display:flex;align-items:center;gap:10px;margin:0 16px;padding:8px 10px;border-radius:12px 12px 0 0;background:#fff;border:1px solid var(--line);border-bottom:0;color:var(--i)}
.tc-attach-preview img{width:44px;height:44px;border-radius:8px;object-fit:cover}
.tc-attach-preview span{flex:1;min-width:0;font-size:13px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--n)}
.tc-attach-preview button{border:0;background:none;color:var(--muted);cursor:pointer;display:inline-flex}
.tc-compose{display:flex;align-items:flex-end;gap:8px;padding:10px 14px;background:#fff;border-top:1px solid var(--line)}
.tc-compose textarea{flex:1;min-width:0;resize:none;max-height:120px;padding:10px 14px;border-radius:20px;border:1px solid var(--line);background:#f4f7fb;
  font:14px/1.4 "Segoe UI",Roboto,Arial,sans-serif;color:var(--n);outline:none}
.tc-compose textarea:focus{background:#fff;border-color:rgba(42,154,203,.6)}
.tc-send{width:42px;height:42px;flex:0 0 42px;border-radius:50%;border:0;cursor:pointer;color:#fff;display:inline-flex;align-items:center;justify-content:center;
  background:linear-gradient(135deg,var(--i),var(--s));box-shadow:0 4px 12px rgba(45,53,139,.28);transition:transform .15s,opacity .15s}
.tc-send:hover:not(:disabled){transform:scale(1.06)}
.tc-send:disabled{opacity:.45;cursor:default;box-shadow:none}
@media (max-width:820px){
  .tc{grid-template-columns:minmax(0,1fr);height:calc(100vh - 130px);height:calc(100dvh - 130px);min-height:420px}
  .tc-side,.tc-main{min-width:0}
  .tc.has-chat .tc-side{display:none}
  .tc:not(.has-chat) .tc-main{display:none}
  .tc-back{display:inline-flex}
  .tc-body{padding:12px 10px}
  .tc-bubble{max-width:85%}
  .tc-msg-menu{opacity:1;left:-28px}
}
@media (prefers-reduced-motion:reduce){.tc-send{transition:none}}
`;

export default Chat;
