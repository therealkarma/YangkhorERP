import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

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
  mail: <><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" /><path d="M22 6l-10 7L2 6" /></>,
  lock: <><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></>,
  key: <><circle cx="7.5" cy="15.5" r="5.5" /><path d="M21 2l-9.6 9.6" /><path d="M15.5 7.5l3 3L22 7l-3-3" /></>,
  check: <><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><path d="M22 4L12 14.01l-3-3" /></>,
  alert: <><circle cx="12" cy="12" r="10" /><path d="M12 8v4" /><path d="M12 16h.01" /></>,
  send: <><path d="M22 2L11 13" /><path d="M22 2l-7 20-4-9-9-4z" /></>,
  arrowLeft: <><path d="M19 12H5" /><path d="M12 19l-7-7 7-7" /></>,
  shield: <><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="M9 12l2 2 4-4" /></>,
};

/* ------------------------------------------------------------------ */
/*  MAIN COMPONENT                                                     */
/* ------------------------------------------------------------------ */
const ForgotPassword = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [focused, setFocused] = useState(false);

  const emailRef = useRef(null);

  /* ---- Auto focus on mount ---- */
  useEffect(() => {
    setTimeout(() => emailRef.current?.focus(), 300);
  }, []);

  /* ---- HANDLER (logic unchanged) ---- */
  const handleSendOTP = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);

    try {
      await axios.post('http://127.0.0.1:8000/api/auth/send-otp/', { email });
      setMessage('OTP sent! Check your email.');
      setTimeout(() => navigate('/verify-otp', { state: { email } }), 2000);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to send OTP');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <style>{`
        .fp-root {
          --gold: #C99A32;
          --gold-2: #B88A28;
          --gold-soft: #FCF5E7;
          --navy: #0F2B48;
          --navy-2: #163E64;
          --ink: #1F2A37;
          --muted: #6B7280;
          --line: #E5E7EB;
          font-family: "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
          color: var(--ink);
          min-height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 24px 16px;
          background:
            radial-gradient(circle at 20% 15%, rgba(201, 154, 50, .10) 0%, transparent 45%),
            radial-gradient(circle at 85% 85%, rgba(11, 88, 150, .10) 0%, transparent 50%),
            linear-gradient(135deg, #F4F6F8 0%, #EEF1F5 100%);
          position: relative;
          overflow: hidden;
        }
        .fp-root * { box-sizing: border-box; }

        /* Ambient floating particles */
        .fp-ambient {
          position: absolute;
          inset: 0;
          pointer-events: none;
          overflow: hidden;
          z-index: 0;
        }
        .fp-particle {
          position: absolute;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(201,154,50,.55), rgba(201,154,50,0) 70%);
          animation: fp-float 18s ease-in-out infinite;
          opacity: .5;
        }
        .fp-particle.p1 { width: 8px; height: 8px; top: 15%; left: 12%; animation-delay: 0s; }
        .fp-particle.p2 { width: 6px; height: 6px; top: 70%; left: 82%; animation-delay: -3s; }
        .fp-particle.p3 { width: 10px; height: 10px; top: 40%; left: 88%; animation-delay: -6s; }
        .fp-particle.p4 { width: 5px; height: 5px; top: 85%; left: 20%; animation-delay: -9s; }
        .fp-particle.p5 { width: 7px; height: 7px; top: 25%; left: 75%; animation-delay: -12s; }
        @keyframes fp-float {
          0%, 100% { transform: translate(0, 0) scale(1); opacity: .3; }
          50%      { transform: translate(20px, -30px) scale(1.4); opacity: .7; }
        }

        /* Decorative rings */
        .fp-rings {
          position: absolute;
          top: 50%; left: 50%;
          width: 700px; height: 700px;
          transform: translate(-50%, -50%);
          pointer-events: none;
          z-index: 0;
        }
        .fp-ring {
          position: absolute;
          inset: 0;
          border-radius: 50%;
          border: 1px solid rgba(201, 154, 50, .08);
          animation: fp-ring-pulse 10s ease-in-out infinite;
        }
        .fp-ring:nth-child(2) { animation-delay: -3s; }
        .fp-ring:nth-child(3) { animation-delay: -6s; }
        @keyframes fp-ring-pulse {
          0%, 100% { transform: scale(.85); opacity: 0; }
          50%      { transform: scale(1); opacity: 1; }
        }

        /* Card */
        .fp-card {
          position: relative;
          z-index: 1;
          width: 100%;
          max-width: 460px;
          padding: 42px 40px 34px;
          background: #fff;
          border-radius: 20px;
          border: 1px solid rgba(15, 43, 72, .06);
          box-shadow:
            0 4px 18px rgba(15, 43, 72, .05),
            0 30px 70px -30px rgba(15, 43, 72, .22);
          animation: fp-in .6s cubic-bezier(.22,.61,.36,1) both;
          overflow: hidden;
        }
        .fp-card::before {
          content: "";
          position: absolute;
          top: 0; left: 0; right: 0;
          height: 4px;
          background: linear-gradient(90deg, #0F2B48, #C99A32, #F2D48A, #C99A32, #0F2B48);
          background-size: 200% 100%;
          animation: fp-top-shimmer 5s linear infinite;
        }
        @keyframes fp-top-shimmer {
          to { background-position: 200% 0; }
        }
        @keyframes fp-in {
          from { opacity: 0; transform: translateY(20px) scale(.98); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }

        /* Header */
        .fp-eyebrow {
          color: var(--gold);
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 1.6px;
          margin-bottom: 7px;
          text-align: center;
        }
        .fp-title {
          margin: 0 0 8px;
          color: var(--navy);
          font-family: Georgia, "Times New Roman", serif;
          font-size: 27px;
          font-weight: 700;
          line-height: 1.2;
          text-align: center;
          letter-spacing: -.3px;
        }
        .fp-subtitle {
          margin: 0 0 26px;
          color: var(--muted);
          font-size: 13px;
          line-height: 1.55;
          text-align: center;
        }

        /* Icon badge */
        .fp-icon-wrap {
          position: relative;
          width: 76px;
          height: 76px;
          margin: 0 auto 18px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .fp-icon-glow {
          position: absolute;
          inset: -10px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(201,154,50,.35), transparent 70%);
          filter: blur(12px);
          animation: fp-icon-glow 3s ease-in-out infinite;
        }
        @keyframes fp-icon-glow {
          0%, 100% { opacity: .7; transform: scale(1); }
          50%      { opacity: 1; transform: scale(1.08); }
        }
        .fp-icon-ring {
          position: absolute;
          inset: -4px;
          border-radius: 50%;
          background: conic-gradient(from 0deg, #C99A32, #F2D48A, transparent 55%, #C99A32);
          animation: fp-icon-ring-spin 8s linear infinite;
          z-index: -1;
          opacity: .85;
        }
        @keyframes fp-icon-ring-spin {
          to { transform: rotate(360deg); }
        }
        .fp-icon {
          position: relative;
          width: 100%;
          height: 100%;
          border-radius: 50%;
          background: linear-gradient(135deg, var(--gold-soft), #F7EBCF);
          border: 2px solid #fff;
          box-shadow: 0 10px 24px rgba(201, 154, 50, .28);
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--gold);
        }
        .fp-icon-inner {
          animation: fp-icon-bounce 3s ease-in-out infinite;
        }
        @keyframes fp-icon-bounce {
          0%, 100% { transform: translateY(0); }
          50%      { transform: translateY(-3px); }
        }

        /* Form */
        .fp-form {
          display: flex;
          flex-direction: column;
          gap: 18px;
        }
        .fp-group {
          display: flex;
          flex-direction: column;
          gap: 7px;
        }
        .fp-label {
          display: flex;
          align-items: center;
          gap: 7px;
          color: #374151;
          font-size: 12.5px;
          font-weight: 700;
          letter-spacing: .2px;
        }
        .fp-label-icon {
          color: var(--gold);
          display: inline-flex;
        }

        /* Input */
        .fp-input-wrap {
          position: relative;
          width: 100%;
        }
        .fp-input {
          width: 100%;
          height: 50px;
          padding: 0 16px 0 44px;
          border: 1.5px solid var(--line);
          border-radius: 12px;
          outline: none;
          background: #fff;
          color: var(--ink);
          font-size: 13.5px;
          font-family: inherit;
          transition: border-color .2s ease, background .2s ease, box-shadow .2s ease;
        }
        .fp-input:hover {
          border-color: #C4C4C4;
        }
        .fp-input:focus {
          border-color: var(--gold);
          background: #FFFDF7;
          box-shadow: 0 0 0 4px rgba(201, 154, 50, .13), 0 0 18px rgba(201, 154, 50, .12);
        }
        .fp-input::placeholder { color: #969696; }
        .fp-input-icon {
          position: absolute;
          left: 14px;
          top: 50%;
          transform: translateY(-50%);
          color: #858585;
          display: flex;
          transition: color .25s ease, transform .25s ease;
          pointer-events: none;
        }
        .fp-input-wrap.focused .fp-input-icon {
          color: var(--gold);
          transform: translateY(-50%) scale(1.08);
        }

        /* Alerts */
        .fp-alert {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          padding: 12px 15px;
          border-radius: 11px;
          font-size: 12.5px;
          line-height: 1.5;
          font-weight: 500;
          animation: fp-alert-in .3s cubic-bezier(.22,.61,.36,1) both;
        }
        @keyframes fp-alert-in {
          from { opacity: 0; transform: translateY(-6px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .fp-alert.error {
          background: #FEF2F2;
          border: 1px solid #FECACA;
          color: #991B1B;
        }
        .fp-alert.success {
          background: #F0FDF4;
          border: 1px solid #BBF7D0;
          color: #166534;
        }
        .fp-alert-icon {
          flex: 0 0 auto;
          margin-top: 1px;
        }
        .fp-alert-dot {
          width: 7px; height: 7px; border-radius: 50%;
          background: currentColor;
          margin-top: 6px;
          flex: 0 0 7px;
          box-shadow: 0 0 8px currentColor;
          animation: fp-pulse 1.4s ease-in-out infinite;
        }
        @keyframes fp-pulse {
          0%, 100% { opacity: 1; }
          50%      { opacity: .35; }
        }

        /* Submit button */
        .fp-submit {
          position: relative;
          width: 100%;
          height: 50px;
          margin-top: 4px;
          border: 0;
          border-radius: 12px;
          background: linear-gradient(135deg, var(--gold), var(--gold-2));
          color: #fff;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          font-size: 15px;
          font-weight: 700;
          letter-spacing: .3px;
          cursor: pointer;
          overflow: hidden;
          transition: transform .25s cubic-bezier(.22,.61,.36,1), box-shadow .25s ease;
          box-shadow:
            0 10px 24px rgba(201, 154, 50, .34),
            inset 0 1px 0 rgba(255,255,255,.25);
        }
        .fp-submit::before {
          content: "";
          position: absolute;
          top: 0;
          left: -120%;
          width: 60%;
          height: 100%;
          background: linear-gradient(115deg, transparent 0%, rgba(255,255,255,.5) 50%, transparent 100%);
          transform: skewX(-20deg);
          pointer-events: none;
        }
        .fp-submit:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow:
            0 16px 34px rgba(201, 154, 50, .45),
            inset 0 1px 0 rgba(255,255,255,.3);
        }
        .fp-submit:hover:not(:disabled)::before {
          animation: fp-shine 1s ease forwards;
        }
        @keyframes fp-shine {
          from { left: -120%; }
          to   { left: 130%; }
        }
        .fp-submit:active:not(:disabled) {
          transform: translateY(0);
        }
        .fp-submit:disabled {
          cursor: not-allowed;
          opacity: .85;
          background: linear-gradient(135deg, #9CA3AF, #6B7280);
          box-shadow: 0 6px 16px rgba(0,0,0,.1);
        }
        .fp-spinner {
          width: 18px;
          height: 18px;
          border-radius: 50%;
          border: 2.5px solid rgba(255,255,255,.35);
          border-top-color: #fff;
          animation: fp-spin .7s linear infinite;
        }
        @keyframes fp-spin {
          to { transform: rotate(360deg); }
        }

        /* Back button */
        .fp-back {
          width: 100%;
          height: 46px;
          margin-top: 10px;
          border: 1.5px solid var(--line);
          border-radius: 12px;
          background: #fff;
          color: #4B5563;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          font-size: 13.5px;
          font-weight: 600;
          cursor: pointer;
          transition: all .2s ease;
          font-family: inherit;
        }
        .fp-back:hover {
          border-color: var(--gold);
          background: var(--gold-soft);
          color: #8A6A1E;
          transform: translateY(-2px);
          box-shadow: 0 8px 20px rgba(201, 154, 50, .18);
        }
        .fp-back svg {
          transition: transform .25s ease;
        }
        .fp-back:hover svg {
          transform: translateX(-3px);
        }

        /* Footer note */
        .fp-foot {
          margin-top: 22px;
          padding-top: 18px;
          border-top: 1px solid #F1F3F6;
          text-align: center;
          font-size: 11.5px;
          color: var(--muted);
          line-height: 1.55;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
        }
        .fp-foot-icon {
          color: var(--gold);
          display: inline-flex;
        }

        /* Responsive */
        @media (max-width: 480px) {
          .fp-card {
            padding: 32px 22px 26px;
            border-radius: 16px;
          }
          .fp-title { font-size: 23px; }
          .fp-icon-wrap { width: 66px; height: 66px; }
        }

        /* Reduced motion */
        @media (prefers-reduced-motion: reduce) {
          .fp-card,
          .fp-icon-glow,
          .fp-icon-ring,
          .fp-icon-inner,
          .fp-card::before,
          .fp-particle,
          .fp-ring,
          .fp-alert,
          .fp-alert-dot {
            animation: none !important;
          }
          .fp-submit::before { display: none; }
          .fp-submit:hover:not(:disabled),
          .fp-back:hover,
          .fp-back:hover svg { transform: none; }
        }
      `}</style>

      <div className="fp-root">
        {/* Ambient particles */}
        <div className="fp-ambient" aria-hidden="true">
          <span className="fp-particle p1" />
          <span className="fp-particle p2" />
          <span className="fp-particle p3" />
          <span className="fp-particle p4" />
          <span className="fp-particle p5" />
        </div>

        {/* Decorative rings */}
        <div className="fp-rings" aria-hidden="true">
          <div className="fp-ring" />
          <div className="fp-ring" />
          <div className="fp-ring" />
        </div>

        {/* Card */}
        <div className="fp-card">
          {/* Icon badge */}
          <div className="fp-icon-wrap">
            <div className="fp-icon-glow" aria-hidden="true" />
            <div className="fp-icon-ring" aria-hidden="true" />
            <div className="fp-icon">
              <span className="fp-icon-inner">
                <Icon path={icons.key} size={32} stroke={1.6} />
              </span>
            </div>
          </div>

          {/* Header */}
          <div className="fp-eyebrow">ACCOUNT RECOVERY</div>
          <h2 className="fp-title">Forgot Password?</h2>
          <p className="fp-subtitle">
            No worries — enter your registered email and we'll
            send you a one-time password to reset it.
          </p>

          {/* Form */}
          <form className="fp-form" onSubmit={handleSendOTP}>
            <div className="fp-group">
              <label className="fp-label">
                <span className="fp-label-icon">
                  <Icon path={icons.mail} size={14} />
                </span>
                Email Address
              </label>
              <div className={`fp-input-wrap ${focused ? 'focused' : ''}`}>
                <input
                  ref={emailRef}
                  className="fp-input"
                  type="email"
                  placeholder="you@yangkhor.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onFocus={() => setFocused(true)}
                  onBlur={() => setFocused(false)}
                  autoComplete="email"
                  required
                />
                <span className="fp-input-icon">
                  <Icon path={icons.mail} size={17} />
                </span>
              </div>
            </div>

            {/* Alerts */}
            {error && (
              <div className="fp-alert error">
                <span className="fp-alert-icon">
                  <Icon path={icons.alert} size={16} />
                </span>
                <span>{error}</span>
              </div>
            )}

            {message && (
              <div className="fp-alert success">
                <span className="fp-alert-icon">
                  <Icon path={icons.check} size={16} />
                </span>
                <span>{message}</span>
              </div>
            )}

            {/* Submit */}
            <button className="fp-submit" type="submit" disabled={loading}>
              {loading ? (
                <>
                  <span className="fp-spinner" />
                  Sending OTP...
                </>
              ) : (
                <>
                  <Icon path={icons.send} size={17} />
                  Send OTP
                </>
              )}
            </button>

            {/* Back */}
            <button
              className="fp-back"
              type="button"
              onClick={() => navigate('/')}
            >
              <Icon path={icons.arrowLeft} size={15} />
              Back to Login
            </button>
          </form>

          {/* Footer note */}
          <div className="fp-foot">
            <span className="fp-foot-icon">
              <Icon path={icons.shield} size={13} />
            </span>
            OTP expires in 10 minutes · Secure & encrypted
          </div>
        </div>
      </div>
    </>
  );
};

export default ForgotPassword;