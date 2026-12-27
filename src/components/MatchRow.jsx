import { Avatar, Icon, placeLabel } from "./ui";
import { MiniFacts, Pic } from "./KeyFacts";
import { euros, propertyTitle } from "../lib/format";
import { lightPhoto } from "../lib/photos";

// Une ligne de l'accueil ou du journal : la photo du bien à gauche, l'information au centre, le membre à droite
export function PhotoRow({ p, badge, pro, onClick, onPro, children }) {
  const img = p?.photos?.[0] || p?.link_image;
  return (
    <div className="mr">
      <button className="mr-main" onClick={onClick}>
        <span className="mr-img" style={img ? { backgroundImage: `url("${lightPhoto(img, 384)}")` } : undefined}>
          {!img && <Pic k="plain" size={30} />}
          {badge && <span className="urgent-tag">{badge}</span>}
        </span>
        <span className="mr-txt">{children}</span>
      </button>
      {pro?.anon ? <span className="mr-pro"><Avatar profile={pro} size={44} /></span> : (
        <button className="mr-pro" onClick={onPro} aria-label={`Voir le profil de ${pro?.display_name || "ce membre"}`}>
          <Avatar profile={pro} size={44} />
          <span>{pro?.display_name?.split(" ")[0]}</span>
        </button>
      )}
    </div>
  );
}

export const Place = ({ children }) => <span className="mr-place"><Pic k="secteur" size={16} />{children}</span>;

// Un rapprochement : le client et son pourcentage en tête, puis l'essentiel du bien
export default function MatchRow({ p, who, score, urgent, children, ...rest }) {
  return (
    <PhotoRow p={p} badge={urgent && "Urgent"} {...rest}>
      <span className="mr-top"><strong>{who}</strong>{score != null && <b className={"mr-score" + (score >= 80 ? "" : " mid")} title="Compatibilité">{score}{"\u00a0"}%</b>}</span>
      {children || <>
        <span className="mr-title">{propertyTitle(p)}</span>
        <Place>{placeLabel(p) || "Localisation non renseignée"}</Place>
        <span className="mr-facts"><strong>{p.current_price ? euros(p.current_price) : "Prix à préciser"}</strong><MiniFacts p={p} /></span>
      </>}
    </PhotoRow>
  );
}

// Accueil, « Biens pour mes acquéreurs » : la photo, le client et son pourcentage, le bien, puis les deux gestes
export function MatchCard({ p, who, score, urgent, onOpen, onPro, onVerify, onDiscard }) {
  const img = p.photos?.[0] || p.link_image;
  return (
    <article className="mc-card">
      <button className="mc-img" onClick={onOpen} aria-label={"Voir " + propertyTitle(p)} style={img ? { backgroundImage: `url("${lightPhoto(img, 1080)}")` } : undefined}>{!img && <Pic k="plain" size={34} />}</button>
      <div className="mc-line">
        <span className="mc-who"><b className={score >= 80 ? "good" : ""}>{score}{"\u00a0"}%</b><strong>{who}</strong>{urgent && <span className="late">Urgent</span>}</span>
        <button className="mc-pro" onClick={onPro} aria-label={`Voir le profil de ${p.owner?.display_name || "ce membre"}`} title={p.owner?.display_name}><Avatar profile={p.owner} size={30} /></button>
      </div>
      <button className="mc-body" onClick={onOpen}>
        <span className="card-title">{propertyTitle(p)}</span>
        <span className="mc-place">{placeLabel(p) || "Localisation non renseignée"}</span>
        <span className="specs"><MiniFacts p={p} /></span>
      </button>
      <div className="mc-foot">
        <strong className="mc-price">{p.current_price ? euros(p.current_price) : "Prix à préciser"}</strong>
        <button className="btn btn-primary btn-sm" onClick={onVerify}>Vérifier</button>
        <button className="btn btn-sm btn-x" onClick={onDiscard} aria-label={`Écarter ce bien pour ${who}`} title="Écarter">{Icon.cross(16)}</button>
      </div>
    </article>
  );
}
