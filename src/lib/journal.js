import { STATUSES } from "./constants";
import { euros, pct, pctChange } from "./format";

// Le journal ne garde que la vie des biens : nouveau, prix, offre, compromis, vendu, retiré
export const PRODUCT_TYPES = ["bien_ajoute", "prix", "statut", "bien_retire", "bien_supprime"];
export const isProductEvent = (e) => PRODUCT_TYPES.includes(e.type);

const STATUS_UPDATE = {
  disponible: "Remis en vente",
  sous_offre: "Offre en cours",
  compromis: "Sous compromis",
  vendu: "Vendu",
  retire: "Retiré de la vente",
};

// Libellé court d'une mise à jour : « Baisse de prix −4,8 % », « Sous compromis »…
export function productUpdate(e) {
  const d = e.data || {};
  switch (e.type) {
    case "bien_ajoute":
      return { label: "Nouveau", tone: "new" };
    case "prix": {
      const c = pctChange(d.old, d.new);
      const down = c != null && c < 0;
      return { label: `${down ? "Baisse" : "Hausse"} de prix${c != null ? " " + pct(c) : ""}`, detail: `${euros(d.old)} → ${euros(d.new)}`, tone: down ? "down" : "up" };
    }
    case "statut":
      return { label: STATUS_UPDATE[d.new] || STATUSES[d.new]?.label || "Statut modifié", tone: d.new };
    case "bien_retire":
      return { label: "Retiré du partage", tone: "retire" };
    case "bien_supprime":
      return { label: "Supprimé", tone: "retire" };
    default:
      return null;
  }
}

// Dernière mise à jour d'un bien
export function latestUpdate(p, events) {
  let e = null;
  for (const x of events) {
    if (x.property_id === p.id && isProductEvent(x) && (!e || new Date(x.created_at) > new Date(e.created_at))) e = x;
  }
  return e ? { ...productUpdate(e), at: e.created_at } : { label: "Nouveau", tone: "new", at: p.created_at };
}

export const TONE_COLORS = {
  new: ["#E3F1E8", "#1E7A46"],
  down: ["#F6E3DC", "#8C3219"],
  up: ["#EDF2F6", "#0B2545"],
  disponible: ["#E3F1E8", "#1E7A46"],
  sous_offre: ["#F6E3DC", "#8C3219"],
  compromis: ["#D3DFEA", "#0B2545"],
  vendu: ["#EDF2F6", "#2B4263"],
  retire: ["#F6E4E6", "#8A2433"],
};
