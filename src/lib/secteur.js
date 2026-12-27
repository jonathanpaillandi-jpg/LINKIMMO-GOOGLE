import { SECTEURS } from "./constants";

const norm = (s) => (s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

// Déduction indicative du secteur (toujours corrigeable dans le formulaire)
export function guessSecteur({ city, postcode, irisName } = {}) {
  const c = norm(city);
  const iris = norm(irisName);
  if (c.includes("bordeaux")) {
    for (const s of SECTEURS) {
      const key = norm(s).split(" / ")[0];
      if (iris && iris.includes(key)) return s;
    }
    if (postcode === "33200") return "Caudéran";
    if (postcode === "33300") return "Chartrons";
    if (postcode === "33100") return "Bastide";
    if (postcode === "33800") return "Nansouty / Saint-Jean";
    if (postcode === "33000") return "Bordeaux Centre";
    return "";
  }
  if (["arcachon", "cap-ferret", "lege", "teste"].some((k) => c.includes(k))) return "Bassin d'Arcachon";
  if (["cenon", "floirac", "lormont"].some((k) => c.includes(k))) return "Rive droite";
  return SECTEURS.find((s) => norm(s) === c) || "";
}
