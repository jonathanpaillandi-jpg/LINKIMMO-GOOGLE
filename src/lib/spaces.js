import { m2 } from "./format";

// Extérieurs et stationnements : un bien peut en avoir plusieurs, chacun avec sa surface ou son nombre de places.
// « à préciser » : reprise des anciennes fiches, qui ne distinguaient pas terrasse et balcon, ni intérieur et extérieur.
export const OUTDOOR = { terrasse: "Terrasse", balcon: "Balcon", jardin: "Jardin" };
export const PARKING = {
  interieur: ["Parking intérieur", "parkings intérieurs"], exterieur: ["Parking extérieur", "parkings extérieurs"],
  garage: ["Garage", "garages"], garage_louer: ["Garage à louer", "garages à louer"],
};
export const OLD_OUTDOOR = { terrasse_balcon: "Terrasse ou balcon" };
export const OLD_PARKING = { parking: ["Parking", "parkings"] };
const num = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : null; };

export function outdoorOf(p) {
  if (Array.isArray(p.outdoor)) return p.outdoor.filter((x) => OUTDOOR[x?.type] || OLD_OUTDOOR[x?.type]).map((x) => ({ type: x.type, m2: num(x.m2) }));
  return [p.has_terrace && { type: "terrasse_balcon", m2: null }, (p.has_garden || p.garden_m2) && { type: "jardin", m2: num(p.garden_m2) }].filter(Boolean);
}
export function parkingOf(p) {
  if (Array.isArray(p.parkings)) return p.parkings.filter((x) => PARKING[x?.type] || OLD_PARKING[x?.type]).map((x) => ({ type: x.type, n: num(x.n) || 1 }));
  return [p.garage_spaces && { type: "garage", n: p.garage_spaces }, p.parking_spaces && { type: "parking", n: p.parking_spaces }].filter(Boolean);
}
export const outdoorLabel = (x) => [OUTDOOR[x.type] || OLD_OUTDOOR[x.type], x.m2 && m2(x.m2)].filter(Boolean).join(" ");
export const parkingLabel = (x) => { const [un, plusieurs] = PARKING[x.type] || OLD_PARKING[x.type]; return x.n > 1 ? `${x.n} ${plusieurs}` : un; };

// Colonnes d'origine, lues par les rapprochements et les filtres : elles restent exactes sans changer leurs règles.
// Un garage à louer ne compte pas comme un garage du bien.
export function legacySpaces(outdoor, parkings) {
  const sum = (l, k) => l.reduce((a, x) => a + (Number(x[k]) || 0), 0) || null;
  const gardens = outdoor.filter((x) => x.type === "jardin");
  return {
    has_garden: gardens.length ? true : null, garden_m2: sum(gardens, "m2"),
    has_terrace: outdoor.some((x) => x.type !== "jardin") ? true : null,
    garage_spaces: sum(parkings.filter((x) => x.type === "garage"), "n"),
    parking_spaces: sum(parkings.filter((x) => ["interieur", "exterieur", "parking"].includes(x.type)), "n"),
  };
}
