/**
 * Idle timeout warning ("Still there?"). Mounted once in App.jsx; the rules live in ../sessionGuard.js.
 * Only runs on signed-in pages, never on the login, password reset or QR check-in pages.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Clock, LogOut } from 'lucide-react';
import ThemeButton from './ThemeButton';
import {
  IDLE_MINUTES, WARN_SECONDS, idleState, isGuardedPage, isSignedIn, markActive, signOut,
} from '../sessionGuard';

const ACTIVITY_EVENTS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'touchmove'];
const SAVE_EVERY_MS = 3000; // don't write to storage on every mouse move

const SessionGuard = () => {
  const [secondsLeft, setSecondsLeft] = useState(null); // null = no warning
  const boxRef = useRef(null);
  const stayRef = useRef(null);
  const open = secondsLeft !== null;

  useEffect(() => {
    let wasSignedIn = false;
    let leaving = false;
    let lastSaved = 0;
    let lastPoint = '';

    const check = () => {
      if (leaving) return;
      if (!isGuardedPage()) { wasSignedIn = false; setSecondsLeft(null); return; }
      if (!isSignedIn()) {
        // signed out in another tab: this tab goes to the login page too
        if (wasSignedIn) { leaving = true; signOut(idleState().expired ? 'idle' : null); }
        return;
      }
      wasSignedIn = true;
      const s = idleState();
      if (s.expired) { leaving = true; signOut('idle'); return; }
      setSecondsLeft(s.warning ? s.secondsLeft : null);
    };

    const onActivity = (e) => {
      if (e.type === 'pointermove') { // browsers also send this when the page moves under a still mouse
        const p = `${e.screenX},${e.screenY}`;
        if (p === lastPoint) return;
        const first = !lastPoint;
        lastPoint = p;
        if (first) return;
      }
      const now = Date.now();
      if (now - lastSaved < SAVE_EVERY_MS || !isGuardedPage() || !isSignedIn()) return;
      // too late (e.g. the computer was asleep), or the warning is up: only its button keeps the session
      if (idleState().warning) { check(); return; }
      lastSaved = now;
      markActive();
    };

    check();
    const id = setInterval(check, 1000);
    ACTIVITY_EVENTS.forEach((n) => window.addEventListener(n, onActivity, { capture: true, passive: true }));
    document.addEventListener('visibilitychange', check); // back from another tab, app or sleep
    window.addEventListener('pageshow', check);
    return () => {
      clearInterval(id);
      ACTIVITY_EVENTS.forEach((n) => window.removeEventListener(n, onActivity, { capture: true }));
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('pageshow', check);
    };
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const before = document.activeElement;
    stayRef.current?.focus();
    return () => { if (before && document.contains(before)) before.focus?.(); };
  }, [open]);

  if (!open) return null;

  const stay = () => {
    if (idleState().expired) { signOut('idle'); return; }
    markActive();
    setSecondsLeft(null);
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); stay(); } // don't also close the page's own modal
    if (e.key === 'Tab') { // keep focus inside the warning
      const items = [...boxRef.current.querySelectorAll('button')];
      const i = items.indexOf(document.activeElement);
      e.preventDefault();
      items[(i + (e.shiftKey ? -1 : 1) + items.length) % items.length].focus();
    }
  };

  return (
    <div className="sg-overlay" onKeyDown={onKeyDown}>
      <style>{CSS}</style>
      <div ref={boxRef} className="sg-box" role="alertdialog" aria-modal="true" aria-labelledby="sg-title" aria-describedby="sg-msg">
        <div className="sg-band" />
        <div className="sg-icon"><Clock size={26} strokeWidth={2.2} aria-hidden="true" /></div>
        <h2 id="sg-title">Still there?</h2>
        <p id="sg-msg">You haven’t used HRO for {IDLE_MINUTES} minutes. For your security you’ll be signed out soon.</p>
        <div className="sg-count" role="timer"><strong>{secondsLeft}</strong> second{secondsLeft === 1 ? '' : 's'} left</div>
        <div className="sg-bar" aria-hidden="true"><i style={{ width: `${Math.min(100, (secondsLeft / WARN_SECONDS) * 100)}%` }} /></div>
        <div className="sg-actions">
          <ThemeButton variant="ghost" icon={LogOut} text="Sign out" fullWidth onClick={() => signOut(null)} />
          <ThemeButton ref={stayRef} text="Stay signed in" fullWidth onClick={stay} />
        </div>
      </div>
    </div>
  );
};

const CSS = `
.sg-overlay { position:fixed; inset:0; z-index:10000; display:flex; align-items:center; justify-content:center; padding:20px;
  background:rgba(15,23,42,.55); backdrop-filter:blur(4px); font-family:"Segoe UI",Roboto,Helvetica,Arial,sans-serif; }
.sg-overlay * { box-sizing:border-box; }
.sg-box { position:relative; width:100%; max-width:430px; padding:30px 28px 24px; text-align:center; background:#fff; border-radius:20px;
  overflow:hidden; box-shadow:0 30px 80px rgba(15,23,42,.35); animation:sg-pop .22s ease-out; }
.sg-band { position:absolute; inset:0 0 auto; height:4px; background:linear-gradient(90deg,#2d358b,#2a9acb); }
.sg-icon { width:62px; height:62px; margin:4px auto 16px; display:grid; place-items:center; border-radius:50%; color:#8A6A1E; background:#FCF5E7; }
.sg-box h2 { margin:0; color:#0F2B48; font-family:Georgia,"Times New Roman",serif; font-size:21px; line-height:1.25; }
.sg-box p { margin:9px 0 0; color:#4B5563; font-size:14px; line-height:1.55; }
.sg-count { margin-top:16px; color:#4B5563; font-size:14px; font-variant-numeric:tabular-nums; }
.sg-count strong { color:#2d358b; font-size:26px; }
.sg-bar { height:6px; margin-top:8px; border-radius:99px; background:#EEF0FB; overflow:hidden; }
.sg-bar i { display:block; height:100%; border-radius:99px; background:#C99A32; transition:width 1s linear; }
.sg-actions { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:22px; }
@keyframes sg-pop { from { opacity:0; transform:translateY(12px); } }
@media (max-width:380px) { .sg-actions { grid-template-columns:1fr; } }
@media (prefers-reduced-motion: reduce) { .sg-box { animation:none; } .sg-bar i { transition:none; } }
`;

export default SessionGuard;
