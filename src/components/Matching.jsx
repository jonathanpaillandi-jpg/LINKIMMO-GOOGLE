import { createPortal } from "react-dom";
import { useMemo, useState } from "react";
import { supabase } from "../supabase";
import { useApp } from "../context";
import { FollowButton, Sheet, placeLabel } from "./ui";
import { dateTimeFr, euros, propertyTitle } from "../lib/format";
import { evaluate } from "../lib/match";

// Sur mon bien : le proposer à la recherche d'un confrère, même hors critères
export function OtherSearches({ p }) {
  const { searches, userId, suggestions = [] } = useApp();
  const [pick, setPick] = useState("");
  const list = useMemo(() => {
    const sent = new Set(suggestions.filter((x) => x.suggested_by === userId && x.property_id === p.id).map((x) => x.search_id));
    return searches.filter((s) => s.created_by !== userId && s.status === "active" && !sent.has(s.id) && !evaluate(s, p).ok);
  }, [searches, suggestions, userId, p]);
  if (!list.length || !p.shared || !["disponible", "sous_offre"].includes(p.status)) return null;
  const s = list.find((x) => x.id === pick);
  return (
    <section className="section">
      <label className="field" style={{ margin: 0 }}><span>Proposer ce bien à une autre recherche, même hors critères</span>
        <select value={pick} onChange={(e) => setPick(e.target.value)}>
          <option value="">Choisir une recherche…</option>
          {list.map((x) => <option key={x.id} value={x.id}>{[x.owner?.display_name, x.client_label].filter(Boolean).join(", ")}</option>)}
        </select>
      </label>
      {s && createPortal(<SuggestSheet s={s} preselect={p.id} onClose={() => setPick("")} />, document.body)}
    </section>
  );
}

// Proposer un de mes biens pour la recherche d'un confrère, dans l'outil (le confrère est notifié). preselect : ce bien seulement
export function SuggestSheet({ s, onClose, preselect }) {
  const { properties, userId, suggestions = [], reloadSocial } = useApp();
  const mine = useMemo(() => properties
    .filter((p) => (!preselect || p.id === preselect) && p.created_by === userId && p.shared && ["disponible", "sous_offre"].includes(p.status))
    .map((p) => ({ p, ev: evaluate(s, p) }))
    .sort((a, b) => Number(b.ev.ok) - Number(a.ev.ok) || b.ev.score - a.ev.score), [properties, userId, s, preselect]);
  const done = new Set(suggestions.filter((x) => x.search_id === s.id && x.suggested_by === userId).map((x) => x.property_id));
  const [pick, setPick] = useState(() => preselect || mine.find((x) => !done.has(x.p.id))?.p.id || "");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [ok, setOk] = useState(false);
  const send = async () => {
    if (!pick) return setError("Choisissez un bien.");
    setBusy(true); setError(null);
    const { error } = await supabase.rpc("suggest_property", { p_search: s.id, p_property: pick, p_message: msg.trim() || null });
    setBusy(false);
    if (error) return setError(/function|suggest_property/.test(error.message) && !/Vous|Ce bien|Recherche/.test(error.message) ? "Fonction pas encore activée : exécutez migration_v10.sql dans Supabase." : error.message);
    setOk(true);
    reloadSocial?.();
  };
  return (
    <Sheet title={preselect ? "Proposer ce bien" : "Proposer un de mes biens"} onClose={onClose} size="medium" locked
      footer={ok ? <button className="btn btn-primary" onClick={onClose}>Fermer</button>
        : <><button className="btn" onClick={onClose}>Annuler</button><button className="btn btn-primary" onClick={send} disabled={busy || !pick}>{busy ? "…" : "Envoyer la proposition"}</button></>}>
      <section className="section">
        <p className="muted small" style={{ marginBottom: 10 }}>Pour « {s.client_label} ». Le confrère reçoit une notification et peut répondre « intéressé » ou « pas intéressé ».</p>
        {ok ? <p className="ok-text">Proposition envoyée.</p> : mine.length === 0 ? <p className="muted">Vous n'avez aucun bien partagé disponible.</p> : (
          <div className="pick-list">
            {mine.map(({ p, ev }) => (
              <label key={p.id} className={"pick-row" + (pick === p.id ? " on" : "") + (done.has(p.id) ? " done" : "")}>
                <input type="radio" name="pick" checked={pick === p.id} disabled={done.has(p.id)} onChange={() => setPick(p.id)} />
                <span style={{ flex: 1, minWidth: 0 }}><strong>{propertyTitle(p)}</strong><span className="muted small" style={{ display: "block" }}>{placeLabel(p)} · {euros(p.current_price)}</span></span>
                {done.has(p.id) ? <span className="muted small">déjà proposé</span>
                  : ev.ok ? <span className={"score" + (ev.score < 80 ? " mid" : "")}>{ev.score} %</span>
                  : <span className="muted small" title={ev.items.filter((i) => i.status === "ko").map((i) => i.label).join(", ")}>hors critères</span>}
              </label>
            ))}
          </div>
        )}
        {!ok && mine.length > 0 && <label className="field" style={{ marginTop: 12 }}><span>Message (facultatif)</span><textarea rows={2} value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="Ex. visite possible samedi, vendeur ouvert à la négociation" /></label>}
        {error && <p className="error">{error}</p>}
      </section>
    </Sheet>
  );
}

// Sur ma recherche : les biens que des confrères m'ont proposés
export function ReceivedSuggestions({ s }) {
  const { suggestions = [], properties, profilesById, openProperty, reloadSocial } = useApp();
  const list = suggestions.filter((x) => x.search_id === s.id);
  const [busy, setBusy] = useState(null);
  if (!list.length) return null;
  const answer = async (id, status) => {
    setBusy(id);
    const { error } = await supabase.rpc("answer_suggestion", { p_id: id, p_status: status });
    setBusy(null);
    if (error) return alert(error.message);
    reloadSocial?.();
  };
  return (
    <section className="section">
      <div className="section-title">Biens proposés par des confrères <span className="match-pill">{list.length}</span></div>
      {list.map((x) => {
        const p = properties.find((y) => y.id === x.property_id);
        return (
          <div key={x.id} className="match-row">
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
              <button className="linklike" style={{ textAlign: "left" }} onClick={() => p && openProperty(p.id)}>
                <strong>{p ? propertyTitle(p) : "Bien"}</strong>
                <span className="muted small" style={{ display: "block" }}>{profilesById[x.suggested_by]?.display_name} · {dateTimeFr(x.created_at)}{p ? ` · ${euros(p.current_price)}` : ""}</span>
              </button>
              {x.status !== "nouveau" && <span className={"act-tag " + (x.status === "interesse" ? "propose" : "ecarte")}>{x.status === "interesse" ? "Intéressé" : "Pas intéressé"}</span>}
              {p && <FollowButton p={p} size={27} />}
            </div>
            {x.message && <p className="small" style={{ marginTop: 4 }}>« {x.message} »</p>}
            {x.status === "nouveau" && (
              <div className="match-actions">
                <button className="btn btn-primary btn-sm" disabled={busy === x.id} onClick={() => answer(x.id, "interesse")}>Intéressé</button>
                <button className="btn btn-sm" disabled={busy === x.id} onClick={() => answer(x.id, "pas_interesse")}>Pas intéressé</button>
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}
