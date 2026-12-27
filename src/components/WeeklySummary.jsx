import { useMemo, useState } from "react";
import { useApp } from "../context";
import { Icon, Sheet } from "./ui";
import { appUrl, shareOut, shortEuros } from "../lib/format";
import { STATUSES } from "../lib/constants";

const DAY = 864e5;
const short = (d) => d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" });

// Résumé de la semaine à envoyer aux membres du réseau : court, une ligne par bien,
// un seul lien à la fin. Biens et recherches diffusés à tout le réseau seulement, jamais de nom d'acquéreur.
const TYPE_SHORT = { maison: "Maison", appartement: "Appart.", echoppe: "Échoppe", immeuble: "Immeuble", terrain: "Terrain", local: "Local", autre: "Bien" };
const kind = (p) => `${TYPE_SHORT[p.property_type] || "Bien"}${p.rooms ? ` ${p.rooms} p.` : ""}`;
const place = (p) => p.secteur || p.city || "";

export function buildWeeklySummary({ properties, searches, events, profilesById, networkName, days = 7 }) {
  const since = Date.now() - days * DAY;
  const inNet = (p) => p && p.shared && p.share_networks !== false;
  const who = (id) => profilesById[id]?.display_name?.split(" ")[0] || "";
  const recent = events.filter((e) => new Date(e.created_at).getTime() >= since);
  const byId = Object.fromEntries(properties.map((p) => [p.id, p]));
  const row = (...parts) => "• " + parts.filter(Boolean).join(" · ");
  const added = properties.filter((p) => inNet(p) && new Date(p.created_at).getTime() >= since && ["disponible", "sous_offre"].includes(p.status));
  const firstOf = (type, test) => {
    const seen = new Set(); const out = [];
    for (const e of recent) { const p = byId[e.property_id]; if (e.type === type && inNet(p) && test(e) && !seen.has(p.id)) { seen.add(p.id); out.push({ p, e }); } }
    return out;
  };
  const drops = firstOf("prix", (e) => Number(e.data?.new) < Number(e.data?.old));
  const moves = firstOf("statut", (e) => ["sous_offre", "compromis", "vendu"].includes(e.data?.new));
  const netS = searches.filter((s) => s.status === "active" && s.share_networks !== false);
  const urgent = netS.filter((s) => s.urgent);
  const newS = netS.filter((s) => !s.urgent && new Date(s.created_at).getTime() >= since);
  const sRow = (s) => row(s.client_label, who(s.created_by));
  const parts = [`*${networkName} · la semaine du ${short(new Date(since))} au ${short(new Date())}*`];
  if (added.length) parts.push(`🏠 *Nouveaux biens*\n` + added.map((p) => row(kind(p), place(p), shortEuros(p.current_price), who(p.created_by))).join("\n"));
  if (drops.length) parts.push(`📉 *Baisses de prix*\n` + drops.map(({ p, e }) => row(kind(p), place(p), `${shortEuros(e.data.old)} → ${shortEuros(e.data.new)}`, who(p.created_by))).join("\n"));
  if (moves.length) parts.push(`🤝 *Offres, compromis, ventes*\n` + moves.map(({ p, e }) => row(kind(p), place(p), STATUSES[e.data.new]?.label.toLowerCase(), who(p.created_by))).join("\n"));
  if (urgent.length) parts.push(`🔴 *Recherches urgentes*\n` + urgent.map(sRow).join("\n"));
  if (newS.length) parts.push(`🔎 *Nouvelles recherches*\n` + newS.map(sRow).join("\n"));
  if (parts.length === 1) parts.push("Pas de nouveauté cette semaine.");
  parts.push(`👉 Le détail dans Link'Immo : ${appUrl("/accueil")}`);
  return { text: parts.join("\n\n") };
}

// Aperçu du message : *gras*, retours à la ligne
function Preview({ text }) {
  return (
    <div className="wa-preview" aria-label="Aperçu">
      {text.split("\n").map((line, i) => (
        <div key={i} className={line ? "" : "wa-gap"}>
          {line.split(/(\*[^*]+\*)/g).map((part, j) => (part.startsWith("*") && part.endsWith("*") && part.length > 2 ? <strong key={j}>{part.slice(1, -1)}</strong> : <span key={j}>{part}</span>))}
        </div>
      ))}
    </div>
  );
}

export default function WeeklySummary({ label = "Résumé" }) {
  const { properties, searches, events, profilesById, network } = useApp();
  const [open, setOpen] = useState(false);
  const [days, setDays] = useState(7);
  const built = useMemo(() => open ? buildWeeklySummary({ properties, searches, events, profilesById, networkName: network?.name || "Link'Immo", days }) : null,
    [open, properties, searches, events, profilesById, network, days]);
  const [text, setText] = useState(null);
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const value = text ?? built?.text ?? "";
  const copy = async () => { try { await navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* */ } };
  const share = async () => { if (await shareOut("Résumé de la semaine", value) === "copie") { setCopied(true); setTimeout(() => setCopied(false), 1800); } };
  return (
    <>
      <button className="btn btn-sm" onClick={() => { setOpen(true); setText(null); }}>{Icon.share(15)} {label}</button>
      {open && (
        <Sheet title="Résumé de la semaine" onClose={() => setOpen(false)} size="medium"
          footer={<>
            <button className="btn" onClick={copy}>{copied ? "Copié" : "Copier"}</button>
            <button className="btn btn-primary" onClick={share}>{Icon.share(16)} Envoyer</button>
          </>}>
          <section className="section">
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 10 }}>
              <span className="small muted">Période</span>
              <div className="seg">{[7, 14].map((d) => <button key={d} className={"seg-btn" + (days === d ? " active" : "")} onClick={() => { setDays(d); setText(null); }}>{d} jours</button>)}</div>
            </div>
            {editing
              ? <textarea className="input" rows={16} style={{ width: "100%", fontFamily: "inherit", fontSize: 14 }} value={value} onChange={(e) => setText(e.target.value)} aria-label="Texte du résumé" />
              : <Preview text={value} />}
            <button className="linklike small" style={{ marginTop: 8 }} onClick={() => setEditing((v) => !v)}>{editing ? "Voir l'aperçu" : "Modifier le texte"}</button>
            <p className="field-hint">Seuls les biens et recherches diffusés à tout le réseau y figurent, jamais les noms des acquéreurs. Vous pouvez modifier le texte avant l'envoi.</p>
          </section>
        </Sheet>
      )}
    </>
  );
}
