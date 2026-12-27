import { useMemo, useState } from "react";
import { useApp } from "../context";
import { Avatar, ContactActs, Icon, Sheet, SheetHead, Tabs } from "./ui";
import { ACTIVE_STATUSES, ROLES } from "../lib/constants";
import PropertyCard from "./PropertyCard";
import { SearchList } from "./SearchesView";

const url = (v, base) => {
  if (!v) return null;
  if (/^https?:\/\//i.test(v)) return v;
  if (base) return base + v.replace(/^@/, "");
  return "https://" + v;
};

// Grille de cartes membres (réseau ou confrères)
export default function MemberGrid({ members, actions }) {
  const { properties, searches, openMember } = useApp();
  const counts = useMemo(() => {
    const c = {};
    for (const p of properties) if (p.shared && ACTIVE_STATUSES.includes(p.status)) c[p.created_by] = (c[p.created_by] || 0) + 1;
    return c;
  }, [properties]);
  const sCounts = useMemo(() => {
    const c = {};
    for (const s of searches) if (s.status === "active") c[s.created_by] = (c[s.created_by] || 0) + 1;
    return c;
  }, [searches]);

  return (
      <div className="members">
        {members.map((m) => (
          <article key={m.id} className="m-card">
            <button className="f-pro" onClick={() => openMember(m.id)}>
              <Avatar profile={m} size={46} />
              <span><strong>{m.display_name}</strong><span>{[ROLES[m.role], m.agency].filter(Boolean).join(", ")}</span><span className="m-count">{counts[m.id] || 0} bien{counts[m.id] > 1 ? "s" : ""}, {sCounts[m.id] || 0} recherche{sCounts[m.id] > 1 ? "s" : ""}</span></span>
            </button>
            {m.phone && <a className="pa" href={`tel:${m.phone}`} aria-label={`Appeler ${m.display_name}`} title="Appeler">{Icon.phone(19)}</a>}
            {actions && actions(m)}
          </article>
        ))}
      </div>
  );
}

export function MemberSheet({ member: m, onClose }) {
  const { properties, searches, partners, partnerRecos, openPartner } = useApp();
  const recommended = (partners || []).filter((pa) => (partnerRecos || []).some((r) => r.partner_id === pa.id && r.user_id === m.id));
  const props = properties.filter((p) => p.created_by === m.id && p.shared && ACTIVE_STATUSES.includes(p.status));
  const srch = searches.filter((s) => s.created_by === m.id && s.status === "active");
  const [tab, setTab] = useState(props.length ? "biens" : srch.length ? "recherches" : "profil");
  const short = (u) => u.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
  const social = (k, v, base) => { const u = url(v, base); return u && [k, /^https?:/i.test(v) || !base ? short(u) : "@" + v.replace(/^@/, ""), u]; };
  const infos = [
    m.phone && ["Téléphone", m.phone, `tel:${m.phone}`],
    m.contact_email && ["Email", m.contact_email, `mailto:${m.contact_email}`],
    social("Site internet", m.website), social("Instagram", m.instagram, "https://instagram.com/"),
    social("Facebook", m.facebook, "https://facebook.com/"), social("LinkedIn", m.linkedin),
  ].filter(Boolean);
  return (
    <Sheet title={m.display_name} compact size="drawer" onClose={onClose}
      head={<SheetHead profile={m} title={m.display_name} meta={<span>{ROLES[m.role] || "Membre"}</span>} sub={m.agency} />}>
      <div className="acts"><ContactActs name={m.display_name} phone={m.phone} email={m.contact_email} website={url(m.website)} /></div>
      <Tabs items={[["biens", "Biens", props.length], ["recherches", "Recherches", srch.length], ["profil", "Profil"]]} value={tab} onChange={setTab} label="Rubriques du membre" />
      <div className="tabp" role="tabpanel">
        {tab === "biens" && (props.length ? <div className="cards in-sheet">{props.map((p) => <PropertyCard key={p.id} p={p} />)}</div> : <p className="h-empty">Aucun bien partagé avec vous.</p>)}
        {tab === "recherches" && (srch.length ? <div className="in-sheet"><SearchList items={srch} hideOwner /></div> : <p className="h-empty">Aucune recherche en cours.</p>)}
        {tab === "profil" && <>
          {m.bio && <section className="section"><div className="section-title">Présentation</div><p className="long-text" style={{ whiteSpace: "pre-wrap" }}>{m.bio}</p></section>}
          {infos.length > 0 && <section className="section"><div className="section-title">Coordonnées</div>
            <div className="rows">{infos.map(([k, v, href]) => <div key={k} className="row"><span className="k">{k}</span><a className="v" href={href} target={/^http/.test(href) ? "_blank" : undefined} rel="noreferrer">{v}</a></div>)}</div></section>}
          {recommended.length > 0 && <section className="section"><div className="section-title">Partenaires recommandés <span className="match-pill">{recommended.length}</span></div>
            {recommended.map((pa) => <div key={pa.id} className="n-row"><button onClick={() => openPartner(pa.id)}><strong>{pa.name}</strong><span className="n-txt">{[pa.profession, pa.city].filter(Boolean).join(", ")}</span></button></div>)}</section>}
          {!m.bio && !infos.length && !recommended.length && <p className="h-empty">Ce membre n'a pas encore complété sa fiche.</p>}
        </>}
      </div>
    </Sheet>
  );
}
