import React, { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import avatarMale from "../assets/avatar-male.webp";
import avatarFemale from "../assets/avatar-female.webp";
import coinFace from "../assets/coin-face.webp";
import thimphuHolo from "../assets/thimphu-holo.webp";
import "@fontsource/orbitron/latin-700.css";
import { API_ORIGIN } from '../config';
import { startSession } from '../sessionGuard';
import companyLogo from '../assets/yangkhor-logo.jpeg';

/*
 * YANGKHOR HRO LOGIN — MAXIMUM FANCY EDITION (FIXED CURSOR)
 */

// Bundled with the app so the logo shows even when yangkhor.com is unreachable.
const LOGO_URL = companyLogo;
const BG_IMAGE = thimphuHolo; // aerial Thimphu, holographic cyan treatment

/* ================================================================== */
/*  BACKGROUND EFFECT 1 — 3D PARTICLE CONSTELLATION                    */
/* ================================================================== */
const ParticleField = () => {
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const parent = canvas?.parentElement;
    if (!canvas || !parent) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const FOV = 620, CAM_Z = 900;
    const HALF_X = 520, HALF_Y = 360, HALF_Z = 450;
    const LINK_DIST = 285;
    const COUNT = window.innerWidth < 900 ? 42 : 78;

    const points = [];
    for (let i = 0; i < COUNT; i++) {
      points.push({
        x: (Math.random() * 2 - 1) * HALF_X,
        y: (Math.random() * 2 - 1) * HALF_Y,
        z: (Math.random() * 2 - 1) * HALF_Z,
        vx: (Math.random() - 0.5) * 0.22,
        vy: (Math.random() - 0.5) * 0.22,
        vz: (Math.random() - 0.5) * 0.22,
        r: 0.7 + Math.random() * 1.8,
        a: 0.22 + Math.random() * 0.5,
        gold: Math.random() < 0.45,
      });
    }

    let W = 0, H = 0;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = parent.getBoundingClientRect();
      W = r.width; H = r.height;
      canvas.width = W * dpr; canvas.height = H * dpr;
      canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(parent);

    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    const onMove = (e) => {
      const r = parent.getBoundingClientRect();
      mouse.tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
      mouse.ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
    };
    const onLeave = () => { mouse.tx = 0; mouse.ty = 0; };
    parent.addEventListener("mousemove", onMove);
    parent.addEventListener("mouseleave", onLeave);

    const proj = new Array(COUNT);
    let t = 0, raf = 0;

    const draw = () => {
      t += 1;
      mouse.x += (mouse.tx - mouse.x) * 0.045;
      mouse.y += (mouse.ty - mouse.y) * 0.045;
      const rotY = Math.sin(t * 0.0016) * 0.5 + mouse.x * 0.38;
      const rotX = Math.cos(t * 0.0013) * 0.26 - mouse.y * 0.28;
      const cY = Math.cos(rotY), sY = Math.sin(rotY);
      const cX = Math.cos(rotX), sX = Math.sin(rotX);

      ctx.clearRect(0, 0, W, H);
      const cx = W / 2, cy = H / 2;

      for (let i = 0; i < COUNT; i++) {
        const p = points[i];
        p.x += p.vx; p.y += p.vy; p.z += p.vz;
        if (p.x > HALF_X) p.x = -HALF_X; else if (p.x < -HALF_X) p.x = HALF_X;
        if (p.y > HALF_Y) p.y = -HALF_Y; else if (p.y < -HALF_Y) p.y = HALF_Y;
        if (p.z > HALF_Z) p.z = -HALF_Z; else if (p.z < -HALF_Z) p.z = HALF_Z;
        const x1 = p.x * cY - p.z * sY;
        const z1 = p.x * sY + p.z * cY;
        const y1 = p.y * cX - z1 * sX;
        const z2 = p.y * sX + z1 * cX;
        const depth = CAM_Z + z2;
        const k = FOV / Math.max(depth, 80);
        proj[i] = {
          sx: cx + x1 * k, sy: cy + y1 * k, k,
          wx: p.x, wy: p.y, wz: p.z,
          r: p.r, a: p.a, gold: p.gold,
        };
      }

      ctx.lineWidth = 0.7;
      for (let i = 0; i < COUNT; i++) {
        const a = proj[i];
        for (let j = i + 1; j < COUNT; j++) {
          const b = proj[j];
          const dx = a.wx - b.wx, dy = a.wy - b.wy, dz = a.wz - b.wz;
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 > LINK_DIST * LINK_DIST) continue;
          const alpha = (1 - Math.sqrt(d2) / LINK_DIST) * 0.18;
          ctx.strokeStyle = `rgba(210, 166, 58, ${alpha.toFixed(3)})`;
          ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke();
        }
      }

      for (let i = 0; i < COUNT; i++) {
        const p = proj[i];
        const r = Math.max(0.4, p.r * (0.5 + p.k));
        const alpha = Math.min(1, p.a * (0.45 + p.k));
        if (p.gold) {
          const grad = ctx.createRadialGradient(p.sx, p.sy, 0, p.sx, p.sy, r * 5);
          grad.addColorStop(0, `rgba(230, 190, 90, ${alpha})`);
          grad.addColorStop(1, "rgba(230, 190, 90, 0)");
          ctx.fillStyle = grad;
          ctx.beginPath(); ctx.arc(p.sx, p.sy, r * 5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.beginPath(); ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2);
        ctx.fillStyle = p.gold ? `rgba(230, 190, 90, ${alpha})` : `rgba(196, 220, 245, ${alpha * 0.85})`;
        ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    };

    if (reduce) { draw(); cancelAnimationFrame(raf); }
    else { raf = requestAnimationFrame(draw); }

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      parent.removeEventListener("mousemove", onMove);
      parent.removeEventListener("mouseleave", onLeave);
    };
  }, []);
  return <canvas ref={canvasRef} className="yh-canvas" aria-hidden="true" />;
};

/* ================================================================== */
/*  BACKGROUND EFFECT 2 — WIREFRAME GLOBE                              */
/* ================================================================== */
const WireGlobe = () => {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const parent = canvas?.parentElement;
    if (!canvas || !parent) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let W = 0, H = 0;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = parent.getBoundingClientRect();
      W = r.width; H = r.height;
      canvas.width = W * dpr; canvas.height = H * dpr;
      canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(parent);

    const R = 220;
    let angle = 0, raf = 0;

    const draw = () => {
      angle += 0.0025;
      ctx.clearRect(0, 0, W, H);
      const cx = W * 0.15, cy = H * 0.5;
      ctx.strokeStyle = "rgba(201, 154, 50, 0.12)";
      ctx.lineWidth = 1;

      for (let i = 1; i <= 8; i++) {
        const lat = (i / 9) * Math.PI;
        const r = R * Math.sin(lat), y = R * Math.cos(lat);
        ctx.beginPath();
        for (let j = 0; j <= 60; j++) {
          const lon = (j / 60) * Math.PI * 2 + angle;
          const x = r * Math.cos(lon), z = r * Math.sin(lon);
          const rx = x * Math.cos(angle) - z * Math.sin(angle);
          const px = cx + rx, py = cy + y;
          if (j === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      for (let i = 0; i < 12; i++) {
        const lon0 = (i / 12) * Math.PI * 2;
        ctx.beginPath();
        for (let j = 0; j <= 40; j++) {
          const lat = (j / 40) * Math.PI - Math.PI / 2;
          const x = R * Math.cos(lat) * Math.cos(lon0 + angle);
          const y = R * Math.sin(lat);
          const z = R * Math.cos(lat) * Math.sin(lon0 + angle);
          const rx = x * Math.cos(angle) - z * Math.sin(angle);
          const px = cx + rx, py = cy + y;
          if (j === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      raf = requestAnimationFrame(draw);
    };
    if (reduce) { draw(); cancelAnimationFrame(raf); }
    else { raf = requestAnimationFrame(draw); }
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);
  return <canvas ref={ref} className="yh-globe" aria-hidden="true" />;
};

/* ================================================================== */
/*  BACKGROUND EFFECT 3 — SHOOTING STARS                               */
/* ================================================================== */
const ShootingStars = () => {
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const parent = canvas?.parentElement;
    if (!canvas || !parent) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let W = 0, H = 0;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = parent.getBoundingClientRect();
      W = r.width; H = r.height;
      canvas.width = W * dpr; canvas.height = H * dpr;
      canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(parent);

    const stars = [];
    const spawn = () => {
      const startX = Math.random() * W;
      const startY = -20;
      const angle = Math.PI / 6 + Math.random() * (Math.PI / 6);
      const speed = 4 + Math.random() * 6;
      stars.push({
        x: startX, y: startY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        len: 80 + Math.random() * 120,
        life: 0,
        maxLife: 60 + Math.random() * 40,
      });
    };

    let spawnTimer = 0;
    let raf = 0;

    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      spawnTimer++;
      if (spawnTimer > 90 + Math.random() * 120) {
        spawn();
        spawnTimer = 0;
      }
      for (let i = stars.length - 1; i >= 0; i--) {
        const s = stars[i];
        s.x += s.vx; s.y += s.vy; s.life++;
        const p = s.life / s.maxLife;
        const alpha = p < 0.3 ? p / 0.3 : 1 - (p - 0.3) / 0.7;
        const tailX = s.x - (s.vx / Math.hypot(s.vx, s.vy)) * s.len;
        const tailY = s.y - (s.vy / Math.hypot(s.vx, s.vy)) * s.len;
        const grad = ctx.createLinearGradient(s.x, s.y, tailX, tailY);
        grad.addColorStop(0, `rgba(242, 212, 138, ${alpha})`);
        grad.addColorStop(1, "rgba(242, 212, 138, 0)");
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(tailX, tailY); ctx.stroke();
        ctx.beginPath(); ctx.arc(s.x, s.y, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 245, 210, ${alpha})`;
        ctx.fill();
        if (s.life > s.maxLife || s.y > H + 50 || s.x > W + 50) stars.splice(i, 1);
      }
      raf = requestAnimationFrame(draw);
    };

    if (reduce) {
      // just a couple of static stars
      for (let i = 0; i < 3; i++) spawn();
      draw();
      cancelAnimationFrame(raf);
    } else {
      raf = requestAnimationFrame(draw);
    }

    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);
  return <canvas ref={canvasRef} className="yh-stars" aria-hidden="true" />;
};

/* ================================================================== */
/*  BACKGROUND EFFECT 4 — SPARKLES + DATA STREAMS + NEBULA             */
/* ================================================================== */
const SparkleField = () => {
  const [sparkles] = useState(() =>
    Array.from({ length: 30 }, (_, i) => ({
      id: i,
      left: Math.random() * 100,
      top: Math.random() * 100,
      size: 1 + Math.random() * 2.5,
      delay: Math.random() * 8,
      duration: 4 + Math.random() * 6,
      gold: Math.random() < 0.6,
    }))
  );
  return (
    <div className="yh-sparkles" aria-hidden="true">
      {sparkles.map((s) => (
        <span
          key={s.id}
          className={`yh-sparkle ${s.gold ? "gold" : "ice"}`}
          style={{
            left: `${s.left}%`, top: `${s.top}%`,
            width: `${s.size}px`, height: `${s.size}px`,
            animationDelay: `${s.delay}s`,
            animationDuration: `${s.duration}s`,
          }}
        />
      ))}
    </div>
  );
};

const DataStreams = () => {
  const [columns] = useState(() =>
    Array.from({ length: 14 }, (_, i) => ({
      id: i,
      left: 3 + Math.random() * 94,
      delay: Math.random() * 8,
      duration: 6 + Math.random() * 8,
      chars: Array.from({ length: 20 }, () => (Math.random() < 0.5 ? "0" : "1")),
    }))
  );
  return (
    <div className="yh-streams" aria-hidden="true">
      {columns.map((col) => (
        <div
          key={col.id}
          className="yh-stream"
          style={{
            left: `${col.left}%`,
            animationDelay: `${col.delay}s`,
            animationDuration: `${col.duration}s`,
          }}
        >
          {col.chars.map((c, i) => <span key={i}>{c}</span>)}
        </div>
      ))}
    </div>
  );
};

const NebulaClouds = () => (
  <div className="yh-nebula" aria-hidden="true">
    <div className="yh-cloud c1" />
    <div className="yh-cloud c2" />
    <div className="yh-cloud c3" />
  </div>
);

/* ================================================================== */
/*  BACKGROUND EFFECT 5 — TRON PERSPECTIVE FLOOR                       */
/* ================================================================== */
const TronFloor = () => (
  <div className="yh-tron" aria-hidden="true">
    <div className="yh-tron-plane" />
  </div>
);

/* ================================================================== */
/*  BACKGROUND EFFECT 6 — VOLUMETRIC LIGHT RAYS                        */
/* ================================================================== */
const LightRays = () => (
  <div className="yh-rays" aria-hidden="true">
    <div className="yh-ray r1" />
    <div className="yh-ray r2" />
    <div className="yh-ray r3" />
    <div className="yh-ray r4" />
  </div>
);

/* ================================================================== */
/*  CODE TYPER 3D                                                      */
/* ================================================================== */
const CODE_LINES = [
  [{ t: "class ", k: "kw" }, { t: "Employee", k: "cls" }, { t: ":", k: "pn" }],
  [{ t: "    def ", k: "kw" }, { t: "promote", k: "fn" }, { t: "(self, role):", k: "pn" }],
  [{ t: "        # Yang Khor HRO", k: "cm" }],
  [{ t: "        self.role ", k: "pn" }, { t: "= ", k: "op" }, { t: "role", k: "var" }],
  [{ t: "        return ", k: "kw" }, { t: 'f"{self.name} → {role}"', k: "str" }],
  [],
  [{ t: "emp ", k: "pn" }, { t: "= ", k: "op" }, { t: "Employee", k: "cls" }, { t: '("Admin")', k: "str" }],
  [{ t: "print", k: "fn" }, { t: '(emp.promote("HR Manager"))', k: "pn" }],
];

const FLAT_CODE = (() => {
  const out = [];
  CODE_LINES.forEach((line, li) => {
    line.forEach((tok) => { for (const ch of tok.t) out.push({ ch, k: tok.k }); });
    if (li < CODE_LINES.length - 1) out.push({ ch: "\n", k: "pn" });
  });
  return out;
})();

const CodeTyper3D = () => {
  const wrapRef = useRef(null);
  const [count, setCount] = useState(0);

  /* Typing runs even with "reduce motion" on: it's text appearing in place,
     not movement. Float/tilt/beam effects still honour the preference. */
  useEffect(() => {
    let cancelled = false, n = 0, phase = "type", timer;
    const step = () => {
      if (cancelled) return;
      if (phase === "type") {
        n += 1; setCount(n);
        if (n >= FLAT_CODE.length) { phase = "hold"; timer = setTimeout(step, 2400); return; }
        const ch = FLAT_CODE[n - 1]?.ch;
        timer = setTimeout(step, ch === "\n" ? 110 : 18 + Math.random() * 42);
      } else if (phase === "hold") { phase = "delete"; timer = setTimeout(step, 0); }
      else if (phase === "delete") {
        n -= 3;
        if (n <= 0) { n = 0; setCount(0); phase = "pause"; timer = setTimeout(step, 800); return; }
        setCount(n); timer = setTimeout(step, 14);
      } else if (phase === "pause") { phase = "type"; timer = setTimeout(step, 0); }
    };
    timer = setTimeout(step, 500);
    return () => { cancelled = true; clearTimeout(timer); };
  }, []);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const MAX = 14, target = { rx: 0, ry: 0 }, cur = { rx: 0, ry: 0 };
    let raf;
    const onMove = (e) => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      target.ry = px * MAX * 2; target.rx = -py * MAX * 2;
    };
    const onLeave = () => { target.rx = 0; target.ry = 0; };
    el.addEventListener("mousemove", onMove);
    el.addEventListener("mouseleave", onLeave);
    const tick = () => {
      cur.rx += (target.rx - cur.rx) * 0.1;
      cur.ry += (target.ry - cur.ry) * 0.1;
      el.style.setProperty("--crx", `${cur.rx.toFixed(2)}deg`);
      el.style.setProperty("--cry", `${cur.ry.toFixed(2)}deg`);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("mousemove", onMove);
      el.removeEventListener("mouseleave", onLeave);
    };
  }, []);

  const lines = useMemo(() => {
    const out = [[]];
    // The newest characters get a bright "just printed" glow while typing.
    const freshFrom = count < FLAT_CODE.length ? count - 2 : count;
    for (let i = 0; i < count; i++) {
      const { ch, k } = FLAT_CODE[i];
      if (ch === "\n") { out.push([]); continue; }
      const fresh = i >= freshFrom;
      const line = out[out.length - 1];
      const last = line[line.length - 1];
      if (last && last.k === k && last.fresh === fresh) last.t += ch;
      else line.push({ t: ch, k, fresh });
    }
    return out;
  }, [count]);

  return (
    <div className="yh-code-wrap" ref={wrapRef}>
      <div className="yh-code-3d">
        <div className="yh-code-glow" aria-hidden="true" />
        <div className="yh-code-window">
          <div className="yh-hud-scanlines" aria-hidden="true" />
          <div className="yh-hud-beam" aria-hidden="true" />
          <div className="yh-code-bar">
            <span className="yh-code-dot red" />
            <span className="yh-code-dot yellow" />
            <span className="yh-code-dot green" />
            <span className="yh-code-title">employee.py</span>
            <span className="yh-code-bar-tag">HRO</span>
          </div>
          <div className="yh-code-body">
            {lines.map((line, i) => (
              <div className="yh-code-line" key={i}>
                <span className="yh-code-ln">{i + 1}</span>
                <span className="yh-code-text">
                  {line.map((tok, j) => (
                    <span key={j} className={`yh-tk-${tok.k}${tok.fresh ? " yh-tk-fresh" : ""}`}>{tok.t}</span>
                  ))}
                  {i === lines.length - 1 && <span className="yh-caret" />}
                </span>
              </div>
            ))}
          </div>
          <div className="yh-code-status">
            <span className="yh-code-status-dot" />
            <span>Python 3.12</span>
            <span className="yh-code-status-right">Yang Khor HRO</span>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ================================================================== */
/*  HEADER 3D                                                          */
/* ================================================================== */
const Header3D = ({ as: Tag = "h2", className = "", children, tilt = 9, float = 4, floatDelay = 0 }) => {
  const ref = useRef(null);
  const rafRef = useRef(0);
  const target = useRef({ rx: 0, ry: 0 });
  const cur = useRef({ rx: 0, ry: 0 });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const onMove = (e) => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      target.current.ry = px * tilt * 2;
      target.current.rx = -py * tilt * 2;
    };
    const onLeave = () => { target.current.rx = 0; target.current.ry = 0; };
    el.addEventListener("mousemove", onMove);
    el.addEventListener("mouseleave", onLeave);
    let lastRx = 999, lastRy = 999;
    const tick = () => {
      const c = cur.current, t = target.current;
      c.rx += (t.rx - c.rx) * 0.12;
      c.ry += (t.ry - c.ry) * 0.12;
      if (Math.abs(t.rx - c.rx) < 0.02) c.rx = t.rx;
      if (Math.abs(t.ry - c.ry) < 0.02) c.ry = t.ry;
      if (Math.abs(c.rx - lastRx) > 0.01 || Math.abs(c.ry - lastRy) > 0.01) {
        el.style.setProperty("--rx", `${c.rx.toFixed(2)}deg`);
        el.style.setProperty("--ry", `${c.ry.toFixed(2)}deg`);
        lastRx = c.rx; lastRy = c.ry;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafRef.current);
      el.removeEventListener("mousemove", onMove);
      el.removeEventListener("mouseleave", onLeave);
    };
  }, [tilt]);

  return (
    <Tag ref={ref} className={`yh-h3d ${className}`}
      style={{ "--float": `${float}px`, "--float-delay": `${floatDelay}s` }}>
      <span className="yh-h3d-inner">{children}</span>
    </Tag>
  );
};

/* ================================================================== */
/*  AVATAR COIN — a real 3D coin: male on the front, female on the     */
/*  back, gold Yangkhor-logo face + reeded edge revealed as it turns.  */
/*  Drag to spin (momentum), click/tap or Enter/Space to flip, hover   */
/*  to tilt. Always settles face-on.                                   */
/* ================================================================== */
const COIN_LAYERS = 14;      // slices that build the coin's thickness
const COIN_DEPTH = 10;       // px, coin thickness

const AvatarFlip = () => {
  const rootRef = useRef(null);
  const spinRef = useRef(null);
  const st = useRef({
    angle: 0, vel: 0, target: null, raf: 0, lastFrame: 0,
    dragging: false, moved: false, startX: 0, lastX: 0, lastT: 0,
    tx: 0, ty: 0, hx: 0, hy: 0, // hover tilt: target / current
  });

  const apply = useCallback(() => {
    const el = spinRef.current, root = rootRef.current;
    if (!el || !root) return;
    const s = st.current;
    const rad = (s.angle * Math.PI) / 180;
    const sin = Math.abs(Math.sin(rad)), cos = Math.abs(Math.cos(rad));
    const tiltX = (s.dragging ? 10 : 0) + s.hy;
    el.style.transform = `rotateX(${tiltX.toFixed(2)}deg) rotateY(${(s.angle + s.hx).toFixed(2)}deg)`;
    const speed = Math.min(1, Math.abs(s.vel) / 22);
    root.style.setProperty("--co", Math.max(sin * sin * 0.95, speed * 0.85).toFixed(3)); // gold coin face
    root.style.setProperty("--dk", ((1 - cos) * 0.45).toFixed(3));                       // face turning away
    root.style.setProperty("--sx", `${50 + 50 * Math.sin(rad)}%`);                         // sheen position
    root.style.setProperty("--so", sin.toFixed(3));
    root.style.setProperty("--shx", Math.max(cos, 0.16).toFixed(3));                       // ground shadow
  }, []);

  const tick = useCallback((now) => {
    const s = st.current;
    if (s.dragging) { s.raf = 0; return; }
    const f = Math.min(4, (now - (s.lastFrame || now - 16.67)) / 16.67); // time-based
    s.lastFrame = now;
    const k = 1 - Math.pow(1 - 0.16, f);
    s.hx += (s.tx - s.hx) * k; s.hy += (s.ty - s.hy) * k;
    let settled = Math.abs(s.tx - s.hx) < 0.05 && Math.abs(s.ty - s.hy) < 0.05;
    if (Math.abs(s.vel) > 0.6) {
      s.angle += s.vel * f;        // momentum
      s.vel *= Math.pow(0.95, f);
      settled = false;
    } else {
      s.vel = 0;
      const goal = s.target ?? Math.round(s.angle / 180) * 180; // settle face-on
      const diff = goal - s.angle;
      if (Math.abs(diff) < 0.15) { s.angle = goal; s.target = null; }
      else { s.angle += diff * k; settled = false; }
    }
    apply();
    s.raf = settled ? 0 : requestAnimationFrame(tick);
  }, [apply]);

  const run = useCallback(() => {
    const s = st.current;
    if (!s.raf) { s.lastFrame = 0; s.raf = requestAnimationFrame(tick); }
  }, [tick]);

  const flip = useCallback(() => {
    const s = st.current;
    s.vel = 0;
    s.target = Math.round(s.angle / 180) * 180 + 180;
    run();
  }, [run]);

  useEffect(() => {
    apply();
    const s = st.current;
    return () => cancelAnimationFrame(s.raf);
  }, [apply]);

  const onPointerDown = (e) => {
    const s = st.current;
    cancelAnimationFrame(s.raf); s.raf = 0;
    Object.assign(s, { dragging: true, moved: false, vel: 0, target: null,
      startX: e.clientX, lastX: e.clientX, lastT: performance.now() });
    e.currentTarget.setPointerCapture?.(e.pointerId);
    apply();
  };
  const onPointerMove = (e) => {
    const s = st.current;
    if (!s.dragging) {
      if (e.pointerType !== "mouse") return;
      const r = e.currentTarget.getBoundingClientRect();
      s.tx = ((e.clientX - r.left) / r.width - 0.5) * 36;   // hover tilt shows the edge
      s.ty = -((e.clientY - r.top) / r.height - 0.5) * 36;
      run();
      return;
    }
    const dx = (e.clientX - s.lastX) * 0.9;
    if (Math.abs(e.clientX - s.startX) > 4) s.moved = true;
    const now = performance.now();
    s.angle += dx;
    s.vel = Math.max(-40, Math.min(40, dx * (16 / Math.max(1, now - s.lastT))));
    s.lastX = e.clientX; s.lastT = now;
    apply();
  };
  const onPointerUp = () => {
    const s = st.current;
    if (!s.dragging) return;
    s.dragging = false;
    if (!s.moved) { flip(); return; }                // a tap/click flips
    if (performance.now() - s.lastT > 90) s.vel = 0; // paused before release: no fling
    run();
  };
  const onPointerLeave = () => { const s = st.current; s.tx = 0; s.ty = 0; run(); };
  const onKeyDown = (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(); }
  };

  const face = (src, side) => (
    <div className={`yh-coin-face ${side}`} style={{ "--z": `${COIN_DEPTH / 2}px` }}>
      <img className="yh-coin-art" src={src} alt="" draggable="false" />
      <img className="yh-coin-gold" src={coinFace} alt="" draggable="false" />
      <span className="yh-coin-shade" />
      <span className="yh-avatar-shine" />
    </div>
  );

  return (
    <div
      ref={rootRef}
      className="yh-avatar"
      role="button"
      tabIndex={0}
      title="Drag or click to spin"
      aria-label="Avatar coin: drag or click to spin between male and female"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onPointerLeave={onPointerLeave}
      onKeyDown={onKeyDown}
    >
      <span className="yh-coin-ground" aria-hidden="true" />
      <div className="yh-avatar-stage">
        <div className="yh-avatar-spin" ref={spinRef}>
          {Array.from({ length: COIN_LAYERS }).map((_, i) => (
            <span
              key={i}
              className={`yh-coin-edge${i % 2 ? " alt" : ""}`}
              style={{ transform: `translateZ(${(-COIN_DEPTH / 2 + (i + 0.5) * (COIN_DEPTH / COIN_LAYERS)).toFixed(2)}px)` }}
            />
          ))}
          {face(avatarMale, "front")}
          {face(avatarFemale, "back")}
        </div>
      </div>
    </div>
  );
};

/* ================================================================== */
/*  ICONS                                                              */
/* ================================================================== */
const UserIcon = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="7" r="4" /><path d="M4.5 21c.5-4.1 3-6.2 7.5-6.2s7 2.1 7.5 6.2" />
  </svg>
);
const LockIcon = ({ size = 19 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" />
  </svg>
);
const EyeIcon = ({ open }) => (
  <svg width="19" height="19" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    {open ? (<><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z" /><circle cx="12" cy="12" r="2.5" /></>)
      : (<><path d="M3 3l18 18" /><path d="M10.5 5.1C11 5 11.5 5 12 5c6.5 0 10 7 10 7a18.5 18.5 0 0 1-3.2 4" /><path d="M6.1 6.2C3.4 8 2 12 2 12s3.5 7 10 7c1.7 0 3.2-.4 4.5-1" /></>)}
  </svg>
);
const ShieldIcon = () => (
  <svg width="25" height="25" viewBox="0 0 24 24" fill="none"
    stroke="#C99A2E" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="M9 12l2 2 4-4" />
  </svg>
);
const PeopleIcon = () => (
  <svg width="29" height="29" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="9" cy="8" r="3" /><path d="M3 20c0-3.5 2.5-6 6-6s6 2.5 6 6" />
    <path d="M16 5.5a3 3 0 0 1 0 5.5" /><path d="M18 14c2.2.6 3 2.4 3 5" />
  </svg>
);
const IntegrityIcon = () => (
  <svg width="29" height="29" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3l8 3v5c0 5.2-3.3 8.7-8 10-4.7-1.3-8-4.8-8-10V6l8-3z" /><path d="M8.5 12l2.2 2.2 4.8-5" />
  </svg>
);
const ExcellenceIcon = () => (
  <svg width="30" height="30" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="4" />
    <path d="M12 12l7-7" /><path d="M19 5h-4" /><path d="M19 5v4" />
  </svg>
);
const ServiceIcon = () => (
  <svg width="30" height="30" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z" />
    <path d="M5 18c2-1 3.5-2 5-2" /><path d="M19 18c-2-1-3.5-2-5-2" />
  </svg>
);

const Value = ({ icon, title, text, delay = 0, index }) => (
  <div className="yh-value">
    <span className="yh-value-idx" aria-hidden="true">{String(index).padStart(2, "0")}</span>
    <div className="yh-value-icon">{icon}</div>
    <Header3D as="div" className="yh-value-title" tilt={11} float={0} floatDelay={delay}>
      {title}
    </Header3D>
    <div className="yh-value-text">{text}</div>
  </div>
);

/* ================================================================== */
/*  HUD STATUS STRIP — live Bhutan time                                */
/* ================================================================== */
const HudStatus = () => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  const time = now.toLocaleTimeString("en-GB", { timeZone: "Asia/Thimphu", hour12: false });
  return (
    <div className="yh-hud-status" aria-hidden="true">
      <span className="yh-hud-dot" />
      <b>SYSTEM ONLINE</b>
      <span className="yh-hud-sep" />
      <span>27.47°N 89.64°E · THIMPHU</span>
      <time>{time} BTT</time>
    </div>
  );
};

/* ================================================================== */
/*  HELPERS — PASSWORD STRENGTH                                        */
/* ================================================================== */
const calcPasswordStrength = (pw) => {
  if (!pw) return { score: 0, label: "", color: "" };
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

/* ================================================================== */
/*  MAIN LOGIN PAGE                                                    */
/* ================================================================== */
export default function LoginPage() {
  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [focusedField, setFocusedField] = useState(null);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [shaking, setShaking] = useState(false);
  const [ripples, setRipples] = useState([]);

  const cardRef = useRef(null);
  const glowRef = useRef(null);
  const spotlightRef = useRef(null);
  const submitBtnRef = useRef(null);
  const usernameRef = useRef(null);
  const passwordRef = useRef(null);
  const [typed, setTyped] = useState({ username: 0, password: 0 });

  /* ---- PAGE CURSOR SPOTLIGHT ---- */
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const el = spotlightRef.current;
    if (!el) return;
    const onMove = (e) => {
      el.style.setProperty("--px", `${e.clientX}px`);
      el.style.setProperty("--py", `${e.clientY}px`);
      el.style.opacity = "1";
    };
    const onLeave = () => { el.style.opacity = "0"; };
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseleave", onLeave);
    return () => {
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, []);

  /* ---- CARD MOUSE GLOW + 3D TILT ---- */
  useEffect(() => {
    const el = cardRef.current, glow = glowRef.current;
    if (!el || !glow) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const MAX = 4;
    const onMove = (e) => {
      const r = el.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      glow.style.setProperty("--mx", `${x}px`);
      glow.style.setProperty("--my", `${y}px`);
      glow.style.opacity = "1";
      const px = x / r.width - 0.5, py = y / r.height - 0.5;
      el.style.transform = `perspective(1100px) rotateY(${(px * MAX).toFixed(2)}deg) rotateX(${(-py * MAX).toFixed(2)}deg)`;
    };
    const onLeave = () => {
      glow.style.opacity = "0";
      el.style.transform = "perspective(1100px) rotateY(0deg) rotateX(0deg)";
    };
    el.addEventListener("mousemove", onMove);
    el.addEventListener("mouseleave", onLeave);
    return () => {
      el.removeEventListener("mousemove", onMove);
      el.removeEventListener("mouseleave", onLeave);
    };
  }, []);

  /* ---- MAGNETIC SIGN-IN BUTTON ---- */
  useEffect(() => {
    const el = submitBtnRef.current;
    if (!el) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const MAX = 8;
    const onMove = (e) => {
      const r = el.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
      const dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
      el.style.setProperty("--mtx", `${(dx * MAX).toFixed(2)}px`);
      el.style.setProperty("--mty", `${(dy * MAX).toFixed(2)}px`);
    };
    const onLeave = () => {
      el.style.setProperty("--mtx", "0px");
      el.style.setProperty("--mty", "0px");
    };
    el.addEventListener("mousemove", onMove);
    el.addEventListener("mouseleave", onLeave);
    return () => {
      el.removeEventListener("mousemove", onMove);
      el.removeEventListener("mouseleave", onLeave);
    };
  }, []);

  /* ---- CAPS LOCK DETECTOR ---- */
  const handleKeyEvent = useCallback((e) => {
    if (typeof e.getModifierState === "function") {
      setCapsLockOn(e.getModifierState("CapsLock"));
    }
  }, []);

  /* ---- TYPING INDICATOR DOTS ---- */
  const handleUsernameChange = (v) => {
    setUsername(v);
    setTyped((p) => ({ ...p, username: Math.min(v.length, 6) }));
  };
  const handlePasswordChange = (v) => {
    setPassword(v);
    setTyped((p) => ({ ...p, password: Math.min(v.length, 6) }));
  };

  /* ---- RIPPLE ON CLICK ---- */
  const spawnRipple = (e, el) => {
    if (!el) return;
    const r = el.getBoundingClientRect();
    const id = Date.now();
    // Enter-key submits have no pointer position: ripple from the button centre.
    const hasPointer = Number.isFinite(e?.clientX) && Number.isFinite(e?.clientY) && (e.clientX || e.clientY);
    setRipples((prev) => [...prev, {
      id,
      x: hasPointer ? e.clientX - r.left : r.width / 2,
      y: hasPointer ? e.clientY - r.top : r.height / 2,
    }]);
    setTimeout(() => setRipples((prev) => prev.filter((p) => p.id !== id)), 700);
  };

  /* ---- LOGIN HANDLER (logic unchanged) ---- */
  const handleLogin = async (e) => {
    e.preventDefault();
    spawnRipple(e, submitBtnRef.current);
    setError("");
    setLoading(true);

    try {
      // CHANGE API URL IF NEEDED
      const res = await axios.post(`${API_ORIGIN}/api/login/`, { username, password });

      localStorage.setItem("access_token", res.data.access);
      localStorage.setItem("refresh_token", res.data.refresh);
      localStorage.setItem("user_role", res.data.role);
      localStorage.setItem("user_id", res.data.user_id);

      const firstName = res.data.first_name || "";
      const lastName = res.data.last_name || "";
      const fullName = `${firstName} ${lastName}`.trim();
      localStorage.setItem("username", fullName || username);
      localStorage.setItem("user_gender", res.data.gender);

      if (rememberMe) localStorage.setItem("remember_me", "true");
      else localStorage.removeItem("remember_me");
      // starts the idle timer; without "Remember me" the login ends when the browser is closed
      startSession(rememberMe);

      setSuccess(true);
      setTimeout(() => {
        if (res.data.must_change_password) navigate("/change-password");
        else navigate("/dashboard");
      }, 900);
    } catch (err) {
      console.error("Login Error:", err.response?.data);
      setError(err.response?.data?.error || "Invalid credentials or server error.");
      setShaking(true);
      setTimeout(() => setShaking(false), 500);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <style>{`
        * { box-sizing: border-box; }
        html, body, #root { margin: 0; min-height: 100%; width: 100%; }
        
        /* FIX 1: Cursor Visibility */
        body { font-family: "Segoe UI", Roboto, Helvetica, Arial, sans-serif; background: #fff; cursor: default; }
        button, input, a { cursor: pointer; }
        input[type="text"], input[type="password"] { cursor: text; }

        .yh-page { width: 100%; min-height: 100vh; display: flex; overflow: hidden; background: #fff; }

        /* ================= CURSOR SPOTLIGHT ================= */
        .yh-spotlight {
          position: fixed; inset: 0;
          pointer-events: none;
          z-index: 9999;
          opacity: 0;
          transition: opacity .4s ease;
          /* FIX 2: Removed mix-blend-mode so it's visible on white */
          background:
            radial-gradient(600px circle at var(--px, 50%) var(--py, 50%), rgba(201, 154, 50, 0.15), transparent 40%),
            radial-gradient(18px circle at var(--px, 50%) var(--py, 50%), rgba(201, 154, 50, 0.6), transparent 60%);
        }

        /* ================= 3D HEADER PRIMITIVES ================= */
        .yh-h3d { perspective: 900px; transform-style: preserve-3d; animation: yh-h3d-float 6.5s ease-in-out infinite; animation-delay: var(--float-delay, 0s); }
        .yh-h3d-inner { display: inline-block; transform-style: preserve-3d; transform: rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg)); will-change: transform; }
        @keyframes yh-h3d-float { 0%, 100% { transform: translate3d(0, 0, 0); } 50% { transform: translate3d(0, calc(-1 * var(--float, 4px)), 0); } }

        .yh-org .yh-h3d-inner, .yh-tagline .yh-h3d-inner, .yh-value-title .yh-h3d-inner {
          text-shadow: 1px 1px 0 rgba(0, 0, 0, .46), 2px 2px 0 rgba(0, 0, 0, .33), 3px 3px 0 rgba(0, 0, 0, .21), 4px 4px 0 rgba(0, 0, 0, .11), 0 10px 26px rgba(0, 0, 0, .48);
        }
        .yh-tagline .yh-h3d-inner {
          text-shadow: 1px 1px 0 rgba(0, 0, 0, .46), 2px 2px 0 rgba(0, 0, 0, .33), 3px 3px 0 rgba(0, 0, 0, .21), 4px 4px 0 rgba(0, 0, 0, .11), 0 0 34px rgba(210, 166, 58, .3), 0 0 70px rgba(210, 166, 58, .15), 0 10px 26px rgba(0, 0, 0, .48);
        }
        .yh-welcome .yh-h3d-inner {
          text-shadow: 1px 1px 0 rgba(16, 43, 73, .18), 2px 2px 0 rgba(16, 43, 73, .12), 3px 3px 0 rgba(16, 43, 73, .07), 4px 4px 0 rgba(16, 43, 73, .04), 0 10px 22px rgba(16, 43, 73, .18);
        }

        /* ================= CODE TYPER 3D ================= */
        .yh-code-wrap { margin-top: 30px; max-width: 420px; perspective: 1200px; }
        .yh-code-3d { position: relative; transform-style: preserve-3d; transform: rotateX(var(--crx, 0deg)) rotateY(var(--cry, 0deg)); animation: yh-code-float 7s ease-in-out infinite; will-change: transform, translate; }
        @keyframes yh-code-float { 0%, 100% { translate: 0 0; } 50% { translate: 0 -8px; } }
        .yh-code-glow { position: absolute; inset: -40px; background: radial-gradient(ellipse at center, rgba(56, 232, 255, .32), rgba(210, 166, 58, .12) 45%, transparent 70%); filter: blur(32px); z-index: 0; pointer-events: none; animation: yh-code-glow-pulse 4s ease-in-out infinite; }
        @keyframes yh-code-glow-pulse { 0%, 100% { opacity: .85; } 50% { opacity: 1; } }
        .yh-code-window {
          position: relative; z-index: 1; border-radius: 12px; overflow: hidden;
          background:
            linear-gradient(rgba(56, 232, 255, .045) 1px, transparent 1px) 0 0 / 100% 18px,
            linear-gradient(90deg, rgba(56, 232, 255, .045) 1px, transparent 1px) 0 0 / 18px 100%,
            linear-gradient(160deg, rgba(3, 14, 28, .97), rgba(2, 8, 18, .99));
          border: 1px solid rgba(56, 232, 255, .35);
          box-shadow: 0 30px 80px rgba(0, 0, 0, .65), 0 0 50px rgba(56, 232, 255, .18), 0 0 80px rgba(210, 166, 58, .1), inset 0 0 40px rgba(56, 232, 255, .07);
          font-family: "SF Mono", "Fira Code", Menlo, Consolas, monospace; font-size: 11.5px; line-height: 1.6;
          animation: yh-hud-flicker 7s linear infinite;
        }
        @keyframes yh-hud-flicker { 0%, 91%, 93%, 96%, 100% { opacity: 1; } 92% { opacity: .82; } 95% { opacity: .9; } }
        .yh-code-window::before {
          content: ""; position: absolute; inset: 0; border-radius: 12px; padding: 1px;
          background: linear-gradient(135deg, rgba(56,232,255,.7), transparent 35%, transparent 65%, rgba(210,166,58,.55));
          -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
          -webkit-mask-composite: xor; mask-composite: exclude; pointer-events: none;
        }
        /* HUD overlays */
        .yh-hud-scanlines { position: absolute; inset: 0; z-index: 3; pointer-events: none; background: repeating-linear-gradient(180deg, rgba(255,255,255,.035) 0 1px, transparent 1px 3px); }
        .yh-hud-beam { position: absolute; left: 0; right: 0; top: 0; height: 60px; z-index: 3; pointer-events: none; background: linear-gradient(180deg, transparent, rgba(56,232,255,.07) 70%, rgba(56,232,255,.28) 98%, transparent); animation: yh-hud-beam 4.5s cubic-bezier(.45,0,.55,1) infinite; }
        @keyframes yh-hud-beam { 0% { transform: translateY(-70px); opacity: 0; } 10%, 90% { opacity: 1; } 100% { transform: translateY(300px); opacity: 0; } }

        .yh-code-bar { position: relative; z-index: 1; display: flex; align-items: center; gap: 6px; padding: 10px 14px; background: linear-gradient(90deg, rgba(56,232,255,.1), rgba(56,232,255,.02) 60%, transparent); border-bottom: 1px solid rgba(56,232,255,.18); }
        .yh-code-dot { width: 9px; height: 9px; border-radius: 50%; display: inline-block; background: transparent; border: 1.5px solid currentColor; box-shadow: 0 0 8px currentColor, inset 0 0 4px currentColor; }
        .yh-code-dot.red { color: #ff4fd8; }
        .yh-code-dot.yellow { color: #ffd23f; }
        .yh-code-dot.green { color: #38e8ff; }
        .yh-code-title { margin-left: 10px; color: #8ff3ff; font-size: 10.5px; letter-spacing: 1.2px; text-shadow: 0 0 8px rgba(56,232,255,.7); }
        .yh-code-bar-tag { margin-left: auto; padding: 3px 8px; border-radius: 3px; background: rgba(56,232,255,.12); border: 1px solid rgba(56,232,255,.5); color: #8ff3ff; font-size: 9px; font-weight: 700; letter-spacing: 1.4px; text-shadow: 0 0 6px rgba(56,232,255,.8); box-shadow: 0 0 12px rgba(56,232,255,.3), inset 0 0 8px rgba(56,232,255,.15); }
        .yh-code-body { position: relative; z-index: 1; padding: 12px 0; min-height: 176px; }
        .yh-code-line { display: flex; padding: 0 14px; white-space: pre; transition: background .2s ease; }
        .yh-code-line:hover { background: rgba(56,232,255,.07); }
        .yh-code-ln { flex: 0 0 22px; color: rgba(56,232,255,.35); text-align: right; padding-right: 12px; user-select: none; font-size: 10px; }
        .yh-code-text { flex: 1; color: #cfefff; }
        .yh-tk-kw  { color: #ff4fd8; text-shadow: 0 0 10px rgba(255,79,216,.55); }
        .yh-tk-cls { color: #ffd23f; text-shadow: 0 0 10px rgba(255,210,63,.5); }
        .yh-tk-fn  { color: #38e8ff; text-shadow: 0 0 10px rgba(56,232,255,.55); }
        .yh-tk-str { color: #7dffb3; text-shadow: 0 0 10px rgba(125,255,179,.45); }
        .yh-tk-cm  { color: #5b8fb3; font-style: italic; text-shadow: 0 0 8px rgba(91,143,179,.35); }
        .yh-tk-num { color: #ff9e4f; }
        .yh-tk-op  { color: #c58bff; text-shadow: 0 0 8px rgba(197,139,255,.5); }
        .yh-tk-var { color: #e8f8ff; }
        .yh-tk-pn  { color: #9fc4dc; }
        .yh-tk-fresh { color: #fff; text-shadow: 0 0 6px #fff, 0 0 14px #38e8ff, 0 0 24px #38e8ff; }
        .yh-caret { display: inline-block; width: 7px; height: 14px; background: #38e8ff; margin-left: 2px; vertical-align: -2px; animation: yh-caret-blink 1s steps(2) infinite; box-shadow: 0 0 12px rgba(56,232,255,1), 0 0 24px rgba(56,232,255,.6); }
        @keyframes yh-caret-blink { 0%, 50% { opacity: 1; } 50.01%, 100% { opacity: 0; } }
        .yh-code-status { position: relative; z-index: 1; display: flex; align-items: center; gap: 6px; padding: 7px 12px; background: rgba(56,232,255,.05); border-top: 1px solid rgba(56,232,255,.15); color: rgba(143,243,255,.65); font-size: 9.5px; letter-spacing: .8px; }
        .yh-code-status-dot { width: 6px; height: 6px; border-radius: 50%; background: #7dffb3; box-shadow: 0 0 10px #7dffb3; animation: yh-pulse 1.6s ease-in-out infinite; }
        @keyframes yh-pulse { 0%, 100% { opacity: 1; } 50% { opacity: .35; } }
        .yh-code-status-right { margin-left: auto; color: #ffd23f; letter-spacing: 1px; text-shadow: 0 0 8px rgba(255,210,63,.55); }

        /* ================= LEFT SIDE ================= */
        .yh-left { position: relative; width: 57.1%; min-height: 100vh; overflow: hidden; color: #fff; display: flex; flex-direction: column; justify-content: space-between; padding: 38px 32px 29px; }
        .yh-bg { position: absolute; inset: 0; background-image: url("${BG_IMAGE}"); background-size: cover; background-position: center; z-index: 0; transform: scale(1.06); animation: yh-bg-slow-zoom 40s ease-in-out infinite alternate; }
        @keyframes yh-bg-slow-zoom { 0% { transform: scale(1.06); } 100% { transform: scale(1.18); } }

        .yh-overlay {
          position: absolute; inset: 0; z-index: 1;
          background:
            radial-gradient(circle at 15% 20%, rgba(201, 154, 50, .22) 0%, transparent 45%),
            radial-gradient(circle at 85% 80%, rgba(11, 88, 150, .24) 0%, transparent 50%),
            linear-gradient(90deg, rgba(7, 18, 30, .96) 0%, rgba(8, 22, 37, .9) 55%, rgba(8, 22, 37, .84) 100%);
        }
        .yh-aurora {
          position: absolute; inset: -20%; z-index: 1;
          background:
            conic-gradient(from 90deg at 30% 40%, transparent 0deg, rgba(201,154,50,.16) 60deg, transparent 120deg),
            conic-gradient(from 270deg at 70% 70%, transparent 0deg, rgba(11,88,150,.18) 60deg, transparent 120deg),
            conic-gradient(from 0deg at 50% 50%, transparent 0deg, rgba(201,154,50,.1) 90deg, transparent 180deg);
          animation: yh-aurora-spin 40s linear infinite;
          pointer-events: none; filter: blur(45px);
        }
        @keyframes yh-aurora-spin { to { transform: rotate(360deg); } }

        .yh-globe, .yh-canvas, .yh-stars { position: absolute; inset: 0; z-index: 1; width: 100%; height: 100%; display: block; pointer-events: none; }
        .yh-stars { z-index: 2; }

        .yh-noise {
          position: absolute; inset: 0; z-index: 1;
          opacity: .04; pointer-events: none;
          background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>");
        }

        /* Nebula clouds */
        .yh-nebula { position: absolute; inset: 0; z-index: 1; pointer-events: none; overflow: hidden; }
        .yh-cloud { position: absolute; border-radius: 50%; filter: blur(60px); opacity: .35; }
        .yh-cloud.c1 { top: -10%; left: -10%; width: 500px; height: 500px; background: radial-gradient(circle, rgba(201,154,50,.5), transparent 70%); animation: yh-cloud-1 30s ease-in-out infinite; }
        .yh-cloud.c2 { top: 40%; right: -15%; width: 600px; height: 600px; background: radial-gradient(circle, rgba(11,88,150,.55), transparent 70%); animation: yh-cloud-2 40s ease-in-out infinite; }
        .yh-cloud.c3 { bottom: -20%; left: 20%; width: 450px; height: 450px; background: radial-gradient(circle, rgba(139,92,246,.4), transparent 70%); animation: yh-cloud-3 35s ease-in-out infinite; }
        @keyframes yh-cloud-1 { 0%, 100% { transform: translate(0, 0); } 50% { transform: translate(60px, 40px); } }
        @keyframes yh-cloud-2 { 0%, 100% { transform: translate(0, 0); } 50% { transform: translate(-70px, 50px); } }
        @keyframes yh-cloud-3 { 0%, 100% { transform: translate(0, 0); } 50% { transform: translate(50px, -60px); } }

        /* Tron floor */
        .yh-tron {
          position: absolute; left: 0; right: 0; bottom: 0;
          height: 40%; z-index: 1; pointer-events: none;
          perspective: 300px;
          perspective-origin: 50% 0;
          mask-image: linear-gradient(180deg, #000 0%, transparent 90%);
          -webkit-mask-image: linear-gradient(180deg, #000 0%, transparent 90%);
        }
        .yh-tron-plane {
          position: absolute; inset: -50% 0 0 0;
          background-image:
            linear-gradient(rgba(201,154,50,.35) 1px, transparent 1px),
            linear-gradient(90deg, rgba(201,154,50,.35) 1px, transparent 1px);
          background-size: 60px 60px;
          transform: rotateX(75deg);
          animation: yh-tron-scroll 4s linear infinite;
          opacity: .6;
        }
        @keyframes yh-tron-scroll {
          from { background-position: 0 0; }
          to { background-position: 0 60px; }
        }

        /* Volumetric rays */
        .yh-rays { position: absolute; inset: 0; z-index: 1; pointer-events: none; overflow: hidden; }
        .yh-ray {
          position: absolute;
          top: -20%;
          width: 2px;
          height: 140%;
          background: linear-gradient(180deg, transparent, rgba(242,212,138,.35) 30%, transparent 90%);
          filter: blur(2px);
          transform-origin: top center;
        }
        .yh-ray.r1 { left: 12%; animation: yh-ray-sway 12s ease-in-out infinite; }
        .yh-ray.r2 { left: 28%; width: 3px; opacity: .7; animation: yh-ray-sway 15s ease-in-out infinite reverse; }
        .yh-ray.r3 { left: 60%; width: 2px; opacity: .55; animation: yh-ray-sway 11s ease-in-out infinite; }
        .yh-ray.r4 { left: 82%; width: 4px; opacity: .45; animation: yh-ray-sway 17s ease-in-out infinite reverse; }
        @keyframes yh-ray-sway {
          0%, 100% { transform: rotate(-3deg); opacity: .5; }
          50% { transform: rotate(3deg); opacity: .9; }
        }

        /* Sparkles */
        .yh-sparkles { position: absolute; inset: 0; z-index: 1; pointer-events: none; overflow: hidden; }
        .yh-sparkle { position: absolute; border-radius: 50%; animation-name: yh-sparkle; animation-iteration-count: infinite; animation-timing-function: ease-in-out; opacity: 0; }
        .yh-sparkle.gold { background: #F2D48A; box-shadow: 0 0 10px 2px rgba(242,212,138,.9); }
        .yh-sparkle.ice { background: #C4DCF5; box-shadow: 0 0 10px 2px rgba(196,220,245,.8); }
        @keyframes yh-sparkle { 0%, 100% { opacity: 0; transform: scale(0.4) translateY(0); } 50% { opacity: 1; transform: scale(1) translateY(-8px); } }

        /* Data streams */
        .yh-streams { position: absolute; inset: 0; z-index: 1; pointer-events: none; overflow: hidden; mask-image: linear-gradient(180deg, transparent 0%, #000 20%, #000 80%, transparent 100%); -webkit-mask-image: linear-gradient(180deg, transparent 0%, #000 20%, #000 80%, transparent 100%); }
        .yh-stream {
          position: absolute; top: -60%; display: flex; flex-direction: column; align-items: center;
          color: rgba(210,166,58,.28);
          font-family: "SF Mono", Menlo, Consolas, monospace;
          font-size: 10px; line-height: 1.6;
          animation-name: yh-stream-fall; animation-timing-function: linear; animation-iteration-count: infinite;
          writing-mode: vertical-rl; text-orientation: upright; letter-spacing: 3px;
        }
        @keyframes yh-stream-fall {
          from { transform: translateY(-40%); opacity: 0; }
          20% { opacity: .9; } 80% { opacity: .9; }
          to { transform: translateY(120%); opacity: 0; }
        }

        /* Brand */
        .yh-brand { position: relative; z-index: 2; display: flex; align-items: center; gap: 14px; }
        .yh-logo-wrap { position: relative; width: 62px; height: 62px; flex: 0 0 62px; }
        .yh-logo-ring { position: absolute; inset: -6px; border-radius: 50%; background: conic-gradient(from 0deg, #D2A23A, #F2D48A, transparent 60%, #D2A23A); animation: yh-logo-ring 8s linear infinite; opacity: .85; filter: blur(1px); }
        .yh-logo-ring-2 { position: absolute; inset: -12px; border-radius: 50%; border: 1px solid rgba(210,166,58,.35); animation: yh-logo-ring-2 12s linear infinite; }
        .yh-logo-ring-3 { position: absolute; inset: -18px; border-radius: 50%; border: 1px dashed rgba(210,166,58,.22); animation: yh-logo-ring-2 18s linear infinite reverse; }
        @keyframes yh-logo-ring { to { transform: rotate(360deg); } }
        @keyframes yh-logo-ring-2 { 0% { transform: rotate(0deg) scale(1); opacity: .6; } 50% { transform: rotate(180deg) scale(1.08); opacity: .25; } 100% { transform: rotate(360deg) scale(1); opacity: .6; } }
        .yh-logo { position: relative; width: 62px; height: 62px; object-fit: contain; border-radius: 50%; background: #0a1a2e; box-shadow: 0 0 24px rgba(210,166,58,.4); }
        .yh-brand-text { min-width: 0; perspective: 900px; }
        .yh-org { margin: 0; font-family: Georgia, "Times New Roman", serif; font-size: clamp(17px, 1.75vw, 27px); line-height: 1.05; letter-spacing: .6px; font-weight: 700; }
        .yh-org-type { margin: 6px 0 0; color: #D2A23A; font-size: 11px; line-height: 1; letter-spacing: 1.8px; font-weight: 600; }
        .yh-main-copy { position: relative; z-index: 2; width: 100%; max-width: 540px; margin-top: -34px; }
        .yh-tagline { margin: 0; font-family: Georgia, "Times New Roman", serif; font-size: clamp(30px, 3.2vw, 39px); line-height: 1.13; font-weight: 700; letter-spacing: -.5px; }
        .yh-gold {
          background: linear-gradient(90deg, #D2A23A 0%, #F2D48A 50%, #D2A23A 100%);
          background-size: 200% auto;
          -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text; color: transparent;
          animation: yh-gold-text 4s linear infinite;
          filter: drop-shadow(0 0 12px rgba(210,166,58,.35));
        }
        @keyframes yh-gold-text { to { background-position: 200% center; } }

        /* Animated SVG underline */
        .yh-underline { display: block; width: 240px; height: 14px; margin-top: 6px; }
        .yh-underline path { stroke-dasharray: 400; stroke-dashoffset: 400; animation: yh-draw 2.4s ease-out 0.3s forwards; }
        @keyframes yh-draw { to { stroke-dashoffset: 0; } }

        .yh-description { margin: 14px 0 0; max-width: 530px; color: rgba(255,255,255,.85); font-size: 13px; line-height: 1.62; font-weight: 400; }
        .yh-bottom { position: relative; z-index: 2; width: 100%; }
        .yh-values { width: 100%; display: flex; padding-top: 17px; border-top: 1px solid rgba(255,255,255,.14); }
        .yh-value { flex: 1; min-width: 0; text-align: center; padding: 8px 13px; border-right: 1px solid rgba(255,255,255,.09); perspective: 700px; transition: background .3s ease, transform .3s ease; border-radius: 10px; }
        .yh-value:hover { background: rgba(201,154,50,.08); transform: translateY(-3px); }
        .yh-value:last-child { border-right: 0; }
        .yh-value-icon { height: 32px; display: flex; align-items: center; justify-content: center; margin-bottom: 7px; transition: transform .35s cubic-bezier(.22,.61,.36,1), filter .3s ease; }
        .yh-value:hover .yh-value-icon { transform: translateZ(24px) scale(1.15); filter: drop-shadow(0 0 14px rgba(210,166,58,.7)); }
        .yh-value-title { color: #fff; font-size: 10px; line-height: 1.2; font-weight: 700; letter-spacing: .45px; margin-bottom: 6px; animation: none; }
        .yh-value-text { color: rgba(255,255,255,.64); font-size: 8.5px; line-height: 1.5; }
        .yh-copy { margin-top: 18px; color: rgba(255,255,255,.48); font-size: 8.5px; }
        /* ================= SCI-FI LEFT PANEL ================= */
        .yh-holo-grid {
          position: absolute; inset: 0; z-index: 1; pointer-events: none;
          background-image: linear-gradient(rgba(56,232,255,.075) 1px, transparent 1px), linear-gradient(90deg, rgba(56,232,255,.075) 1px, transparent 1px);
          background-size: 44px 44px;
          -webkit-mask-image: radial-gradient(ellipse 85% 75% at 40% 45%, #000 25%, transparent 100%);
          mask-image: radial-gradient(ellipse 85% 75% at 40% 45%, #000 25%, transparent 100%);
        }
        .yh-holo-grid::after { content: ""; position: absolute; inset: 0; background: repeating-linear-gradient(180deg, rgba(255,255,255,.03) 0 1px, transparent 1px 3px); }
        .yh-holo-scan { position: absolute; left: 0; right: 0; top: 0; height: 140px; z-index: 2; pointer-events: none; background: linear-gradient(180deg, transparent, rgba(56,232,255,.05) 80%, rgba(56,232,255,.2) 99%, transparent); animation: yh-holo-scan 9s linear infinite; }
        @keyframes yh-holo-scan { 0% { transform: translateY(-160px); } 100% { transform: translateY(110vh); } }

        .yh-logo-ring-2 { border-color: rgba(56,232,255,.5); box-shadow: 0 0 12px rgba(56,232,255,.25); }
        .yh-logo-ring-3 { border-color: rgba(56,232,255,.32); }

        .yh-description { padding-left: 12px; border-left: 2px solid transparent; border-image: linear-gradient(180deg, #38e8ff, rgba(56,232,255,0)) 1; }

        .yh-hud-status {
          display: flex; align-items: center; gap: 12px; margin-bottom: 12px; white-space: nowrap; overflow: hidden;
          font-family: "SF Mono", "Fira Code", Menlo, Consolas, monospace; font-size: 9.5px; letter-spacing: 1.6px; color: rgba(143,243,255,.75);
        }
        .yh-hud-status b { color: #7dffb3; font-weight: 600; text-shadow: 0 0 8px rgba(125,255,179,.6); }
        .yh-hud-dot { flex: 0 0 auto; width: 6px; height: 6px; border-radius: 50%; background: #7dffb3; box-shadow: 0 0 8px #7dffb3; animation: yh-pulse 1.6s ease-in-out infinite; }
        .yh-hud-sep { flex: 1; min-width: 20px; height: 1px; background: linear-gradient(90deg, rgba(56,232,255,.45), rgba(56,232,255,.05)); }
        .yh-hud-status time { color: #ffd23f; text-shadow: 0 0 8px rgba(255,210,63,.5); font-variant-numeric: tabular-nums; }

        .yh-values { gap: 10px; padding-top: 0; border-top: 0; }
        .yh-value, .yh-value:last-child {
          position: relative; overflow: hidden; padding: 16px 10px 12px; border-radius: 8px;
          background: linear-gradient(160deg, rgba(10,30,52,.55), rgba(4,14,28,.72));
          border: 1px solid rgba(56,232,255,.18);
          box-shadow: inset 0 0 24px rgba(56,232,255,.05), 0 8px 24px rgba(0,0,0,.25);
          -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px);
          transition: background .3s ease, transform .3s ease, border-color .3s ease, box-shadow .3s ease;
        }
        .yh-value::before { content: ""; position: absolute; top: 0; left: 15%; right: 15%; height: 1px; background: linear-gradient(90deg, transparent, #38e8ff, transparent); box-shadow: 0 0 10px #38e8ff; opacity: .7; }
        .yh-value:hover {
          background: linear-gradient(160deg, rgba(14,44,72,.72), rgba(6,20,36,.85));
          border-color: rgba(56,232,255,.5); transform: translateY(-4px);
          box-shadow: 0 0 24px rgba(56,232,255,.22), inset 0 0 24px rgba(56,232,255,.1);
        }
        .yh-value-idx { position: absolute; top: 6px; left: 8px; font-family: "SF Mono", "Fira Code", Menlo, Consolas, monospace; font-size: 8px; letter-spacing: 1px; color: rgba(56,232,255,.6); }
        .yh-value-icon { filter: drop-shadow(0 0 6px rgba(56,232,255,.45)); }
        .yh-value-title { letter-spacing: 1.2px; }
        .yh-copy { font-family: "SF Mono", "Fira Code", Menlo, Consolas, monospace; letter-spacing: 1.2px; color: rgba(143,243,255,.45); }
        /* ---- Left panel: white type, cyan sci-fi accents (no gold) ---- */
        /* City watermark: dark on the left for text, fading to reveal the holo map on the right */
        .yh-bg { background-position: 60% center; opacity: .95; }
        .yh-overlay {
          background:
            radial-gradient(circle at 15% 20%, rgba(56, 232, 255, .08) 0%, transparent 45%),
            linear-gradient(180deg, rgba(3, 10, 20, .55) 0%, transparent 22%, transparent 62%, rgba(3, 10, 20, .8) 100%),
            linear-gradient(90deg, rgba(3, 10, 20, .9) 0%, rgba(4, 13, 25, .74) 42%, rgba(5, 16, 30, .5) 75%, rgba(5, 16, 30, .38) 100%);
        }
        .yh-aurora {
          background:
            conic-gradient(from 90deg at 30% 40%, transparent 0deg, rgba(56,232,255,.10) 60deg, transparent 120deg),
            conic-gradient(from 270deg at 70% 70%, transparent 0deg, rgba(11,88,150,.2) 60deg, transparent 120deg),
            conic-gradient(from 0deg at 50% 50%, transparent 0deg, rgba(56,232,255,.06) 90deg, transparent 180deg);
        }
        .yh-brand { gap: 20px; }
        .yh-logo-wrap { width: 66px; height: 66px; flex-basis: 66px; }
        .yh-logo {
          width: 66px; height: 66px; padding: 3px;
          background: radial-gradient(circle, #ffffff 62%, #e4f6ff 100%);
          box-shadow: 0 0 0 2px rgba(56,232,255,.6), 0 0 24px rgba(56,232,255,.45);
        }
        .yh-logo-ring { background: conic-gradient(from 0deg, #38e8ff, #c9f7ff, transparent 60%, #38e8ff); }
        .yh-org, .yh-tagline { font-family: "Segoe UI", Inter, Roboto, Helvetica, Arial, sans-serif; color: #fff; }
        .yh-org { font-size: clamp(17px, 1.7vw, 25px); font-weight: 700; letter-spacing: 2.6px; line-height: 1.1; }
        .yh-org-type { display: flex; align-items: center; gap: 8px; margin-top: 8px; color: rgba(225,246,255,.85); font-size: 10.5px; letter-spacing: 4.2px; }
        .yh-org-type::before { content: ""; width: 18px; height: 1px; background: #38e8ff; box-shadow: 0 0 8px #38e8ff; }
        .yh-tagline { font-size: clamp(32px, 3.3vw, 42px); font-weight: 700; letter-spacing: -.4px; line-height: 1.12; }
        .yh-org .yh-h3d-inner, .yh-tagline .yh-h3d-inner, .yh-value-title .yh-h3d-inner { text-shadow: 0 2px 6px rgba(0,0,0,.55), 0 0 22px rgba(56,232,255,.18); }
        .yh-tagline .yh-h3d-inner .yh-gold {
          background: linear-gradient(90deg, #ffffff 0%, #c9f7ff 35%, #ffffff 55%, #c9f7ff 80%, #ffffff 100%);
          background-size: 200% auto; -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent;
          text-shadow: none; filter: drop-shadow(0 2px 5px rgba(0,0,0,.5)) drop-shadow(0 0 14px rgba(56,232,255,.35));
        }
        .yh-description { color: rgba(255,255,255,.92); text-shadow: 0 1px 3px rgba(0,0,0,.85), 0 0 12px rgba(2,8,18,.9); }
        .yh-hud-status, .yh-copy { text-shadow: 0 1px 3px rgba(0,0,0,.85); }
        .yh-tk-cls { color: #ffffff; font-weight: 600; text-shadow: 0 0 10px rgba(56,232,255,.7); }
        .yh-code-dot.yellow { color: #7dffb3; }
        .yh-code-status-right { color: #e8faff; text-shadow: 0 0 8px rgba(56,232,255,.6); }
        .yh-hud-status { color: rgba(225,246,255,.8); }
        .yh-hud-status time { color: #ffffff; text-shadow: 0 0 8px rgba(56,232,255,.6); }
        .yh-value-icon { color: #8ff3ff; }
        .yh-value:hover .yh-value-icon { filter: drop-shadow(0 0 14px rgba(56,232,255,.85)); }
        .yh-value-text { color: rgba(230,245,255,.8); font-size: 9px; }
        .yh-copy { color: rgba(255,255,255,.55); }
        /* Sci-fi display face for the tagline */
        .yh-tagline { font-family: "Orbitron", "Segoe UI", sans-serif; font-weight: 700; font-size: clamp(22px, 2.3vw, 31px); line-height: 1.3; letter-spacing: .8px; }

        /* ================= RIGHT SIDE ================= */
        .yh-right { position: relative; width: 42.9%; min-height: 100vh; background: #fff; display: flex; align-items: center; justify-content: center; padding: 38px 25px; overflow: hidden; }
        .yh-right::before {
          content: ""; position: absolute; inset: 0;
          background: radial-gradient(circle at 80% 10%, rgba(201,154,50,.09) 0%, transparent 45%), radial-gradient(circle at 20% 90%, rgba(11,88,150,.07) 0%, transparent 45%);
          pointer-events: none;
        }
        .yh-hex-grid { position: absolute; inset: 0; background-image: linear-gradient(rgba(201,154,50,.05) 1px, transparent 1px), linear-gradient(90deg, rgba(201,154,50,.05) 1px, transparent 1px); background-size: 44px 44px; mask-image: radial-gradient(circle at 50% 40%, #000 0%, transparent 70%); -webkit-mask-image: radial-gradient(circle at 50% 40%, #000 0%, transparent 70%); pointer-events: none; opacity: .7; }
        .yh-rings { position: absolute; top: 50%; left: 50%; width: 600px; height: 600px; transform: translate(-50%, -50%); pointer-events: none; z-index: 0; }
        .yh-ring { position: absolute; inset: 0; border-radius: 50%; border: 1px solid rgba(201,154,50,.09); animation: yh-ring-pulse 8s ease-in-out infinite; }
        .yh-ring:nth-child(2) { animation-delay: -2s; }
        .yh-ring:nth-child(3) { animation-delay: -4s; }
        .yh-ring:nth-child(4) { animation-delay: -6s; }
        @keyframes yh-ring-pulse { 0%, 100% { transform: scale(.85); opacity: 0; } 50% { transform: scale(1); opacity: 1; } }

        .yh-card {
          position: relative; width: 100%; max-width: 448px; min-height: 762px;
          padding: 31px 36px 27px;
          border: 1px solid rgba(15, 43, 72, .08);
          border-radius: 18px; background: #fff;
          box-shadow: 0 5px 22px rgba(0,0,0,.08), 0 30px 70px -30px rgba(15,43,72,.22), 0 0 0 1px rgba(255,255,255,.6) inset;
          transform-style: preserve-3d;
          transition: transform .35s cubic-bezier(.22,.61,.36,1), box-shadow .35s ease;
          will-change: transform; overflow: hidden; z-index: 1;
        }
        .yh-card.shaking { animation: yh-shake .5s cubic-bezier(.36,.07,.19,.97) both; }
        @keyframes yh-shake {
          10%, 90% { transform: translateX(-2px); }
          20%, 80% { transform: translateX(3px); }
          30%, 50%, 70% { transform: translateX(-5px); }
          40%, 60% { transform: translateX(5px); }
        }
        .yh-card::before {
          content: ""; position: absolute; inset: 0; border-radius: 18px; padding: 1.5px;
          background: conic-gradient(from var(--angle, 0deg), rgba(201,154,50,.65), rgba(201,154,50,.05) 30%, rgba(201,154,50,.05) 70%, rgba(201,154,50,.65));
          -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
          -webkit-mask-composite: xor; mask-composite: exclude;
          pointer-events: none; opacity: 0; transition: opacity .35s ease;
          animation: yh-border-rotate 6s linear infinite;
        }
        @property --angle { syntax: '<angle>'; initial-value: 0deg; inherits: false; }
        @keyframes yh-border-rotate { to { --angle: 360deg; } }
        .yh-card:hover::before { opacity: 1; }
        .yh-card:hover { box-shadow: 0 18px 46px rgba(8,43,77,.14), 0 40px 90px -40px rgba(201,154,50,.32), 0 0 0 1px rgba(255,255,255,.7) inset; }

        .yh-card-glow { position: absolute; inset: 0; border-radius: 18px; background: radial-gradient(380px circle at var(--mx, 50%) var(--my, 50%), rgba(201,154,50,.13), transparent 45%); opacity: 0; transition: opacity .3s ease; pointer-events: none; z-index: 0; }


        .yh-header { margin-top: 38px; margin-bottom: 27px; text-align: center; perspective: 900px; position: relative; z-index: 1; }
        .yh-avatar {
          position: relative; width: 104px; height: 104px; margin: 0 auto 22px;
          border-radius: 50%; display: flex; align-items: center; justify-content: center;
          animation: yh-avatar-float 6.5s ease-in-out infinite;
          cursor: grab; touch-action: pan-y; user-select: none; -webkit-user-select: none; outline: none;
        }
        .yh-avatar:active { cursor: grabbing; }
        .yh-avatar:focus-visible { outline: 2px solid rgba(210,162,58,.6); outline-offset: 6px; }
        /* 3D coin */
        .yh-avatar-stage { position: absolute; inset: 0; perspective: 420px; border-radius: 50%; }
        .yh-avatar-spin { position: absolute; inset: 0; transform-style: preserve-3d; will-change: transform; }
        .yh-coin-edge {
          position: absolute; inset: 1.5px; border-radius: 50%;
          background: radial-gradient(circle closest-side, #9c6c1a 0 72%, #e0b456 86%, #f8e0a0 93%, #8a5f15 100%);
        }
        .yh-coin-edge.alt { background: radial-gradient(circle closest-side, #7d5412 0 72%, #b98a33 86%, #d9b768 93%, #6a470d 100%); }
        .yh-coin-face {
          position: absolute; inset: 0; border-radius: 50%; overflow: hidden;
          backface-visibility: hidden; -webkit-backface-visibility: hidden;
          transform: translateZ(var(--z));
          background: radial-gradient(circle closest-side, #FFFDF7 0 55%, #F6EAD0 96%, transparent 98%);
        }
        .yh-coin-face.back { transform: rotateY(180deg) translateZ(var(--z)); }
        .yh-coin-face img { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; pointer-events: none; -webkit-user-drag: none; }
        .yh-coin-gold { opacity: var(--co, 0); }
        .yh-coin-shade { position: absolute; inset: 0; border-radius: 50%; pointer-events: none; background: rgba(8, 18, 36, var(--dk, 0)); }
        .yh-avatar-shine {
          position: absolute; inset: 0; border-radius: 50%; pointer-events: none;
          background: linear-gradient(105deg, transparent 36%, rgba(255,255,255,.85) 50%, transparent 64%);
          background-size: 260% 100%; background-position: var(--sx, 50%) 0; opacity: var(--so, 0);
          mix-blend-mode: soft-light;
        }
        .yh-coin-ground {
          position: absolute; left: 50%; bottom: -18px; width: 88px; height: 14px; margin-left: -44px; border-radius: 50%;
          background: radial-gradient(ellipse at center, rgba(16,43,73,.34), rgba(16,43,73,0) 70%);
          transform: scaleX(var(--shx, 1)); filter: blur(1.5px); pointer-events: none;
        }
        @keyframes yh-avatar-float { 0%, 100% { transform: translateY(0) rotateY(0deg); } 50% { transform: translateY(-5px) rotateY(0deg); } }
        .yh-welcome { margin: 0; color: #102B49; font-family: Georgia, "Times New Roman", serif; font-size: 28px; line-height: 1.2; font-weight: 700; letter-spacing: -.3px; }
        .yh-subtitle { margin: 8px 0 0; color: #777; font-size: 12.5px; line-height: 1.5; }

        .yh-form { display: flex; flex-direction: column; gap: 18px; position: relative; z-index: 1; }
        .yh-group { display: flex; flex-direction: column; gap: 7px; }
        .yh-label { color: #333; font-size: 12px; line-height: 1.2; font-weight: 700; letter-spacing: .2px; display: flex; align-items: center; gap: 8px; }
        .yh-label-dots { display: inline-flex; gap: 3px; margin-left: auto; }
        .yh-label-dot { width: 5px; height: 5px; border-radius: 50%; background: #E5E7EB; transition: all .3s ease; }
        .yh-label-dot.on { background: #D2A23A; box-shadow: 0 0 6px rgba(210,166,58,.7); }

        .yh-input-wrap { position: relative; width: 100%; height: 47px; border-radius: 11px; transition: box-shadow .3s ease; }
        .yh-input-wrap.focused { box-shadow: 0 0 0 4px rgba(201,154,50,.13), 0 0 22px rgba(201,154,50,.18); }
        .yh-input-icon { position: absolute; z-index: 2; left: 13px; top: 50%; transform: translateY(-50%); color: #858585; display: flex; transition: color .25s ease, transform .25s ease; }
        .yh-input-wrap.focused .yh-input-icon { color: #C3942C; transform: translateY(-50%) scale(1.08); }
        .yh-input { width: 100%; height: 47px; padding: 0 42px 0 40px; border: 1px solid #dedede; border-radius: 11px; outline: none; background: #fff; color: #333; font-size: 12.5px; transition: border-color .25s ease, background .25s ease, box-shadow .25s ease; }
        .yh-input::placeholder { color: #969696; }
        .yh-input:hover { border-color: #c4c4c4; }
        .yh-input:focus { border-color: #D2A23A; background: #FFFDF7; box-shadow: inset 0 0 0 1px rgba(210,166,58,.25); }
        .yh-eye { position: absolute; right: 11px; top: 50%; width: 27px; height: 27px; transform: translateY(-50%); padding: 0; border: 0; background: transparent; color: #858585; cursor: pointer; display: flex; align-items: center; justify-content: center; border-radius: 7px; transition: color .2s ease, background .2s ease, transform .2s ease; }
        .yh-eye:hover { color: #C3942C; background: #FCF5E7; transform: translateY(-50%) scale(1.08); }

        .yh-caps {
          display: flex; align-items: center; gap: 6px;
          padding: 6px 10px;
          background: #FEF3C7; border: 1px solid #FDE68A; border-radius: 8px;
          color: #92400E; font-size: 11px; font-weight: 600;
          animation: yh-error-in .25s ease both;
        }
        .yh-caps-dot { width: 6px; height: 6px; border-radius: 50%; background: #F59E0B; box-shadow: 0 0 6px rgba(245,158,11,.7); }

        .yh-strength { display: flex; align-items: center; gap: 8px; margin-top: -4px; }
        .yh-strength-bars { display: flex; gap: 4px; flex: 1; }
        .yh-strength-bar { flex: 1; height: 4px; border-radius: 2px; background: #E5E7EB; transition: background .3s ease, box-shadow .3s ease; }
        .yh-strength-bar.on { box-shadow: 0 0 8px currentColor; }
        .yh-strength-label { font-size: 10.5px; font-weight: 700; letter-spacing: .3px; }

        .yh-options { display: flex; justify-content: space-between; align-items: center; margin-top: -2px; font-size: 11px; }
        .yh-remember { display: flex; align-items: center; gap: 7px; color: #555; cursor: pointer; user-select: none; }
        .yh-checkbox { width: 14px; height: 14px; margin: 0; accent-color: #102B49; cursor: pointer; }
        .yh-forgot { padding: 0; border: 0; background: transparent; color: #C4942C; font-size: 11px; font-weight: 600; cursor: pointer; transition: color .2s ease; position: relative; }
        .yh-forgot:hover { color: #8A6A1E; }
        .yh-forgot::after { content: ""; position: absolute; left: 0; right: 0; bottom: -2px; height: 1px; background: currentColor; transform: scaleX(0); transform-origin: right; transition: transform .25s ease; }
        .yh-forgot:hover::after { transform: scaleX(1); transform-origin: left; }

        .yh-error { display: flex; align-items: flex-start; gap: 8px; padding: 10px 12px; border: 1px solid #f3b4b4; border-radius: 10px; background: #fff5f5; color: #c53030; font-size: 11.5px; line-height: 1.45; animation: yh-error-in .3s ease both; box-shadow: 0 0 0 4px rgba(197,48,48,.06); }
        @keyframes yh-error-in { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: translateY(0); } }
        .yh-error-dot { width: 6px; height: 6px; border-radius: 50%; background: #e53e3e; margin-top: 5px; flex: 0 0 6px; box-shadow: 0 0 10px rgba(229,62,62,.8); animation: yh-pulse 1.2s ease-in-out infinite; }

        .yh-signin {
          position: relative; width: 100%; height: 48px; margin-top: 1px;
          border: 0; border-radius: 11px;
          background: linear-gradient(135deg, #0F2B48 0%, #092A43 60%, #061d34 100%);
          color: #fff;
          display: flex; align-items: center; justify-content: center;
          font-size: 15px; font-weight: 600;
          cursor: pointer; overflow: hidden;
          transition: transform .35s cubic-bezier(.22,.61,.36,1), box-shadow .3s ease, background .5s ease;
          box-shadow: 0 10px 24px rgba(8,43,77,.32), 0 0 0 1px rgba(255,255,255,.04) inset, inset 0 1px 0 rgba(255,255,255,.08);
          transform: translate3d(var(--mtx, 0), var(--mty, 0), 0);
        }
        .yh-signin.success {
          background: linear-gradient(135deg, #059669, #16A34A, #22C55E);
          box-shadow: 0 14px 32px rgba(22,163,74,.42), 0 0 30px rgba(34,197,94,.4);
        }
        .yh-signin::before {
          content: ""; position: absolute; top: 0; left: -120%; width: 60%; height: 100%;
          background: linear-gradient(115deg, transparent 0%, rgba(210,166,58,.4) 40%, rgba(242,212,138,.65) 50%, rgba(210,166,58,.4) 60%, transparent 100%);
          transform: skewX(-20deg); pointer-events: none;
        }
        .yh-signin::after {
          content: ""; position: absolute; inset: -2px; border-radius: 11px;
          background: conic-gradient(from 0deg, rgba(201,154,50,.6), transparent 40%, transparent 60%, rgba(201,154,50,.6));
          -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
          -webkit-mask-composite: xor; mask-composite: exclude; padding: 2px;
          opacity: 0; transition: opacity .3s ease;
          animation: yh-signin-ring 4s linear infinite; pointer-events: none;
        }
        @keyframes yh-signin-ring { to { transform: rotate(360deg); } }
        .yh-signin:hover:not(:disabled) { box-shadow: 0 18px 40px rgba(8,43,77,.42), 0 0 30px rgba(210,166,58,.3), inset 0 1px 0 rgba(255,255,255,.12); }
        .yh-signin:hover:not(:disabled)::before { animation: yh-shine 1.1s ease forwards; }
        .yh-signin:hover:not(:disabled)::after { opacity: 1; }
        @keyframes yh-shine { from { left: -120%; } to { left: 130%; } }
        .yh-signin:active:not(:disabled) { transform: translate3d(var(--mtx, 0), var(--mty, 0), 0) scale(.98); }
        .yh-signin:disabled { opacity: .72; cursor: not-allowed; }
        .yh-arrow { margin-left: 10px; font-size: 21px; font-weight: 300; line-height: 1; transition: transform .3s ease; }
        .yh-signin:hover:not(:disabled) .yh-arrow { transform: translateX(6px); }

        .yh-ripple { position: absolute; border-radius: 50%; background: radial-gradient(circle, rgba(255,255,255,.55), transparent 70%); pointer-events: none; transform: translate(-50%, -50%) scale(0); animation: yh-ripple-out .7s ease-out forwards; }
        @keyframes yh-ripple-out { to { transform: translate(-50%, -50%) scale(12); opacity: 0; } }

        /* the tick sits just left of "Welcome" without taking space, so the word stays centred */
        .yh-checkmark { position: relative; display: inline-flex; align-items: center; }
        .yh-checkmark svg { position: absolute; right: 100%; top: 50%; margin-right: 10px; width: 22px; height: 22px; transform: translateY(-50%); }
        .yh-checkmark path { stroke-dasharray: 40; stroke-dashoffset: 40; animation: yh-check-draw .4s ease-out forwards; }
        @keyframes yh-check-draw { to { stroke-dashoffset: 0; } }

        .yh-divider { height: 14px; display: flex; align-items: center; gap: 11px; margin: 0; color: #888; font-size: 10px; }
        .yh-divider-line { flex: 1; height: 1px; background: linear-gradient(90deg, transparent, #e5e5e5 50%, transparent); }
        .yh-divider-text { padding: 3px 9px; border-radius: 999px; border: 1px solid #eee; background: #fafafa; font-weight: 700; letter-spacing: 1px; transition: all .25s ease; }
        .yh-divider:hover .yh-divider-text { border-color: #D2A23A; color: #C4942C; background: #FCF5E7; box-shadow: 0 0 14px rgba(201,154,50,.35); transform: scale(1.05); }

        .yh-security { width: 100%; min-height: 65px; padding: 11px 12px; margin-top: 1px; display: flex; align-items: center; gap: 11px; border: 1px solid #F0E1BF; border-radius: 12px; background: linear-gradient(135deg, #FCF5E7, #FFFDF7); position: relative; overflow: hidden; transition: box-shadow .3s ease, transform .3s ease; }
        .yh-security::before { content: ""; position: absolute; inset: 0; background: linear-gradient(115deg, transparent 0%, rgba(255,255,255,.7) 50%, transparent 100%); transform: translateX(-100%); transition: transform 1s ease; pointer-events: none; }
        .yh-security:hover { box-shadow: 0 8px 22px rgba(201,154,50,.22); transform: translateY(-2px); }
        .yh-security:hover::before { transform: translateX(100%); }
        .yh-shield { width: 29px; min-width: 29px; height: 29px; display: flex; align-items: center; justify-content: center; animation: yh-shield-pulse 3s ease-in-out infinite; filter: drop-shadow(0 0 8px rgba(201,154,50,.4)); }
        @keyframes yh-shield-pulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.1); } }
        .yh-security-text { margin: 0; color: #666; font-size: 10px; line-height: 1.45; }

        /* ================= RESPONSIVE ================= */
        @media (max-width: 900px) {
          .yh-page { min-height: 100vh; overflow-y: auto; flex-direction: column; }
          .yh-left, .yh-right { width: 100%; }
          .yh-left { min-height: 520px; }
          .yh-right { min-height: auto; padding: 30px 20px; }
          .yh-aurora { opacity: .6; }
          .yh-streams { opacity: .5; }
          .yh-tron { display: none; }
          /* phones/tablets: sign-in form first, the brand panel below it */
          .yh-right { order: -1; }
          .yh-left { min-height: auto; gap: 24px; }
          .yh-main-copy { margin-top: 0; }
        }
        @media (max-width: 520px) {
          .yh-left { min-height: 470px; padding: 25px 20px; }
          .yh-card { min-height: auto; padding: 25px 21px; }
          .yh-tagline { font-size: 28px; }
          .yh-value { padding: 6px 5px; }
          .yh-value-text { font-size: 7px; }
          .yh-value-title { font-size: 8px; }
          .yh-code-wrap { max-width: 100%; }
          .yh-code-window { font-size: 10px; }
          /* small phones: keep the brand panel short */
          .yh-code-wrap { display: none; }
          .yh-org { font-size: 17px; letter-spacing: 1.4px; }
          .yh-org-type { letter-spacing: 2.6px; }
          .yh-logo-wrap { width: 54px; height: 54px; flex-basis: 54px; }
          .yh-right { padding: 22px 14px; }
        }
        @media (max-height: 720px) and (min-width: 901px) { .yh-code-wrap { display: none; } }

        /* Reduce cursor: none on touch devices */
        @media (hover: none) {
          body { cursor: auto; }
          button, a, input { cursor: auto; }
          .yh-spotlight { display: none; }
        }

        /* ================= REDUCED MOTION ================= */
        @media (prefers-reduced-motion: reduce) {
          .yh-holo-scan { display: none; }
          .yh-hud-dot { animation: none !important; }
          .yh-hud-beam { display: none; }
          .yh-h3d, .yh-avatar, .yh-code-3d, .yh-code-status-dot, .yh-code-window,
          .yh-bg, .yh-aurora, .yh-logo-ring, .yh-logo-ring-2, .yh-logo-ring-3,
          .yh-gold-line, .yh-gold-line::after,
          .yh-shield, .yh-error-dot, .yh-sparkle, .yh-stream, .yh-ring,
          .yh-card::before, .yh-signin::after,
          .yh-gold, .yh-cloud, .yh-tron-plane, .yh-ray, .yh-underline path,
          .yh-checkmark path, .yh-ripple, .yh-card.shaking { animation: none !important; }
          /* reduced motion: show the tick fully drawn instead of leaving it invisible */
          .yh-checkmark path { stroke-dashoffset: 0; }
          .yh-h3d-inner { transform: none !important; }
          .yh-card { transition: none; }
          .yh-signin::before { display: none; }
          .yh-card-glow { display: none; }
          .yh-spotlight { display: none; }
        }
      `}</style>

      {/* Cursor spotlight */}
      <div className="yh-spotlight" ref={spotlightRef} aria-hidden="true" />

      <main className="yh-page">
        {/* ================= LEFT SIDE ================= */}
        <section className="yh-left">
          <div className="yh-bg" />
          <div className="yh-overlay" />
          <div className="yh-aurora" aria-hidden="true" />
          <NebulaClouds />
          <WireGlobe />
          <ParticleField />
          <ShootingStars />
          <SparkleField />
          <DataStreams />
          <LightRays />
          <TronFloor />
          <div className="yh-noise" aria-hidden="true" />
          <div className="yh-holo-grid" aria-hidden="true" />
          <div className="yh-holo-scan" aria-hidden="true" />

          <div className="yh-brand">
            <div className="yh-logo-wrap">
              <div className="yh-logo-ring" aria-hidden="true" />
              <div className="yh-logo-ring-2" aria-hidden="true" />
              <div className="yh-logo-ring-3" aria-hidden="true" />
              <img className="yh-logo" src={LOGO_URL} alt="Yang Khor Logo" />
            </div>
            <div className="yh-brand-text">
              <Header3D as="h1" className="yh-org" tilt={7} float={3}>
                YANG KHOR PRIVATE LIMITED
              </Header3D>
              <p className="yh-org-type">HUMAN RESOURCE OFFICE</p>
            </div>
          </div>

          <div className="yh-main-copy">
            <Header3D as="h2" className="yh-tagline" tilt={7} float={5}>
              Empowering People.<br />
              <span className="yh-gold">Strengthening Service.</span>
            </Header3D>
            {/* Hand-drawn animated underline */}
            <svg className="yh-underline" viewBox="0 0 240 14" fill="none" aria-hidden="true">
              <path d="M2 8 C 40 2, 90 12, 140 6 S 220 2, 238 8" stroke="url(#ugrad)" strokeWidth="2.5" strokeLinecap="round" />
              <defs>
                <linearGradient id="ugrad" x1="0" y1="0" x2="240" y2="0" gradientUnits="userSpaceOnUse">
                  <stop offset="0" stopColor="#38E8FF" />
                  <stop offset="0.5" stopColor="#FFFFFF" />
                  <stop offset="1" stopColor="#38E8FF" />
                </linearGradient>
              </defs>
            </svg>
            <p className="yh-description">
              Yang Khor HRO System streamlines HR processes, empowers our people and supports a high-performing public service.
            </p>
            <CodeTyper3D />
          </div>

          <div className="yh-bottom">
            <HudStatus />
            <div className="yh-values">
              <Value delay={0}    icon={<PeopleIcon />}     index={1} title="PEOPLE FIRST" text="Our people are at the heart of everything we do." />
              <Value delay={0.35} icon={<IntegrityIcon />}  index={2} title="INTEGRITY"    text="We act with honesty, transparency and accountability." />
              <Value delay={0.7}  icon={<ExcellenceIcon />} index={3} title="EXCELLENCE"   text="We strive for excellence and continuous improvement." />
              <Value delay={1.05} icon={<ServiceIcon />}    index={4} title="SERVICE"      text="We are committed to delivering quality service." />
            </div>
            <div className="yh-copy">© 2025 Yang Khor HRO. All rights reserved.</div>
          </div>
        </section>

        {/* ================= RIGHT SIDE ================= */}
        <section className="yh-right">
          <div className="yh-hex-grid" aria-hidden="true" />
          <div className="yh-rings" aria-hidden="true">
            <div className="yh-ring" /><div className="yh-ring" />
            <div className="yh-ring" /><div className="yh-ring" />
          </div>

          <div className={`yh-card ${shaking ? "shaking" : ""}`} ref={cardRef}>
            <div className="yh-card-glow" ref={glowRef} aria-hidden="true" />

            <div className="yh-header">
              <AvatarFlip />
              <Header3D as="h2" className="yh-welcome" tilt={9} float={4}>
                Welcome Back
              </Header3D>
              <p className="yh-subtitle">Sign in to access your Yang Khor HRO account</p>
            </div>

            <form className="yh-form" onSubmit={handleLogin}>
              <div className="yh-group">
                <label className="yh-label">
                  Username or CID
                  <span className="yh-label-dots">
                    {[1,2,3,4,5,6].map((n) => (
                      <span key={n} className={`yh-label-dot ${typed.username >= n ? "on" : ""}`} />
                    ))}
                  </span>
                </label>
                <div className={`yh-input-wrap ${focusedField === "username" ? "focused" : ""}`}>
                  <span className="yh-input-icon"><UserIcon size={19} /></span>
                  <input
                    ref={usernameRef}
                    className="yh-input"
                    type="text"
                    value={username}
                    onChange={(e) => handleUsernameChange(e.target.value)}
                    onFocus={() => setFocusedField("username")}
                    onBlur={() => setFocusedField(null)}
                    onKeyDown={handleKeyEvent}
                    onKeyUp={handleKeyEvent}
                    placeholder="Enter username or CID"
                    autoComplete="username"
                    required
                  />
                </div>
              </div>

              <div className="yh-group">
                <label className="yh-label">
                  Password
                  <span className="yh-label-dots">
                    {[1,2,3,4,5,6].map((n) => (
                      <span key={n} className={`yh-label-dot ${typed.password >= n ? "on" : ""}`} />
                    ))}
                  </span>
                </label>
                <div className={`yh-input-wrap ${focusedField === "password" ? "focused" : ""}`}>
                  <span className="yh-input-icon"><LockIcon size={18} /></span>
                  <input
                    ref={passwordRef}
                    className="yh-input"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => handlePasswordChange(e.target.value)}
                    onFocus={() => setFocusedField("password")}
                    onBlur={() => setFocusedField(null)}
                    onKeyDown={handleKeyEvent}
                    onKeyUp={handleKeyEvent}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    required
                  />
                  <button
                    className="yh-eye"
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    <EyeIcon open={showPassword} />
                  </button>
                </div>

                {capsLockOn && (
                  <div className="yh-caps">
                    <span className="yh-caps-dot" />
                    Caps Lock is ON
                  </div>
                )}

              </div>

              <div className="yh-options">
                <label className="yh-remember">
                  <input className="yh-checkbox" type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} />
                  <span>Remember me</span>
                </label>
                <button className="yh-forgot" type="button" onClick={() => navigate("/forgot-password")}>
                  Forgot password?
                </button>
              </div>

              {error && (
                <div className="yh-error">
                  <span className="yh-error-dot" />
                  <span>{error}</span>
                </div>
              )}

              <button
                ref={submitBtnRef}
                className={`yh-signin ${success ? "success" : ""}`}
                type="submit"
                disabled={loading || success}
              >
                {success ? (
                  <span className="yh-checkmark">
                    <svg viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M4 12 L9 17 L20 6" />
                    </svg>
                    Welcome
                  </span>
                ) : loading ? "Signing In..." : (<><span>Sign In</span><span className="yh-arrow">→</span></>)}
                {ripples.map((r) => (
                  <span key={r.id} className="yh-ripple" style={{ left: r.x, top: r.y, width: 20, height: 20 }} />
                ))}
              </button>

              <div className="yh-divider">
                <div className="yh-divider-line" />
                <span className="yh-divider-text">OR</span>
                <div className="yh-divider-line" />
              </div>

              <div className="yh-security">
                <div className="yh-shield"><ShieldIcon /></div>
                <p className="yh-security-text">
                  This is a secure system.<br />
                  Unauthorized access is prohibited and may be subject to legal action.
                </p>
              </div>
            </form>
          </div>
        </section>
      </main>
    </>
  );
}