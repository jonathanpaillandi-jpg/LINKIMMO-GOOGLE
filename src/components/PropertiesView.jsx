import { useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "../context";
import PropertyCard from "./PropertyCard";
import PropertyMap from "./PropertyMap";
import { FField, FilterButton, FilterPanel, IconSwitch, Icon, NewButton } from "./ui";
import { ACTIVE_STATUSES, DPE_LEVELS, STATUSES, TYPES } from "../lib/constants";
import { parseNum } from "../lib/format";
import { buildSectors, loadContours, zoneContains, zoneKind } from "../lib/contours";

const DEFAULT = {
  q: "", type: "", zones: [], min: "", max: "", rooms: "", beds: "", dpe: "", status: "actifs",
  surfMin: "", surfMax: "", landMin: "", landMax: "", ext: "", pool: "", park: "", floor: "", works: "", added: "",
  member: "", only: "", sort: "recent", scope: "",
};

function loadFilters() {
  try {
    const raw = JSON.parse(sessionStorage.getItem("li-filters") || "{}");
    const zones = Array.isArray(raw.zones) ? raw.zones : [];
    // anciens filtres (un secteur et une zone IRIS) repris dans la sélection multiple
    if (raw.secteur && /^[qcv]:/.test(raw.secteur) && !zones.includes(raw.secteur)) zones.push(raw.secteur);
    if (raw.iris && !zones.includes("i:" + raw.iris)) zones.push("i:" + raw.iris);
    const { secteur: _s, iris: _i, ...rest } = raw;
    return { ...DEFAULT, ...rest, zones };
  } catch { return DEFAULT; }
}

const norm = (s) => (s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
// Équipements : champ de la fiche, sinon mention dans le titre ou les atouts (biens saisis avant la fiche détaillée)
const words = (p) => norm([p.title, p.features].join(" "));
const has = {
  jardin: (p) => p.has_garden || p.garden_m2 > 0 || /jardin/.test(words(p)),
  terrasse: (p) => p.has_terrace || /terrasse|balcon/.test(words(p)),
  piscine: (p) => p.has_pool || /piscine/.test(words(p)),
  garage: (p) => p.garage_spaces > 0 || /garage/.test(words(p)),
  parking: (p) => p.parking_spaces > 0 || /parking|stationnement/.test(words(p)),
  ascenseur: (p) => p.has_elevator || /ascenseur/.test(words(p)),
};
// Critères utiles selon le type de bien : un terrain n'a ni chambres ni DPE, un appartement n'a pas de parcelle
const HOUSE = ["surface", "land", "rooms", "beds", "ext", "pool", "park", "floor", "dpe", "works"];
const FIELDS = {
  "": HOUSE, autre: HOUSE, maison: HOUSE, echoppe: HOUSE,
  appartement: ["surface", "rooms", "beds", "floor", "ext", "park", "dpe", "works"],
  immeuble: ["surface", "land", "park", "dpe", "works"],
  terrain: ["land"],
  local: ["surface", "park", "dpe", "works"],
};
const FIELD_KEYS = { surface: ["surfMin", "surfMax"], land: ["landMin", "landMax"] };
const fieldsOf = (type) => FIELDS[type] || HOUSE;
// Changer de type retire les critères qui n'ont plus de sens
const withType = (x, type) => {
  const n = { ...x, type }, keep = fieldsOf(type);
  HOUSE.filter((k) => !keep.includes(k)).forEach((k) => (FIELD_KEYS[k] || [k]).forEach((z) => { n[z] = ""; }));
  if (type === "appartement" && n.ext !== "terrasse") n.ext = "";
  if (["maison", "echoppe"].includes(type) && n.floor !== "rdc") n.floor = "";
  return n;
};
const LABELS = {
  ext: { jardin: "Avec jardin", terrasse: "Terrasse ou balcon", un: "Jardin ou terrasse" },
  park: { garage: "Garage", any: "Garage ou stationnement" },
  floor: { rdc: "Rez-de-chaussée ou plain-pied", etage: "En étage", asc: "Avec ascenseur" },
  works: { sans: "Sans travaux", avec: "Avec travaux" },
  added: { 7: "Ajoutés depuis 7 jours", 30: "Ajoutés depuis 30 jours", 90: "Ajoutés depuis 3 mois" },
};

export default function PropertiesView() {
  const { properties, contacts, userId, editProperty, seen } = useApp();
  const [f, setF] = useState(loadFilters);
  const [view, setView] = useState(() => (window.innerWidth < 860 ? "liste" : "split"));
  const [density, setDensity] = useState(() => { try { return localStorage.getItem("li-density") === "grand" ? "grand" : "moyen"; } catch { return "moyen"; } });
  useEffect(() => { try { localStorage.setItem("li-density", density); } catch { /* */ } }, [density]);
  const [hover, setHover] = useState(null);
  const [showFilters, setShowFilters] = useState(false);
  const mine = f.scope === "mes";
  const show = (k) => fieldsOf(f.type).includes(k);
  // En vue « Les deux », la liste défile dans sa colonne et la carte reste en place
  const splitRef = useRef(null);
  const [splitTop, setSplitTop] = useState(null);
  useEffect(() => {
    if (view !== "split") return;
    const measure = () => {
      const el = splitRef.current;
      if (!el || window.innerWidth < 860) return setSplitTop(null);
      setSplitTop(Math.max(80, el.getBoundingClientRect().top + window.scrollY));
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (splitRef.current?.parentElement) ro.observe(splitRef.current.parentElement);
    window.addEventListener("resize", measure);
    return () => { ro.disconnect(); window.removeEventListener("resize", measure); };
  }, [view]);
  // Carte seule : elle s'arrête au-dessus de la barre du bas, jamais dessous
  const fullRef = useRef(null);
  const [fullH, setFullH] = useState(null);
  useEffect(() => {
    if (view !== "carte") return;
    const measure = () => {
      const el = fullRef.current, nav = document.querySelector(".bottom-nav");
      if (!el) return;
      const bar = nav && getComputedStyle(nav).display !== "none" ? nav.getBoundingClientRect().height : 0;
      setFullH(Math.max(320, Math.round(window.innerHeight - (el.getBoundingClientRect().top + window.scrollY) - bar - 12)));
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (fullRef.current?.parentElement) ro.observe(fullRef.current.parentElement);
    window.addEventListener("resize", measure);
    return () => { ro.disconnect(); window.removeEventListener("resize", measure); };
  }, [view]);
  const [sectors, setSectors] = useState([]);
  const [irisState, setIrisState] = useState("idle");
  const [level, setLevel] = useState(() => { try { return (["communes", "quartiers", "vie", "aucun"].includes(localStorage.getItem("li-map-level3")) && localStorage.getItem("li-map-level3")) || "vie"; } catch { return "quartiers"; } });
  useEffect(() => { try { localStorage.setItem("li-map-level3", level); } catch { /* */ } }, [level]);
  useEffect(() => { loadContours().then((c) => setSectors(buildSectors(c))).catch(() => {}); }, []);
  const needIris = () => {
    if (irisState !== "idle") return;
    setIrisState("loading");
    setIrisState("ok"); // les zones IRIS arrivent avec les autres contours (buildSectors)
  };
  useEffect(() => { if (f.zones.some((z) => z.startsWith("i:"))) needIris(); }, [f.zones]); // eslint-disable-line
  const allZones = sectors;
  const zoneById = useMemo(() => new Map(allZones.map((z) => [z.id, z])), [allZones]);
  const selectedZones = f.zones.map((id) => zoneById.get(id)).filter(Boolean);
  const inZones = (p) => !f.zones.length || selectedZones.some((z) => zoneContains(z, p)) ||
    f.zones.some((id) => id.startsWith("i:") && p.iris_code === id.slice(2));
  const toggleZone = (id) => id && setF((x) => ({ ...x, zones: x.zones.includes(id) ? x.zones.filter((z) => z !== id) : [...x.zones, id] }));
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));

  // Barre de recherche combinée : secteurs proposés pendant la saisie, sinon recherche libre
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [suggestIdx, setSuggestIdx] = useState(0);
  const searchRef = useRef(null);
  const suggestions = useMemo(() => {
    const q = norm(f.q).trim();
    if (q.length < 2) return [];
    const hit = (z) => norm(z.label).includes(q) || (z.commune && norm(z.commune + " " + z.label).includes(q));
    return allZones.filter((z) => !f.zones.includes(z.id) && hit(z))
      .sort((a, b) => Number(!norm(a.label).startsWith(q)) - Number(!norm(b.label).startsWith(q)))
      .slice(0, 8);
  }, [f.q, allZones, f.zones]);
  const pickZone = (z) => { setF((x) => ({ ...x, q: "", zones: [...x.zones, z.id] })); setSuggestOpen(false); setSuggestIdx(0); };
  const onSearchKey = (e) => {
    if (!suggestOpen || !suggestions.length) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setSuggestIdx((i) => Math.min(i + 1, suggestions.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setSuggestIdx((i) => Math.max(i - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); pickZone(suggestions[suggestIdx] || suggestions[0]); }
    else if (e.key === "Escape") setSuggestOpen(false);
  };

  useEffect(() => { try { sessionStorage.setItem("li-filters", JSON.stringify(f)); } catch { /* */ } }, [f]);

  const list = useMemo(() => {
    const min = parseNum(f.min), max = parseNum(f.max), rooms = parseNum(f.rooms), beds = parseNum(f.beds);
    const sMin = parseNum(f.surfMin), sMax = parseNum(f.surfMax), lMin = parseNum(f.landMin), lMax = parseNum(f.landMax);
    const since = f.added ? Date.now() - Number(f.added) * 864e5 : null;
    const dpeIdx = f.dpe ? DPE_LEVELS.indexOf(f.dpe) : -1;
    const q = norm(f.q);
    let r = properties.filter((p) => {
      if (f.status === "actifs" && !ACTIVE_STATUSES.includes(p.status)) return false;
      if (f.status && f.status !== "actifs" && f.status !== "tous" && p.status !== f.status) return false;
      if (f.type && p.property_type !== f.type) return false;
      if (!inZones(p)) return false;
      if (min != null && (p.current_price ?? 0) < min) return false;
      if (max != null && (p.current_price ?? Infinity) > max) return false;
      if (rooms != null && (p.rooms ?? 0) < rooms) return false;
      if (beds != null && (p.bedrooms ?? 0) < beds) return false;
      if (sMin != null && (p.surface_m2 ?? 0) < sMin) return false;
      if (sMax != null && (p.surface_m2 ?? Infinity) > sMax) return false;
      if (lMin != null && (p.land_m2 ?? 0) < lMin) return false;
      if (lMax != null && (p.land_m2 ?? Infinity) > lMax) return false;
      if (f.ext === "jardin" && !has.jardin(p)) return false;
      if (f.ext === "terrasse" && !has.terrasse(p)) return false;
      if (f.ext === "un" && !has.jardin(p) && !has.terrasse(p)) return false;
      if (f.pool && !has.piscine(p)) return false;
      if (f.park === "garage" && !has.garage(p)) return false;
      if (f.park === "any" && !has.garage(p) && !has.parking(p)) return false;
      if (f.floor === "rdc" && !(p.floor_level === 0 || p.single_storey)) return false;
      if (f.floor === "etage" && !(p.floor_level >= 1)) return false;
      if (f.floor === "asc" && !has.ascenseur(p)) return false;
      if (f.works === "sans" && !["neuf", "renove", "bon_etat"].includes(p.condition)) return false;
      if (f.works === "avec" && !["petits_travaux", "gros_travaux"].includes(p.condition)) return false;
      if (since && new Date(p.created_at).getTime() < since) return false;
      if (dpeIdx >= 0 && (!p.dpe || p.dpe === "NC" || DPE_LEVELS.indexOf(p.dpe) > dpeIdx)) return false;
      if (f.member && p.created_by !== f.member) return false;
      if (f.only === "off" && !p.off_market) return false;
      if (f.only === "coeurs" && !p.liked) return false;
      if (f.only === "suivis" && !p.followed) return false;
      if (f.only === "nonvus" && seen && (p.created_by === userId || seen[p.id])) return false;
      if (f.scope === "mes" && p.created_by !== userId) return false;
      if (q) {
        const hay = norm([p.title, p.street, p.city, p.secteur, p.iris_name, p.description, p.features, p.owner?.display_name, p.owner?.agency].join(" "));
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    const by = {
      recent: (a, b) => (b.created_at > a.created_at ? 1 : -1),
      maj: (a, b) => (b.updated_at > a.updated_at ? 1 : -1),
      prix_asc: (a, b) => (a.current_price ?? 0) - (b.current_price ?? 0),
      prix_desc: (a, b) => (b.current_price ?? 0) - (a.current_price ?? 0),
      coeurs: (a, b) => b.likeCount - a.likeCount,
    }[f.sort];
    return [...r].sort(by);
  }, [properties, f, userId, zoneById, seen]); // eslint-disable-line

  // Filtres actifs, visibles même quand le panneau est replié, chacun supprimable d'un clic
  const ONLY = { off: "Off-market", coeurs: "Mes coups de cœur", suivis: "Biens suivis", nonvus: "Pas encore vus" };
  const chips = [
    f.q && ["q", `« ${f.q} »`],
    f.type && ["type", TYPES[f.type] || f.type],
    ...f.zones.map((id) => {
      const z = zoneById.get(id);
      return ["z:" + id, z ? (id.startsWith("i:") ? `IRIS ${z.label}` : z.label) : id.startsWith("i:") ? "Zone IRIS…" : id.slice(2) || "Secteur…"];
    }),
    f.min && ["min", `≥ ${f.min} €`],
    f.max && ["max", `≤ ${f.max} €`],
    f.rooms && ["rooms", `${f.rooms}+ pièces`],
    f.beds && ["beds", `${f.beds}+ chambres`],
    f.surfMin && ["surfMin", `Surface ≥ ${f.surfMin} m²`],
    f.surfMax && ["surfMax", `Surface ≤ ${f.surfMax} m²`],
    f.landMin && ["landMin", `Terrain ≥ ${f.landMin} m²`],
    f.landMax && ["landMax", `Terrain ≤ ${f.landMax} m²`],
    f.ext && ["ext", LABELS.ext[f.ext]],
    f.pool && ["pool", "Piscine"],
    f.park && ["park", LABELS.park[f.park]],
    f.floor && ["floor", LABELS.floor[f.floor]],
    f.works && ["works", LABELS.works[f.works]],
    f.added && ["added", LABELS.added[f.added]],
    f.dpe && ["dpe", f.dpe === "A" ? "DPE A" : `DPE A à ${f.dpe}`],
    f.status !== DEFAULT.status && ["status", f.status === "tous" ? "Tous statuts" : STATUSES[f.status]?.label || f.status],
    f.member && ["member", contacts.find((c) => c.id === f.member)?.display_name || "Membre"],
    f.only && ["only", ONLY[f.only] || f.only],
  ].filter(Boolean);
  const removeFilter = (k) => (k.startsWith("z:") ? toggleZone(k.slice(2)) : k === "type" ? setF((x) => withType(x, "")) : setF((x) => ({ ...x, [k]: DEFAULT[k] })));
  const clearAll = () => setF({ ...DEFAULT, sort: f.sort, scope: f.scope });

  return (
    <div className="page">
      <div className="page-head">
        <h1 className="scope-title">{mine ? "Mes biens" : "Biens du réseau"}</h1>
        <NewButton what="un bien" onClick={() => editProperty(null)} />
        <div className="view-switch scope" role="group" aria-label="Biens à afficher">
          <button className={mine ? "" : "on"} aria-pressed={!mine} onClick={() => set("scope", "")}>Tous</button>
          <button className={mine ? "on" : ""} aria-pressed={mine} onClick={() => set("scope", "mes")}>Mes biens</button>
        </div>
        <IconSwitch label="Affichage" value={view} onChange={setView} items={[["liste", "Grille", Icon.grid(18)], ["carte", "Carte", Icon.map(19)], ["split", "Grille et carte", Icon.split(18), "hide-mobile"]]} />
      </div>

      <div className="toolbar">
        <div className="search-wrap">
          <input ref={searchRef} className="input search" placeholder="Quartier, commune, IRIS, rue, membre…" value={f.q}
            onChange={(e) => { set("q", e.target.value); setSuggestOpen(true); setSuggestIdx(0); }}
            onFocus={() => { needIris(); setSuggestOpen(true); }} onBlur={() => setTimeout(() => setSuggestOpen(false), 150)}
            onKeyDown={onSearchKey} aria-label="Rechercher un secteur ou un bien" role="combobox"
            aria-expanded={suggestOpen && suggestions.length > 0} aria-controls="zone-suggest" aria-autocomplete="list" />
          {suggestOpen && suggestions.length > 0 && (
            <ul className="suggest" id="zone-suggest" role="listbox">
              {suggestions.map((z, i) => (
                <li key={z.id} role="option" aria-selected={i === suggestIdx} className={i === suggestIdx ? "on" : ""}
                  onMouseDown={(e) => { e.preventDefault(); pickZone(z); }} onMouseEnter={() => setSuggestIdx(i)}>
                  <strong>{z.label}</strong><span>{zoneKind(z)}</span>
                </li>
              ))}
              <li className="suggest-foot" aria-hidden="true">Choisir un secteur l'ajoute aux filtres. Sinon, la recherche porte sur le texte des biens.</li>
            </ul>
          )}
        </div>
        <FilterButton count={chips.filter(([k]) => !k.startsWith("z:")).length} open={showFilters} onClick={() => setShowFilters(true)} />
        <span className="tb-count">{list.length} bien{list.length > 1 ? "s" : ""}</span>
        {view !== "carte" && (
          <IconSwitch className="hide-mobile" label="Taille des fiches" value={density} onChange={setDensity} items={[["grand", "Grandes fiches", Icon.big(17)], ["moyen", "Fiches normales", Icon.grid(17)]]} />
        )}
      </div>

      <FilterPanel open={showFilters} onClose={() => setShowFilters(false)} count={chips.length} onClear={clearAll} result={`Voir ${list.length} bien${list.length > 1 ? "s" : ""}`}>
        <FField label="Type de bien" wide><div className="type-chips" role="group" aria-label="Type de bien">
          {[["", "Tous"], ...Object.entries(TYPES)].map(([k, l]) => <button key={k} type="button" className={f.type === k ? "on" : ""} aria-pressed={f.type === k} onClick={() => setF((x) => withType(x, k))}>{l}</button>)}
        </div></FField>
        <FField label="Prix (€)"><div className="ff-pair">
          <input className="input" placeholder="min" inputMode="numeric" value={f.min} onChange={(e) => set("min", e.target.value)} aria-label="Prix minimum" />
          <input className="input" placeholder="max" inputMode="numeric" value={f.max} onChange={(e) => set("max", e.target.value)} aria-label="Prix maximum" />
        </div></FField>
        {show("surface") && <FField label="Surface (m²)"><div className="ff-pair">
          <input className="input" inputMode="numeric" placeholder="min" value={f.surfMin} onChange={(e) => set("surfMin", e.target.value.replace(/\D/g, ""))} aria-label="Surface minimum" />
          <input className="input" inputMode="numeric" placeholder="max" value={f.surfMax} onChange={(e) => set("surfMax", e.target.value.replace(/\D/g, ""))} aria-label="Surface maximum" />
        </div></FField>}
        {show("land") && <FField label="Terrain (m²)"><div className="ff-pair">
          <input className="input" inputMode="numeric" placeholder="min" value={f.landMin} onChange={(e) => set("landMin", e.target.value.replace(/\D/g, ""))} aria-label="Terrain minimum" />
          <input className="input" inputMode="numeric" placeholder="max" value={f.landMax} onChange={(e) => set("landMax", e.target.value.replace(/\D/g, ""))} aria-label="Terrain maximum" />
        </div></FField>}
        {show("rooms") && <FField label="Pièces"><select value={f.rooms} onChange={(e) => set("rooms", e.target.value)}><option value="">Indifférent</option>{[1, 2, 3, 4, 5, 6, 7].map((n) => <option key={n} value={n}>{n} et plus</option>)}</select></FField>}
        {show("beds") && <FField label="Chambres"><select value={f.beds} onChange={(e) => set("beds", e.target.value)}><option value="">Indifférent</option>{[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n} et plus</option>)}</select></FField>}
        {show("ext") && <FField label="Extérieur"><select value={f.ext} onChange={(e) => set("ext", e.target.value)}><option value="">Indifférent</option>{Object.entries(LABELS.ext).filter(([k]) => f.type !== "appartement" || k === "terrasse").map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></FField>}
        {show("floor") && <FField label={["maison", "echoppe"].includes(f.type) ? "Niveaux" : "Étage"}><select value={f.floor} onChange={(e) => set("floor", e.target.value)}><option value="">Indifférent</option>{Object.entries(LABELS.floor).filter(([k]) => !["maison", "echoppe"].includes(f.type) || k === "rdc").map(([k, l]) => <option key={k} value={k}>{k !== "rdc" ? l : ["maison", "echoppe"].includes(f.type) ? "De plain-pied" : f.type === "appartement" ? "Rez-de-chaussée" : l}</option>)}</select></FField>}
        {show("park") && <FField label="Stationnement"><select value={f.park} onChange={(e) => set("park", e.target.value)}><option value="">Indifférent</option>{Object.entries(LABELS.park).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></FField>}
        {show("pool") && <FField label="Piscine"><label className={"toggle-chip" + (f.pool ? " on" : "")}><input type="checkbox" checked={!!f.pool} onChange={(e) => set("pool", e.target.checked ? "1" : "")} /> Avec piscine</label></FField>}
        {show("dpe") && <FField label="DPE"><select value={f.dpe} onChange={(e) => set("dpe", e.target.value)}><option value="">Indifférent</option>{DPE_LEVELS.map((d) => <option key={d} value={d}>{d === "A" ? "A" : `A à ${d}`}</option>)}</select></FField>}
        {show("works") && <FField label="Travaux"><select value={f.works} onChange={(e) => set("works", e.target.value)}><option value="">Indifférent</option>{Object.entries(LABELS.works).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></FField>}
        <FField label="Statut"><select value={f.status} onChange={(e) => set("status", e.target.value)}><option value="actifs">En cours</option><option value="tous">Tous statuts</option>{Object.entries(STATUSES).map(([k, st]) => <option key={k} value={k}>{st.label}</option>)}</select></FField>
        <FField label="Ajoutés depuis"><select value={f.added} onChange={(e) => set("added", e.target.value)}><option value="">Toujours</option>{Object.entries(LABELS.added).map(([k, l]) => <option key={k} value={k}>{l.replace("Ajoutés depuis ", "")}</option>)}</select></FField>
        <FField label="Membre"><select value={f.member} onChange={(e) => set("member", e.target.value)}><option value="">Tous</option>{contacts.map((m) => <option key={m.id} value={m.id}>{m.display_name}</option>)}</select></FField>
        <FField label="Sélection"><select value={f.only} onChange={(e) => set("only", e.target.value)}><option value="">Tous les biens</option>{seen && <option value="nonvus">Pas encore vus</option>}<option value="off">Off-market</option><option value="suivis">Biens suivis</option></select></FField>
        <FField label="Trier par"><select value={f.sort} onChange={(e) => set("sort", e.target.value)}><option value="recent">Plus récents</option><option value="maj">Mis à jour</option><option value="prix_asc">Prix croissant</option><option value="prix_desc">Prix décroissant</option></select></FField>
      </FilterPanel>

      {chips.length > 0 && (
        <div className="active-filters" aria-label="Filtres actifs">
          {chips.map(([k, l]) => (
            <button key={k} className="filter-chip" onClick={() => removeFilter(k)} aria-label={`Retirer le filtre ${l}`}>{l} <span aria-hidden="true">✕</span></button>
          ))}
          {chips.length > 1 && <button className="btn btn-ghost btn-sm" onClick={clearAll}>Tout effacer</button>}
        </div>
      )}

      {view === "carte" ? (
        <div className="map-full" ref={fullRef} style={fullH ? { height: fullH } : undefined}><PropertyMap properties={list} focusId={hover} onHover={setHover} zones={allZones} selectedZones={selectedZones} level={level} onLevel={setLevel} onToggleZone={toggleZone} irisState={irisState} /></div>
      ) : (
        <div className={view === "split" ? "split" : ""} ref={splitRef} style={view === "split" && splitTop != null ? { height: `calc(100dvh - ${splitTop}px - 14px)` } : undefined}>
          <div className="list-col">
            {list.length === 0 ? (
              <div className="empty">
                {mine && !properties.some((p) => p.created_by === userId) ? (
                  <>
                    <p>Vous n'avez pas encore de bien.</p>
                    <button className="btn btn-primary" style={{ marginTop: 12 }} onClick={() => editProperty(null)}>Ajouter un bien</button>
                  </>
                ) : properties.length === 0 ? (
                  <>
                    <p>Aucun bien pour l'instant.</p>
                    <button className="btn btn-primary" style={{ marginTop: 12 }} onClick={() => editProperty(null)}>Ajouter le premier bien</button>
                  </>
                ) : (
                  <div className="empty-filters">
                    <p><strong>Aucun bien ne correspond à ces {chips.length > 1 ? `${chips.length} filtres` : "filtres"}.</strong></p>
                    <p className="muted small" style={{ margin: "6px 0 12px" }}>Retirez un filtre ci-dessus (✕) : la liste se met à jour aussitôt.</p>
                    {chips.length > 0 && <button className="btn btn-sm" onClick={clearAll}>Tout effacer</button>}
                  </div>
                )}
              </div>
            ) : (
              <div className={"cards d-" + density}>{list.map((p) => <PropertyCard key={p.id} p={p} activity={mine} focused={hover === p.id} onHover={setHover} />)}</div>
            )}
          </div>
          {view === "split" && <div className="map-col"><PropertyMap properties={list} focusId={hover} onHover={setHover} zones={allZones} selectedZones={selectedZones} level={level} onLevel={setLevel} onToggleZone={toggleZone} irisState={irisState} /></div>}
        </div>
      )}
    </div>
  );
}
