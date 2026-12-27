import NewsRow from "./NewsRow";
import { useEffect, useMemo, useState } from "react";
import { useApp } from "../context";
import WeeklySummary from "./WeeklySummary";
import { FField, FilterButton, FilterPanel, Pills } from "./ui";
import { STATUSES } from "../lib/constants";
import { euros, pct, pctChange } from "../lib/format";
import { matches } from "../lib/match";
import { isProductEvent } from "../lib/journal";

const RESULT_LABEL = { deja: "déjà proposé ou visité", possible: "nom proche déjà enregistré", libre: "non proposé" };

export function eventText(e, app, { short = false } = {}) {
  const d = e.data || {};
  const who = app.profilesById[e.actor_id]?.display_name || "Un membre";
  const label = d.label || "un bien";
  switch (e.type) {
    case "bien_ajoute":
      return short ? `Partagé à ${euros(d.price)}` : `${who} a partagé ${label}${d.price ? ` à ${euros(d.price)}` : ""}`;
    case "prix": {
      const c = pctChange(d.old, d.new);
      const what = c != null && c < 0 ? "Baisse de prix" : "Hausse de prix";
      return `${what}${short ? "" : ` sur ${label}`} : ${euros(d.old)} → ${euros(d.new)}${c != null ? ` (${pct(c)})` : ""}`;
    }
    case "commission": {
      const parts = [];
      if (d.old_split !== d.new_split) parts.push(`partage ${d.old_split}/${100 - d.old_split} → ${d.new_split}/${100 - d.new_split}`);
      if (d.old_ttc !== d.new_ttc) parts.push(`commission ${euros(d.old_ttc) || "–"} → ${euros(d.new_ttc) || "–"}`);
      if (d.old_charge !== d.new_charge) parts.push(`charge ${d.new_charge}`);
      return `Commission modifiée${short ? "" : ` sur ${label}`} : ${parts.join(", ")}`;
    }
    case "statut":
      return short ? `Statut : ${STATUSES[d.new]?.label}` : `${label} est passé « ${STATUSES[d.new]?.label || d.new} »`;
    case "off_market":
      return short ? (d.new ? "Passé en off-market" : "N'est plus off-market") : `${label} ${d.new ? "est passé en off-market" : "n'est plus off-market"}`;
    case "coeur":
      return `${who} a mis un cœur${short ? "" : ` à ${label}`}`;
    case "bien_retire":
      return `${label} n'est plus partagé`;
    case "bien_supprime":
      return `${label} a été supprimé`;
    case "recherche_ajoutee":
      return `${who} a publié une recherche : ${label}${d.budget_max ? ` (jusqu'à ${euros(d.budget_max)})` : ""}`;
    case "commentaire":
      return `${who} a commenté la recherche ${label} : « ${d.excerpt} »`;
    case "verification":
      return `${who} a vérifié un acquéreur${short ? "" : ` sur ${label}`} : ${RESULT_LABEL[d.result] || d.result}`;
    case "demande_maj_acquereurs":
      return `${who} demande la mise à jour de la liste de clients suivis${short ? "" : ` pour ${label}`}`;
    case "maj_acquereurs":
      return `${who} a mis à jour sa liste de clients suivis${short ? "" : ` pour ${label}`}`;
    case "question":
      return `Question${short ? "" : ` sur ${label}`} : « ${d.excerpt} »`;
    case "reponse":
      return `${who} a répondu${short ? "" : ` sur ${label}`} à « ${d.excerpt} »`;
    case "faq":
      return `${who} a ajouté une réponse à la FAQ${short ? "" : ` de ${label}`} : « ${d.excerpt} »`;
    case "partenaire_ajoute":
      return `${who} a ajouté un partenaire recommandé : ${label} (${d.profession})`;
    case "recommandation":
      return `${who} recommande ${label} (${d.profession})${d.excerpt ? ` : « ${d.excerpt} »` : ""}`;
    default:
      return label;
  }
}

// Filtres du journal, conservés d'une visite à l'autre
export const JOURNAL_DAYS = 7;
const J_DEFAULT = { tab: "alertes", kind: "", member: "", search: "", period: "" };
const J_KINDS = { new: "Nouveaux", prix: "Prix", avancee: "Offres et ventes", retrait: "Retraits" };
const kindOf = (e) => {
  if (e.type === "bien_ajoute") return "new";
  if (e.type === "prix") return "prix";
  if (e.type === "statut") return ["sous_offre", "compromis", "vendu"].includes(e.data?.new) ? "avancee" : e.data?.new === "retire" ? "retrait" : "avancee";
  if (e.type === "bien_retire" || e.type === "bien_supprime") return "retrait";
  return "";
};
const loadJ = () => {
  try {
    const j = { ...J_DEFAULT, ...JSON.parse(localStorage.getItem("li-journal-filters") || "{}") };
    if (!["", "1", "3"].includes(j.period)) j.period = "";
    return j;
  } catch { return J_DEFAULT; }
};

export default function JournalView() {
  const app = useApp();
  const { events, properties, searches, userId, me, markJournalSeen, openProperty, openSearch, openPartner, contacts = [] } = app;
  const [jf, setJf] = useState(loadJ);
  useEffect(() => { try { localStorage.setItem("li-journal-filters", JSON.stringify(jf)); } catch { /* */ } }, [jf]);
  const setJ = (k, v) => setJf((x) => ({ ...x, [k]: v }));
  const [jOpen, setJOpen] = useState(false);
  const tab = jf.tab;
  const activeJ = ["member", "search", "period"].filter((k) => jf[k]).length;
  const [seenAt] = useState(() => new Date(me.journal_seen_at).getTime());
  const mySearches = useMemo(() => searches.filter((s) => s.created_by === userId), [searches, userId]);

  useEffect(() => { markJournalSeen(); }, []); // eslint-disable-line

  const list = useMemo(() => {
    // Fil du marché du réseau ; ce qui vous concerne personnellement est dans les notifications (cloche)
    // Le journal ne garde que les 7 derniers jours (la base purge le reste chaque nuit)
    const week = Date.now() - JOURNAL_DAYS * 864e5;
    let l = events.filter((e) => isProductEvent(e) && new Date(e.created_at).getTime() >= week);
    if (jf.kind) l = l.filter((e) => kindOf(e) === jf.kind);
    if (jf.member) l = l.filter((e) => e.actor_id === jf.member || properties.find((p) => p.id === e.property_id)?.created_by === jf.member);
    if (jf.period) { const t = Date.now() - Number(jf.period) * 864e5; l = l.filter((e) => new Date(e.created_at).getTime() >= t); }
    if (jf.search) {
      const s = mySearches.find((x) => x.id === jf.search);
      l = s ? l.filter((e) => { const p = properties.find((x) => x.id === e.property_id); return p && matches(s, p); }) : l;
    }
    return l;
  }, [events, tab, userId, properties, mySearches, jf]);

  const open = (e) => {
    if (e.property_id && properties.some((p) => p.id === e.property_id)) openProperty(e.property_id);
    else if (e.search_id) openSearch(e.search_id);
    else if (e.data?.partner_id) openPartner(e.data.partner_id);
  };

  return (
    <div className="page" style={{ maxWidth: 860 }}>
      <div className="page-head">
        <div>
          <h1>Journal</h1>
          <p>Le fil du marché sur les 7 derniers jours : nouveaux biens, prix, offres, compromis, ventes et retraits. Ce qui vous concerne est dans la cloche.</p>
        </div>
        {app.features.meeting && (app.isFounder || app.isAdmin) && <WeeklySummary />}
      </div>
      <Pills label="Type de nouvelle" value={jf.kind} onChange={(v) => setJ("kind", v)} items={[["", "Tout"], ...Object.entries(J_KINDS)]} />
      <div className="toolbar">
        <FilterButton count={activeJ} open={jOpen} onClick={() => setJOpen(true)} />
        <span className="tb-count">{list.length} mise{list.length > 1 ? "s" : ""} à jour</span>
      </div>
      <FilterPanel open={jOpen} onClose={() => setJOpen(false)} count={activeJ} onClear={() => setJf((x) => ({ ...J_DEFAULT, tab: x.tab, kind: x.kind }))} result={`Voir ${list.length} mise${list.length > 1 ? "s" : ""} à jour`}>
        <FField label="Correspond à ma recherche"><select value={jf.search} onChange={(e) => setJ("search", e.target.value)}><option value="">Toutes</option>{mySearches.map((x) => <option key={x.id} value={x.id}>{x.client_label}</option>)}</select></FField>
        <FField label="Membre"><select value={jf.member} onChange={(e) => setJ("member", e.target.value)}><option value="">Tous</option>{contacts.map((p) => <option key={p.id} value={p.id}>{p.display_name}</option>)}</select></FField>
        <FField label="Période"><select value={jf.period} onChange={(e) => setJ("period", e.target.value)}><option value="">7 derniers jours</option><option value="1">Dernières 24 h</option><option value="3">3 derniers jours</option></select></FField>
      </FilterPanel>
      {list.length === 0 ? (
        <div className="empty">Rien pour ces filtres. Ce qui vous concerne personnellement (vos biens, vos recherches, les biens que vous suivez) est dans les notifications.</div>
      ) : (
        <div className="lines j-lines">
          {list.map((e) => (
            <NewsRow key={e.id} e={e} label={eventText(e, app)} onClick={() => open(e)} unread={e.actor_id !== userId && new Date(e.created_at).getTime() > seenAt} />
          ))}
        </div>
      )}
    </div>
  );
}
