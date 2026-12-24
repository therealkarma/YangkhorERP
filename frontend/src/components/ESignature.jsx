import React from 'react';
import '@fontsource/great-vibes/latin-400.css';
import { BadgeCheck } from 'lucide-react';
import { API_ORIGIN } from '../config';

/*
 * E-signature block for forms.
 * - `src`: uploaded signature image (relative /media/... or absolute URL).
 * - Without `src`, the person's name is drawn in a handwritten script.
 * Shows a signing line, the printed name, a role caption and an optional date.
 */
const css = `
.esig { display: flex; flex-direction: column; align-items: flex-start; min-width: 0; }
.esig-mark {
  position: relative; height: 66px; width: 100%; display: flex; align-items: flex-end;
  padding: 0 6px 2px; overflow: hidden;
}
.esig-mark img { max-height: 62px; max-width: 100%; object-fit: contain; mix-blend-mode: multiply; }
.esig-script {
  font-family: "Great Vibes", "Segoe Script", "Brush Script MT", cursive;
  font-size: 38px; line-height: 1; color: #1f2566; white-space: nowrap;
  transform: rotate(-3deg); transform-origin: left bottom; letter-spacing: .3px;
  text-shadow: 0 0 .5px rgba(31, 37, 102, .5);
}
/* phones: shrink the typed signature so a long name still fits the box */
@media (max-width: 560px) { .esig-script { font-size: clamp(22px, 7.2vw, 38px); } .esig.sm .esig-script { font-size: clamp(20px, 6.4vw, 30px); } }
.esig.sm .esig-script { font-size: 30px; }
.esig-empty { color: #b8bdd6; font-size: 12px; font-style: italic; padding-bottom: 8px; }
.esig-line { width: 100%; height: 1px; background: linear-gradient(90deg, #2d358b, rgba(45, 53, 139, .25)); }
.esig-name { margin-top: 7px; color: #1b2150; font-size: 13px; font-weight: 700; }
.esig-caption {
  margin-top: 2px; display: inline-flex; align-items: center; gap: 5px;
  color: #5f668f; font-size: 11px;
}
.esig-caption svg { color: #2a9acb; flex: 0 0 auto; }
`;

let injected = false;
const useEsigStyles = () => {
  if (injected || typeof document === 'undefined') return;
  const tag = document.createElement('style');
  tag.setAttribute('data-esig', '');
  tag.textContent = css;
  document.head.appendChild(tag);
  injected = true;
};

const resolve = (src) => (!src ? null : /^https?:|^data:|^blob:/.test(src) ? src : `${API_ORIGIN}${src}`);

const ESignature = ({ name, src, role, date, size = 'md', placeholder = 'Not selected yet' }) => {
  useEsigStyles();
  const url = resolve(src);
  return (
    <div className={`esig ${size}`}>
      <div className="esig-mark">
        {url ? (
          <img src={url} alt={`Signature of ${name}`} />
        ) : name ? (
          <span className="esig-script" aria-label={`Signature of ${name}`}>{name}</span>
        ) : (
          <span className="esig-empty">{placeholder}</span>
        )}
      </div>
      <div className="esig-line" />
      {name && <div className="esig-name">{name}</div>}
      {(role || date) && (
        <div className="esig-caption">
          {name && <BadgeCheck size={13} aria-hidden="true" />}
          {[role, date].filter(Boolean).join(' · ')}
        </div>
      )}
    </div>
  );
};

export default ESignature;
