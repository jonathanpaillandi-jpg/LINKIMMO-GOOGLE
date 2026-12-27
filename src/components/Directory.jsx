import { useMemo, useState } from "react";
import { useApp } from "../context";
import { Icon } from "./ui";
import { PROFESSIONS, ROLES } from "../lib/constants";
import MemberGrid from "./MembersView";
import { PartnerCard } from "./PartnersView";

const plain = (x) => (x || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
// Les métiers de l'annuaire, dans l'ordre d'usage : d'abord les membres, puis les professionnels qu'ils recommandent
const ROLE_LIST = Object.keys(ROLES).filter((k) => k !== "autre").map((k) => ({ id: "r:" + k, label: ROLES[k] }));
const FIRST = ["Notaire", "Courtier en prêt", "Diagnostiqueur", "Home staging / photographe"];
const SHORT = { "Home staging / photographe": "Photographe, home staging", "Entreprise de travaux / artisan": "Artisan, travaux", "Architecte d'intérieur / décorateur": "Architecte d'intérieur", "Syndic / gestion locative": "Syndic, gestion locative", "Autre": "Autres métiers" };
const TRADES = [...ROLE_LIST, ...[...FIRST, ...PROFESSIONS.filter((x) => !FIRST.includes(x))].map((x) => ({ id: "p:" + x, label: SHORT[x] || x }))];

// Annuaire du réseau : les métiers par défaut, une recherche sur tout le monde
export default function Directory() {
  const { people, partners } = useApp();
  const [q, setQ] = useState("");
  const [trade, setTrade] = useState(null);
  const pros = useMemo(() => partners || [], [partners]);
  const inTrade = (id) => ({
    members: people.filter((m) => (ROLES[m.role] && m.role !== "autre" ? "r:" + m.role : "p:Autre") === id),
    partners: pros.filter((p) => "p:" + (PROFESSIONS.includes(p.profession) ? p.profession : "Autre") === id),
  });
  const words = plain(q.trim());
  const found = words ? {
    members: people.filter((m) => plain([m.display_name, m.agency, ROLES[m.role], m.bio].join(" ")).includes(words)),
    partners: pros.filter((p) => plain([p.name, p.company, p.profession, SHORT[p.profession], p.city, ...(p.secteurs || [])].join(" ")).includes(words)),
  } : trade ? inTrade(trade.id) : null;

  return (
    <>
      <div className="toolbar">
        <div className="search-wrap"><input className="input search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom, métier, agence ou secteur" aria-label="Rechercher dans l'annuaire" /></div>
      </div>
      {!found ? (
        <div className="trades">
          {TRADES.map((t) => {
            const x = inTrade(t.id), n = x.members.length + x.partners.length;
            return <button key={t.id} className={n ? "" : "none"} disabled={!n} onClick={() => setTrade(t)}><span>{t.label}</span><b>{n}</b></button>;
          })}
        </div>
      ) : (
        <>
          {trade && !words && <div className="trade-head"><button className="btn btn-sm" onClick={() => setTrade(null)}>{Icon.back(15)} Métiers</button><h2>{trade.label}</h2></div>}
          {found.members.length > 0 && <MemberGrid members={found.members} />}
          {found.partners.length > 0 && <div className="pt-list" style={found.members.length ? undefined : { marginTop: 0 }}>{found.partners.map((p) => <PartnerCard key={p.id} p={p} />)}</div>}
          {!found.members.length && !found.partners.length && <div className="empty">Personne ne correspond à cette recherche.</div>}
        </>
      )}
    </>
  );
}
