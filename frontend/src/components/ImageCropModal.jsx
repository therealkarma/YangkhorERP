import React, { useCallback, useEffect, useState } from 'react';
import Cropper from 'react-easy-crop';
import { X, ZoomIn, ZoomOut, RotateCw, Check } from 'lucide-react';
import ThemeButton from './ThemeButton';

/*
 * Crop a chosen image before upload.
 * Props: src (object URL), fileName, onCancel(), onDone(File), aspect (default 1), round (default true)
 * Output: square JPEG, 640px wide.
 */
const OUTPUT = 640;

const loadImage = (src) => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = reject;
  img.src = src;
});

async function cropToFile(src, area, rotation, name, aspect) {
  const img = await loadImage(src);
  const rad = (rotation * Math.PI) / 180;
  const sin = Math.abs(Math.sin(rad));
  const cos = Math.abs(Math.cos(rad));
  // Draw the rotated image on a canvas big enough to hold it, then cut the crop area out.
  const bw = img.width * cos + img.height * sin;
  const bh = img.width * sin + img.height * cos;
  const stage = document.createElement('canvas');
  stage.width = Math.round(bw);
  stage.height = Math.round(bh);
  const sctx = stage.getContext('2d');
  sctx.translate(bw / 2, bh / 2);
  sctx.rotate(rad);
  sctx.drawImage(img, -img.width / 2, -img.height / 2);

  const out = document.createElement('canvas');
  out.width = OUTPUT;
  out.height = Math.round(OUTPUT / aspect);
  const ctx = out.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(stage, area.x, area.y, area.width, area.height, 0, 0, out.width, out.height);

  const blob = await new Promise((res) => out.toBlob(res, 'image/jpeg', 0.92));
  const base = (name || 'photo').replace(/\.[^.]+$/, '');
  return new File([blob], `${base}-cropped.jpg`, { type: 'image/jpeg' });
}

const css = `
.icm-overlay { position: fixed; inset: 0; z-index: 1300; display: flex; align-items: center; justify-content: center; padding: 16px;
  background: rgba(10, 14, 50, .62); backdrop-filter: blur(3px); }
.icm { width: 100%; max-width: 520px; background: #fff; border-radius: 18px; overflow: hidden; box-shadow: 0 30px 80px rgba(0, 0, 0, .35);
  font-family: "Segoe UI", Roboto, Arial, sans-serif; }
.icm-head { display: flex; align-items: center; justify-content: space-between; padding: 16px 20px; border-bottom: 1px solid rgba(45, 53, 139, .12); }
.icm-title { margin: 0; color: #1b2150; font-size: 16px; font-weight: 800; }
.icm-sub { color: #8a90b0; font-size: 12px; margin-top: 2px; }
.icm-x { width: 36px; height: 36px; border-radius: 10px; border: 1px solid rgba(45, 53, 139, .18); background: #fff; color: #2d358b;
  display: inline-flex; align-items: center; justify-content: center; cursor: pointer; }
.icm-stage { position: relative; height: 340px; background: #0f1440; }
.icm-controls { display: flex; align-items: center; gap: 10px; padding: 16px 20px 6px; }
.icm-controls input[type=range] { flex: 1; accent-color: #2a9acb; }
.icm-icon-btn { width: 36px; height: 36px; flex: 0 0 36px; border-radius: 10px; border: 1px solid rgba(45, 53, 139, .2); background: #fff;
  color: #2d358b; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; }
.icm-icon-btn:hover { background: rgba(42, 154, 203, .08); }
.icm-foot { display: flex; justify-content: flex-end; gap: 10px; padding: 14px 20px 18px; }
.icm-btn { height: 42px; padding: 0 18px; border-radius: 10px; font-size: 13.5px; font-weight: 700; cursor: pointer; display: inline-flex;
  align-items: center; gap: 8px; font-family: inherit; }
.icm-btn.ghost { border: 1px solid #e5e7eb; background: #fff; color: #4b5563; }
.icm-btn.primary { border: 0; color: #fff; background: linear-gradient(100deg, #2d358b, #2a9acb); box-shadow: 0 8px 18px rgba(45, 53, 139, .28); }
.icm-btn:disabled { opacity: .6; cursor: wait; }
`;

const ImageCropModal = ({ src, fileName, onCancel, onDone, aspect = 1, round = true, title = 'Crop your photo' }) => {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [area, setArea] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !busy) onCancel(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onCancel]);

  const onCropComplete = useCallback((_, pixels) => setArea(pixels), []);

  const apply = async () => {
    if (!area) return;
    setBusy(true);
    try {
      onDone(await cropToFile(src, area, rotation, fileName, aspect));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="icm-overlay" role="dialog" aria-modal="true" aria-labelledby="icm-title">
      <style>{css}</style>
      <div className="icm">
        <div className="icm-head">
          <div>
            <h3 className="icm-title" id="icm-title">{title}</h3>
            <div className="icm-sub">Drag to position · scroll or use the slider to zoom</div>
          </div>
          <button type="button" className="icm-x" onClick={onCancel} aria-label="Cancel" disabled={busy}><X size={18} /></button>
        </div>
        <div className="icm-stage">
          <Cropper
            image={src}
            crop={crop}
            zoom={zoom}
            rotation={rotation}
            aspect={aspect}
            cropShape={round ? 'round' : 'rect'}
            showGrid={!round}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={onCropComplete}
          />
        </div>
        <div className="icm-controls">
          <button type="button" className="icm-icon-btn" onClick={() => setZoom((z) => Math.max(1, +(z - 0.2).toFixed(2)))} aria-label="Zoom out">
            <ZoomOut size={17} />
          </button>
          <input type="range" min={1} max={4} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} aria-label="Zoom" />
          <button type="button" className="icm-icon-btn" onClick={() => setZoom((z) => Math.min(4, +(z + 0.2).toFixed(2)))} aria-label="Zoom in">
            <ZoomIn size={17} />
          </button>
          <button type="button" className="icm-icon-btn" onClick={() => setRotation((r) => (r + 90) % 360)} aria-label="Rotate 90 degrees">
            <RotateCw size={17} />
          </button>
        </div>
        <div className="icm-foot">
          <ThemeButton variant="ghost" size="md" type="button" className="icm-btn ghost" onClick={onCancel} disabled={busy} text="Cancel" />
          <ThemeButton variant="primary" size="md" icon={Check} type="button" className="icm-btn primary" onClick={apply} disabled={busy || !area}>
            {busy ? 'Cropping…' : 'Use this photo'}
          </ThemeButton>
        </div>
      </div>
    </div>
  );
};

export default ImageCropModal;
