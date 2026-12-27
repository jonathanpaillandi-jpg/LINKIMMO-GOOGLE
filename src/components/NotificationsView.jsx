import { useEffect, useMemo, useState } from "react";
import { supabase } from "../supabase";
import { useApp } from "../context";
import { nextPresentation, presentationDayEnd, presentationLabel } from "../lib/presentation";
import { Avatar, Icon, Pills } from "./ui";
import { PushToggle } from "./AppSetup";
import { euros, propertyTitle, timeAgo } from "../lib/format";
import { SEARCH_STATUSES, STATUSES } from "../lib/constants";
import { matches } from "../lib/match";

const KINDS = { biens: "Biens", recherches: "Recherches", questions: "Questions" };

// Notifications personnelles : ce qui touche vos biens, vos recherches et vos questions
export function useNotifications() {
  const { events, properties, searches, questions, userId, me, actions = [], settings, features } = useApp();
  return useMemo(() => {
    const mine = new Set(properties.filter((p) => p.created_by === userId).map((p) => p.id));
    const mySearches = searches.filter((s) => s.created_by === userId);
    const mySearchIds = new Set(mySearches.map((s) => s.id));
    const items = [];
    const discarded = new Set(actions.filter((a) => a.action === "ecarte").map((a) => a.search_id + a.property_id));
    for (const e of events) {
      if (e.actor_id === userId) continue;
      const d = e.data || {};
      const hitOf = (p) => mySearches.find((x) => x.status === "active" && new Date(x.created_at) <= new Date(e.created_at) && !discarded.has(x.id + p.id) && matches(x, p));
      const add = (kind, title, detail, highlight) => items.push({ e, kind, title, detail, highlight });
      const forMe = e.audience === userId;
      if (e.type === "coeur" && mine.has(e.property_id)) add("biens", "Votre bien est suivi", d.label);
      else if (e.type === "question" && mine.has(e.property_id)) add("questions", "Question sur votre bien", `${d.label} : « ${d.excerpt} »`);
      else if (e.type === "envoi" && forMe) add(d.kind === "recherche" ? "recherches" : "biens", `Vous envoie ${{ recherche: "une recherche", partenaire: "un partenaire" }[d.kind] || "un bien"}`, `${d.label}${d.message ? ` : « ${d.message} »` : ""}`);
      else if (e.type === "acquereur_propose" && forMe) add("biens", "Un acquéreur vous est proposé", `${d.ref || "Acquéreur"} pour ${d.label}${d.message ? ` : « ${d.message} »` : ""}`, true);
      else if (e.type === "reponse_acquereur" && forMe) add("biens", d.status === "interesse" ? "Intéressé par votre acquéreur" : "Acquéreur non retenu", `${d.ref || "Acquéreur"} pour ${d.label}`, d.status === "interesse");
      else if (e.type === "demande_maj_acquereurs" && forMe) add("biens", "Liste d'acquéreurs à mettre à jour", d.label, true);
      else if (e.type === "maj_acquereurs" && forMe) add("biens", "Liste d'acquéreurs à jour", `${d.label} : vous pouvez vérifier votre acquéreur.`);
      else if (e.type === "proposition_bien" && forMe) add("recherches", "Un bien vous est proposé", `${d.label}, pour votre recherche ${d.search_label}${d.message ? ` : « ${d.message} »` : ""}`, true);
      else if (e.type === "reponse_proposition" && forMe) add("recherches", d.status === "interesse" ? "Intéressé par votre bien" : "Pas intéressé par votre bien", `${d.label}, pour la recherche ${d.search_label}`, d.status === "interesse");
      else if (["prix", "statut", "bien_retire"].includes(e.type) && e.property_id && !mine.has(e.property_id) && properties.find((x) => x.id === e.property_id)?.followed)
        add("biens", e.type === "prix" ? (Number(d.new) < Number(d.old) ? "Baisse de prix" : "Prix modifié") : e.type === "statut" ? `Bien passé en « ${STATUSES[d.new]?.label || d.new} »` : "Bien retiré",
          e.type === "prix" ? `${d.label} passe de ${euros(d.old)} à ${euros(d.new)}.` : d.label);
      else if (e.type === "reponse" && (forMe || d.asker === userId)) add("questions", "Réponse à votre question", d.label);
      else if (e.type === "question_recherche" && forMe) add("questions", "Question sur votre recherche", `${d.label} : « ${d.excerpt} »`, true);
      else if (e.type === "reponse_recherche" && forMe) add("questions", "Réponse à votre question", `Recherche ${d.label}`);
      else if (e.type === "recherche_maj" && forMe) add("recherches", "Recherche suivie modifiée", `${d.label}${d.budget ? `, budget ${euros(d.budget)}` : ""}${d.status ? `, ${(SEARCH_STATUSES[d.status]?.label || d.status).toLowerCase()}` : ""}${d.urgent ? ", urgente" : ""}`);
      else if (["recherche_supprimee", "suivi_supprime"].includes(e.type) && forMe) add(e.type === "suivi_supprime" ? "biens" : "recherches", e.type === "suivi_supprime" ? "Bien suivi supprimé" : "Recherche suivie supprimée", d.label);
      else if (e.type === "commentaire" && mySearchIds.has(e.search_id)) add("recherches", "Commentaire sur votre recherche", `${d.label} : « ${d.excerpt} »`);
      else if (e.type === "bien_ajoute" && e.property_id) {
        const p = properties.find((x) => x.id === e.property_id);
        if (!p) continue;
        const hit = hitOf(p);
        add(hit ? "recherches" : "biens", hit ? "Un bien pour votre recherche" : "Nouveau bien partagé", hit ? `${d.label}, pour ${hit.client_label}` : d.label, !!hit);
      } else if (e.type === "prix" && e.property_id && Number(d.new) < Number(d.old)) {
        const p = properties.find((x) => x.id === e.property_id);
        const hit = p && hitOf(p);
        if (hit) add("recherches", "Baisse de prix pour votre recherche", `${d.label} à ${euros(d.new)}, pour ${hit.client_label}`, true);
      }
    }
    // Rappel 24 h avant la présentation : choisir ses biens et ses recherches
    const pres = nextPresentation(settings);
    if (features.meeting && pres && Date.now() >= pres.getTime() - 864e5 && Date.now() < presentationDayEnd(pres).getTime()) {
      const nb = properties.filter((p) => p.created_by === userId && p.in_presentation).length + searches.filter((s) => s.created_by === userId && s.in_presentation).length;
      items.unshift({ e: { id: "pres-" + pres.toISOString(), created_at: new Date(pres.getTime() - 864e5).toISOString(), type: "presentation" }, kind: "", system: true,
        title: `Présentation ${presentationLabel(pres)}`, detail: `${nb ? `Vous présentez ${nb} bien(s) ou recherche(s). Vérifiez votre sélection.` : "Sélectionnez les biens et recherches que vous souhaitez présenter."}`, highlight: !nb });
    }
    const seen = new Date(me?.notifications_seen_at || 0).getTime();
    const unread = items.filter((x) => new Date(x.e.created_at).getTime() > seen).length;
    const pending = (questions || []).filter((q) => !q.answer && mine.has(q.property_id));
    return { items, unread, pending, count: unread + pending.length, seen };
  }, [events, properties, searches, questions, userId, me, actions, settings, features.meeting]);
}

export default function NotificationsView() {
  const app = useApp();
  const { profilesById, properties, openProperty, openSearch, openMember, openPartner, markNotificationsSeen, reload, go } = app;
  const { items, pending, seen } = useNotifications();
  const [seenAt] = useState(seen);
  const [kind, setKind] = useState("");
  useEffect(() => { markNotificationsSeen(); }, []); // eslint-disable-line
  const list = kind ? items.filter((x) => x.kind === kind) : items;

  const open = (e) => {
    if (e.type === "proposition_bien" && e.search_id) return openSearch(e.search_id);
    if (e.data?.partner_id) return openPartner(e.data.partner_id);
    if (["acquereur_propose", "reponse_acquereur"].includes(e.type)) return go("/bien/" + e.property_id + "/rapprochement");
    if (e.type === "demande_maj_acquereurs") return go("/bien/" + e.property_id + "/gestion");
    if (e.property_id && properties.some((p) => p.id === e.property_id)) openProperty(e.property_id);
    else if (e.search_id) openSearch(e.search_id);
  };

  return (
    <div className="page" style={{ maxWidth: 860 }}>
      <div className="page-head">
        <div>
          <h1>Notifications</h1>
          <p>Ce qui concerne vos biens et vos recherches : questions, favoris, vérifications, biens partagés avec vous.</p>
        </div>
      </div>

      {pending.length > 0 && (
        <section className="h-sec">
          <div className="h-head"><h2>À traiter <span>{pending.length}</span></h2></div>
          <div className="h-rows">{pending.map((q) => <PendingQuestion key={q.id} q={q} onDone={reload} />)}</div>
        </section>
      )}

      <Pills label="Type de notification" value={kind} onChange={(k) => setKind(k)} items={[["", "Tout"], ...Object.entries(KINDS)]} />
      {list.length === 0 ? <div className="empty">Rien pour l'instant.</div> : (
        <div className="h-rows n-list">
          {list.map(({ e, title, detail, highlight, system }) => {
            const actor = profilesById[e.actor_id], unread = new Date(e.created_at).getTime() > seenAt;
            return (
              <div key={e.id} className="n-row">
                <button onClick={() => (system ? go("/reunion") : open(e))}>
                  <span className="meta"><span>{system ? "Rappel" : actor?.display_name || "Un membre"}</span>{!system && <span>{timeAgo(e.created_at)}</span>}{unread && <span className="n-dot" title="Nouveau"><span className="sr">Nouveau</span></span>}</span>
                  <strong className={highlight ? "good" : ""}>{title}</strong>
                  <span className="n-txt">{detail}</span>
                </button>
                {system ? <span className="round-ic">{Icon.screen(18)}</span> : <button className="mc-pro" onClick={() => openMember(e.actor_id)} aria-label={`Voir le profil de ${actor?.display_name || "ce membre"}`}><Avatar profile={actor} size={34} /></button>}
              </div>
            );
          })}
        </div>
      )}
      <PushToggle />
    </div>
  );
}

function PendingQuestion({ q, onDone }) {
  const { properties, profilesById, openProperty } = useApp();
  const p = properties.find((x) => x.id === q.property_id);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const send = async (e) => {
    e.preventDefault();
    if (!answer.trim()) return;
    setBusy(true);
    const { error } = await supabase.rpc("answer_question", { p_id: q.id, p_answer: answer.trim() });
    setBusy(false);
    if (error) return setError(error.message);
    onDone();
  };
  return (
    <form className="n-row n-ask" onSubmit={send}>
      <button type="button" onClick={() => openProperty(q.property_id)}>
        <span className="meta"><span>{profilesById[q.author_id]?.display_name || "Un membre"}</span><span>{timeAgo(q.created_at)}</span></span>
        <strong>« {q.question} »</strong>
        <span className="n-txt">{p ? propertyTitle(p) : "Voir le bien"}</span>
      </button>
      <div className="cm-form">
        <input className="input" value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Votre réponse" aria-label="Réponse" />
        <button className="btn btn-primary btn-sm" disabled={busy || !answer.trim()}>{busy ? "…" : "Répondre"}</button>
      </div>
      {error && <p className="error">{error}</p>}
    </form>
  );
}
