import { placeLabel } from "./ui";
import { Pic } from "./KeyFacts";
import { euros, propertyTitle } from "../lib/format";

// Sous la photo : le même affichage pour un membre et pour une personne sans compte
export default function PropertyHead({ p, children, priceOnPhoto }) {
  const perM2 = p.surface_m2 && p.current_price && p.property_type !== "terrain";
  return (
    <div className="p-head">
      <h1>{propertyTitle(p)}</h1>
      <p className="p-place"><Pic k="secteur" size={21} />{placeLabel(p) || "Localisation non renseignée"}</p>
      {!priceOnPhoto && <div className="price-head"><span className="price-big">{euros(p.current_price) || "Prix ?"}</span>{perM2 ? <span className="price-m2">{euros(p.current_price / p.surface_m2)} / m²</span> : null}</div>}
      {children}
    </div>
  );
}
