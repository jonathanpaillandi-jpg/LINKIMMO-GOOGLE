import { supabase } from "../supabase";
import { useMemo, useState } from "react";
import { useApp } from "../context";
import { ANON, Confirm, Icon } from "./ui";
import { useNotifications } from "./NotificationsView";
import { propertyTitle, timeAgo } from "../lib/format";
import { evaluate } from "../lib/match";
import { isProductEvent } from "../lib/journal";
import { nextPresentation, presentationLabel } from "../lib/presentation";
import { buyerName } from "./BuyerFields";
import MatchRow, { MatchCard, PhotoRow, Place } from "./MatchRow";
import NewsRow from "./NewsRow";
import { budgetTitle, searchZones } from "./SearchesView";
import { InstallBanner } from "./AppSetup";

const DAY = 864e5;
const capital = (t) => t.replace(/^./, (c) => c.toUpperCase());

// Accueil « Aujourd'hui » : tout ce qui concerne le membre, relié aux bonnes fiches
export default function HomeView() {
  const app = useApp();
  const { me, userId, properties, searches, events, settings, buyersById = {}, actions = [], suggestions = [], offers = [], features,
    openProperty, openMember, go, editSearch, profilesById, reloadActions } = app;
  const { items, pending } = useNotifications();
  const [all, setAll] = useState({});               // rubriques dépliées par « Voir tout »
  const [discard, setDiscard] = useState(null);
  const [busy, setBusy] = useState(false);

  const myProps = properties.filter((p) => p.created_by === userId);
  const myActive = myProps.filter((p) => ["disponible", "sous_offre", "compromis"].includes(p.status));
  const mySearches = searches.filter((s) => s.created_by === userId && s.status === "active");
  const handled = new Set(actions.map((a) => a.search_id + a.property_id));

  // Pour mes acquéreurs : biens du réseau compatibles, pas encore traités
  const forMyBuyers = useMemo(() => {
    const out = [];
    for (const s of mySearches) for (const p of properties) {
      if (p.created_by === userId || handled.has(s.id + p.id)) continue;
      const ev = evaluate(s, p);
      if (ev.ok) out.push({ s, p, ev });
    }
    // Urgents d'abord, puis client par client, du meilleur rapprochement au moins bon
    const best = {};
    out.forEach((x) => { best[x.s.id] = Math.max(best[x.s.id] || 0, x.ev.score); });
    return out.sort((a, b) => Number(!!b.s.urgent) - Number(!!a.s.urgent) || best[b.s.id] - best[a.s.id] || (a.s.id < b.s.id ? -1 : a.s.id > b.s.id ? 1 : 0) || b.ev.score - a.ev.score);
  }, [mySearches, properties, userId, actions]); // eslint-disable-line

  // Pour mes biens : recherches de confrères compatibles, que je n'ai pas encore proposées
  const forMyProps = useMemo(() => {
    const sent = new Set(suggestions.filter((x) => x.suggested_by === userId).map((x) => x.search_id + x.property_id));
    const out = [];
    for (const p of myActive.filter((x) => x.shared)) for (const s of searches) {
      if (s.created_by === userId || s.status !== "active" || sent.has(s.id + p.id)) continue;
      const ev = evaluate(s, p);
      if (ev.ok) out.push({ s, p, ev });
    }
    return out.sort((a, b) => Number(!!b.s.urgent) - Number(!!a.s.urgent) || b.ev.score - a.ev.score);
  }, [myActive, searches, suggestions, userId]);

  const received = suggestions.filter((x) => x.status === "nouveau" && searches.some((s) => s.id === x.search_id && s.created_by === userId));
  const news = events.filter((e) => isProductEvent(e) && e.actor_id !== userId && Date.now() - new Date(e.created_at).getTime() < 7 * DAY);
  const pres = nextPresentation(settings);
  const presSoon = features.meeting && pres && pres.getTime() > Date.now() - DAY && pres.getTime() - Date.now() < 8 * DAY;
  const nbPres = myProps.filter((p) => p.in_presentation).length + searches.filter((s) => s.created_by === userId && s.in_presentation).length;
  const hour = new Date().getHours();

  const discardOne = async () => {
    setBusy(true);
    const { error } = await supabase.from("search_property_actions").insert({ search_id: discard.s.id, property_id: discard.p.id, property_label: propertyTitle(discard.p), action: "ecarte" });
    setBusy(false);
    if (error) return alert("Impossible d'écarter ce bien : " + error.message);
    setDiscard(null);
    reloadActions?.();
  };

  // Chaque rubrique montre directement ses premières fiches ; une rubrique vide n'apparaît pas
  const sections = [
    { id: "todo", label: "À traiter", items: [
      ...pending.map((q) => {
        const p = properties.find((x) => x.id === q.property_id);
        return (
          <PhotoRow key={q.id} p={p} pro={profilesById[q.author_id] || ANON} onClick={() => go("/bien/" + q.property_id + "/questions")} onPro={() => openMember(q.author_id)}>
            <strong className="mr-name">« {q.question?.slice(0, 110)} »</strong>
            <span className="mr-title">{propertyTitle(p || {})}</span>
            <span className="mr-when">{timeAgo(q.created_at)}</span>
          </PhotoRow>
        );
      }),
      ...offers.filter((o) => o.status === "nouveau" && o.offered_by !== userId).map((o) => {
        const p = properties.find((y) => y.id === o.property_id);
        return (
          <PhotoRow key={o.id} p={p} pro={profilesById[o.offered_by]} onClick={() => go("/bien/" + o.property_id + "/rapprochement")} onPro={() => openMember(o.offered_by)}>
            <strong className="mr-name">Acquéreur {o.buyer_ref} proposé</strong>
            <span className="mr-title">{propertyTitle(p || {})}</span>
            <span className="mr-when">{timeAgo(o.created_at)}</span>
          </PhotoRow>
        );
      }),
      ...received.map((x) => {
        const p = properties.find((y) => y.id === x.property_id);
        const s = searches.find((y) => y.id === x.search_id);
        const open = () => go("/recherche/" + x.search_id + "/biens");
        return p && s ? (
          <MatchRow key={x.id} p={p} who={buyerName(buyersById[s.buyer_id]) || s.client_label} score={evaluate(s, p).score} urgent={s.urgent}
            pro={profilesById[x.suggested_by]} onClick={open} onPro={() => openMember(x.suggested_by)} />
        ) : (
          <PhotoRow key={x.id} p={p} pro={profilesById[x.suggested_by]} onClick={open} onPro={() => openMember(x.suggested_by)}>
            <strong className="mr-name">Un bien</strong><span className="mr-when">{timeAgo(x.created_at)}</span>
          </PhotoRow>
        );
      }),
    ] },
    // Vérifier ouvre la fiche : on s'assure d'abord que le détenteur ne connaît pas l'acquéreur
    { id: "buyers", label: "Biens pour mes acquéreurs", cards: true, items: forMyBuyers.map(({ s, p, ev }) => (
      <MatchCard key={s.id + p.id} p={p} who={buyerName(buyersById[s.buyer_id]) || s.client_label} score={ev.score} urgent={s.urgent}
        onOpen={() => openProperty(p.id)} onPro={() => openMember(p.created_by)} onVerify={() => go("/bien/" + p.id + "/rapprochement")} onDiscard={() => setDiscard({ s, p })} />
    )) },
    // Le nom de l'acquéreur d'un confrère reste privé : on montre sa recherche
    { id: "conf", label: "Recherches pour mes biens", items: forMyProps.map(({ s, p, ev }) => {
      const places = searchZones(s, userId).filter((z) => !z.alt).map((z) => z.label);
      return (
        <MatchRow key={s.id + p.id} p={p} who={s.client_label} score={ev.score} urgent={s.urgent}
          pro={s.owner} onClick={() => go("/recherche/" + s.id + "/biens")} onPro={() => openMember(s.created_by)}>
          <span className="mr-facts"><strong>{budgetTitle(s)}</strong></span>
          <Place>{(places.length ? places : s.secteurs || []).slice(0, 2).join(", ") || "Secteur à préciser"}</Place>
          <span className="mr-mine">Votre bien : {propertyTitle(p)}</span>
        </MatchRow>
      );
    }) },
    { id: "news", label: "Nouveau sur le réseau", more: () => go("/journal"), items: news.map((e) => <NewsRow key={e.id} e={e} onClick={() => e.property_id && openProperty(e.property_id)} />) },
  ].filter((x) => x.items.length);

  return (
    <div className="page home" style={{ maxWidth: 760 }}>
      <div className="page-head">
        <h1>{hour < 18 ? "Bonjour" : "Bonsoir"} {me.display_name?.split(" ")[0]}</h1>
        <span className="home-date">{capital(new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }))}</span>
      </div>

      {presSoon && (
        <button className="home-banner" onClick={() => go("/reunion")}>
          {Icon.screen(20)}
          <span><strong>Réunion {presentationLabel(pres)}</strong><br />
            <span className="small">{nbPres ? `Vous présentez ${nbPres} bien(s) ou recherche(s).` : "Vous n'avez encore rien sélectionné à présenter."}</span></span>
          <span className="home-banner-go">Préparer →</span>
        </button>
      )}

      {sections.map((x) => {
        const list = all[x.id] ? x.items : x.items.slice(0, 2);
        return (
          <section key={x.id} className="h-sec" aria-label={x.label}>
            <div className="h-head">
              <h2>{x.label} <span>{x.items.length}</span></h2>
              {x.items.length > 2 && <button onClick={x.more || (() => setAll((a) => ({ ...a, [x.id]: !a[x.id] })))}>{all[x.id] ? "Réduire" : "Voir tout"}</button>}
            </div>
            <div className={x.cards ? "h-cards" : "h-rows"}>{list}</div>
          </section>
        );
      })}
      {!sections.length && mySearches.length > 0 && <p className="h-empty">Tout est à jour. Les nouveaux rapprochements apparaîtront ici.</p>}
      {!mySearches.length && <p className="h-empty">Ajoutez vos acquéreurs pour voir les biens qui leur correspondent. <button className="linklike" onClick={() => editSearch(null)}>Créer une recherche</button></p>}
      {discard && <Confirm title="Écarter ce bien ?" busy={busy} confirmLabel="Écarter" onCancel={() => setDiscard(null)} onConfirm={discardOne}
        text={`${propertyTitle(discard.p)} ne sera plus proposé pour ${buyerName(buyersById[discard.s.buyer_id]) || discard.s.client_label}. Vous le retrouverez dans les biens écartés de sa recherche.`} />}
      <InstallBanner />
      {items.length === 0 && myProps.length === 0 && mySearches.length === 0 && (
        <p className="muted small" style={{ marginTop: 12 }}>Pour démarrer : ajoutez un bien (le plus simple est de coller le lien de son annonce), puis vos acquéreurs et leurs recherches.</p>
      )}
    </div>
  );
}
