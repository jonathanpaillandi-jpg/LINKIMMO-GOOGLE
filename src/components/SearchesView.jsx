import { useEffect, useMemo, useState } from "react";
import { useApp } from "../context";
import { Avatar, FField, FilterButton, FilterPanel, FollowButton, Icon, NewButton, Pills, SendButton } from "./ui";
import { Pic } from "./KeyFacts";
import { FINANCING, SEARCH_STATUSES, TYPES } from "../lib/constants";
import { euros, parseNum, propertyTitle, shortEuros, timeAgo } from "../lib/format";
import { matches, matchingProperties, zoneLabel } from "../lib/match";
import { buyerName } from "./BuyerFields";

// Secteurs d'une recherche ; les secondaires ne sont montrés aux autres membres que si le créateur l'a choisi
export const searchZones = (s, viewerId) => [
  ...(s.zones || []).map((id) => ({ id, label: zoneLabel(s, id).replace(/ \(.*\)$/, ""), alt: false })),
  ...((s.show_alt_zones === false && s.created_by !== viewerId) ? [] : (s.zones_alt || []).map((id) => ({ id, label: zoneLabel(s, id).replace(/ \(.*\)$/, ""), alt: true }))),
];

export function budgetLabel(s) {
  if (s.budget_min && s.budget_max) return `${shortEuros(s.budget_min)} à ${shortEuros(s.budget_max)}`;
  if (s.budget_max) return `jusqu'à ${euros(s.budget_max)}`;
  return "Budget non précisé";
}

export const typesLabel = (s) => (s.property_types || []).map((k, i) => (i ? TYPES[k].toLowerCase() : TYPES[k])).join(", ").replace(/, ([^,]*)$/, " ou $1") || "Tous types de biens";

// Budget écrit comme un prix : « 850 000 € max »
export function budgetTitle(s) {
  const lo = Number(s.budget_min), hi = Number(s.budget_max);
  if (lo && hi) return `${lo.toLocaleString("fr-FR")} à ${euros(hi)}`;
  if (hi) return `${euros(hi)} max`;
  return lo ? `Dès ${euros(lo)}` : "Budget à préciser";
}

// Une recherche, présentée comme un bien : le contexte, le type, le budget, les repères, puis qui cherche
function useSearchFacts(s) {
  const { properties, userId, buyersById = {}, excludedFor } = useApp();
  const n = useMemo(() => matchingProperties(s, properties, excludedFor?.(s.id)).length, [s, properties, excludedFor]);
  const zones = searchZones(s, userId);
  const places = zones.length ? zones.filter((z) => !z.alt).concat(zones.filter((z) => z.alt)).map((z) => z.label) : s.secteurs || [];
  const mine = s.created_by === userId;
  const buyer = mine && s.buyer_id ? buyersById[s.buyer_id] : null;
  const facts = [
    s.surface_min && ["surface", `${s.surface_min} m²`, "Surface minimum"], s.bedrooms_min && ["chambres", `${s.bedrooms_min}+`, "Chambres minimum"],
    !s.bedrooms_min && s.rooms_min && ["pieces", `${s.rooms_min}+`, "Pièces minimum"], s.land_min && ["terrain", `${s.land_min} m²`, "Terrain minimum"],
    ["valide", "comptant"].includes(s.financing) && ["finance", s.financing === "valide" ? "Financé" : "Comptant", FINANCING[s.financing]],
  ].filter(Boolean);
  const place = places.slice(0, 2).join(", ") + (places.length > 2 ? ` et ${places.length - 2} autre${places.length > 3 ? "s" : ""}` : "");
  return { n, mine, buyer, facts, place };
}

const Facts = ({ facts }) => facts.map(([k, v, l]) => <span key={k} className="mf" title={l}><Pic k={k} size={18} /><span className="sr">{l} : </span>{v}</span>);
const fits = (n) => (n ? `${n} bien${n > 1 ? "s" : ""} compatible${n > 1 ? "s" : ""}` : "Aucun bien compatible");

function Who({ s, mine, buyer, hideOwner }) {
  const { openSearch, openBuyer, openMember } = useApp();
  if (mine && !hideOwner) return <button className="foot-pro" onClick={() => (buyer ? openBuyer(buyer.id) : openSearch(s.id))}>{Icon.lock(15)}<span>{buyer ? buyerName(buyer) : "Acquéreur à relier"}</span></button>;
  if (hideOwner) return <span className="foot-pro" />;
  return <button className="foot-pro" onClick={() => openMember(s.created_by)}><Avatar profile={s.owner} size={26} /><span>{s.owner?.display_name}</span></button>;
}

export function SearchCard({ s, hideOwner }) {
  const { openSearch } = useApp();
  const { n, mine, buyer, facts, place } = useSearchFacts(s);
  return (
    <article className="q-card">
      <button className="q-main" onClick={() => openSearch(s.id)}>
        <span className="meta">
          {s.urgent && <span className="late">Urgent</span>}
          {s.status !== "active" && <span>{SEARCH_STATUSES[s.status]?.label}</span>}
          <span className="meta-place">{place || "Secteur à préciser"}</span>
          <span className="meta-seen">{timeAgo(s.updated_at || s.created_at)}</span>
        </span>
        <span className="card-title">{typesLabel(s)}</span>
        <span className="q-budget">{budgetTitle(s)}</span>
        {facts.length > 0 && <span className="specs"><Facts facts={facts} /></span>}
        <span className={"q-match" + (n ? "" : " none")}>{fits(n)}</span>
      </button>
      <div className="card-foot">
        <Who s={s} mine={mine} buyer={buyer} hideOwner={hideOwner} />
        <FollowButton s={s} size={20} />
        <SendButton s={s} />
      </div>
    </article>
  );
}

// Tablette et ordinateur : une recherche par ligne
function SearchRow({ s }) {
  const { openSearch } = useApp();
  const { n, mine, buyer, facts, place } = useSearchFacts(s);
  return (
    <div className="qr" role="row">
      <button className="qr-main" role="cell" onClick={() => openSearch(s.id)}><strong>{typesLabel(s)}</strong><span>{s.urgent && <span className="late">Urgent</span>}{s.status !== "active" && <span>{SEARCH_STATUSES[s.status]?.label}</span>}<span>{timeAgo(s.updated_at || s.created_at)}</span></span></button>
      <span role="cell" className="qr-place">{place || "À préciser"}</span>
      <strong role="cell" className="qr-budget">{budgetTitle(s)}</strong>
      <span role="cell" className="specs">{facts.length ? <Facts facts={facts} /> : "Aucun"}</span>
      <span role="cell" className={"q-match" + (n ? "" : " none")}>{n ? `${n} bien${n > 1 ? "s" : ""}` : "Aucun"}</span>
      <span role="cell" className="qr-who"><Who s={s} mine={mine} buyer={buyer} /></span>
      <span role="cell" className="qr-acts"><FollowButton s={s} size={20} /><SendButton s={s} /></span>
    </div>
  );
}

const WIDE = "(min-width: 700px)";
function useWide() {
  const [wide, setWide] = useState(() => window.matchMedia(WIDE).matches);
  useEffect(() => { const m = window.matchMedia(WIDE), f = () => setWide(m.matches); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, []);
  return wide;
}

// page : la liste occupe toute la page, elle passe donc en lignes sur un grand écran
export function SearchList({ items, hideOwner, page }) {
  const wide = useWide();
  const list = [...items].sort((a, b) => Number(!!b.urgent) - Number(!!a.urgent));
  if (page && wide) return (
    <div className="q-table" role="table" aria-label="Recherches">
      <div className="qr qr-head" role="row">{["Recherche", "Secteur", "Budget", "Critères", "Compatibles", "Pour", ""].map((x) => <span key={x} role="columnheader">{x}</span>)}</div>
      {list.map((s) => <SearchRow key={s.id} s={s} />)}
    </div>
  );
  return <div className="q-list">{list.map((s) => <SearchCard key={s.id} s={s} hideOwner={hideOwner} />)}</div>;
}

const norm = (x) => (x || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const EMPTY = { q: "", type: "", secteur: "", price: "", member: "", financing: "", forProperty: "", status: "" };

export default function SearchesView() {
  const { searches, userId, editSearch, properties, contacts } = useApp();
  const [scope, setScope] = useState("toutes");
  const [f, setF] = useState(EMPTY);
  const [showFilters, setShowFilters] = useState(false);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const myProps = properties.filter((p) => p.created_by === userId);
  const target = properties.find((p) => p.id === f.forProperty);
  const activeCount = Object.values(f).filter(Boolean).length;

  const list = useMemo(() => searches.filter((s) => {
    if (scope === "toutes" && !f.status && s.status !== "active") return false;
    if (f.status && s.status !== f.status) return false;
    if (scope === "mes" && s.created_by !== userId) return false;
    if (f.q && !norm([s.client_label, s.criteria, s.owner?.display_name, ...(s.secteurs || []), ...searchZones(s).map((z) => z.label)].join(" ")).includes(norm(f.q))) return false;
    if (f.type && s.property_types?.length && !s.property_types.includes(f.type)) return false;
    if (f.secteur && (s.secteurs?.length || s.zones?.length) && ![...(s.secteurs || []), ...searchZones(s).map((z) => z.label)].some((x) => norm(x).includes(norm(f.secteur)))) return false;
    const price = parseNum(f.price);
    if (price != null) {
      if (s.budget_max && price > Number(s.budget_max) * (1 + (s.budget_tolerance_pct != null ? Number(s.budget_tolerance_pct) : 5) / 100)) return false;
      if (s.budget_min && price < Number(s.budget_min) * 0.85) return false;
    }
    if (f.member && s.created_by !== f.member) return false;
    if (f.financing && s.financing !== f.financing) return false;
    if (target && !matches(s, target)) return false;
    return true;
  }), [searches, scope, userId, f, target]);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Recherches</h1>
          <p>Les acquéreurs que les membres cherchent à satisfaire, rapprochés automatiquement des biens du réseau.</p>
        </div>
        <NewButton what="une recherche" onClick={() => editSearch(null)} />
      </div>
      <Pills label="Recherches" value={scope} onChange={setScope} items={[["toutes", "Toutes"], ["mes", "Mes recherches"]]} />
        <div className="toolbar" style={{ marginTop: 10 }}>
          <div className="search-wrap"><input className="input search" placeholder="Critères, secteur, membre…" value={f.q} onChange={(e) => set("q", e.target.value)} aria-label="Rechercher une recherche" /></div>
          <FilterButton count={activeCount - (f.q ? 1 : 0)} open={showFilters} onClick={() => setShowFilters(true)} />
          <span className="tb-count">{list.length} recherche{list.length > 1 ? "s" : ""}</span>
        </div>
      <FilterPanel open={showFilters} onClose={() => setShowFilters(false)} count={activeCount} onClear={() => setF(EMPTY)} result={`Voir ${list.length} recherche${list.length > 1 ? "s" : ""}`}>
        <FField label="Compatibles avec mon bien" wide><select value={f.forProperty} onChange={(e) => set("forProperty", e.target.value)}><option value="">Tous mes biens</option>{myProps.map((p) => <option key={p.id} value={p.id}>{propertyTitle(p)}{p.current_price ? ` · ${shortEuros(p.current_price)}` : ""}</option>)}</select></FField>
        <FField label="Pour un bien à (€)"><input className="input" inputMode="numeric" value={f.price} onChange={(e) => set("price", e.target.value)} /></FField>
        <FField label="Type"><select value={f.type} onChange={(e) => set("type", e.target.value)}><option value="">Tous types</option>{Object.entries(TYPES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></FField>
        <FField label="Secteur"><input className="input" placeholder="Ex. Caudéran" value={f.secteur} onChange={(e) => set("secteur", e.target.value)} /></FField>
        <FField label="Financement"><select value={f.financing} onChange={(e) => set("financing", e.target.value)}><option value="">Tous</option>{Object.entries(FINANCING).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></FField>
        <FField label="Statut"><select value={f.status} onChange={(e) => set("status", e.target.value)}><option value="">En cours</option>{Object.entries(SEARCH_STATUSES).map(([k, st]) => <option key={k} value={k}>{st.label}</option>)}</select></FField>
        <FField label="Membre"><select value={f.member} onChange={(e) => set("member", e.target.value)}><option value="">Tous</option>{contacts.map((p) => <option key={p.id} value={p.id}>{p.display_name}</option>)}</select></FField>
      </FilterPanel>
      {list.length === 0 ? <div className="empty">Aucune recherche ne correspond.</div> : (
        <SearchList items={list} page />
      )}
    </div>
  );
}
