import { useApp } from "../context";
import { PhotoRow } from "./MatchRow";
import { euros, timeAgo } from "../lib/format";
import { productUpdate, TONE_COLORS } from "../lib/journal";

// Une nouvelle du réseau, la même sur l'accueil et dans le journal
export default function NewsRow({ e, unread, onClick, label }) {
  const { profilesById, properties, openMember } = useApp();
  const up = productUpdate(e), d = e.data || {};
  const [bg, fg] = TONE_COLORS[up?.tone] || ["#EDF2F6", "#3A3F4A"];
  const p = properties.find((x) => x.id === e.property_id);
  const price = d.price || p?.current_price;
  return (
    <PhotoRow p={p} pro={profilesById[e.actor_id]} onClick={onClick} onPro={() => openMember(e.actor_id)}>
      {label && <span className="sr">{label}</span>}
      <span className="mr-top"><span className="event-tag" style={{ background: bg, color: fg }}>{up?.label}</span>{unread && <span className="j-dot" title="Nouveau pour vous" />}</span>
      <strong className="mr-name">{d.label || "Bien"}</strong>
      {e.type === "prix" ? <span className="mr-facts"><strong>{euros(d.new)}</strong><s>{euros(d.old)}</s></span> : price ? <span className="mr-facts"><strong>{euros(price)}</strong></span> : null}
      <span className="mr-when">{timeAgo(e.created_at)}</span>
    </PhotoRow>
  );
}
