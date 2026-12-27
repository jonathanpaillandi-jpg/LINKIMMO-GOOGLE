// Rapprochement entre une recherche acquéreur et un bien (lot 5).
// Critères éliminatoires : type, secteurs, budget (avec la tolérance de la recherche), surface, chambres,
// pièces, terrain, état accepté, et les critères marqués « Impératif ».
// Les critères « Souhaité » et « Flexible » font baisser le score sans éliminer le bien.
// Une information absente de la fiche n'élimine jamais : elle est signalée « à vérifier ».
import { pointInFeature } from "./contours";
import { WISHES } from "./constants";

const norm = (s) => (s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

// Contours connus des secteurs (quartiers, communes, IRIS), enregistrés dès qu'ils sont chargés
const ZONES = new Map();
export function registerZones(list) { (list || []).forEach((z) => z?.id && ZONES.set(z.id, z)); }
export const zoneLabel = (search, id) => search?.zone_labels?.[id] || ZONES.get(id)?.label || id.replace(/^[qcvi]:/, "");

function inZone(id, p, label) {
  if (id.startsWith("i:") && p.iris_code) return p.iris_code === id.slice(2);
  const z = ZONES.get(id);
  if (z?.feature && p.lat != null && p.lng != null) return pointInFeature(p.lat, p.lng, z.feature);
  // contours pas encore chargés : comparaison des noms
  const place = norm([p.secteur, p.city, p.iris_name].filter(Boolean).join(" "));
  return !!label && place.includes(norm(label));
}

const words = (p) => norm([p.title, p.features].join(" "));
const qual = (p, k) => (p.qualities || []).includes(k) || null;
// true = présent, false = absent (renseigné), null = inconnu
const FEATURE = {
  jardin: (p) => (p.has_garden || p.garden_m2 > 0 || /jardin/.test(words(p)) ? true : p.has_garden === false ? false : null),
  terrasse: (p) => (p.has_terrace || /terrasse|balcon/.test(words(p)) ? true : p.has_terrace === false ? false : null),
  piscine: (p) => (p.has_pool || /piscine/.test(words(p)) ? true : p.has_pool === false ? false : null),
  garage: (p) => (p.garage_spaces > 0 || /garage/.test(words(p)) ? true : p.garage_spaces === 0 ? false : null),
  stationnement: (p) => (p.parking_spaces > 0 || p.garage_spaces > 0 || /parking|stationnement/.test(words(p)) ? true : p.parking_spaces === 0 ? false : null),
  bureau: (p) => (p.has_office ? true : p.has_office === false ? false : null),
  plain_pied: (p) => (p.single_storey ? true : p.single_storey === false ? false : null),
  ascenseur: (p) => (p.has_elevator || /ascenseur/.test(words(p)) ? true : p.has_elevator === false ? false : null),
  calme: (p) => qual(p, "calme"),
  lumineux: (p) => qual(p, "lumineux"),
  sans_vis_a_vis: (p) => qual(p, "sans_vis_a_vis"),
  charme_ancien: (p) => qual(p, "charme_ancien"),
  energie: (p) => (["A", "B", "C"].includes(p.dpe) ? true : ["E", "F", "G"].includes(p.dpe) ? false : null),
};
const AMOUNT = { jardin: (p) => p.garden_m2, garage: (p) => p.garage_spaces, stationnement: (p) => (p.parking_spaces || 0) + (p.garage_spaces || 0) };

export function evaluate(search, p) {
  const items = [];
  let ok = true, score = 100;
  const add = (label, status, hard, penalty = 0) => {
    items.push({ label, status, hard });
    if (status === "ko" && hard) ok = false;
    score -= penalty;
  };
  if (!["disponible", "sous_offre"].includes(p.status) || search.status === "trouvee") return { ok: false, score: 0, items };

  if (search.property_types?.length) add("Type de bien", search.property_types.includes(p.property_type) ? "ok" : "ko", true);

  // Secteurs prioritaires et alternatifs (anciennes recherches : liste de secteurs en texte)
  const P = search.zones || [], A = search.zones_alt || [];
  if (P.length || A.length) {
    if (P.some((id) => inZone(id, p, zoneLabel(search, id)))) add("Secteur prioritaire", "ok", true);
    else if (A.some((id) => inZone(id, p, zoneLabel(search, id)))) add("Secteur secondaire", "ok", true, 10);
    else add("Secteur", "ko", true);
  } else if (search.secteurs?.length) {
    const place = norm([p.secteur, p.city, p.iris_name].filter(Boolean).join(" "));
    add("Secteur", search.secteurs.some((x) => place.includes(norm(x).split(" / ")[0])) ? "ok" : "ko", true);
  }

  const price = Number(p.current_price || 0);
  const tol = search.budget_tolerance_pct != null ? Number(search.budget_tolerance_pct) : 5;
  if (search.budget_max && price) {
    const max = Number(search.budget_max);
    if (price <= max) add("Budget", "ok", true);
    else add(`Budget (dans la tolérance de ${tol} %)`, price <= max * (1 + tol / 100) ? "ok" : "ko", true, 5);
  }
  if (search.budget_min && price && price < Number(search.budget_min) * 0.85) add("Budget minimum", "ko", true);

  const ge = (label, val, min, factor = 1) => {
    if (!min) return;
    if (val == null || val === "") return add(label, "na", true);
    add(label, Number(val) >= Number(min) * factor ? "ok" : "ko", true);
  };
  ge("Surface habitable", p.surface_m2, search.surface_min, 0.95);
  ge("Chambres", p.bedrooms, search.bedrooms_min);
  ge("Pièces", p.rooms, search.rooms_min);
  ge("Terrain", p.land_m2, search.land_min, 0.95);
  if (search.surface_ideal && p.surface_m2 && Number(p.surface_m2) < Number(search.surface_ideal)) score -= 5;
  if (search.conditions?.length) add("État du bien", p.condition ? (search.conditions.includes(p.condition) ? "ok" : "ko") : "na", true);

  for (const w of WISHES) {
    const wish = search.wishes?.[w.k];
    if (!wish?.level) continue;
    let st = FEATURE[w.k](p);
    if (st && wish.min && AMOUNT[w.k]) { const n = AMOUNT[w.k](p); if (n != null && Number(n) < Number(wish.min)) st = false; }
    const status = st === true ? "ok" : st === false ? "ko" : "na";
    const hard = wish.level === "I";
    const penalty = status === "ko" ? (wish.level === "S" ? 10 : wish.level === "F" ? 4 : 0) : status === "na" && !hard ? (wish.level === "S" ? 3 : 1) : 0;
    add(w.label + (wish.min ? ` ${wish.min} ${w.unit || ""}`.trimEnd() : ""), status, hard, penalty);
  }
  return { ok, score: Math.max(0, Math.min(100, score)), items };
}

export const matches = (search, p) => evaluate(search, p).ok;
export const matchingProperties = (search, properties, excluded) =>
  properties.filter((p) => !(excluded && excluded.has(p.id)) && matches(search, p));
export const matchingSearches = (p, searches) => searches.filter((s) => matches(s, p));
