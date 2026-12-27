import { TYPES } from "./constants";
import { shortEuros } from "./format";

// Titre court d'une recherche, toujours composé des critères de base : type et chambres, premier secteur (+n), budget
export function searchTitle(s) {
  const types = s.property_types || [];
  const onlyLand = types.length > 0 && types.every((t) => t === "terrain");
  const t = types.map((k) => TYPES[k]).join(" / ") + (s.bedrooms_min && !onlyLand ? ` ${s.bedrooms_min} ch.` : "");
  const names = (s.zones || []).map((id) => (s.zone_labels?.[id] || id.replace(/^[qcvi]:/, "")).replace(/ \(.*\)$/, ""));
  if (!names.length && s.secteurs?.length) names.push(...s.secteurs);
  const z = names.length ? names[0] + (names.length > 1 ? ` +${names.length - 1}` : "") : "";
  const b = Number(s.budget_max) ? shortEuros(Number(s.budget_max)) : "";
  return [t.trim(), z, b].filter(Boolean).join(" · ");
}
