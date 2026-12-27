import { useState } from "react";
import { useApp } from "../context";
import { FollowButton, PersonRow, Pills } from "./ui";
import PropertyCard from "./PropertyCard";
import { SearchList } from "./SearchesView";
import { ACTIONS } from "./BuyersView";
import { buyerName } from "./BuyerFields";
import { euros, propertyTitle, timeAgo } from "../lib/format";

const ANSWER = { nouveau: ["En attente", ""], interesse: ["Intéressé", "propose"], pas_interesse: ["Pas intéressé", "ecarte"] };

// Tout ce que je suis : les biens, les recherches, et les propositions en cours dans les deux sens
export default function FollowsView() {
  const { properties, searches, suggestions = [], actions = [], buyersById = {}, userId, profilesById, openSearch, openProperty } = useApp();
  const [tab, setTab] = useState("biens");
  const followedProps = properties.filter((p) => p.followed && p.created_by !== userId);
  const followedSearches = searches.filter((s) => s.followed && s.created_by !== userId);
  const prop = (id) => properties.find((p) => p.id === id), search = (id) => searches.find((s) => s.id === id);
  const sent = suggestions.filter((x) => x.suggested_by === userId);
  const received = suggestions.filter((x) => x.suggested_by !== userId);
  // Mes acquéreurs proposés : le dernier geste pour chaque couple acquéreur et bien
  const seen = new Set();
  const buyers = actions.filter((a) => {
    const k = a.search_id + a.property_id;
    if (seen.has(k)) return false;
    seen.add(k);
    return ["contacte", "propose"].includes(a.action);
  });
  const count = { biens: followedProps.length, recherches: followedSearches.length, propositions: sent.length + received.length + buyers.length };
  const Status = ({ s }) => { const [l, c] = ANSWER[s] || ANSWER.nouveau; return <span className={"act-tag " + c}>{l}</span>; };
  const block = (title, list, row) => list.length > 0 && <section className="h-sec" key={title}><div className="h-head"><h2>{title} <span>{list.length}</span></h2></div><div className="h-rows">{list.map(row)}</div></section>;

  return (
    <div className="page">
      <div className="page-head"><div><h1>Suivis</h1><p>Les biens et recherches dont vous suivez les changements, et vos propositions en cours.</p></div></div>
      <Pills label="Type de suivi" value={tab} onChange={setTab} items={[["biens", `Biens (${count.biens})`], ["recherches", `Recherches (${count.recherches})`], ["propositions", `Propositions (${count.propositions})`]]} />
      {tab === "biens" && (count.biens ? <div className="cards d-moyen">{followedProps.map((p) => <PropertyCard key={p.id} p={p} />)}</div>
        : <div className="empty">Aucun bien suivi. Touchez l'étoile d'un bien pour être averti d'une baisse de prix ou d'un changement de statut.</div>)}
      {tab === "recherches" && (count.recherches ? <SearchList items={followedSearches} />
        : <div className="empty">Aucune recherche suivie. Touchez l'étoile d'une recherche pour être averti d'un changement de budget ou de statut.</div>)}
      {tab === "propositions" && (count.propositions ? <>
        {block("Biens que l'on m'a proposés", received, (x) => { const p = prop(x.property_id); return (
          <PersonRow key={x.id} profile={profilesById[x.suggested_by]} onClick={() => openSearch(x.search_id)} action={p && <FollowButton p={p} size={27} />}>
            {p ? `${propertyTitle(p)}, ${euros(p.current_price) || "prix à préciser"}` : "Bien retiré"}<span className="muted">pour {search(x.search_id)?.client_label || "une recherche supprimée"} · {timeAgo(x.created_at)}</span><span><Status s={x.status} /></span>
          </PersonRow>); })}
        {block("Biens que j'ai proposés", sent, (x) => { const s = search(x.search_id), p = prop(x.property_id); return (
          <PersonRow key={x.id} profile={s?.owner} onClick={() => s && openSearch(s.id)} action={s && <FollowButton s={s} size={27} />}>
            {p ? propertyTitle(p) : "Bien"}<span className="muted">pour {s?.client_label || "une recherche supprimée"} · {timeAgo(x.created_at)}</span><span><Status s={x.status} /></span>
          </PersonRow>); })}
        {block("Mes acquéreurs proposés", buyers, (a) => { const p = prop(a.property_id), s = search(a.search_id), b = s?.buyer_id && buyersById[s.buyer_id]; return (
          <PersonRow key={a.id} profile={p?.owner} onClick={() => (p ? openProperty(p.id) : s && openSearch(s.id))} action={p && <FollowButton p={p} size={27} />}>
            {p ? propertyTitle(p) : a.property_label || "Bien supprimé"}<span className="muted">{b ? buyerName(b) : s?.client_label} · {ACTIONS[a.action]} {timeAgo(a.created_at)}</span>
          </PersonRow>); })}
      </> : <div className="empty">Aucune proposition en cours.</div>)}
    </div>
  );
}
