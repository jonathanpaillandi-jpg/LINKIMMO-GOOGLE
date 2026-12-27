import { lightPhoto } from "../lib/photos";
import { useEffect, useState, useRef } from "react";
import { DPE_COLORS, DPE_EXTRA, GES_COLORS, STATUSES } from "../lib/constants";
import { initials, propertyPlace, euros, pct, pctChange } from "../lib/format";
import ShareSheet from "./ShareSheet";
import { useApp } from "../context";

const svg = (paths, size = 18, extra = {}) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...extra}>{paths}</svg>
);

export const Icon = {
  heart: (filled, size) => svg(<path d="M12 21s-7.5-4.6-9.6-9.1C1 8.6 3.2 5 6.7 5c2 0 3.5 1.1 4.3 2.4h2C13.8 6.1 15.3 5 17.3 5 20.8 5 23 8.6 21.6 11.9 19.5 16.4 12 21 12 21z" />, size, { fill: filled ? "currentColor" : "none" }),
  activity: (size) => svg(<path d="M22 12h-4l-3 9L9 3l-3 9H2" />, size),
  bell: (size) => svg(<><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0" /></>, size),
  follow: (on, size) => svg(<path d="M12 3.200l2.700 5.5 6.100.900-4.400 4.300 1 6-5.400-2.800-5.400 2.800 1-6-4.400-4.300 6.100-.900z" />, size, { fill: on ? "currentColor" : "none" }),
  back: (size) => svg(<path d="m15 18-6-6 6-6" />, size),
  grid: (size) => svg(<><rect x="3.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.5" /></>, size),
  big: (size) => svg(<rect x="4" y="4" width="16" height="16" rx="2" />, size),
  map: (size) => svg(<><path d="m3 6 6-2.5 6 2.5 6-2.5v14.5l-6 2.5-6-2.5-6 2.5z" /><path d="M9 3.5V18M15 6v14.5" /></>, size),
  split: (size) => svg(<><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M12 4v16" /></>, size),
  phone: (size) => svg(<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z" />, size),
  mail: (size) => svg(<><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 7-10 6L2 7" /></>, size),
  home: (size) => svg(<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />, size),
  lock: (size) => svg(<><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>, size),
  pin: (size) => svg(<><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></>, size),
  search: (size) => svg(<><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></>, size),
  member: (size) => svg(<><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>, size),
  net: (size) => svg(<><circle cx="12" cy="5" r="2.600" /><circle cx="5" cy="18" r="2.600" /><circle cx="19" cy="18" r="2.600" /><path d="M10.800 7.300 6.200 15.700M13.200 7.300l4.600 8.400M7.600 18h8.800" /></>, size),
  users: (size) => svg(<><circle cx="9" cy="8" r="4" /><path d="M2 21a7 7 0 0 1 14 0" /><path d="M17 4a4 4 0 0 1 0 8M22 21a7 7 0 0 0-4-6.3" /></>, size),
  screen: (size) => svg(<><rect x="2" y="3" width="20" height="14" rx="2" /><path d="M8 21h8M12 17v4" /></>, size),
  plus: (size) => svg(<path d="M12 5v14M5 12h14" />, size),
  link: (size) => svg(<><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" /><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" /></>, size),
  check: (size) => svg(<path d="M20 6 9 17l-5-5" />, size),
  trash: (size) => svg(<><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" /><path d="M10 11v6M14 11v6" /></>, size),
  edit: (size) => svg(<><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M13.5 6.5l4 4" /></>, size),
  userPlus: (size) => svg(<><circle cx="9" cy="8" r="4" /><path d="M2 21c0-4 3-6 7-6s7 2 7 6M19 8v6M16 11h6" /></>, size),
  filter: (size) => svg(<path d="M3 5h18M6 12h12M10 19h4" />, size),
  // Un symbole = un seul sens dans toute l'application
  cross: (size) => svg(<path d="M6 6l12 12M18 6L6 18" />, size),
  ask: (size) => svg(<path d="M8.5 9a3.5 3.5 0 1 1 5 3.200c-1 .5-1.5 1.200-1.5 2.300M12 18.5h.01" />, size),
  comment: (size) => svg(<><path d="M20.5 11.700a8.300 8.300 0 0 1-12 7.5L3.5 20.5l1.300-5a8.300 8.300 0 1 1 15.700-3.800z" /><path d="M10 9.700a2.200 2.200 0 1 1 3.300 1.900c-.8.5-1.100.9-1.100 1.5M12.200 15.5h.01" /></>, size),
  share: (size) => svg(<path d="M21 3L10 14M21 3l-6.5 18-4.5-7-7-4.5z" />, size),
  save: (filled, size) => svg(<path d="M6 3h12v18l-6-5-6 5z" />, size, { fill: filled ? "currentColor" : "none" }),
  eye: (size) => svg(<><path d="M2 12s3.600-6.5 10-6.5S22 12 22 12s-3.600 6.5-10 6.5S2 12 2 12z" /><circle cx="12" cy="12" r="2.800" /></>, size),
  inbox: (size) => svg(<><path d="M3 13l3-8h12l3 8v6H3z" /><path d="M3 13h5l1.5 3h5l1.5-3h5" /></>, size),
  layers: (size) => svg(<><path d="M12 3l9 5-9 5-9-5z" /><path d="M3 12.5l9 5 9-5M3 17l9 5 9-5" /></>, size),
  today: (size) => svg(<><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4M8 14h3v3H8z" /></>, size),
};

// Auteur d'une question : jamais nommé
export const ANON = { anon: true, display_name: "Question anonyme" };

export function Avatar({ profile, size = 32 }) {
  if (profile?.anon) return <span className="avatar anon" style={{ width: size, height: size }} aria-hidden="true">{Icon.comment(size * 0.56)}</span>;
  const color = profile?.color || "#23407A";
  const style = {
    width: size, height: size, fontSize: Math.max(10, size * 0.36), backgroundColor: color,
    border: `2px solid ${color}`,
  };
  if (profile?.avatar_url) {
    return (
      <span className="avatar" aria-hidden="true"
        style={{ ...style, backgroundImage: `url('${profile.avatar_url}')`, backgroundSize: "cover", backgroundPosition: "center", backgroundRepeat: "no-repeat" }} />
    );
  }
  return <span className="avatar" style={style} aria-hidden="true">{initials(profile?.display_name)}</span>;
}

export function Dpe({ value, label = "DPE" }) {
  if (!value) return null;
  const [bg, fg] = (label === "GES" && GES_COLORS[value]) || DPE_COLORS[value] || DPE_COLORS.NC;
  return <span className="nrj">{label}<b className="dpe" style={{ background: bg, color: fg }}>{DPE_EXTRA[value] || value}</b></span>;
}

// Lieu affiché à l'écran : « secteur » plutôt que « IRIS », un mot que tout le monde comprend
export const placeLabel = (p) => propertyPlace(p).replace(/^IRIS /, "Secteur ").replace(" IRIS ", " secteur ");

// Le détenteur, posé sur la photo comme l'auteur d'une publication
export function OwnerTag({ profile, onClick, size = 40, mine }) {
  const T = onClick ? "button" : "span";
  return (
    <T className="owner-tag" onClick={onClick}>
      <Avatar profile={profile} size={size} />
      <span className="owner-txt"><strong>{profile?.display_name}{mine ? " (moi)" : ""}</strong>{profile?.agency && <span>{profile.agency}</span>}</span>
    </T>
  );
}

// Le prix posé sur la photo : le bien et son prix d'un seul regard
export function PhotoPrice({ p, perM2, children }) {
  const change = pctChange(p.initial_price, p.current_price);
  const m2 = perM2 && p.surface_m2 && p.current_price && p.property_type !== "terrain";
  return (
    <span className="ph-price">
      {children}
      <strong>{p.current_price ? euros(p.current_price) : "Prix non renseigné"}</strong>
      {change != null && Math.abs(change) >= 0.1 && <span><s>{euros(p.initial_price)}</s> {pct(change)}</span>}
      {m2 && <span>{euros(p.current_price / p.surface_m2)} / m²</span>}
    </span>
  );
}

// Statut en toutes lettres, sans pastille ni fond
export const StatusText = ({ status }) => (STATUSES[status] ? <span className="st-text" style={{ color: STATUSES[status].color }}>{STATUSES[status].label}</span> : null);
export const DpeText = ({ value }) => (value ? <span className={"dpe-text d-" + value}>DPE {DPE_EXTRA[value] || value}</span> : null);

// Envoyer un bien, une recherche ou un partenaire à des membres : une icône sur la carte, un bouton avec son nom sur la fiche
export function SendButton({ p, s, partner, label, className = "pa" }) {
  const [open, setOpen] = useState(false);
  const what = "Envoyer " + (p ? "ce bien" : s ? "cette recherche" : "ce partenaire");
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)} aria-label={what} title={what}>{Icon.share(label ? 17 : 20)}{label && <span>{label}</span>}</button>
      {open && <ShareSheet p={p} s={s} partner={partner} onClose={() => setOpen(false)} />}
    </>
  );
}

// Joindre quelqu'un : les mêmes boutons sur la fiche d'un bien, d'une recherche, d'un membre ou d'un partenaire
export function ContactActs({ name, phone, email, website }) {
  return (
    <>
      {phone && <a className="act" href={`tel:${phone.replace(/\s/g, "")}`} aria-label={`Appeler ${name}`}>{Icon.phone(17)}<span>Appeler</span></a>}
      {email && <a className="act" href={`mailto:${email}`} aria-label={`Écrire un e-mail à ${name}`}>{Icon.mail(17)}<span>E-mail</span></a>}
      {website && <a className="act" href={website} target="_blank" rel="noreferrer">{Icon.link(16)}<span>Site</span></a>}
    </>
  );
}

// En-tête d'une fiche : la ligne de contexte, le nom, puis le lieu ; il reste visible quand on fait défiler
export function SheetHead({ profile, meta, title, sub }) {
  return (
    <div className={"f-head" + (profile ? " with-av" : "")}>
      {profile && <Avatar profile={profile} size={52} />}
      <div><p className="meta">{meta}</p><h2>{title}</h2>{sub && <p className="f-place">{sub}</p>}</div>
    </div>
  );
}

// Un membre, en une ligne : sa photo, son nom, son agence
export const ProRow = ({ profile, onClick }) => (
  <button className="f-pro" onClick={onClick}><Avatar profile={profile} size={42} /><span><strong>{profile.display_name}</strong>{profile.agency && <span>{profile.agency}</span>}</span><span className="chev" aria-hidden="true">›</span></button>
);

// Onglets d'une fiche
export function Tabs({ items, value, onChange, label }) {
  return (
    <div className="tabs-in" role="tablist" aria-label={label}>
      {items.map(([k, l, c]) => <button key={k} type="button" role="tab" aria-selected={value === k} className={value === k ? "on" : ""} onClick={() => onChange(k)}>{l}{c > 0 && <b>{c}</b>}</button>)}
    </div>
  );
}

// Le même bouton de création dans chaque menu
export function NewButton({ what, onClick }) {
  return <button type="button" className="btn btn-primary btn-sm new-btn" onClick={onClick} aria-label={"Ajouter " + what} title={"Ajouter " + what}>{Icon.plus(16)} Nouveau</button>;
}

// Étoile de suivi d'un bien ou d'une recherche (la cloche reste réservée aux notifications). Jamais sur ses propres fiches. Suivre reste privé ; on est averti des changements.
export function FollowButton({ p, s, size = 30, label, className = "pa" }) {
  const { toggleFollow, toggleFollowSearch, userId } = useApp();
  const x = p || s, what = p ? "ce bien" : "cette recherche";
  if (x.created_by === userId) return null;
  return (
    <button type="button" className={className + (x.followed ? " on" : "")} aria-pressed={!!x.followed} onClick={() => (p ? toggleFollow(p) : toggleFollowSearch(s))}
      aria-label={(x.followed ? "Ne plus suivre " : "Suivre ") + what} title={x.followed ? "Dans vos suivis" : "Suivre " + what}>{Icon.follow(x.followed, size)}{label && <span>{x.followed ? "Suivi" : "Suivre"}</span>}</button>
  );
}

// Honoraires : affichés à tous. Leur partage entre professionnels et le net vendeur : seulement après un clic.
export const feesText = (ttc, charge, price) => {
  const rate = price ? (ttc / price) * 100 : null;
  return `${Math.round(ttc).toLocaleString("fr-FR")} € TTC${rate ? ` (${rate.toFixed(2).replace(".", ",").replace(",00", "")} %)` : ""}${charge ? `, à la charge ${charge === "acquereur" ? "de l'acquéreur" : "du vendeur"}` : ""}`;
};
export function Commission({ p, s, detailed }) {
  const [open, setOpen] = useState(false);
  if (!p.commission_ttc) return detailed ? <p className="muted small">Honoraires non renseignés</p> : null;
  const eur = (v) => `${Math.round(v).toLocaleString("fr-FR")} €`;
  return (
    <div className="com">
      <p>{detailed ? "Honoraires inclus : " : "Honoraires "}{feesText(p.commission_ttc, p.commission_charge, p.current_price)}</p>{" "}
      <button type="button" className="com-btn" aria-expanded={open} onClick={() => setOpen((o) => !o)}>{open ? "Masquer le partage" : "Voir le partage"} <span aria-hidden="true">›</span></button>
      {open && (
        <div className="com-open">
          <div className="split-txt">
            {s.holderPct > 0 && <span>Détenteur {s.holderPct} % <strong>{eur(s.holderAmount)}</strong></span>}
            {s.otherPct > 0 && <span>Apporteur {s.otherPct} % <strong>{eur(s.otherAmount)}</strong></span>}
          </div>
          <div className="split-bar" role="img" aria-label={`Répartition ${s.holderPct} % détenteur, ${s.otherPct} % apporteur`}>
            {s.holderPct > 0 && <div style={{ flex: s.holderPct, background: "var(--navy)" }} />}
            {s.otherPct > 0 && <div style={{ flex: s.otherPct, background: "var(--brume-2)" }} />}
          </div>
          {detailed && s.net != null && <p style={{ margin: "10px 0 0" }}>Net vendeur <strong>{eur(s.net)}</strong></p>}
        </div>
      )}
    </div>
  );
}

// Format de la première photo : le cadre s'y adapte (entre portrait 4:5 et paysage 1,91:1), aucune photo n'est rognée
const RATIOS = new Map();

// Photos : on glisse du doigt et la photo suit, comme sur Instagram ; flèches à l'ordinateur ; les points disent combien il y en a
// Une photo : version légère, montrée seulement une fois complète, avec reprise si le réseau lâche
const READY = new Set();                             // photos déjà reçues : affichées sans attente
export function Photo({ src, width = 1080, under, onReady, className = "", ...rest }) {
  const light = lightPhoto(src, width);
  const [turn, setTurn] = useState(0);               // 0 et 1 : version légère, puis 2 et 3 : photo d'origine
  const [ok, setOk] = useState(() => READY.has(light));
  const timer = useRef(null);
  useEffect(() => { setTurn(0); setOk(READY.has(light)); return () => clearTimeout(timer.current); }, [light]);
  const url = turn < 1 ? light : turn === 1 ? src : src + (src.includes("?") ? "&" : "?") + "essai=" + turn;
  const failed = turn > 3;
  return (
    <>
      {under && !ok && <img className="ph-under" src={under} alt="" aria-hidden="true" draggable="false" />}
      {!ok && !under && <span className={"ph-wait" + (failed ? " off" : "")} aria-hidden="true">{failed ? Icon.home(36) : null}</span>}
      {!failed && <img key={url} src={url} className={className + (ok ? "" : " loading")} decoding="async" draggable="false" referrerPolicy="no-referrer" {...rest}
        onLoad={(e) => { READY.add(light); setOk(true); onReady?.(e); }}
        onError={() => { clearTimeout(timer.current); timer.current = setTimeout(() => setTurn((t) => t + 1), turn < 1 ? 0 : 1200 * turn); }} />}
    </>
  );
}

export function Gallery({ photos, index, onIndex, onOpen, openLabel, className = "", children, empty }) {
  const n = photos.length;
  const [own, setOwn] = useState(0);
  const i = Math.min(index ?? own, Math.max(0, n - 1));
  const [near, setNear] = useState(0);              // dernière photo à charger : les deux suivantes, une fois l'actuelle reçue
  const [ratio, setRatio] = useState(() => RATIOS.get(photos[0]) || 4 / 3);
  const track = useRef(null);
  const last = useRef(i);
  const set = (k) => { last.current = k; (onIndex || setOwn)(k); };
  useEffect(() => { setNear((x) => Math.max(x, i)); }, [i]);
  const ready = (k, e) => { if (k === 0) measure(e); if (k >= last.current && k <= last.current + 1) setNear((x) => Math.max(x, k + 1)); };
  // Changement venu d'ailleurs (plein écran) : on se place directement sur la bonne photo
  useEffect(() => {
    const el = track.current;
    if (!el || last.current === i) return;
    last.current = i;
    el.scrollTo({ left: i * el.clientWidth, behavior: "instant" });
  }, [i]);
  // La photo affichée reste la même quand la largeur change (rotation du téléphone)
  useEffect(() => {
    const el = track.current;
    if (!el || n < 2) return;
    const ro = new ResizeObserver(() => el.scrollTo({ left: last.current * el.clientWidth, behavior: "instant" }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [n]);
  const onScroll = (e) => { const k = Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)); if (k !== last.current && k >= 0 && k < n) set(k); };
  // Sécurité : si le téléphone n'a pas fait défiler la bande malgré un vrai glissement, on change de photo
  const touch = useRef(null);
  const swiped = useRef(0);                         // un glissement parti d'un bouton ne doit pas le déclencher
  const onTouchStart = (e) => { if (!e.currentTarget.contains(e.target)) return; const t = e.touches[0]; touch.current = e.touches.length === 1 ? { x: t.clientX, y: t.clientY, left: track.current.scrollLeft, k: last.current } : null; };
  const onTouchEnd = (e) => {
    const s = touch.current, t = e.changedTouches[0]; touch.current = null;
    if (!s || !t || n < 2) return;
    const dx = t.clientX - s.x, dy = t.clientY - s.y;
    if (Math.abs(dx) > 14) swiped.current = Date.now();
    if (Math.abs(dx) < 36 || Math.abs(dx) < Math.abs(dy) * 1.4 || Math.abs(track.current.scrollLeft - s.left) > 3) return;
    const to = Math.max(0, Math.min(n - 1, s.k + (dx < 0 ? 1 : -1)));
    track.current.scrollTo({ left: to * track.current.clientWidth, behavior: "smooth" });
  };
  const onClickCapture = (e) => { if (Date.now() - swiped.current < 350) { e.stopPropagation(); e.preventDefault(); } };
  const move = (d) => track.current?.scrollTo({ left: (i + d) * track.current.clientWidth, behavior: "smooth" });
  const measure = (e) => {
    const r = e.currentTarget.naturalWidth / e.currentTarget.naturalHeight;
    if (r > 0) { const v = Math.min(1.91, Math.max(0.8, r)); RATIOS.set(photos[0], v); setRatio(v); }
  };
  const Slide = onOpen ? "button" : "div";
  // Sept points au plus : la fenêtre glisse avec la photo affichée
  const from = Math.max(0, Math.min(i - 3, n - 7));
  return (
    <>
      <div className={"gal " + className + (ratio > 1.55 ? " wide" : "")} style={{ "--ratio": ratio }} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} onClickCapture={onClickCapture}>
        <div className="gal-track" ref={track} onScroll={onScroll}>
          {n ? photos.map((u, k) => (
            <Slide key={u + k} className="gal-slide" {...(onOpen ? { type: "button", onClick: onOpen, "aria-label": k === i ? openLabel : undefined, tabIndex: k === i ? 0 : -1, "aria-hidden": k !== i } : {})}>
              {k <= near && <Photo src={u} alt={onOpen ? "" : `Photo ${k + 1} sur ${n}`} loading={k ? "eager" : "lazy"} onReady={(e) => ready(k, e)} />}
            </Slide>
          )) : <Slide className="gal-slide ph" {...(onOpen ? { type: "button", onClick: onOpen, "aria-label": openLabel } : {})}>{empty || Icon.home(44)}</Slide>}
        </div>
        {children}
        {i > 0 && <button className="gallery-nav" style={{ left: 10 }} onClick={() => move(-1)} aria-label="Photo précédente">‹</button>}
        {i < n - 1 && <button className="gallery-nav" style={{ right: 10 }} onClick={() => move(1)} aria-label="Photo suivante">›</button>}
      </div>
      {n > 1 && <div className="dots" role="img" aria-label={`Photo ${i + 1} sur ${n}`}>{Array.from({ length: Math.min(n, 7) }, (_, k) => <i key={k} className={from + k === i ? "on" : ""} />)}</div>}
    </>
  );
}

// Compteurs d'un bien, pour son détenteur : un symbole et un nombre, sans aucun nom
export function Counts({ searches, views, sends }) {
  const one = (icon, n, un, plusieurs) => { const t = `${n} ${n > 1 ? plusieurs : un}`; return <span className={"count" + (n ? "" : " zero")} role="img" aria-label={t} title={t}>{icon}<b>{n}</b></span>; };
  return (
    <span className="count-row">
      {one(Icon.search(17), searches, "recherche correspond", "recherches correspondent")}
      {one(Icon.eye(18), views, "membre a vu la fiche", "membres ont vu la fiche")}
      {one(Icon.share(16), sends, "partage", "partages")}
    </span>
  );
}

// Une personne et ce qui la concerne : la photo, puis le nom et l'agence, puis l'information
export function PersonRow({ profile, onClick, children, action, when, thumb }) {
  return (
    <div className="person">
      <button className="person-main" onClick={onClick}>
        <Avatar profile={profile} size={40} />
        <span className="person-txt"><span className="person-who"><strong>{profile?.display_name || "Un membre"}</strong>{profile?.agency && <span>{profile.agency}</span>}</span>
          <span className="person-info">{children}</span>{when && <span className="person-when">{when}</span>}</span>
        {thumb && <span className="person-thumb" style={{ backgroundImage: `url("${thumb}")` }} />}
      </button>
      {action}
    </div>
  );
}

export function StatusChip({ status }) {
  const s = STATUSES[status];
  if (!s) return null;
  return <span className={"chip st-" + status} style={{ background: s.color, "--st": s.color }}>{s.label}</span>;
}

let openSheets = 0;
export function useScrollLock() {
  useEffect(() => {
    openSheets += 1;
    document.body.classList.add("no-scroll");
    return () => {
      openSheets -= 1;
      if (openSheets <= 0) { openSheets = 0; document.body.classList.remove("no-scroll"); }
    };
  }, []);
}

export function Sheet({ title, head, onClose, children, footer, size = "", headerExtra, locked, noClose, footerClass = "", compact }) {
  useScrollLock();
  return (
    <div className="sheet-backdrop" onMouseDown={(e) => !locked && e.target === e.currentTarget && onClose()}>
      <div className={"sheet " + size} role="dialog" aria-modal="true" aria-label={title}>
        <div className={"sheet-header" + (compact ? " compact" : "")}>
          {head || <h2>{title}</h2>}
          <div className="sheet-actions" style={{ display: "flex", gap: 8, alignItems: "center" }}>
            {headerExtra}
            {!noClose && <button className="btn-close" onClick={onClose} aria-label="Fermer">✕</button>}
          </div>
        </div>
        <div className="sheet-body">{children}</div>
        {footer && <div className={"sheet-footer " + footerClass}>{footer}</div>}
      </div>
    </div>
  );
}

export function Confirm({ title, text, confirmLabel = "Confirmer", danger, busy, onCancel, onConfirm }) {
  return (
    <Sheet title={title} onClose={onCancel} size="narrow"
      footer={<>
        <button className="btn" onClick={onCancel}>Annuler</button>
        <button className={"btn " + (danger ? "btn-danger" : "btn-primary")} onClick={onConfirm} disabled={busy}>{busy ? "…" : confirmLabel}</button>
      </>}>
      <p>{text}</p>
    </Sheet>
  );
}

// Volet dépliant (fermé par défaut)
export function Fold({ title, count, children, defaultOpen = false, action, signal = 0 }) {
  const [open, setOpen] = useState(defaultOpen);
  const ref = useRef(null);
  // signal : ouvre la rubrique et la montre, depuis un bouton placé ailleurs
  useEffect(() => {
    if (!signal) return;
    setOpen(true);
    const x = setTimeout(() => ref.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
    return () => clearTimeout(x);
  }, [signal]);
  return (
    <section ref={ref} className={"section fold" + (open ? " open" : "")}>
      <div className="fold-head">
        <button type="button" className="fold-toggle" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <span className="fold-chev" aria-hidden="true">›</span>
          <span className="section-title" style={{ margin: 0 }}>{title}{count != null && <span className="match-pill">{count}</span>}</span>
        </button>
        {action}
      </div>
      {open && <div className="fold-body">{children}</div>}
    </section>
  );
}

// Texte long : replié sur quelques lignes, avec « Lire la suite »
export function LongText({ text, lines = 6 }) {
  const [open, setOpen] = useState(false);
  if (!text) return null;
  const long = text.length > 420 || text.split("\n").length > lines;
  return (
    <div>
      <p className={"long-text" + (long && !open ? " clamped" : "")} style={{ "--lines": lines }}>{text}</p>
      {long && <button type="button" className="linklike" onClick={() => setOpen((o) => !o)}>{open ? "Réduire" : "Lire la suite"}</button>}
    </div>
  );
}

// ---------- Filtres compacts ----------
// Une ligne : recherche + bouton « Filtres (n) » ; les critères s'ouvrent dans un panneau
// (en bas de l'écran sur mobile, au centre sur ordinateur)
export function FilterButton({ count = 0, onClick, open }) {
  return (
    <button type="button" className={"btn btn-sm filter-btn" + (count ? " active" : "")} onClick={onClick} aria-expanded={!!open} aria-haspopup="dialog">
      {Icon.filter(16)} Filtres{count ? <span className="fb-count">{count}</span> : null}
    </button>
  );
}

export function FilterPanel({ open, onClose, count = 0, onClear, result, children }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fp-wrap" onClick={onClose}>
      <div className="fp" role="dialog" aria-modal="true" aria-label="Filtres" onClick={(e) => e.stopPropagation()}>
        <div className="fp-head">
          <strong>Filtres</strong>
          {count > 0 && onClear && <button type="button" className="linklike small" onClick={onClear}>Tout effacer ({count})</button>}
          <button type="button" className="fp-x" onClick={onClose} aria-label="Fermer">✕</button>
        </div>
        <div className="fp-body">{children}</div>
        <div className="fp-foot"><button type="button" className="btn btn-primary btn-block" onClick={onClose}>{result || "Voir les résultats"}</button></div>
      </div>
    </div>
  );
}

export function FField({ label, wide, children }) {
  return <div className={"ff" + (wide ? " wide" : "")}><span className="ff-label">{label}</span>{children}</div>;
}

// Onglets en pastilles sur une ligne (défilent sur mobile au lieu de passer à la ligne)
// Choix d'affichage par symboles ; le nom se lit au survol et par les lecteurs d'écran
export function IconSwitch({ value, onChange, items, label, className = "" }) {
  return (
    <div className={"view-switch icons " + className} role="group" aria-label={label}>
      {items.map(([k, l, icon, cls = ""]) => <button key={k} type="button" className={cls + (value === k ? " on" : "")} aria-pressed={value === k} aria-label={l} title={l} onClick={() => onChange(k)}>{icon}</button>)}
    </div>
  );
}

export function Pills({ value, onChange, items, label }) {
  return (
    <div className="pills" role="tablist" aria-label={label}>
      {items.map(([k, l]) => <button key={k} role="tab" aria-selected={value === k} className={value === k ? "on" : ""} onClick={() => onChange(k)}>{l}</button>)}
    </div>
  );
}
