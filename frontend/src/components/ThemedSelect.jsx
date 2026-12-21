/**
 * Drop-in replacement for <select> in the Yang Khor theme.
 *
 *   <ThemedSelect value={v} onChange={(e) => setV(e.target.value)} className="page-class">
 *     <option value="">Select…</option>
 *     {items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
 *   </ThemedSelect>
 *
 * - The page's className keeps controlling layout (width, flex, margins); the look comes from here.
 * - onChange receives { target: { value, name } } with a string value, like a native select.
 * - The list renders in a portal so modals never clip it; on phones it opens as a bottom sheet.
 * - Long lists (more than 8 options) get a search box.
 */
import React, { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search, X } from 'lucide-react';

const textOf = (node) => {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (React.isValidElement(node)) return textOf(node.props.children);
  return '';
};

const collectOptions = (children, group = null, out = []) => {
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    if (child.type === React.Fragment) { collectOptions(child.props.children, group, out); return; }
    if (child.type === 'optgroup') { collectOptions(child.props.children, child.props.label, out); return; }
    if (child.type === 'option') {
      const label = textOf(child.props.children).replace(/\s+/g, ' ').trim();
      const value = child.props.value !== undefined ? String(child.props.value) : label;
      // an empty value only looks like a placeholder when it reads like one ("Select…", "— Choose —"), not "All years"
      const hint = value === '' && (!!child.props.disabled || /^\s*(select|choose|pick|[-—–])/i.test(label));
      out.push({ value, label, disabled: !!child.props.disabled, group, hint });
    }
  });
  return out;
};

const MOBILE_QUERY = '(max-width: 640px)';
const isMobile = () => typeof window !== 'undefined' && window.matchMedia?.(MOBILE_QUERY).matches;

const ThemedSelect = ({
  value, onChange, children, name, id, className = '', style, disabled = false, required = false,
  size = 'md', searchable, placeholder, 'aria-label': ariaLabel, 'aria-labelledby': ariaLabelledBy, title,
}) => {
  useLayoutEffect(injectStyles, []);
  const options = useMemo(() => collectOptions(children), [children]);
  const current = value == null ? '' : String(value);
  const selectedIndex = options.findIndex((o) => o.value === current);
  const selected = selectedIndex >= 0 ? options[selectedIndex] : options[0]; // native select shows the first option
  const isPlaceholder = !selected || !!selected.hint;
  const showSearch = searchable ?? options.length > 8;

  const [open, setOpen] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(-1);
  const [pos, setPos] = useState(null);
  const rootRef = useRef(null);
  const btnRef = useRef(null);
  const popRef = useRef(null);
  const listRef = useRef(null);
  const searchRef = useRef(null);
  const typeahead = useRef({ text: '', at: 0 });
  const uid = useId().replace(/:/g, '');
  const listId = `ts-list-${uid}`;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return options.map((o, i) => ({ ...o, index: i })).filter((o) => !q || o.label.toLowerCase().includes(q));
  }, [options, query]);

  const place = useCallback(() => {
    const btn = btnRef.current;
    if (!btn) return;
    const r = btn.getBoundingClientRect();
    const gap = 6;
    const below = window.innerHeight - r.bottom - gap - 10;
    const above = r.top - gap - 10;
    const wanted = Math.min(340, (showSearch ? 56 : 0) + options.length * 40 + 12);
    const up = below < Math.min(wanted, 220) && above > below;
    const maxHeight = Math.max(140, Math.min(wanted, up ? above : below));
    const width = Math.max(r.width, 200);
    const left = Math.min(Math.max(8, r.left), window.innerWidth - width - 8);
    setPos(up ? { left, width, bottom: window.innerHeight - r.top + gap, maxHeight }
              : { left, width, top: r.bottom + gap, maxHeight });
  }, [options.length, showSearch]);

  const openList = useCallback(() => {
    if (disabled) return;
    const mobile = isMobile();
    setSheet(mobile);
    setQuery('');
    setActive(selectedIndex >= 0 ? selectedIndex : options.findIndex((o) => !o.disabled));
    if (!mobile) place();
    setOpen(true);
  }, [disabled, selectedIndex, options, place]);

  const closeList = useCallback((focusButton = true) => {
    setOpen(false);
    if (focusButton) btnRef.current?.focus();
  }, []);

  const choose = useCallback((opt) => {
    if (!opt || opt.disabled) return;
    closeList(true);
    if (opt.value === current) return;
    const target = { value: opt.value, name, id, type: 'select-one' };
    onChange?.({ target, currentTarget: target, preventDefault() {}, stopPropagation() {}, persist() {} });
  }, [closeList, current, name, id, onChange]);

  // keep the popup attached while the page scrolls or resizes
  useEffect(() => {
    if (!open || sheet) return undefined;
    const update = () => place();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => { window.removeEventListener('resize', update); window.removeEventListener('scroll', update, true); };
  }, [open, sheet, place]);

  // close on outside press
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (popRef.current?.contains(e.target) || btnRef.current?.contains(e.target)) return;
      closeList(false);
    };
    document.addEventListener('mousedown', onDown, true);
    document.addEventListener('touchstart', onDown, true);
    return () => { document.removeEventListener('mousedown', onDown, true); document.removeEventListener('touchstart', onDown, true); };
  }, [open, closeList]);

  // focus the search box or the list when opened
  useLayoutEffect(() => {
    if (!open) return;
    const t = setTimeout(() => (showSearch && !sheet ? searchRef.current : listRef.current)?.focus({ preventScroll: true }), 0);
    return () => clearTimeout(t);
  }, [open, showSearch, sheet]);

  // lock page scroll behind the mobile sheet
  useEffect(() => {
    if (!open || !sheet) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [open, sheet]);

  // keep the active option visible
  useEffect(() => {
    if (!open || active < 0) return;
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  const move = (dir) => {
    if (!filtered.length) return;
    const at = filtered.findIndex((o) => o.index === active);
    let i = at;
    for (let step = 0; step < filtered.length; step += 1) {
      i = at < 0 ? (dir > 0 ? 0 : filtered.length - 1) : (i + dir + filtered.length) % filtered.length;
      if (!filtered[i].disabled) { setActive(filtered[i].index); return; }
    }
  };

  const onListKey = (e) => {
    switch (e.key) {
      case 'ArrowDown': e.preventDefault(); move(1); break;
      case 'ArrowUp': e.preventDefault(); move(-1); break;
      case 'Home': if (e.target === searchRef.current) return; e.preventDefault(); setActive(filtered.find((o) => !o.disabled)?.index ?? -1); break;
      case 'End': if (e.target === searchRef.current) return; e.preventDefault(); setActive([...filtered].reverse().find((o) => !o.disabled)?.index ?? -1); break;
      case 'Enter': e.preventDefault(); choose(options[active]); break;
      case ' ':
        if (e.target === searchRef.current) return;
        e.preventDefault(); choose(options[active]); break;
      case 'Escape': e.preventDefault(); e.stopPropagation(); closeList(true); break;
      case 'Tab': closeList(false); break;
      default:
        if (!showSearch && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          const now = Date.now();
          const ta = typeahead.current;
          ta.text = now - ta.at > 700 ? e.key.toLowerCase() : ta.text + e.key.toLowerCase();
          ta.at = now;
          const hit = options.findIndex((o) => !o.disabled && o.label.toLowerCase().startsWith(ta.text));
          if (hit >= 0) setActive(hit);
        }
    }
  };

  const onButtonKey = (e) => {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); openList(); }
  };

  const groups = [];
  filtered.forEach((o) => {
    const last = groups[groups.length - 1];
    if (!last || last.label !== o.group) groups.push({ label: o.group, items: [o] });
    else last.items.push(o);
  });

  const popup = open && (sheet || pos) && createPortal(
    <div
      className={sheet ? 'ts-sheet-backdrop' : 'ts-layer'}
      onMouseDown={(e) => { if (sheet && e.target === e.currentTarget) closeList(true); }}
      onClick={(e) => e.stopPropagation()}
    >
      <div
        ref={popRef}
        className={`ts-pop${sheet ? ' ts-sheet' : ''}${pos?.bottom !== undefined && !sheet ? ' ts-up' : ''}`}
        style={sheet ? undefined : { left: pos.left, width: pos.width, top: pos.top, bottom: pos.bottom, maxHeight: pos.maxHeight }}
        onKeyDown={onListKey}
      >
        {sheet && (
          <div className="ts-sheet-head">
            <span className="ts-sheet-grip" aria-hidden="true" />
            <strong>{ariaLabel || title || placeholder || 'Choose an option'}</strong>
            <button type="button" className="ts-sheet-close" onClick={() => closeList(true)} aria-label="Close"><X size={18} /></button>
          </div>
        )}
        {showSearch && (
          <div className="ts-search">
            <Search size={15} aria-hidden="true" />
            <input
              ref={searchRef} value={query} placeholder="Search…" aria-label="Search options"
              aria-controls={listId} aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
              onChange={(e) => {
                setQuery(e.target.value);
                const q = e.target.value.trim().toLowerCase();
                const first = options.findIndex((o) => !o.disabled && (!q || o.label.toLowerCase().includes(q)));
                setActive(first);
              }}
            />
          </div>
        )}
        <ul
          ref={listRef} id={listId} role="listbox" tabIndex={-1} className="ts-list"
          aria-label={ariaLabel || title || placeholder} aria-labelledby={ariaLabel ? undefined : ariaLabelledBy}
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        >
          {groups.map((g, gi) => (
            <React.Fragment key={`g${gi}`}>
              {g.label && <li className="ts-group" role="presentation">{g.label}</li>}
              {g.items.map((o) => {
                const isSel = o.index === selectedIndex;
                return (
                  <li
                    key={`${o.value}-${o.index}`} id={`${listId}-${o.index}`} data-index={o.index}
                    role="option" aria-selected={isSel} aria-disabled={o.disabled || undefined}
                    className={`ts-opt${isSel ? ' is-selected' : ''}${o.index === active ? ' is-active' : ''}${o.disabled ? ' is-disabled' : ''}${o.hint ? ' is-placeholder' : ''}`}
                    onMouseEnter={() => !o.disabled && setActive(o.index)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => choose(o)}
                  >
                    <span className="ts-opt-label">{o.label || ' '}</span>
                    {isSel && <Check size={15} strokeWidth={2.6} className="ts-check" aria-hidden="true" />}
                  </li>
                );
              })}
            </React.Fragment>
          ))}
          {!filtered.length && <li className="ts-empty" role="presentation">No matches for “{query}”</li>}
        </ul>
      </div>
    </div>,
    document.body,
  );

  return (
    <div ref={rootRef} className={`ts-root ts-${size} ${className}${open ? ' is-open' : ''}${disabled ? ' is-disabled' : ''}`} style={style}>
      <button
        ref={btnRef} type="button" id={id} className="ts-trigger" disabled={disabled} title={title}
        aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? listId : undefined}
        aria-label={ariaLabel ? `${ariaLabel}: ${selected?.label || ''}` : undefined} aria-labelledby={ariaLabel ? undefined : ariaLabelledBy}
        onClick={() => (open ? closeList(true) : openList())} onKeyDown={onButtonKey}
      >
        <span className={`ts-value${isPlaceholder ? ' is-placeholder' : ''}`}>{selected?.label || placeholder || ' '}</span>
        <ChevronDown size={16} className="ts-chevron" aria-hidden="true" />
      </button>
      {(name || required) && (
        <select
          className="ts-native" tabIndex={-1} aria-hidden="true" name={name} required={required}
          value={current} onChange={() => {}}
          onInvalid={() => btnRef.current?.classList.add('is-invalid')}
        >
          {options.map((o, i) => <option key={`${o.value}-${i}`} value={o.value}>{o.label}</option>)}
        </select>
      )}
      {popup}
    </div>
  );
};

// One shared stylesheet in <head>, added the first time any ThemedSelect renders.
const injectStyles = () => {
  if (typeof document === 'undefined') return;
  let el = document.getElementById('ts-styles');
  if (!el) { el = document.createElement('style'); el.id = 'ts-styles'; document.head.appendChild(el); }
  if (el.textContent !== CSS) el.textContent = CSS;
};

const CSS = `
.ts-root.ts-root { position:relative; display:inline-flex; min-width:0; vertical-align:middle;
  padding:0 !important; border:0 !important; background:none !important; box-shadow:none !important;
  height:auto !important; min-height:0 !important; outline:0 !important; border-radius:0 !important; appearance:none; }
.ts-root, .ts-root *, .ts-layer *, .ts-sheet-backdrop * { box-sizing:border-box; }
.ts-trigger { flex:1; width:100%; min-width:0; display:flex; align-items:center; gap:10px; height:42px; padding:0 12px 0 14px;
  border:1.5px solid #E3E7EE; border-radius:10px; background:#fff; color:#1F2A37; font-family:inherit; font-size:13.5px; font-weight:500;
  text-align:left; cursor:pointer; transition:border-color .16s ease, box-shadow .16s ease, background .16s ease; }
.ts-sm .ts-trigger { height:40px; font-size:12.5px; padding:0 10px 0 12px; border-radius:9px; }
.ts-lg .ts-trigger { height:48px; font-size:14px; }
.ts-trigger:hover:not(:disabled) { border-color:#b9c3e6; background:#fbfcff; }
.ts-trigger:focus-visible, .ts-root.is-open .ts-trigger { outline:0; border-color:#2a9acb; box-shadow:0 0 0 3px rgba(42,154,203,.16); }
.ts-trigger.is-invalid { border-color:#f87171; box-shadow:0 0 0 3px rgba(248,113,113,.14); }
.ts-trigger:disabled { background:#F5F6F8; color:#9CA3AF; cursor:not-allowed; }
.ts-value { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ts-value.is-placeholder { color:#9CA3AF; font-weight:400; }
.ts-chevron { flex:none; color:#2a9acb; transition:transform .2s ease; }
.ts-root.is-open .ts-chevron { transform:rotate(180deg); }
.ts-native { position:absolute; inset:auto 0 0 0; width:100%; height:1px; opacity:0; pointer-events:none; }

.ts-layer { position:fixed; inset:0; z-index:3000; pointer-events:none; }
.ts-pop { position:fixed; pointer-events:auto; display:flex; flex-direction:column; overflow:hidden; background:#fff;
  border:1px solid #E3E7EE; border-radius:13px; box-shadow:0 18px 44px rgba(15,23,42,.18), 0 2px 6px rgba(15,23,42,.06);
  font-family:"Segoe UI",Roboto,Helvetica,Arial,sans-serif; animation:ts-in .14s ease-out; transform-origin:top center; }
.ts-pop.ts-up { transform-origin:bottom center; animation-name:ts-in-up; }
.ts-pop::before { content:""; height:3px; flex:none; background:linear-gradient(90deg,#2d358b,#2a9acb); }
.ts-search { flex:none; display:flex; align-items:center; gap:8px; margin:8px 8px 4px; padding:0 11px; height:38px;
  border:1px solid #E5E7EB; border-radius:9px; background:#FAFBFC; color:#9CA3AF; }
.ts-search:focus-within { border-color:#2a9acb; background:#fff; box-shadow:0 0 0 3px rgba(42,154,203,.12); }
.ts-search input { flex:1; min-width:0; border:0; outline:0; background:transparent; font:inherit; font-size:13px; color:#1F2A37; }
.ts-list { list-style:none; margin:0; padding:6px; overflow-y:auto; outline:0; overscroll-behavior:contain; }
.ts-group { padding:9px 10px 4px; color:#C99A32; font-size:10px; font-weight:700; letter-spacing:1px; text-transform:uppercase; }
.ts-opt { display:flex; align-items:center; gap:10px; min-height:38px; padding:8px 11px; border-radius:8px; color:#1F2A37;
  font-size:13.5px; line-height:1.35; cursor:pointer; user-select:none; }
.ts-opt.is-active { background:#EEF3FC; }
.ts-opt.is-selected { color:#2d358b; font-weight:700; background:linear-gradient(90deg,#EEF0FB,#E9F6FC); }
.ts-opt.is-selected.is-active { background:linear-gradient(90deg,#e4e8fa,#ddf0fa); }
.ts-opt.is-placeholder { color:#9CA3AF; }
.ts-opt.is-disabled { color:#C4C9D2; cursor:not-allowed; background:none; }
.ts-opt-label { flex:1; min-width:0; overflow-wrap:anywhere; }
.ts-check { flex:none; color:#2a9acb; }
.ts-empty { padding:14px 12px; color:#9CA3AF; font-size:13px; text-align:center; }

.ts-sheet-backdrop { position:fixed; inset:0; z-index:3000; display:flex; align-items:flex-end; background:rgba(15,23,42,.45);
  backdrop-filter:blur(2px); animation:ts-fade .16s ease; }
.ts-pop.ts-sheet { position:relative; width:100%; max-height:78vh; border-radius:18px 18px 0 0; border:0;
  padding-bottom:env(safe-area-inset-bottom); animation:ts-sheet-in .22s cubic-bezier(.2,.9,.3,1); }
.ts-sheet .ts-opt { min-height:46px; font-size:15px; }
.ts-sheet .ts-search { margin:4px 12px 6px; height:42px; }
.ts-sheet .ts-search input { font-size:16px; }
.ts-sheet-head { flex:none; position:relative; display:flex; align-items:center; justify-content:center; padding:16px 52px 10px; }
.ts-sheet-head strong { color:#0F2B48; font-family:Georgia,"Times New Roman",serif; font-size:17px; text-align:center; }
.ts-sheet-grip { position:absolute; top:7px; left:50%; width:40px; height:4px; margin-left:-20px; border-radius:4px; background:#D9DEE7; }
.ts-sheet-close { position:absolute; right:12px; top:10px; width:36px; height:36px; display:grid; place-items:center; border:0;
  border-radius:10px; background:#F3F5F9; color:#4B5563; cursor:pointer; }

@keyframes ts-in { from { opacity:0; transform:translateY(-4px) scale(.98); } }
@keyframes ts-in-up { from { opacity:0; transform:translateY(4px) scale(.98); } }
@keyframes ts-fade { from { opacity:0; } }
@keyframes ts-sheet-in { from { transform:translateY(100%); } }
@media (prefers-reduced-motion: reduce) { .ts-pop, .ts-sheet-backdrop, .ts-chevron { animation:none !important; transition:none !important; } }
`;

export default ThemedSelect;
