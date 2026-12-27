import { Dpe } from "./ui";
import { m2 } from "../lib/format";
import { outdoorLabel, outdoorOf, parkingLabel, parkingOf } from "../lib/spaces";

// Pictogrammes des caractéristiques : un dessin = une seule information
const D = {
  surface: <><rect x="4" y="4" width="16" height="16" rx="1.5" /><path d="M8 12V8h4M16 12v4h-4" /></>,
  pieces: <><rect x="3" y="3" width="18" height="18" rx="1.5" /><path d="M3 12h6M14 12h7M12 3v5M12 21v-5" /></>,
  chambres: <path d="M3 19v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6M3 16h18M5 11V7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v4M9 11V9h6v2" />,
  bains: <path d="M3 12h18v2a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5zM6 12V6a2 2 0 0 1 4 0M7.500 19 6.500 21M16.500 19l1 2" />,
  wc: <path d="M6 3h5v8H6zM6 11h13c0 3.500-2.500 6-6 6l1 4H8l.5-5C7 15 6 13.200 6 11z" />,
  sejour: <path d="M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3M3 13a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v5H3zM6 18v2M18 18v2" />,
  terrain: <path d="M3 7l6-3 6 3 6-3v13l-6 3-6-3-6 3zM9 4v13M15 7v13" />,
  jardin: <><circle cx="12" cy="9" r="6" /><path d="M12 21V9M9 11.500l3 2.500M7 21h10" /></>,
  terrasse: <path d="M12 4a9 9 0 0 1 9 8H3a9 9 0 0 1 9-8zM12 12v9M8 21h8" />,
  balcon: <path d="M7 11V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v6M12 4v7M3 12h18M4 12v8h16v-8M8 12v8M12 12v8M16 12v8" />,
  plancher: <><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" /><path d="M8 12h8M12 8v8" /></>,
  interieur: <path d="M3 10l9-6 9 6v10H3zM10 18v-7h2.500a2.200 2.200 0 0 1 0 4.400H10" />,
  cle: <><circle cx="8" cy="15" r="4" /><path d="M11 12l8-8M16 7l3 3M13.500 9.500l2 2" /></>,
  piscine: <path d="M3 18c2-1.500 4-1.500 6 0s4 1.500 6 0 4-1.500 6 0M8 14V6a2 2 0 0 1 4 0M15 14V6a2 2 0 0 1 4 0M8 10h7" />,
  garage: <path d="M3 21V9l9-5 9 5v12M7 21v-8h10v8M7 17h10" />,
  parking: <><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M10 16.500v-9h3a2.700 2.700 0 0 1 0 5.400h-3" /></>,
  ascenseur: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 10l3-3 3 3M9 14l3 3 3-3" /></>,
  etage: <path d="M3 20h5v-4h4v-4h4V8h5" />,
  plain: <path d="M3 11l9-7 9 7M5 10v10h14V10M10 20v-5h4v5" />,
  bureau: <path d="M3 9h18M5 9v11M19 9v11M13 9v6h6" />,
  secteur: <><path d="M12 21s-7-6.200-7-11a7 7 0 0 1 14 0c0 4.800-7 11-7 11z" /><circle cx="12" cy="10" r="2.500" /></>,
  budget: <><circle cx="12" cy="12" r="9" /><path d="M15.500 8.500a4.500 4.500 0 1 0 0 7M6.500 11h6M6.500 13.500h5" /></>,
  finance: <><path d="M12 3l8 3v6c0 4.500-3.200 7.600-8 9-4.800-1.400-8-4.500-8-9V6z" /><path d="M8.500 12l2.500 2.500 4.500-5" /></>,
  etat: <path d="M14 4h5v5h-5zM14 6.500H6a2 2 0 0 0-2 2V11h7v3M9.500 14h3v7h-3z" />,
  calme: <path d="M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z" />,
  lumineux: <><circle cx="12" cy="12" r="4" /><path d="M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M18.700 5.300l-1.400 1.400M6.700 17.300l-1.400 1.400" /></>,
  vue: <><path d="M2 12s3.600-6.500 10-6.500S22 12 22 12s-3.600 6.500-10 6.500S2 12 2 12z" /><path d="M4 20L20 4" /></>,
  charme: <path d="M4 21V10a8 8 0 0 1 16 0v11M8 21V11a4 4 0 0 1 8 0v10M2.500 21h19" />,
  energie: <path d="M13 2.500L5 13.500h6l-1 8 8-11h-6z" />,
  cave: <path d="M10 3h4v5l2 3v10H8V11l2-3zM8 14h8" />,
};
export const Pic = ({ k, size = 22 }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.700" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{D[k]}</svg>;

const n = (v, un, plusieurs) => (v ? `${v} ${v > 1 ? plusieurs : un}` : null);
const floor = (p) => (p.floor_level == null ? null : `${p.floor_level === 0 ? "Rez-de-chaussée" : p.floor_level === 1 ? "1er étage" : `${p.floor_level}e étage`}${p.floors_total ? ` sur ${p.floors_total}` : ""}`);

// L'essentiel d'un bien, dans l'ordre des portails : surfaces, pièces, extérieurs, stationnement, confort
export default function KeyFacts({ p }) {
  const land = p.property_type === "terrain";
  const list = [
    ...(land ? [] : [
      ["surface", p.surface_m2 && `${m2(p.surface_m2)} habitables`], ["plancher", p.floor_area_m2 && `Plancher ${m2(p.floor_area_m2)}`], ["pieces", n(p.rooms, "pièce", "pièces")], ["chambres", n(p.bedrooms, "chambre", "chambres")],
      ["bains", n(p.bathrooms, "salle de bains", "salles de bains")], ["wc", n(p.toilets, "WC", "WC")], ["sejour", p.living_room_m2 && `Séjour ${m2(p.living_room_m2)}`],
    ]),
    ["terrain", p.land_m2 && `Terrain ${m2(p.land_m2)}`],
    ...outdoorOf(p).map((x) => [x.type === "terrasse_balcon" ? "terrasse" : x.type, outdoorLabel(x)]),
    ["piscine", p.has_pool && "Piscine"],
    ...parkingOf(p).map((x) => [{ interieur: "interieur", garage: "garage", garage_louer: "cle" }[x.type] || "parking", parkingLabel(x)]),
    ["etage", floor(p)], ["ascenseur", p.has_elevator && "Ascenseur"], ["plain", p.single_storey && "Plain-pied"], ["bureau", p.has_office && "Bureau"], ["cave", p.has_cellar && "Cave"],
  ].filter(([, v]) => v);
  return (
    <>
      <ul className="kf">{list.map(([k, v], i) => <li key={k + i}><Pic k={k} />{v}</li>)}</ul>
      <p className="energy">{p.dpe ? <Dpe value={p.dpe} /> : <span className="muted small">DPE non renseigné</span>}{p.ges && <Dpe value={p.ges} label="GES" />}</p>
    </>
  );
}

// Version courte pour les cartes : quatre repères au plus, un nombre par dessin
export function MiniFacts({ p }) {
  const land = p.property_type === "terrain";
  const list = [
    !land && p.surface_m2 && ["surface", m2(p.surface_m2), "Surface habitable"], !land && p.bedrooms && ["chambres", p.bedrooms, "Chambres"],
    !land && p.bathrooms && ["bains", p.bathrooms, "Salles de bains"], p.land_m2 && ["terrain", m2(p.land_m2), "Terrain"],
  ].filter(Boolean);
  return list.map(([k, v, t]) => <span key={k} className="mf" title={t}><Pic k={k} size={18} /><span className="sr">{t} : </span>{v}</span>);
}
