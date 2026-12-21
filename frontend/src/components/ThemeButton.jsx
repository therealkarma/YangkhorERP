
import React, { forwardRef, useLayoutEffect } from 'react';

const ICON_SIZE = { xs: 13, sm: 14, md: 16, lg: 18 };

const renderIcon = (icon, size) => {
  if (!icon) return null;
  if (React.isValidElement(icon)) return icon;
  const IconComp = icon; // lucide components are functions or forwardRef objects
  return <IconComp size={size} strokeWidth={2.2} aria-hidden="true" />;
};

const ThemeButton = forwardRef(function ThemeButton({
  text, children, icon, iconRight, variant = 'primary', look = 'solid', size = 'md', loading = false, loadingText,
  fullWidth = false, pill = false, uppercase = false, pulse = true, pulseColor,
  type = 'button', disabled, className = '', style, ...rest
}, ref) {
  useLayoutEffect(injectStyles, []);
  const iconSize = ICON_SIZE[size] || ICON_SIZE.md;
  let label = children ?? text;
  if (loading && loadingText) label = loadingText;
  const hasLabel = label !== undefined && label !== null && label !== false && label !== '';
  const classes = [
    'ykb', `ykb-${variant}`, `ykb-${size}`, look === 'pulse' && 'ykb-look-pulse',
    !hasLabel && 'ykb-icon-only', fullWidth && 'ykb-block', pill && 'ykb-pill', uppercase && 'ykb-upper',
    !pulse && 'ykb-no-pulse', loading && 'is-loading', className,
  ].filter(Boolean).join(' ');

  const content = (
    <>
      {loading
        ? <span className="ykb-spinner" style={{ width: iconSize, height: iconSize }} aria-hidden="true" />
        : renderIcon(icon, iconSize)}
      {hasLabel && <span className="ykb-label">{label}</span>}
      {!loading && renderIcon(iconRight, iconSize)}
    </>
  );
  const finalStyle = pulseColor ? { '--ykb-pulse': pulseColor, ...style } : style;

  // With href it is a link that looks like the button; a disabled link drops its href.
  if (rest.href !== undefined) {
    const { href, ...linkRest } = rest;
    const off = disabled || loading;
    return (
      <a
        ref={ref}
        className={`${classes}${off ? ' is-disabled' : ''}`}
        href={off ? undefined : href}
        aria-disabled={off || undefined}
        aria-busy={loading || undefined}
        style={finalStyle}
        {...linkRest}
      >
        {content}
      </a>
    );
  }

  return (
    <button
      ref={ref}
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      style={finalStyle}
      {...rest}
    >
      {content}
    </button>
  );
});

// One shared stylesheet in <head>, added the first time a ThemeButton renders.
const injectStyles = () => {
  if (typeof document === 'undefined') return;
  let el = document.getElementById('ykb-styles');
  if (!el) { el = document.createElement('style'); el.id = 'ykb-styles'; document.head.appendChild(el); }
  if (el.textContent !== CSS) el.textContent = CSS;
};

// `:not(#\9)` adds id-level weight so a page's old button class can't repaint the button,
// while its layout rules (width, margin, flex, which are not set here) still apply.
const B = '.ykb:not(#\\9)';
const CSS = `
${B} {
  --ykb-bg: linear-gradient(100deg, #2d358b, #2f5ea8 55%, #2a9acb);
  --ykb-fg: #fff; --ykb-border: transparent; --ykb-shadow: 0 8px 18px rgba(45, 53, 139, .24);
  --ykb-shadow-hover: 0 12px 24px rgba(45, 53, 139, .32); --ykb-hover-bg: var(--ykb-bg); --ykb-hover-fg: var(--ykb-fg);
  --ykb-pulse: rgba(42, 154, 203, .55);
  position: relative; display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  height: 42px; min-height: 0; padding: 0 18px; margin: 0; box-sizing: border-box;
  border: 1.5px solid var(--ykb-border); border-radius: 10px; background: var(--ykb-bg); color: var(--ykb-fg);
  font-family: inherit; font-size: 13px; font-weight: 700; line-height: 1; letter-spacing: .2px; text-transform: none;
  text-decoration: none; white-space: nowrap; cursor: pointer; user-select: none; vertical-align: middle;
  box-shadow: var(--ykb-shadow); outline: 0; opacity: 1; overflow: visible;
  transition: transform .18s ease, box-shadow .18s ease, background .18s ease, color .18s ease, border-color .18s ease, filter .18s ease;
  -webkit-tap-highlight-color: transparent;
}
${B}::before, ${B}::after { content: none; display: none; }
${B} > svg { flex: none; }
${B} .ykb-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; }

/* the pulse (from the requested .pulse style): one ring that fades out */
${B}:not(:disabled, .is-disabled):hover, ${B}:not(:disabled, .is-disabled):focus-visible {
  background: var(--ykb-hover-bg); color: var(--ykb-hover-fg); transform: translateY(-1px);
  box-shadow: 0 0 0 1em transparent, var(--ykb-shadow-hover);
  animation: ykb-pulse 1s;
}
${B}:not(:disabled, .is-disabled):active { transform: translateY(0) scale(.98); }
${B}:focus-visible { outline: 2px solid #2a9acb; outline-offset: 2px; }
${B}.ykb-no-pulse:hover, ${B}.ykb-no-pulse:focus-visible { animation: none; box-shadow: var(--ykb-shadow-hover); }
@keyframes ykb-pulse { 0% { box-shadow: 0 0 0 0 var(--ykb-pulse), var(--ykb-shadow-hover); } }

${B}:disabled, ${B}.is-disabled { pointer-events: none; cursor: not-allowed; opacity: .6; transform: none; box-shadow: none; animation: none; }
${B}.is-loading { cursor: progress; opacity: .85; }

/* sizes */
${B}.ykb-xs { height: 30px; padding: 0 10px; gap: 5px; font-size: 11.5px; border-radius: 8px; }
${B}.ykb-sm { height: 36px; padding: 0 13px; gap: 6px; font-size: 12.5px; border-radius: 9px; }
${B}.ykb-lg { height: 48px; padding: 0 24px; gap: 9px; font-size: 14px; border-radius: 12px; }
${B}.ykb-icon-only { padding: 0; aspect-ratio: 1 / 1; }
${B}.ykb-icon-only.ykb-xs { width: 30px; } ${B}.ykb-icon-only.ykb-sm { width: 36px; }
${B}.ykb-icon-only.ykb-md { width: 42px; } ${B}.ykb-icon-only.ykb-lg { width: 48px; }
${B}.ykb-block { display: flex; width: 100%; }
${B}.ykb-pill { border-radius: 999px; }
${B}.ykb-upper { text-transform: uppercase; letter-spacing: .6px; }

/* variants */
${B}.ykb-navy    { --ykb-bg: linear-gradient(100deg, #0F2B48, #1d4370); --ykb-shadow: 0 8px 18px rgba(15, 43, 72, .25);
  --ykb-shadow-hover: 0 12px 24px rgba(15, 43, 72, .32); --ykb-pulse: rgba(15, 43, 72, .45); }
${B}.ykb-gold    { --ykb-bg: linear-gradient(100deg, #C99A32, #e0b04a); --ykb-shadow: 0 8px 18px rgba(201, 154, 50, .28);
  --ykb-shadow-hover: 0 12px 24px rgba(201, 154, 50, .36); --ykb-pulse: rgba(201, 154, 50, .55); }
${B}.ykb-success { --ykb-bg: linear-gradient(100deg, #15803d, #22a559); --ykb-shadow: 0 8px 18px rgba(21, 128, 61, .24);
  --ykb-shadow-hover: 0 12px 24px rgba(21, 128, 61, .32); --ykb-pulse: rgba(22, 163, 74, .5); }
${B}.ykb-danger  { --ykb-bg: linear-gradient(100deg, #b91c1c, #e11d48); --ykb-shadow: 0 8px 18px rgba(185, 28, 28, .24);
  --ykb-shadow-hover: 0 12px 24px rgba(185, 28, 28, .32); --ykb-pulse: rgba(225, 29, 72, .45); }
${B}.ykb-purple  { --ykb-bg: linear-gradient(100deg, #5b3fd1, #7c3aed); --ykb-shadow: 0 8px 18px rgba(91, 63, 209, .25);
  --ykb-shadow-hover: 0 12px 24px rgba(91, 63, 209, .32); --ykb-pulse: rgba(124, 58, 237, .45); }

${B}.ykb-soft    { --ykb-bg: #EEF0FB; --ykb-fg: #2d358b; --ykb-border: #d5d9f3; --ykb-shadow: none;
  --ykb-shadow-hover: 0 6px 14px rgba(45, 53, 139, .12); --ykb-hover-bg: #e2e6fa; --ykb-pulse: rgba(45, 53, 139, .35); }
${B}.ykb-ghost   { --ykb-bg: #fff; --ykb-fg: #374151; --ykb-border: #E3E7EE; --ykb-shadow: none;
  --ykb-shadow-hover: 0 6px 14px rgba(15, 23, 42, .08); --ykb-hover-fg: #1f7fae; --ykb-pulse: rgba(42, 154, 203, .4); }
${B}.ykb-ghost:not(:disabled, .is-disabled):hover { border-color: #2a9acb; }
${B}.ykb-soft-success { --ykb-bg: #E7F8EF; --ykb-fg: #15803d; --ykb-border: #BBE8CC; --ykb-shadow: none;
  --ykb-shadow-hover: 0 6px 14px rgba(21, 128, 61, .14); --ykb-hover-bg: #d3f3e1; --ykb-pulse: rgba(22, 163, 74, .4); }
${B}.ykb-soft-danger  { --ykb-bg: #FEECEE; --ykb-fg: #b91c1c; --ykb-border: #F8C9CF; --ykb-shadow: none;
  --ykb-shadow-hover: 0 6px 14px rgba(185, 28, 28, .14); --ykb-hover-bg: #fddde1; --ykb-pulse: rgba(225, 29, 72, .38); }
${B}.ykb-soft-warning { --ykb-bg: #FFF7E6; --ykb-fg: #a16207; --ykb-border: #F6E0A8; --ykb-shadow: none;
  --ykb-shadow-hover: 0 6px 14px rgba(161, 98, 7, .14); --ykb-hover-bg: #FDEFC8; --ykb-pulse: rgba(201, 154, 50, .45); }
${B}.ykb-soft-gold    { --ykb-bg: #FCF5E7; --ykb-fg: #8A6A1E; --ykb-border: #F0E1BF; --ykb-shadow: none;
  --ykb-shadow-hover: 0 6px 14px rgba(201, 154, 50, .16); --ykb-hover-bg: #f9ecd0; --ykb-pulse: rgba(201, 154, 50, .45); }

${B}.ykb-light { --ykb-bg: rgba(255, 255, 255, .12); --ykb-fg: #fff; --ykb-border: rgba(255, 255, 255, .35); --ykb-shadow: none;
  --ykb-shadow-hover: 0 8px 18px rgba(0, 0, 0, .2); --ykb-hover-bg: rgba(255, 255, 255, .2); --ykb-pulse: rgba(255, 255, 255, .45); }

/* ---- look="pulse": the outlined pulse button ----
   --pc is the resting colour (border + text), --ph the hover colour (fill + ring).
   Hover colours are picked so white text stays readable on them. */
${B}.ykb-look-pulse {
  --pc: #2d358b; --ph: #1f7fae;
  background: transparent; color: var(--pc); border: 2px solid var(--pc);
  box-shadow: 0 0 0 0 transparent;
  transition: background .25s, color .25s, border-color .25s, box-shadow .25s;
}
${B}.ykb-look-pulse:is(.ykb-navy)                  { --pc: #0F2B48; --ph: #2f5ea8; }
${B}.ykb-look-pulse:is(.ykb-gold, .ykb-soft-gold)  { --pc: #B88A28; --ph: #9a6a12; }
${B}.ykb-look-pulse:is(.ykb-success, .ykb-soft-success) { --pc: #15803d; --ph: #0b7a6c; }
${B}.ykb-look-pulse:is(.ykb-danger, .ykb-soft-danger)   { --pc: #b91c1c; --ph: #be185d; }
${B}.ykb-look-pulse:is(.ykb-soft-warning)          { --pc: #a16207; --ph: #c2410c; }
${B}.ykb-look-pulse:is(.ykb-purple)                { --pc: #6d28d9; --ph: #a21caf; }
${B}.ykb-look-pulse:is(.ykb-ghost)                 { --pc: #4B5563; --ph: #1f7fae; }
${B}.ykb-look-pulse:is(.ykb-light)                 { --pc: rgba(255, 255, 255, .92); --ph: #1f7fae; }
${B}.ykb-look-pulse:not(:disabled, .is-disabled):hover,
${B}.ykb-look-pulse:not(:disabled, .is-disabled):focus-visible {
  background: var(--ph); border-color: var(--ph); color: #fff; transform: none;
  box-shadow: 0 0 0 2em transparent;
  animation: ykb-pulse-ring 1s;
}
${B}.ykb-look-pulse:not(:disabled, .is-disabled):active { transform: scale(.98); }
${B}.ykb-look-pulse.ykb-no-pulse:hover, ${B}.ykb-look-pulse.ykb-no-pulse:focus-visible { animation: none; }
@keyframes ykb-pulse-ring { 0% { box-shadow: 0 0 0 0 var(--ph); } }

.ykb-spinner { flex: none; display: inline-block; border-radius: 50%; border: 2px solid currentColor;
  border-right-color: transparent; animation: ykb-spin .7s linear infinite; }
@keyframes ykb-spin { to { transform: rotate(360deg); } }

@media (max-width: 640px) {
  ${B} { min-height: 40px; }
  ${B}.ykb-xs { min-height: 32px; }
}
@media (prefers-reduced-motion: reduce) {
  ${B}, ${B}:hover, ${B}:focus-visible { animation: none !important; transition: none; transform: none; }
  .ykb-spinner { animation-duration: 1.6s; }
}
`;

export default ThemeButton;
