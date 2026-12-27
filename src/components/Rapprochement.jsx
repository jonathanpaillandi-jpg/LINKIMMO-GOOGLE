import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { supabase } from "../supabase";
import { useApp } from "../context";
import { Avatar, Fold, Icon, Sheet } from "./ui";
import { evaluate } from "../lib/match";
import { timeAgo } from "../lib/format";
import { buyerName } from "./BuyerFields";
import { OtherSearches, SuggestSheet } from "./Matching";

export const whyText = (ev) => [...ev.items].sort((a, b) => (a.status === "ok") - (b.status === "ok")).slice(0, 3)
  .map((it) => it.label + (it.status === "ko" ? " (absent)" : it.status === "ok" ? "" : " à vérifier")).join(", ");
const Pct = ({ ev }) => (ev?.ok ? <b className={ev.score >= 80 ? "good" : ""}>{ev.score}{"\u00a0"}%</b> : null);

// Un membre choisit d'envoyer la référence de son acquéreur au détenteur : ni nom, ni téléphone
export function OfferSheet({ p, s, buyer, onClose, onDone }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const send = async () => {
    setBusy(true); setError(null);
    const { error } = await supabase.rpc("offer_buyer", { p_property: p.id, p_buyer: buyer.id, p_search: s.alone ? null : s.id, p_message: message.trim() || null });
    setBusy(false);
    if (error) return setError(/function|schema cache/.test(error.message) ? "La proposition dans l'application attend la mise à jour v18 de la base." : error.message);
    onDone();
  };
  return createPortal(
    <Sheet title="Proposer cet acquéreur" onClose={onClose} size="narrow"
      footer={<><button className="btn" onClick={onClose}>Annuler</button><button className="btn btn-primary" disabled={busy} onClick={send}>{busy ? "Envoi…" : "Proposer"}</button></>}>
      <section className="section">
        <p>{p.owner?.display_name || "Le détenteur"} reçoit une notification avec votre nom et la référence {buyer.ref || "de l'acquéreur"}. Le nom et le téléphone de {buyerName(buyer)} ne sont pas transmis.</p>
        <label className="field" style={{ margin: "14px 0 0" }}><span>Message (facultatif)</span><textarea rows={3} maxLength={500} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Ex. financement validé, disponible pour visiter samedi" /></label>
        {error && <p className="error">{error}</p>}
      </section>
    </Sheet>, document.body);
}

// Côté détenteur : les acquéreurs potentiels de son réseau, ceux qu'on lui a proposés après vérification, et les propositions écartées
export function OwnerMatches({ p }) {
  const { searches, userId, suggestions = [], offers = [], buyersById = {}, profilesById, openSearch, openMember, reloadSocial } = useApp();
  const [pick, setPick] = useState(null);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const sent = useMemo(() => suggestions.filter((x) => x.property_id === p.id && x.suggested_by === userId), [suggestions, p.id, userId]);
  const received = offers.filter((o) => o.property_id === p.id && o.offered_by !== userId);
  const sentTo = (id) => sent.find((x) => x.search_id === id);
  const active = useMemo(() => searches.filter((s) => s.status === "active").map((s) => ({ s, ev: evaluate(s, p) })), [searches, p]);
  const fits = active.filter((x) => (x.ev.ok || sentTo(x.s.id)) && sentTo(x.s.id)?.status !== "pas_interesse" && !received.some((o) => o.search_id === x.s.id && o.status !== "pas_interesse"))
    .sort((a, b) => Number(!!b.s.urgent) - Number(!!a.s.urgent) || b.ev.score - a.ev.score);
  const open = received.filter((o) => o.status !== "pas_interesse");
  const past = [...received.filter((o) => o.status === "pas_interesse").map((o) => ({ id: o.id, who: o.offered_by, at: o.answered_at || o.created_at, title: "Acquéreur " + (o.buyer_ref || ""), text: "Écarté par vous", search: o.search_id })),
    ...sent.filter((x) => x.status === "pas_interesse").map((x) => ({ id: x.id, who: searches.find((s) => s.id === x.search_id)?.created_by, at: x.answered_at || x.created_at, title: searches.find((s) => s.id === x.search_id)?.client_label || "Recherche supprimée", text: "Votre bien n'a pas été retenu", search: x.search_id }))]
    .sort((a, b) => (a.at < b.at ? 1 : -1));
  const canOffer = p.shared && ["disponible", "sous_offre"].includes(p.status);

  const answer = async (id, status) => {
    setBusy(id); setError(null);
    const { error } = await supabase.rpc("answer_offer", { p_id: id, p_status: status });
    setBusy(null);
    if (error) return setError(error.message);
    reloadSocial?.();
  };

  return (
    <>
      {open.length > 0 && (
        <section className="section">
          <div className="section-title">Acquéreurs proposés <span className="match-pill">{open.length}</span></div>
          {open.map((o) => {
            const who = profilesById[o.offered_by], s = searches.find((x) => x.id === o.search_id);
            return (
              <div key={o.id} className="b-row">
                <div className="b-line">
                  <button className="mc-pro" onClick={() => openMember(o.offered_by)} aria-label={`Voir le profil de ${who?.display_name || "ce membre"}`}><Avatar profile={who} size={38} /></button>
                  <button className="b-main" onClick={() => (s ? openSearch(s.id) : openMember(o.offered_by))}>
                    <span className="b-top"><strong>Acquéreur {o.buyer_ref}</strong>{s && <Pct ev={evaluate(s, p)} />}</span>
                    <span className="b-why">{who?.display_name}, {timeAgo(o.created_at)}</span>
                  </button>
                  {o.status === "interesse" && who?.phone && <a className="btn btn-sm" href={`tel:${who.phone}`}>{Icon.phone(15)} Appeler</a>}
                </div>
                <p className="verdict libre">{Icon.check(15)} <strong>Vérifié</strong> <span>absent de votre liste de clients suivis</span></p>
                {o.message && <p className="b-msg">{o.message}</p>}
                {o.status === "nouveau" ? <div className="match-actions">
                  <button className="btn btn-primary btn-sm" disabled={busy === o.id} onClick={() => answer(o.id, "interesse")}>Intéressé</button>
                  <button className="btn btn-sm" disabled={busy === o.id} onClick={() => answer(o.id, "pas_interesse")}>Écarter</button>
                </div> : <p className="b-why">Vous êtes intéressé. <button className="linklike" disabled={busy === o.id} onClick={() => answer(o.id, "pas_interesse")}>Écarter</button></p>}
              </div>
            );
          })}
          {error && <p className="error">{error}</p>}
        </section>
      )}

      <section className="section">
        <div className="section-title">Acquéreurs potentiels <span className="match-pill">{fits.length}</span></div>
        {!fits.length && <p className="muted small">Aucune recherche de votre réseau ne correspond pour l'instant.</p>}
        {fits.map(({ s, ev }) => {
          const mine = s.created_by === userId, x = sentTo(s.id);
          return (
            <div key={s.id} className="b-row">
              <div className="b-line">
                <button className="b-main" onClick={() => openSearch(s.id)}>
                  <span className="b-top"><strong>{mine && buyersById[s.buyer_id] ? buyerName(buyersById[s.buyer_id]) : s.client_label}</strong><Pct ev={ev} />{s.urgent && <span className="late">Urgent</span>}</span>
                  <span className="b-why">{mine ? "Votre acquéreur" : s.owner?.display_name}, {whyText(ev).toLowerCase()}</span>
                </button>
                {!mine && !x && canOffer && <button className="btn btn-primary btn-sm" onClick={() => setPick(s)}>Proposer</button>}
              </div>
              {x && <p className="b-why">{x.status === "interesse" ? <b className="good">Intéressé par votre bien</b> : `Proposé ${timeAgo(x.created_at)}, en attente de réponse`}</p>}
            </div>
          );
        })}
        {fits.some((x) => x.s.created_by !== userId) && !canOffer && <p className="muted small">Partagez ce bien et passez-le en disponible pour le proposer.</p>}
      </section>
      <OtherSearches p={p} />

      {past.length > 0 && (
        <Fold title="Propositions écartées" count={past.length}>
          {past.map((x) => (
            <div key={x.id} className="n-row"><button onClick={() => (searches.some((s) => s.id === x.search) ? openSearch(x.search) : x.who && openMember(x.who))}>
              <span className="meta"><span>{profilesById[x.who]?.display_name || "Un membre"}</span><span>{timeAgo(x.at)}</span></span>
              <strong>{x.title}</strong><span className="n-txt">{x.text}</span>
            </button></div>
          ))}
        </Fold>
      )}
      {pick && createPortal(<SuggestSheet s={pick} preselect={p.id} onClose={() => setPick(null)} />, document.body)}
    </>
  );
}

// État d'une proposition que j'ai faite au détenteur
export const OfferState = ({ o, p }) => (
  <p className="b-why">{o.status === "interesse" ? <b className="good">{p.owner?.display_name} est intéressé</b> : o.status === "pas_interesse" ? "Proposition non retenue" : "En attente de réponse"}, proposé {timeAgo(o.created_at)}</p>
);
