import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Photo, useScrollLock } from "./ui";
import { lightPhoto } from "../lib/photos";

const MAX = 4, GAP = 18;
const REST = { s: 1, x: 0, y: 0 };

// Photos en plein écran : la bande de photos suit le doigt. Pincer ou toucher deux fois agrandit, tirer vers le bas ferme.
export default function Lightbox({ photos, index, onIndex, onClose }) {
  useScrollLock();
  const n = photos.length;
  const [v, setV] = useState(REST);        // agrandissement et déplacement de la photo affichée
  const [dx, setDx] = useState(0);         // décalage de la bande pendant le geste
  const [drag, setDrag] = useState(false);
  const box = useRef(null);
  const pts = useRef(new Map());
  const g = useRef(null);
  const tap = useRef({ t: 0, x: 0, y: 0 });
  const cur = useRef(v); cur.current = v;
  const closeRef = useRef(onClose); closeRef.current = onClose;

  const go = (d) => { const k = index + d; setDx(0); setV(REST); if (k >= 0 && k < n) onIndex(k); };
  const goRef = useRef(go); goRef.current = go;
  // Le bouton « retour » du téléphone ferme la photo, pas la fiche
  const close = () => (window.history.state?.photo ? window.history.back() : closeRef.current());

  useEffect(() => {
    if (!window.history.state?.photo) window.history.pushState({ photo: 1 }, "");
    const pop = () => closeRef.current();
    const key = (e) => {
      if (!["Escape", "ArrowLeft", "ArrowRight"].includes(e.key)) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.key === "Escape") close(); else goRef.current(e.key === "ArrowLeft" ? -1 : 1);
    };
    window.addEventListener("popstate", pop);
    window.addEventListener("keydown", key, true);
    box.current?.focus();
    return () => { window.removeEventListener("popstate", pop); window.removeEventListener("keydown", key, true); };
  }, []); // eslint-disable-line

  // La photo agrandie ne sort pas de l'écran
  const bound = (s, x, y) => {
    const r = box.current.getBoundingClientRect(), mx = (r.width * (s - 1)) / 2, my = (r.height * (s - 1)) / 2;
    return { s, x: Math.max(-mx, Math.min(mx, x)), y: Math.max(-my, Math.min(my, y)) };
  };
  // Agrandit autour du point touché
  const zoom = (s, cx, cy, from = cur.current) => {
    const r = box.current.getBoundingClientRect(), px = cx - r.left - r.width / 2, py = cy - r.top - r.height / 2, k = s / from.s;
    return s <= 1.02 ? REST : bound(s, px - (px - from.x) * k, py - (py - from.y) * k);
  };
  const two = () => { const [a, b] = [...pts.current.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
  const begin = () => {
    const p = [...pts.current.values()];
    g.current = p.length === 2 ? { ...two(), pinch: true, v: cur.current } : p.length === 1 ? { x: p[0].x, y: p[0].y, t: performance.now(), v: cur.current } : null;
  };
  const down = (e) => {
    if (e.target.closest("button")) return;
    box.current.setPointerCapture?.(e.pointerId);
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); begin(); setDrag(true);
  };
  const move = (e) => {
    if (!pts.current.has(e.pointerId) || !g.current) return;
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const s = g.current;
    if (s.pinch) { setDx(0); const t = two(); return setV(zoom(Math.max(1, Math.min(MAX, s.v.s * (t.d / s.d))), t.x, t.y, s.v)); }
    const mx = e.clientX - s.x, my = e.clientY - s.y;
    if (s.v.s > 1) return setV(bound(s.v.s, s.v.x + mx, s.v.y + my));
    // Le premier mouvement décide du sens, gardé jusqu'à la fin du geste
    if (!s.axis) { if (Math.hypot(mx, my) < 6) return; s.axis = Math.abs(mx) >= Math.abs(my) ? "x" : "y"; }
    if (s.axis === "x") { const end = (mx > 0 && index === 0) || (mx < 0 && index === n - 1); setDx(end ? mx / 3 : mx); }
    else setV({ s: 1, x: 0, y: Math.max(0, my) });
  };
  const up = (e) => {
    if (!pts.current.delete(e.pointerId)) return;
    const s = g.current;
    if (pts.current.size) return begin();
    setDrag(false); g.current = null;
    if (!s || s.pinch) return;
    const mx = e.clientX - s.x, my = e.clientY - s.y, ok = e.type !== "pointercancel";
    if (ok && Math.hypot(mx, my) < 8) {
      const now = Date.now(), last = tap.current;
      if (now - last.t < 320 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 40) { tap.current = { t: 0, x: 0, y: 0 }; return setV(cur.current.s > 1 ? REST : zoom(2.5, e.clientX, e.clientY)); }
      tap.current = { t: now, x: e.clientX, y: e.clientY };
    }
    if (s.v.s > 1) return;
    const speed = Math.abs(mx) / Math.max(1, performance.now() - s.t);
    if (ok && s.axis === "x" && (Math.abs(mx) > window.innerWidth * 0.25 || (speed > 0.35 && Math.abs(mx) > 24))) return go(mx < 0 ? 1 : -1);
    if (ok && s.axis === "y" && my > 100) return close();
    setDx(0); setV(REST);
  };

  return createPortal(
    <div className="lb" role="dialog" aria-modal="true" aria-label={`Photo ${index + 1} sur ${n}`} tabIndex={-1} ref={box}
      style={{ "--veil": v.s === 1 && v.y > 0 ? Math.max(0.35, 1 - v.y / 420) : 1 }}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      onWheel={(e) => Math.abs(e.deltaY) > Math.abs(e.deltaX) && setV(zoom(Math.max(1, Math.min(MAX, v.s * (e.deltaY < 0 ? 1.2 : 1 / 1.2))), e.clientX, e.clientY))}>
      <div className={"lb-track" + (drag ? "" : " rest")} style={{ transform: `translate3d(calc(${-index} * (100% + ${GAP}px) + ${dx}px), 0, 0)` }}>
        {photos.map((u, k) => Math.abs(k - index) <= 1 && (
          <div key={u + k} className="lb-slide" style={{ left: `calc(${k} * (100% + ${GAP}px))` }} aria-hidden={k !== index}>
            <Photo src={u} width={1600} under={lightPhoto(u, 1080)} alt={`Photo ${k + 1} sur ${n}`} fetchPriority={k === index ? "high" : "low"} className={drag ? "" : "rest"}
              style={k === index ? { transform: `translate(${v.x}px, ${v.y}px) scale(${v.s})` } : undefined} />
          </div>
        ))}
      </div>
      <div className="lb-top"><span>{n > 1 ? `${index + 1} / ${n}` : ""}</span><button onClick={close} aria-label="Fermer la photo">✕</button></div>
      {index > 0 && <button className="lb-nav" style={{ left: 14 }} onClick={() => go(-1)} aria-label="Photo précédente">‹</button>}
      {index < n - 1 && <button className="lb-nav" style={{ right: 14 }} onClick={() => go(1)} aria-label="Photo suivante">›</button>}
    </div>, document.body);
}
