import { euros } from "./format";

export const HEATING = { individuel: "Individuel", collectif: "Collectif" };
export const HOT_WATER = { individuelle: "Individuelle", collective: "Collective" };
export const SYNDICS = { professionnel: "Professionnel", benevole: "Bénévole" };
export const WORKS_PAYERS = { vendeur: "payés par le vendeur", acquereur: "à la charge de l'acquéreur", partage: "partagés" };

// Un appartement est en copropriété sauf indication contraire ; une maison ou un local, seulement si c'est coché
export const inCopro = (p) => p.in_copro ?? p.property_type === "appartement";

// Mentions obligatoires d'une annonce de vente en copropriété, encore absentes de la fiche
export function coproMissing(p) {
  if (!inCopro(p)) return [];
  return [!p.copro_lots && "nombre de lots", p.charges_copro == null && "charges annuelles", p.copro_procedure == null && "procédure en cours ou non"].filter(Boolean);
}

export function coproRows(p) {
  if (!inCopro(p)) return [];
  const works = p.works_voted || p.works_amount
    ? [p.works_voted, p.works_amount ? euros(p.works_amount) : null, WORKS_PAYERS[p.works_payer]].filter(Boolean).join(", ") : null;
  return [
    ["Nombre de lots", p.copro_lots || null],
    ["Charges", p.charges_copro != null ? `${euros(p.charges_copro)} / an (${euros(Math.round(p.charges_copro / 12))} / mois)` : null],
    ["Procédure en cours", p.copro_procedure == null ? null : p.copro_procedure ? ["Oui", p.copro_procedure_note].filter(Boolean).join(", ") : "Aucune"],
    ["Travaux votés", works],
    ["Fonds de travaux du lot", p.works_fund != null ? euros(p.works_fund) : null],
    ["Surface Carrez", p.carrez_m2 ? `${Number(p.carrez_m2).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} m²` : null],
    ["Syndic", SYNDICS[p.syndic]],
  ].filter(([, v]) => v != null && v !== "");
}

// Équipements communs à la fiche et au lien extérieur
export const comfortRows = (p) => [
  ["Étage", p.floor_level != null ? null : p.floor_info],
  ["Chauffage", HEATING[p.heating]],
  ["Eau chaude", HOT_WATER[p.hot_water]],
];
