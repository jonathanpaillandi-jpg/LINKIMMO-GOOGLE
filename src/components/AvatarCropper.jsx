import { useEffect, useRef, useState } from "react";

// v3 — recadreur circulaire avec aperçu du rendu final.
const BOX = 260;
const OUT = 640;

export default function AvatarCropper({ file, onCancel, onConfirm }) {
  const [img, setImg] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(null);
  const drag = useRef(null);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    const el = new Image();
    el.onload = () => setImg({ el, w: el.naturalWidth, h: el.naturalHeight });
    el.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const baseScale = img ? Math.max(BOX / img.w, BOX / img.h) : 1;
  const scale = baseScale * zoom;
  const dispW = img ? img.w * scale : 0;
  const dispH = img ? img.h * scale : 0;

  const clamp = (p) => {
    const maxX = Math.max(0, (dispW - BOX) / 2);
    const maxY = Math.max(0, (dispH - BOX) / 2);
    return { x: Math.max(-maxX, Math.min(maxX, p.x)), y: Math.max(-maxY, Math.min(maxY, p.y)) };
  };

  // Zone source correspondant exactement au cercle affiché
  const region = () => {
    const imgLeft = (BOX - dispW) / 2 + pos.x;
    const imgTop = (BOX - dispH) / 2 + pos.y;
    return { sx: -imgLeft / scale, sy: -imgTop / scale, sSize: BOX / scale };
  };

  const render = (canvas) => {
    if (!img || !canvas) return;
    const { sx, sy, sSize } = region();
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, OUT, OUT);
    ctx.drawImage(img.el, sx, sy, sSize, sSize, 0, 0, OUT, OUT);
  };

  // Aperçu live : ce qui sera réellement enregistré
  useEffect(() => {
    if (!img) return;
    const c = document.createElement("canvas");
    c.width = OUT; c.height = OUT;
    render(c);
    setPreview(c.toDataURL("image/jpeg", 0.85));
  }, [img, zoom, pos]); // eslint-disable-line

  const start = (e) => {
    const pt = e.touches ? e.touches[0] : e;
    drag.current = { px: pt.clientX, py: pt.clientY, ...pos };
  };
  const move = (e) => {
    if (!drag.current) return;
    const pt = e.touches ? e.touches[0] : e;
    setPos(clamp({ x: drag.current.x + (pt.clientX - drag.current.px), y: drag.current.y + (pt.clientY - drag.current.py) }));
  };
  const end = () => (drag.current = null);

  useEffect(() => { setPos((p) => clamp(p)); }, [zoom, img]); // eslint-disable-line

  const confirm = () => {
    if (!img) return;
    setBusy(true);
    const canvas = document.createElement("canvas");
    canvas.width = OUT; canvas.height = OUT;
    render(canvas);
    canvas.toBlob((b) => { setBusy(false); if (b) onConfirm(b); }, "image/jpeg", 0.85);
  };

  return (
    <div className="cropper-backdrop" onClick={onCancel}>
      <div className="cropper" onClick={(e) => e.stopPropagation()}>
        <h3 className="cropper-title">Cadre ta photo <span className="cropper-ver">v3</span></h3>

        <div
          className="cropper-stage"
          style={{ width: BOX, height: BOX }}
          onMouseDown={start} onMouseMove={move} onMouseUp={end} onMouseLeave={end}
          onTouchStart={start} onTouchMove={move} onTouchEnd={end}
        >
          {img && (
            <img
              src={img.el.src}
              draggable={false}
              style={{
                width: dispW, height: dispH,
                position: "absolute",
                left: (BOX - dispW) / 2 + pos.x,
                top: (BOX - dispH) / 2 + pos.y,
                userSelect: "none", pointerEvents: "none",
              }}
              alt=""
            />
          )}
          <div className="cropper-ring" />
        </div>

        <input
          className="cropper-zoom"
          type="range" min="1" max="3" step="0.01"
          value={zoom} onChange={(e) => setZoom(parseFloat(e.target.value))}
        />

        <div className="cropper-preview-row">
          <div className="cropper-preview">
            {preview && <img src={preview} alt="" />}
          </div>
          <p className="cropper-hint">
            Aperçu du marqueur.<br />Glisse pour déplacer · curseur pour zoomer.
          </p>
        </div>

        <div className="cropper-actions">
          <button className="btn btn-ghost" onClick={onCancel}>Annuler</button>
          <button className="btn btn-primary" onClick={confirm} disabled={busy || !img}>
            {busy ? "…" : "Valider"}
          </button>
        </div>
      </div>
    </div>
  );
}
