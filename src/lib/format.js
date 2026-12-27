import { TYPES } from "./constants";

const nf = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

export const euros = (v) => (v == null || v === "" ? "" : nf.format(Number(v)) + " €");
export const num = (v) => (v == null || v === "" ? "" : nf.format(Number(v)));
export const m2 = (v) => (v == null || v === "" ? "" : nf.format(Number(v)) + " m²");

export function shortEuros(v) {
  if (v == null) return "";
  const n = Number(v);
  if (n >= 1_000_000) return nf1.format(n / 1_000_000).replace(/,0$/, "") + " M€";
  if (n >= 1000) return nf.format(Math.round(n / 1000)) + " k€";
  return nf.format(n) + " €";
}

// Saisie libre « 1 290 000 » ou « 1290000,50 » → nombre (ou null)
export function parseNum(v) {
  if (v == null) return null;
  const s = String(v).replace(/[\s  €]/g, "").replace(",", ".");
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
export const parseInt0 = (v) => {
  const n = parseNum(v);
  return n == null ? null : Math.round(n);
};

export function pctChange(from, to) {
  if (!from || to == null) return null;
  return ((Number(to) - Number(from)) / Number(from)) * 100;
}
export const pct = (v, digits = 1) =>
  v == null ? "" : (v > 0 ? "+" : "") + v.toFixed(digits).replace(".", ",") + " %";

export function dateFr(d) {
  if (!d) return "";
  return new Date(d).toLocaleDateString("fr-FR");
}
export function dateTimeFr(d) {
  if (!d) return "";
  const x = new Date(d);
  return x.toLocaleDateString("fr-FR") + " à " + x.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}
export function daysSince(d) {
  if (!d) return null;
  return Math.max(0, Math.floor((Date.now() - new Date(d).getTime()) / 86400000));
}
export function timeAgo(d) {
  const s = Math.floor((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return "à l'instant";
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`;
  const days = Math.floor(s / 86400);
  if (days === 1) return "hier";
  if (days < 7) return `il y a ${days} jours`;
  return dateFr(d);
}

export function initials(name = "") {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function propertyTitle(p) {
  if (p.title?.trim()) return p.title.trim();
  let t = TYPES[p.property_type] || "Bien";
  if (p.rooms) t += ` ${p.rooms} pièce${p.rooms > 1 ? "s" : ""}`;
  if (p.bedrooms) t += ` · ${p.bedrooms} ch.`;
  return t;
}

export function propertyPlace(p) {
  if (p.location_mode === "rue" && p.street) return [p.street, p.city].filter(Boolean).join(", ");
  const zone = [p.secteur || p.city, p.iris_name ? `IRIS ${p.iris_name}` : null].filter(Boolean);
  return zone.join(" · ");
}

export function commissionSplit(p) {
  const ttc = Number(p.commission_ttc || 0);
  const holderPct = p.split_holder_pct ?? 50;
  return {
    holderPct,
    otherPct: 100 - holderPct,
    holderAmount: (ttc * holderPct) / 100,
    otherAmount: (ttc * (100 - holderPct)) / 100,
    rate: p.current_price ? (ttc / Number(p.current_price)) * 100 : null,
    // Le prix saisi est honoraires inclus : net vendeur = prix - commission TTC
    net: p.current_price && p.commission_ttc ? Number(p.current_price) - ttc : null,
  };
}


// Hors de l'application : le menu de partage du téléphone, sinon le presse-papiers. Renvoie « partage », « copie » ou null si annulé
export async function shareOut(title, text) {
  if (navigator.share) {
    try { await navigator.share({ title, text }); return "partage"; } catch (e) { if (e?.name === "AbortError") return null; }
  }
  try { await navigator.clipboard.writeText(text); return "copie"; } catch { window.prompt("Copiez le texte :", text); return "copie"; }
}

export function appUrl(path) {
  return `${window.location.origin}/#${path}`;
}

// Message envoyé avec un lien : ni rue, ni commission, ni net vendeur, car il peut sortir du réseau
export function shareText(p, url = appUrl("/bien/" + p.id)) {
  const place = [p.secteur || p.city, p.iris_name && p.iris_name !== p.secteur ? `secteur ${p.iris_name}` : null].filter(Boolean).join(", ");
  const lines = [
    [propertyTitle(p), place].filter(Boolean).join(" · "),
    [euros(p.current_price), p.surface_m2 ? m2(p.surface_m2) : null, p.dpe ? `DPE ${p.dpe}` : null].filter(Boolean).join(" · "),
  ];
  lines.push(`Voir le bien : ${url}`);
  return lines.join("\n");
}

export function fileSize(bytes) {
  if (!bytes) return "";
  return bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1).replace(".", ",")} Mo` : `${Math.max(1, Math.round(bytes / 1024))} Ko`;
}
