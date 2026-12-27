import { useCallback, useEffect, useMemo, useState } from "react";
import { useApp } from "../context";
import { Avatar, Dpe, Icon, Photo, StatusChip, useScrollLock, placeLabel } from "./ui";
import { lightPhoto } from "../lib/photos";
import { ACTIVE_STATUSES, TYPES } from "../lib/constants";
import { commissionSplit, dateFr, euros, m2, pct, pctChange, propertyTitle } from "../lib/format";
import { budgetLabel } from "./SearchesView";
import { latestUpdate, TONE_COLORS } from "../lib/journal";
import { supabase } from "../supabase";
import WeeklySummary from "./WeeklySummary";
import { nextPresentation, presentationLabel } from "../lib/presentation";

const PHOTO_W = window.innerWidth > 900 ? 1600 : 1080;

// Date et heure au format du champ datetime-local (heure locale)
const toLocalInput = (d) => (d ? new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "");

const isoDaysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);

export default function MeetingView() {
  const { properties, searches, events, network, networkMemberIds, userId, settings, isAdmin, isFounder, reload } = useApp();
  const pres = nextPresentation(settings);
  const [editDate, setEditDate] = useState(null);
  const [dateMsg, setDateMsg] = useState(null);
  const saveDate = async () => {
    setDateMsg(null);
    const value = editDate ? new Date(editDate).toISOString() : null;
    const { data, error } = await supabase.from("app_settings").update({ value }).eq("key", "next_presentation_at").select("key");
    if (error) return setDateMsg(error.message);
    if (!data?.length) return setDateMsg("Réglage absent : exécutez d'abord migration_v9.sql dans Supabase.");
    setEditDate(null);
    reload();
  };
  const [since, setSince] = useState(() => localStorage.getItem("li-meeting-since") || isoDaysAgo(14));
  const [scope, setScope] = useState("selection");
  const [withSearches, setWithSearches] = useState(true);
  const [running, setRunning] = useState(false);

  useEffect(() => { try { localStorage.setItem("li-meeting-since", since); } catch { /* */ } }, [since]);

  const sinceTs = new Date(since + "T00:00:00").getTime();
  const deck = useMemo(() => {
    // Projeté devant tout le réseau : uniquement les biens partagés au réseau (jamais ceux partagés à un cercle privé)
    const inNetwork = (p) => p.shared && p.share_networks !== false && (p.created_by === userId || networkMemberIds.has(p.created_by));
    const pool = properties.filter(inNetwork);
    const props = scope === "tous"
      ? pool.filter((p) => ACTIVE_STATUSES.includes(p.status))
      : pool.filter((p) => p.in_presentation);
    // Les biens d'un même membre passent à la suite ; les membres sont classés par mise à jour la plus récente
    const items = props.map((p) => ({ p, update: latestUpdate(p, events) }));
    const lastByOwner = {};
    for (const x of items) {
      const t = new Date(x.update.at).getTime();
      lastByOwner[x.p.created_by] = Math.max(lastByOwner[x.p.created_by] || 0, t);
    }
    const withUpdate = items.sort((a, b) =>
      (lastByOwner[b.p.created_by] - lastByOwner[a.p.created_by])
      || String(a.p.created_by).localeCompare(String(b.p.created_by))
      || new Date(b.update.at) - new Date(a.update.at));
    const totals = {}; const rank = {};
    for (const x of withUpdate) { totals[x.p.created_by] = (totals[x.p.created_by] || 0) + 1; rank[x.p.id] = totals[x.p.created_by]; }
    // Recherches : celles que leurs créateurs ont sélectionnées, puis (au choix) les nouvelles depuis une date ; les urgentes d'abord
    const netSearch = (s) => s.status === "active" && s.share_networks !== false && (s.created_by === userId || networkMemberIds.has(s.created_by));
    const picked = searches.filter((s) => netSearch(s) && (scope === "tous" || s.in_presentation));
    const recent = withSearches ? searches.filter((s) => netSearch(s) && new Date(s.created_at).getTime() >= sinceTs) : [];
    const newSearches = [...new Map([...picked, ...recent].map((s) => [s.id, s])).values()].sort((a, b) => Number(!!b.urgent) - Number(!!a.urgent));
    const count = (tone) => withUpdate.filter((x) => (Array.isArray(tone) ? tone.includes(x.update.tone) : x.update.tone === tone)).length;
    return {
      props: withUpdate, newSearches,
      stats: { nouveaux: count("new"), prix: count(["down", "up"]), avancees: count(["sous_offre", "compromis", "vendu"]) },
      slides: [
        { kind: "summary" },
        ...withUpdate.map((x) => ({ kind: "property", p: x.p, update: x.update, rank: rank[x.p.id], total: totals[x.p.created_by] })),
        ...newSearches.map((s) => ({ kind: "search", s })),
      ],
    };
  }, [properties, searches, events, sinceTs, scope, withSearches, networkMemberIds, userId]);

  const mine = properties.filter((p) => p.created_by === userId && p.shared && p.in_presentation).length;
  const mineS = searches.filter((s) => s.created_by === userId && s.in_presentation).length;

  return (
    <div className="page" style={{ maxWidth: 860 }}>
      <div className="page-head">
        <div>
          <h1>Mode réunion</h1>
          <p>Chaque membre coche « Présenter en réunion » sur ses biens et ses recherches. La présentation affiche la dernière mise à jour de chaque bien.</p>
        </div>
        {(isAdmin || isFounder) && <WeeklySummary />}
      </div>
      <section className="section pres-date">
        <div className="section-title">Prochaine présentation</div>
        {editDate !== null ? (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <input className="input" type="datetime-local" value={editDate} onChange={(e) => setEditDate(e.target.value)} aria-label="Date et heure de la prochaine présentation" />
            <button className="btn btn-primary btn-sm" onClick={saveDate}>Enregistrer</button>
            <button className="btn btn-sm" onClick={() => { setEditDate(null); setDateMsg(null); }}>Annuler</button>
          </div>
        ) : (
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
            <strong style={{ fontSize: 20 }}>{pres ? presentationLabel(pres).replace(/^./, (c) => c.toUpperCase()) : "Date non fixée"}</strong>
            {isAdmin && <button className="btn btn-sm" onClick={() => setEditDate(toLocalInput(pres))}>Modifier la date</button>}
          </div>
        )}
        {dateMsg && <p className="error">{dateMsg}</p>}
        <p className="muted small" style={{ marginTop: 8 }}>
          Vous présentez {mine} bien{mine > 1 ? "s" : ""} et {mineS} recherche{mineS > 1 ? "s" : ""}. Chaque membre reçoit un rappel 24 h avant. Le lendemain de la présentation, toutes les sélections sont décochées.
        </p>
        <button className="btn btn-primary pres-go" onClick={() => setRunning(true)} disabled={deck.slides.length <= 1}>{Icon.screen(18)} Lancer la présentation</button>
      </section>
      <section className="section">
        <div className="section-title">Contenu de la présentation</div>
        <div className="grid-2">
          <label className="field"><span>Biens présentés</span>
            <select value={scope} onChange={(e) => setScope(e.target.value)}>
              <option value="selection">Biens sélectionnés par leurs détenteurs</option>
              <option value="tous">Tous les biens en cours du réseau</option>
            </select>
          </label>
          <label className="field"><span>Recherches publiées depuis le</span><input type="date" value={since} onChange={(e) => setSince(e.target.value)} disabled={!withSearches} /></label>
        </div>
        <label className="check" style={{ marginBottom: 16 }}><input type="checkbox" checked={withSearches} onChange={(e) => setWithSearches(e.target.checked)} /> Ajouter aussi les nouvelles recherches publiées depuis cette date</label>
        <div className="stat-tiles" style={{ marginBottom: 16 }}>
          <div className="stat-tile"><div className="k">Biens présentés</div><div className="v">{deck.props.length}</div></div>
          <div className="stat-tile"><div className="k">Nouveaux</div><div className="v">{deck.stats.nouveaux}</div></div>
          <div className="stat-tile"><div className="k">Prix modifiés</div><div className="v">{deck.stats.prix}</div></div>
          <div className="stat-tile"><div className="k">Offres, compromis, ventes</div><div className="v">{deck.stats.avancees}</div></div>
          <div className="stat-tile"><div className="k">Recherches</div><div className="v">{deck.newSearches.length}</div></div>
        </div>
        <p className="muted small" style={{ marginTop: 10 }}>
Flèches gauche et droite : biens. Flèches haut et bas : photos. Échap pour quitter.
        </p>
      </section>
      {running && <Presentation deck={deck} since={since} networkName={network?.name || "Link'Immo"} onClose={() => setRunning(false)} />}
    </div>
  );
}

function Presentation({ deck, since, networkName, onClose }) {
  useScrollLock();
  const [i, setI] = useState(0);
  const n = deck.slides.length;
  const next = useCallback(() => setI((x) => Math.min(n - 1, x + 1)), [n]);
  const prev = useCallback(() => setI((x) => Math.max(0, x - 1)), []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") { e.preventDefault(); next(); }
      if (e.key === "ArrowLeft" || e.key === "PageUp") prev();
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    document.documentElement.requestFullscreen?.().catch(() => {});
    return () => {
      window.removeEventListener("keydown", onKey);
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    };
  }, [next, prev, onClose]);

  const slide = deck.slides[i];
  return (
    <div className="meeting" role="dialog" aria-label="Présentation">
      <div className="meeting-top">
        <span style={{ fontFamily: "var(--font-display)", fontWeight: 600, color: "var(--brume)", fontSize: 26, letterSpacing: "-0.03em" }}>Link'Immo</span>
        <span>{i + 1} / {n}</span>
        <button className="btn btn-sm" onClick={onClose}>Quitter</button>
      </div>
      {slide.kind === "summary" && (
        <div className="meeting-summary">
          <div className="big">Les biens du réseau {networkName}</div>
          <div className="meeting-stats">
            <div><strong>{deck.props.length}</strong>biens présentés</div>
            <div><strong>{deck.stats.nouveaux}</strong>nouveaux</div>
            <div><strong>{deck.stats.prix}</strong>prix modifiés</div>
            <div><strong>{deck.stats.avancees}</strong>offres, compromis, ventes</div>
            {deck.newSearches.length > 0 && <div><strong>{deck.newSearches.length}</strong>recherches depuis le {dateFr(since)}</div>}
          </div>
        </div>
      )}
      {slide.kind === "property" && <PropertySlide key={slide.p.id} p={slide.p} update={slide.update} rank={slide.rank} total={slide.total} />}
      {slide.kind === "search" && <SearchSlide s={slide.s} />}
      <div className="meeting-bottom">
        <button className="btn" onClick={prev} disabled={i === 0} aria-label="Précédent">← Précédent</button>
        <button className="btn" onClick={next} disabled={i === n - 1} aria-label="Suivant">Suivant →</button>
      </div>
    </div>
  );
}

function PropertySlide({ p, update, rank, total }) {
  const s = commissionSplit(p);
  const change = pctChange(p.initial_price, p.current_price);
  const photos = p.photos?.length ? p.photos : p.link_image ? [p.link_image] : [];
  const [ph, setPh] = useState(0);
  const prevPh = useCallback(() => setPh((x) => (x - 1 + photos.length) % photos.length), [photos.length]);
  const nextPh = useCallback(() => setPh((x) => (x + 1) % photos.length), [photos.length]);
  // Flèches haut et bas : photos du bien
  useEffect(() => {
    if (photos.length < 2) return;
    const onKey = (e) => {
      if (e.key === "ArrowDown") { e.preventDefault(); nextPh(); }
      if (e.key === "ArrowUp") { e.preventDefault(); prevPh(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [photos.length, nextPh, prevPh]);

  return (
    <div className="meeting-prop">
      <div className="meeting-agent">
        <Avatar profile={p.owner} size={58} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <strong>{p.owner?.display_name}</strong>
          <div>{p.owner?.agency}</div>
        </div>
        {total > 1 && <span className="meeting-rank">Bien {rank} / {total}</span>}
      </div>
      <div className="meeting-slide">
        <div className="meeting-photo">
          {photos.length ? <Photo key={photos[ph]} src={photos[ph]} width={PHOTO_W} alt="" onReady={() => { if (photos.length > 1) new Image().src = lightPhoto(photos[(ph + 1) % photos.length], PHOTO_W); }} /> : Icon.home(80)}
          {photos.length > 1 && (
            <>
              <button className="ph-nav prev" onClick={prevPh} aria-label="Photo précédente">‹</button>
              <button className="ph-nav next" onClick={nextPh} aria-label="Photo suivante">›</button>
              <span className="ph-count">{ph + 1} / {photos.length}</span>
            </>
          )}
        </div>
        <div className="meeting-info">
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {update && (
              <span className="chip" style={{ background: (TONE_COLORS[update.tone] || [])[0] || "var(--brume)", color: (TONE_COLORS[update.tone] || [])[1] || "var(--navy)", fontSize: 14 }}>
                {update.label}{update.detail ? ` · ${update.detail}` : ""} · {dateFr(update.at)}
              </span>
            )}
            <StatusChip status={p.status} />
            {p.off_market && <span className="chip" style={{ background: "#fff", color: "var(--navy)" }}>Off-market</span>}
          </div>
          <h2>{propertyTitle(p)}</h2>
          <div style={{ color: "var(--on-navy)", fontSize: 18 }}>{placeLabel(p)}</div>
          <div style={{ display: "flex", gap: 14, alignItems: "baseline", flexWrap: "wrap" }}>
            <span className="price" style={{ color: "#fff" }}>{euros(p.current_price)}</span>
            {change != null && Math.abs(change) >= 0.1 && <span className="drop" style={{ fontSize: 16 }}>{pct(change)} (départ {euros(p.initial_price)})</span>}
          </div>
          <div className="meeting-kv">
            {p.surface_m2 ? <div><div className="k">Surface</div>{m2(p.surface_m2)}</div> : null}
            {p.land_m2 ? <div><div className="k">Terrain</div>{m2(p.land_m2)}</div> : null}
            {p.rooms ? <div><div className="k">Pièces / chambres</div>{p.rooms}{p.bedrooms ? ` / ${p.bedrooms}` : ""}</div> : null}
            {p.dpe ? <div><div className="k">DPE</div><Dpe value={p.dpe} label="" /></div> : null}
            {p.commission_ttc ? <div><div className="k">Commission TTC · charge {p.commission_charge}</div>{euros(p.commission_ttc)}</div> : null}
            {p.commission_ttc ? <div><div className="k">Partage</div>{s.holderPct}/{s.otherPct} · {euros(s.otherAmount)} apporteur</div> : null}
            {s.net ? <div><div className="k">Net vendeur</div>{euros(s.net)}</div> : null}
          </div>
          {p.features && <div style={{ color: "var(--on-navy)", fontSize: 16 }}>{p.features}</div>}
        </div>
      </div>
    </div>
  );
}

function SearchSlide({ s }) {
  return (
    <div className="meeting-summary" style={{ alignItems: "flex-start", textAlign: "left", maxWidth: 1000, margin: "0 auto", width: "100%" }}>
      <span className="chip" style={{ background: "var(--brume)", color: "var(--navy)", fontSize: 13 }}>Recherche acquéreur</span>
      <div className="big" style={{ fontSize: "clamp(28px,4vw,48px)" }}>{s.client_label}</div>
      <div style={{ fontSize: 30, fontWeight: 700 }}>{budgetLabel(s)}</div>
      <div style={{ fontSize: 20, color: "var(--on-navy)" }}>
        {[(s.property_types || []).map((t) => TYPES[t]).join(", "), s.rooms_min && `${s.rooms_min}+ pièces`, s.surface_min && `${s.surface_min}+ m²`, (s.secteurs || []).join(", ")].filter(Boolean).join(" · ")}
      </div>
      {s.criteria && <div style={{ fontSize: 18, color: "var(--on-navy)", whiteSpace: "pre-wrap" }}>{s.criteria}</div>}
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <Avatar profile={s.owner} size={46} />
        <div><strong style={{ fontSize: 17 }}>{s.owner?.display_name}</strong><div style={{ color: "var(--on-navy)" }}>{s.owner?.agency}</div></div>
      </div>
    </div>
  );
}
