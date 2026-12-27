import { useMemo } from "react";
import { evaluate } from "../lib/match";
import { useApp } from "../context";
import { Avatar, Counts, DpeText, FollowButton, Gallery, Icon, PhotoPrice, placeLabel, SendButton, StatusText } from "./ui";
import { seenState } from "../lib/seen";
import { MiniFacts } from "./KeyFacts";
import { daysSince, propertyTitle } from "../lib/format";

// Sur mes biens : ce qu'ils suscitent, et ce qu'il reste à compléter
function Activity({ p }) {
  const { searches, userId, propertyViews = {}, propertySends = {}, editProperty } = useApp();
  const n = useMemo(() => searches.filter((s) => s.created_by !== userId && s.status === "active" && evaluate(s, p).ok).length, [searches, userId, p]);
  const age = daysSince(p.updated_at || p.created_at);
  const todo = [age >= 30 && `inchangé depuis ${age} jours`, !p.photos?.length && !p.link_image && "sans photo"].filter(Boolean).join(", ");
  return (
    <div className="card-activity">
      <Counts searches={n} views={propertyViews[p.id]?.viewers || 0} sends={propertySends[p.id] || 0} />
      {todo && <button onClick={() => editProperty(p)}>{todo.replace(/^./, (c) => c.toUpperCase())}. <u>Mettre à jour</u></button>}
    </div>
  );
}

// Carte d'un bien : la photo et son prix, puis le texte ; le détenteur et les deux gestes courants en pied
export default function PropertyCard({ p, focused, onHover, activity }) {
  const { openProperty, openMember, userId, seen } = useApp();
  const state = seenState(p, seen, userId);
  const mine = p.created_by === userId;
  const note = !p.shared ? "Privé" : p.off_market ? "Off-market" : p.mandate_type === "exclusif" ? "Exclusif" : null;
  return (
    <article className={"card" + (focused ? " focus" : "")} onMouseEnter={() => onHover?.(p.id)} onMouseLeave={() => onHover?.(null)}>
      <Gallery className="card-media shade" photos={p.photos?.length ? p.photos : p.link_image ? [p.link_image] : []} onOpen={() => openProperty(p.id)} openLabel={"Voir " + propertyTitle(p)}>
        <PhotoPrice p={p} />
        {note && <span className="ph-note">{note}</span>}
      </Gallery>
      <button className="card-body" onClick={() => openProperty(p.id)}>
        <span className="meta">
          <StatusText status={p.status} /><span className="meta-place">{placeLabel(p) || "Lieu à préciser"}</span><DpeText value={p.dpe} />
          {state === "nouveau" && <span className="meta-new">Nouveau</span>}
          {state === "vu" && <span className="meta-seen" title="Déjà vu">{Icon.eye(15)}<span className="sr">Déjà vu</span></span>}
        </span>
        <span className="card-title">{propertyTitle(p)}</span>
        <span className="specs"><MiniFacts p={p} /></span>
      </button>
      {activity && <Activity p={p} />}
      <div className="card-foot">
        <button className="foot-pro" onClick={() => openMember(p.created_by)}><Avatar profile={p.owner} size={26} /><span>{mine ? "Vous" : p.owner?.display_name}</span></button>
        <FollowButton p={p} size={20} />
        <SendButton p={p} />
      </div>
    </article>
  );
}
