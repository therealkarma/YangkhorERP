import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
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
  lock: <><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></>,
  shield: <><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="M9 12l2 2 4-4" /></>,
  key: <><circle cx="7.5" cy="15.5" r="5.5" /><path d="M21 2l-9.6 9.6" /><path d="M15.5 7.5l3 3L22 7l-3-3" /></>,
  mail: <><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" /><path d="M22 6l-10 7L2 6" /></>,
  eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  eyeOff: <><path d="M3 3l18 18" /><path d="M10.5 5.1C11 5 11.5 5 12 5c6.5 0 10 7 10 7a18.5 18.5 0 0 1-3.2 4" /><path d="M6.1 6.2C3.4 8 2 12 2 12s3.5 7 10 7c1.7 0 3.2-.4 4.5-1" /></>,
  check: <><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><path d="M22 4L12 14.01l-3-3" /></>,
  x: <><circle cx="12" cy="12" r="10" /><path d="M15 9l-6 6" /><path d="M9 9l6 6" /></>,
  alert: <><circle cx="12" cy="12" r="10" /><path d="M12 8v4" /><path d="M12 16h.01" /></>,
  arrowLeft: <><path d="M19 12H5" /><path d="M12 19l-7-7 7-7" /></>,
  checkCircle: <><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><path d="M22 4L12 14.01l-3-3" /></>,
  refresh: <><path d="M23 4v6h-6" /><path d="M1 20v-6h6" /><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10" /><path d="M1 14l4.64 4.36A9 9 0 0 0 20.49 15" /></>,
};

/* ------------------------------------------------------------------ */
/*  PASSWORD STRENGTH                                                  */
/* ------------------------------------------------------------------ */
const calcPasswordStrength = (pw) => {
  if (!pw) return { score: 0, label: "", color: "#E5E7EB" };
  let score = 0;
  if (pw.length >= 6) score++;
  if (pw.length >= 10) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;

  const map = [
    { label: "Very Weak", color: "#DC2626" },
    { label: "Weak", color: "#F97316" },
    { label: "Fair", color: "#EAB308" },
    { label: "Good", color: "#84CC16" },
    { label: "Strong", color: "#16A34A" },
    { label: "Very Strong", color: "#059669" },
  ];
  return { score, ...map[Math.min(score, 5)] };
};

/* ------------------------------------------------------------------ */
/*  MAIN COMPONENT                                                     */
/* ------------------------------------------------------------------ */
const VerifyOTP = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const email = location.state?.email;

  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [focusedField, setFocusedField] = useState(null);

  const otpInputRef = useRef(null);

  const pwStrength = useMemo(() => calcPasswordStrength(newPassword), [newPassword]);

  /* ---- Auto focus on OTP field ---- */
  useEffect(() => {
    setTimeout(() => otpInputRef.current?.focus(), 300);
  }, []);

  /* ---- Redirect if no email ---- */
  useEffect(() => {
    if (!email) {
      navigate('/forgot-password');
    }
  }, [email, navigate]);

  /* ---- Password match state ---- */
  const passwordsMatch = confirmPassword && newPassword === confirmPassword;
  const passwordsDontMatch = confirmPassword && newPassword !== confirmPassword;

  /* ---- HANDLER (logic unchanged) ---- */
  const handleReset = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!email) {
      setError("Session expired. Please request a new OTP.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    if (newPassword.length < 6) {
      setError("Password must be at least 6 characters long");
      return;
    }

    setLoading(true);
    try {
      await axios.post('http://127.0.0.1:8000/api/auth/reset-password/', {
        email,
        otp,
        new_password: newPassword,
      });
      setSuccess("Password reset successfully! Redirecting to login...");
      setTimeout(() => navigate('/'), 2000);
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || 'Failed to reset password. Check OTP and try again.');
    } finally {
      setLoading(false);
    }
  };

  /* ---- Guard: don't render if no email ---- */
  if (!email) return null;

  return (
    <>
      <style>{`
        .vo-root {
          --gold: #C99A32;
          --gold-2: #B88A28;
          --gold-soft: #FCF5E7;
          --gold-glow: rgba(201, 154, 50, .35);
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
        .vo-root * { box-sizing: border-box; }

        /* Ambient floating particles */
        .vo-ambient {
          position: absolute;
          inset: 0;
          pointer-events: none;
          overflow: hidden;
          z-index: 0;
        }
        .vo-particle {
          position: absolute;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(201,154,50,.55), rgba(201,154,50,0) 70%);
          animation: vo-float 18s ease-in-out infinite;
          opacity: .5;
        }
        .vo-particle.p1 { width: 8px; height: 8px; top: 15%; left: 12%; animation-delay: 0s; }
        .vo-particle.p2 { width: 6px; height: 6px; top: 70%; left: 82%; animation-delay: -3s; }
        .vo-particle.p3 { width: 10px; height: 10px; top: 40%; left: 88%; animation-delay: -6s; }
        .vo-particle.p4 { width: 5px; height: 5px; top: 85%; left: 20%; animation-delay: -9s; }
        .vo-particle.p5 { width: 7px; height: 7px; top: 25%; left: 75%; animation-delay: -12s; }
        @keyframes vo-float {
          0%, 100% { transform: translate(0, 0) scale(1); opacity: .3; }
          50%      { transform: translate(20px, -30px) scale(1.4); opacity: .7; }
        }

        /* Decorative rings */
        .vo-rings {
          position: absolute;
          top: 50%; left: 50%;
          width: 700px; height: 700px;
          transform: translate(-50%, -50%);
          pointer-events: none;
          z-index: 0;
        }
        .vo-ring {
          position: absolute;
          inset: 0;
          border-radius: 50%;
          border: 1px solid rgba(201, 154, 50, .08);
          animation: vo-ring-pulse 10s ease-in-out infinite;
        }
        .vo-ring:nth-child(2) { animation-delay: -3s; }
        .vo-ring:nth-child(3) { animation-delay: -6s; }
        @keyframes vo-ring-pulse {
          0%, 100% { transform: scale(.85); opacity: 0; }
          50%      { transform: scale(1); opacity: 1; }
        }

        /* Card */
        .vo-card {
          position: relative;
          z-index: 1;
          width: 100%;
          max-width: 480px;
          padding: 42px 40px 34px;
          background: #fff;
          border-radius: 20px;
          border: 1px solid rgba(15, 43, 72, .06);
          box-shadow:
            0 4px 18px rgba(15, 43, 72, .05),
            0 30px 70px -30px rgba(15, 43, 72, .22);
          animation: vo-in .6s cubic-bezier(.22,.61,.36,1) both;
          overflow: hidden;
        }
        .vo-card::before {
          content: "";
          position: absolute;
          top: 0; left: 0; right: 0;
          height: 4px;
          background: linear-gradient(90deg, #0F2B48, #C99A32, #F2D48A, #C99A32, #0F2B48);
          background-size: 200% 100%;
          animation: vo-top-shimmer 5s linear infinite;
        }
        @keyframes vo-top-shimmer {
          to { background-position: 200% 0; }
        }
        @keyframes vo-in {
          from { opacity: 0; transform: translateY(20px) scale(.98); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }

        /* Header */
        .vo-eyebrow {
          color: var(--gold);
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 1.6px;
          margin-bottom: 7px;
          text-align: center;
        }
        .vo-title {
          margin: 0 0 8px;
          color: var(--navy);
          font-family: Georgia, "Times New Roman", serif;
          font-size: 27px;
          font-weight: 700;
          line-height: 1.2;
          text-align: center;
          letter-spacing: -.3px;
        }
        .vo-subtitle {
          margin: 0 0 26px;
          color: var(--muted);
          font-size: 13px;
          line-height: 1.55;
          text-align: center;
        }
        .vo-subtitle strong {
          color: var(--navy);
          font-weight: 700;
        }

        /* Icon badge */
        .vo-icon-wrap {
          position: relative;
          width: 76px;
          height: 76px;
          margin: 0 auto 18px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .vo-icon-glow {
          position: absolute;
          inset: -10px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(201,154,50,.35), transparent 70%);
          filter: blur(12px);
          animation: vo-icon-glow 3s ease-in-out infinite;
        }
        @keyframes vo-icon-glow {
          0%, 100% { opacity: .7; transform: scale(1); }
          50%      { opacity: 1; transform: scale(1.08); }
        }
        .vo-icon-ring {
          position: absolute;
          inset: -4px;
          border-radius: 50%;
          background: conic-gradient(from 0deg, #C99A32, #F2D48A, transparent 55%, #C99A32);
          animation: vo-icon-ring-spin 8s linear infinite;
          z-index: -1;
          opacity: .85;
        }
        @keyframes vo-icon-ring-spin {
          to { transform: rotate(360deg); }
        }
        .vo-icon {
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
        .vo-icon-inner {
          animation: vo-icon-bounce 3s ease-in-out infinite;
        }
        @keyframes vo-icon-bounce {
          0%, 100% { transform: translateY(0); }
          50%      { transform: translateY(-3px); }
        }

        /* Form */
        .vo-form {
          display: flex;
          flex-direction: column;
          gap: 18px;
        }
        .vo-group {
          display: flex;
          flex-direction: column;
          gap: 7px;
        }
        .vo-label {
          display: flex;
          align-items: center;
          gap: 7px;
          color: #374151;
          font-size: 12.5px;
          font-weight: 700;
          letter-spacing: .2px;
        }
        .vo-label-icon {
          color: var(--gold);
          display: inline-flex;
        }

        /* OTP Input */
        .vo-otp-wrap {
          position: relative;
          display: flex;
          gap: 10px;
          justify-content: center;
          margin-bottom: 4px;
        }
        .vo-otp-hidden {
          position: absolute;
          inset: 0;
          opacity: 0;
          cursor: pointer;
          z-index: 2;
        }
        .vo-otp-cell {
          flex: 1;
          max-width: 62px;
          height: 66px;
          border-radius: 14px;
          border: 2px solid var(--line);
          background: #FAFBFC;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 26px;
          font-weight: 700;
          color: var(--navy);
          font-family: "SF Mono", Menlo, Consolas, monospace;
          transition: all .25s cubic-bezier(.22,.61,.36,1);
          position: relative;
        }
        .vo-otp-cell.filled {
          border-color: var(--gold);
          background: #FFFDF7;
          box-shadow: 0 0 0 3px rgba(201, 154, 50, .13), 0 0 14px rgba(201, 154, 50, .2);
          transform: translateY(-1px);
        }
        .vo-otp-cell.focused {
          border-color: var(--gold);
          background: #FFFDF7;
          box-shadow: 0 0 0 3px rgba(201, 154, 50, .18), 0 0 18px rgba(201, 154, 50, .28);
          transform: translateY(-2px);
        }
        .vo-otp-caret {
          display: inline-block;
          width: 2px;
          height: 26px;
          background: var(--gold);
          animation: vo-blink 1s steps(2) infinite;
          box-shadow: 0 0 8px rgba(201,154,50,.9);
        }
        @keyframes vo-blink {
          0%, 50% { opacity: 1; }
          50.01%, 100% { opacity: 0; }
        }

        /* Password input */
        .vo-input-wrap {
          position: relative;
          width: 100%;
        }
        .vo-input {
          width: 100%;
          height: 48px;
          padding: 0 44px 0 42px;
          border: 1.5px solid var(--line);
          border-radius: 12px;
          outline: none;
          background: #fff;
          color: var(--ink);
          font-size: 13.5px;
          font-family: inherit;
          transition: border-color .2s ease, background .2s ease, box-shadow .2s ease;
        }
        .vo-input:hover {
          border-color: #C4C4C4;
        }
        .vo-input:focus {
          border-color: var(--gold);
          background: #FFFDF7;
          box-shadow: 0 0 0 4px rgba(201, 154, 50, .13), 0 0 18px rgba(201, 154, 50, .12);
        }
        .vo-input::placeholder { color: #969696; }
        .vo-input-icon {
          position: absolute;
          left: 14px;
          top: 50%;
          transform: translateY(-50%);
          color: #858585;
          display: flex;
          transition: color .25s ease, transform .25s ease;
          pointer-events: none;
        }
        .vo-input:focus + .vo-input-icon,
        .vo-input-wrap.focused .vo-input-icon {
          color: var(--gold);
          transform: translateY(-50%) scale(1.08);
        }
        .vo-eye {
          position: absolute;
          right: 12px;
          top: 50%;
          width: 30px;
          height: 30px;
          transform: translateY(-50%);
          border: 0;
          background: transparent;
          color: #858585;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 8px;
          transition: color .2s ease, background .2s ease, transform .2s ease;
        }
        .vo-eye:hover {
          color: var(--gold);
          background: var(--gold-soft);
          transform: translateY(-50%) scale(1.08);
        }

        /* Password strength */
        .vo-strength {
          display: flex;
          align-items: center;
          gap: 10px;
          margin-top: 6px;
          animation: vo-fade-in .3s ease both;
        }
        @keyframes vo-fade-in {
          from { opacity: 0; transform: translateY(-4px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .vo-strength-bars {
          display: flex;
          gap: 5px;
          flex: 1;
        }
        .vo-strength-bar {
          flex: 1;
          height: 5px;
          border-radius: 3px;
          background: #E5E7EB;
          transition: all .35s cubic-bezier(.22,.61,.36,1);
        }
        .vo-strength-bar.on {
          box-shadow: 0 0 8px currentColor;
        }
        .vo-strength-label {
          font-size: 11px;
          font-weight: 700;
          letter-spacing: .3px;
          min-width: 78px;
          text-align: right;
        }

        /* Password match hint */
        .vo-match {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 11.5px;
          font-weight: 600;
          margin-top: 4px;
          animation: vo-fade-in .25s ease both;
        }
        .vo-match.ok { color: #16A34A; }
        .vo-match.bad { color: #DC2626; }

        /* Alerts */
        .vo-alert {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          padding: 12px 15px;
          border-radius: 11px;
          font-size: 12.5px;
          line-height: 1.5;
          font-weight: 500;
          animation: vo-alert-in .3s cubic-bezier(.22,.61,.36,1) both;
        }
        @keyframes vo-alert-in {
          from { opacity: 0; transform: translateY(-6px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .vo-alert.error {
          background: #FEF2F2;
          border: 1px solid #FECACA;
          color: #991B1B;
        }
        .vo-alert.error::before {
          content: "";
          position: absolute;
        }
        .vo-alert.success {
          background: #F0FDF4;
          border: 1px solid #BBF7D0;
          color: #166534;
        }
        .vo-alert-icon {
          flex: 0 0 auto;
          margin-top: 1px;
        }

        /* Submit button */
        .vo-submit {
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
        .vo-submit::before {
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
        .vo-submit:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow:
            0 16px 34px rgba(201, 154, 50, .45),
            inset 0 1px 0 rgba(255,255,255,.3);
        }
        .vo-submit:hover:not(:disabled)::before {
          animation: vo-shine 1s ease forwards;
        }
        @keyframes vo-shine {
          from { left: -120%; }
          to   { left: 130%; }
        }
        .vo-submit:active:not(:disabled) {
          transform: translateY(0);
        }
        .vo-submit:disabled {
          cursor: not-allowed;
          opacity: .7;
          background: linear-gradient(135deg, #9CA3AF, #6B7280);
          box-shadow: 0 6px 16px rgba(0,0,0,.1);
        }
        .vo-spinner {
          width: 18px;
          height: 18px;
          border-radius: 50%;
          border: 2.5px solid rgba(255,255,255,.35);
          border-top-color: #fff;
          animation: vo-spin .7s linear infinite;
        }
        @keyframes vo-spin {
          to { transform: rotate(360deg); }
        }

        /* Back link */
        .vo-back {
          text-align: center;
          margin-top: 22px;
          padding-top: 20px;
          border-top: 1px solid #F1F3F6;
        }
        .vo-back-btn {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          background: none;
          border: none;
          color: var(--muted);
          cursor: pointer;
          font-size: 13px;
          font-weight: 600;
          padding: 8px 14px;
          border-radius: 8px;
          transition: all .2s ease;
          font-family: inherit;
        }
        .vo-back-btn:hover {
          color: var(--gold);
          background: var(--gold-soft);
        }
        .vo-back-btn svg {
          transition: transform .25s ease;
        }
        .vo-back-btn:hover svg {
          transform: translateX(-3px);
        }

        /* Success overlay check */
        .vo-success-state {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
        }
        .vo-success-check {
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .vo-success-check svg {
          width: 22px;
          height: 22px;
        }
        .vo-success-check path {
          stroke-dasharray: 30;
          stroke-dashoffset: 30;
          animation: vo-check-draw .45s ease-out forwards;
        }
        @keyframes vo-check-draw {
          to { stroke-dashoffset: 0; }
        }

        /* Responsive */
        @media (max-width: 480px) {
          .vo-card {
            padding: 32px 22px 26px;
            border-radius: 16px;
          }
          .vo-title { font-size: 23px; }
          .vo-otp-cell {
            height: 58px;
            max-width: 52px;
            font-size: 22px;
          }
          .vo-otp-wrap { gap: 7px; }
          .vo-icon-wrap { width: 66px; height: 66px; }
        }

        /* Reduced motion */
        @media (prefers-reduced-motion: reduce) {
          .vo-card,
          .vo-icon-glow,
          .vo-icon-ring,
          .vo-icon-inner,
          .vo-card::before,
          .vo-particle,
          .vo-ring,
          .vo-strength,
          .vo-match,
          .vo-alert,
          .vo-otp-caret {
            animation: none !important;
          }
          .vo-submit::before { display: none; }
          .vo-submit:hover:not(:disabled),
          .vo-eye:hover,
          .vo-back-btn:hover svg { transform: none; }
        }
      `}</style>

      <div className="vo-root">
        {/* Ambient particles */}
        <div className="vo-ambient" aria-hidden="true">
          <span className="vo-particle p1" />
          <span className="vo-particle p2" />
          <span className="vo-particle p3" />
          <span className="vo-particle p4" />
          <span className="vo-particle p5" />
        </div>

        {/* Decorative rings */}
        <div className="vo-rings" aria-hidden="true">
          <div className="vo-ring" />
          <div className="vo-ring" />
          <div className="vo-ring" />
        </div>

        {/* Card */}
        <div className="vo-card">
          {/* Icon badge */}
          <div className="vo-icon-wrap">
            <div className="vo-icon-glow" aria-hidden="true" />
            <div className="vo-icon-ring" aria-hidden="true" />
            <div className="vo-icon">
              <span className="vo-icon-inner">
                <Icon path={icons.shield} size={34} stroke={1.6} />
              </span>
            </div>
          </div>

          {/* Header */}
          <div className="vo-eyebrow">SECURE VERIFICATION</div>
          <h2 className="vo-title">Reset Your Password</h2>
          <p className="vo-subtitle">
            Enter the 6-digit OTP sent to<br />
            <strong>{email}</strong>
          </p>

          {/* Form */}
          <form className="vo-form" onSubmit={handleReset}>
            {/* OTP Field */}
            <div className="vo-group">
              <label className="vo-label">
                <span className="vo-label-icon">
                  <Icon path={icons.key} size={14} />
                </span>
                One-Time Password (OTP)
              </label>
              <div className="vo-otp-wrap">
                <input
                  ref={otpInputRef}
                  type="text"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  inputMode="numeric"
                  maxLength="6"
                  className="vo-otp-hidden"
                  aria-label="One-Time Password"
                  required
                />
                {[0, 1, 2, 3, 4, 5].map((i) => {
                  const char = otp[i] || '';
                  const isFocused = focusedField === 'otp' && (otp.length === i || (otp.length === 6 && i === 5));
                  return (
                    <div
                      key={i}
                      className={`vo-otp-cell ${char ? 'filled' : ''} ${isFocused ? 'focused' : ''}`}
                      onClick={() => otpInputRef.current?.focus()}
                    >
                      {char || (isFocused ? <span className="vo-otp-caret" /> : '')}
                    </div>
                  );
                })}
              </div>
              {/* Hidden input focus tracking */}
              <input
                type="text"
                style={{ display: 'none' }}
                onFocus={() => setFocusedField('otp')}
                onBlur={() => setFocusedField(null)}
                tabIndex={-1}
              />
            </div>

            {/* New Password */}
            <div className="vo-group">
              <label className="vo-label">
                <span className="vo-label-icon">
                  <Icon path={icons.lock} size={14} />
                </span>
                New Password
              </label>
              <div className={`vo-input-wrap ${focusedField === 'new' ? 'focused' : ''}`}>
                <input
                  className="vo-input"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter new password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  onFocus={() => setFocusedField('new')}
                  onBlur={() => setFocusedField(null)}
                  required
                />
                <span className="vo-input-icon">
                  <Icon path={icons.lock} size={17} />
                </span>
                <button
                  type="button"
                  className="vo-eye"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  <Icon path={showPassword ? icons.eyeOff : icons.eye} size={17} />
                </button>
              </div>

              {/* Strength meter */}
              {newPassword && (
                <div className="vo-strength">
                  <div className="vo-strength-bars">
                    {[0, 1, 2, 3, 4].map((i) => (
                      <div
                        key={i}
                        className={`vo-strength-bar ${i < pwStrength.score ? 'on' : ''}`}
                        style={{
                          background: i < pwStrength.score ? pwStrength.color : '#E5E7EB',
                          color: pwStrength.color,
                        }}
                      />
                    ))}
                  </div>
                  <span className="vo-strength-label" style={{ color: pwStrength.color }}>
                    {pwStrength.label}
                  </span>
                </div>
              )}
            </div>

            {/* Confirm Password */}
            <div className="vo-group">
              <label className="vo-label">
                <span className="vo-label-icon">
                  <Icon path={icons.lock} size={14} />
                </span>
                Confirm New Password
              </label>
              <div className={`vo-input-wrap ${focusedField === 'confirm' ? 'focused' : ''}`}>
                <input
                  className="vo-input"
                  type={showConfirm ? 'text' : 'password'}
                  placeholder="Confirm new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  onFocus={() => setFocusedField('confirm')}
                  onBlur={() => setFocusedField(null)}
                  required
                />
                <span className="vo-input-icon">
                  <Icon path={icons.lock} size={17} />
                </span>
                <button
                  type="button"
                  className="vo-eye"
                  onClick={() => setShowConfirm((v) => !v)}
                  aria-label={showConfirm ? 'Hide password' : 'Show password'}
                >
                  <Icon path={showConfirm ? icons.eyeOff : icons.eye} size={17} />
                </button>
              </div>

              {/* Match indicator */}
              {passwordsMatch && (
                <div className="vo-match ok">
                  <Icon path={icons.checkCircle} size={13} />
                  Passwords match
                </div>
              )}
              {passwordsDontMatch && (
                <div className="vo-match bad">
                  <Icon path={icons.x} size={13} />
                  Passwords do not match
                </div>
              )}
            </div>

            {/* Alerts */}
            {error && (
              <div className="vo-alert error">
                <span className="vo-alert-icon">
                  <Icon path={icons.alert} size={16} />
                </span>
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div className="vo-alert success">
                <span className="vo-alert-icon">
                  <Icon path={icons.check} size={16} />
                </span>
                <span>{success}</span>
              </div>
            )}

            {/* Submit */}
            <button className="vo-submit" type="submit" disabled={loading}>
              {loading ? (
                <>
                  <span className="vo-spinner" />
                  Processing...
                </>
              ) : (
                <>
                  <Icon path={icons.refresh} size={17} />
                  Reset Password
                </>
              )}
            </button>
          </form>

          {/* Back to login */}
          <div className="vo-back">
            <button className="vo-back-btn" onClick={() => navigate('/')}>
              <Icon path={icons.arrowLeft} size={14} />
              Back to Login
            </button>
          </div>
        </div>
      </div>
    </>
  );
};

export default VerifyOTP;