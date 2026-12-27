import { COMMUNES } from "./constants";

// Contours de la métropole, servis par l'application elle-même (public/geo/metro.json, environ 120 Ko compressé) :
// 28 communes, quartiers officiels, 30 secteurs de vie de Bordeaux (Bordeaux Métropole) et 277 zones IRIS (INSEE).
// Contours simplifiés à environ 4 m : un seul fichier, rapide, sans dépendre des sites publics.
let cache = null;
const EMPTY = { type: "FeatureCollection", features: [] };

export function loadMetroGeo() {
  if (!cache) {
    cache = fetch("/geo/metro.json")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("contours"))))
      .then((d) => ({ communes: d.communes || EMPTY, quartiers: d.quartiers || EMPTY, vie: d.vie || EMPTY, iris: d.iris || EMPTY }))
      .catch((e) => { cache = null; throw e; });
  }
  return cache;
}
export const loadContours = loadMetroGeo;

const quartierName = (p = {}) => p.nom || p.quartier || p.libelle || p.nom_quartier || p.nom_quart || "";

const COMMUNE_NAME = { ...Object.fromEntries(COMMUNES.map((c) => [c.code, c.name])), 33273: "Martignas-sur-Jalle", 33519: "Le Taillan-Médoc" };

// Secteurs sélectionnables sur trois niveaux, comme la carte thermique :
// - communes : les 28 communes de la métropole, entières
// - quartiers : les quartiers officiels là où ils existent ; ailleurs les zones IRIS de la commune
// - secteurs : les 30 secteurs de vie à Bordeaux ; ailleurs les zones IRIS (le découpage le plus fin)
// Une commune d'une seule zone IRIS reste entière. Chaque secteur porte son contour et ses niveaux.
export function buildSectors(contours) {
  if (!contours) return [];
  const comName = Object.fromEntries((contours.communes?.features || []).map((f) => [String(f.properties.code), f.properties.nom]));
  const name = (insee) => comName[insee] || COMMUNE_NAME[insee] || "";
  const qBy = {}, iBy = {};
  const quartiers = (contours.quartiers?.features || []).filter((f) => quartierName(f.properties)).map((f) => {
    const insee = String(f.properties?.insee || "");
    const bdx = insee === "33063";
    const z = { id: bdx ? "q:" + quartierName(f.properties) : `q:${insee}:${quartierName(f.properties)}`, label: quartierName(f.properties),
      commune: name(insee), insee, group: "Quartiers", feature: f, levels: ["quartiers"] };
    (qBy[insee] ||= []).push(z);
    return z;
  });
  const vie = (contours.vie?.features || [])
    .filter((f) => f.properties?.libelle)
    .map((f) => ({ id: "v:" + f.properties.libelle, label: f.properties.libelle, parent: f.properties.nom, commune: "Bordeaux", insee: "33063", group: "Secteurs", feature: f, levels: ["vie"] }));
  const iris = (contours.iris?.features || []).map((f) => {
    const insee = String(f.properties.com_code);
    const z = { id: "i:" + f.properties.iris_code, label: f.properties.iris_name, commune: f.properties.com_name || name(insee), insee, group: "IRIS", feature: f, levels: [] };
    (iBy[insee] ||= []).push(z);
    return z;
  });
  for (const [insee, list] of Object.entries(iBy)) {
    if (list.length < 2) continue;
    list.forEach((z) => {
      if (insee !== "33063" || !vie.length) z.levels.push("vie");
      if (!qBy[insee]?.length) z.levels.push("quartiers");
    });
  }
  const communes = (contours.communes?.features || []).map((f) => {
    const code = String(f.properties?.code);
    const fine = (iBy[code]?.length || 0) > 1;
    const levels = ["communes"];
    if (!qBy[code]?.length && !fine) levels.push("quartiers");
    if (!fine && !(code === "33063" && vie.length)) levels.push("vie");
    return { id: "c:" + code, label: f.properties?.nom, insee: code, group: "Communes", feature: f, levels };
  });
  const byLabel = (a, b) => a.label.localeCompare(b.label, "fr");
  return [...vie.sort(byLabel), ...quartiers.sort(byLabel), ...communes.sort(byLabel), ...iris.sort((a, b) => a.commune.localeCompare(b.commune, "fr") || byLabel(a, b))];
}

// Point dans un polygone (GeoJSON Polygon ou MultiPolygon), méthode du lancer de rayon
function inRing(lng, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if ((yi > lat) !== (yj > lat) && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function inPolygon(lng, lat, rings) {
  if (!rings?.length || !inRing(lng, lat, rings[0])) return false;
  return !rings.slice(1).some((hole) => inRing(lng, lat, hole));
}
export function pointInFeature(lat, lng, feature) {
  const g = feature?.geometry;
  if (!g || lat == null || lng == null) return false;
  if (g.type === "Polygon") return inPolygon(lng, lat, g.coordinates);
  if (g.type === "MultiPolygon") return g.coordinates.some((poly) => inPolygon(lng, lat, poly));
  return false;
}

// ---------- Zones sélectionnables (lot 3) ----------
// Identifiants : "q:<quartier de Bordeaux>", "v:<secteur de vie de Bordeaux>", "c:<code commune>", "i:<code IRIS>"
export function zoneContains(zone, p) {
  if (!zone) return false;
  if (zone.id.startsWith("i:") && p.iris_code && p.iris_code === zone.id.slice(2)) return true;
  return pointInFeature(p.lat, p.lng, zone.feature);
}

export const zoneKind = (z) => (z.id.startsWith("i:") ? `IRIS · ${z.commune || ""}`
  : z.id.startsWith("v:") ? `Secteur · ${z.parent || "Bordeaux"}` : z.id.startsWith("q:") ? `Quartier · ${z.commune || "Bordeaux"}` : "Commune");
