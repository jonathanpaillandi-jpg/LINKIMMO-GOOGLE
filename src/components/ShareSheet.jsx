import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { supabase } from "../supabase";
import { useApp } from "../context";
import { Avatar, Icon, Sheet } from "./ui";
import { ROLES } from "../lib/constants";
import { appUrl, dateFr, propertyTitle, shareOut, shareText } from "../lib/format";

const plain = (x) => (x || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const WHAT = { bien: ["ce bien", "au bien"], recherche: ["cette recherche", "à la recherche"], partenaire: ["ce partenaire", "à cette fiche"] };

// Envoyer une fiche aux membres de son choix : chacun reçoit une notification dans l'application.
// Un bien peut aussi partir hors du réseau, par un lien, si son détenteur l'autorise.
export default function ShareSheet({ p, s, partner, onClose }) {
  const kind = p ? "bien" : s ? "recherche" : "partenaire", item = p || s || partner;
  const { people } = useApp();
  const [q, setQ] = useState("");
  const [to, setTo] = useState([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(null);
  const list = useMemo(() => people.filter((m) => m.id !== item.created_by && plain([m.display_name, m.agency, ROLES[m.role]].join(" ")).includes(plain(q))), [people, item.created_by, q]);
  const toggle = (id) => setTo((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]));
  const names = (ids) => ids.map((id) => people.find((m) => m.id === id)?.display_name).filter(Boolean).join(", ");

  const send = async () => {
    setBusy(true); setError(null);
    const { data, error } = await supabase.rpc("send_card", { p_kind: kind, p_id: item.id, p_to: to, p_message: message.trim() || null });
    setBusy(false);
    if (error) return setError(/function|schema cache/.test(error.message) ? "L'envoi aux membres attend la mise à jour v18 de la base." : error.message);
    const got = (data || []).map((x) => (typeof x === "string" ? x : Object.values(x)[0]));
    setDone({ got, missed: to.filter((id) => !got.includes(id)) });
  };

  return createPortal(
    <Sheet title={"Envoyer " + WHAT[kind][0]} onClose={onClose} size="narrow"
      footer={done ? <button className="btn btn-primary" onClick={onClose}>Fermer</button>
        : <button className="btn btn-primary btn-block" disabled={busy || !to.length} onClick={send}>{Icon.share(17)} {busy ? "Envoi…" : to.length > 1 ? `Envoyer à ${to.length} membres` : "Envoyer"}</button>}>
      {done ? (
        <section className="section" role="status">
          {done.got.length > 0 && <p><strong>Envoyé à {names(done.got)}.</strong></p>}
          {done.missed.length > 0 && <p className="muted" style={{ marginTop: done.got.length ? 8 : 0 }}>Non reçu par {names(done.missed)} : {done.missed.length > 1 ? "ces membres n'ont" : "ce membre n'a"} pas accès {WHAT[kind][1]}.</p>}
        </section>
      ) : (
        <>
          <section className="section">
            <input className="input search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom ou agence" aria-label="Rechercher un membre" />
            <div className="to-list">
              {list.map((m) => (
                <label key={m.id} className="to-row">
                  <Avatar profile={m} size={38} />
                  <span><strong>{m.display_name}</strong><span>{[ROLES[m.role], m.agency].filter(Boolean).join(", ")}</span></span>
                  <input type="checkbox" checked={to.includes(m.id)} onChange={() => toggle(m.id)} />
                </label>
              ))}
              {!list.length && <p className="muted small">Aucun membre ne correspond.</p>}
            </div>
            <label className="field" style={{ margin: "12px 0 0" }}><span>Message (facultatif)</span><textarea rows={2} maxLength={500} value={message} onChange={(e) => setMessage(e.target.value)} /></label>
            {error && <p className="error">{error}</p>}
          </section>
          {p && <Outside p={p} />}
        </>
      )}
    </Sheet>, document.body);
}

// Hors du réseau : un lien, que le téléphone propose d'envoyer avec ses propres applications
function Outside({ p }) {
  const { features, userId } = useApp();
  const allowed = features.anonymized && p.shared && p.status === "disponible" && (p.created_by === userId || p.allow_anonymized);
  const [link, setLink] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [msg, setMsg] = useState(null);
  const make = async () => {
    setBusy(true); setError(null);
    const { data, error } = await supabase.rpc("create_property_link", { p_property: p.id });
    setBusy(false);
    if (error) return setError(error.message);
    setLink(Array.isArray(data) ? data[0] : data);
  };
  const share = async () => {
    const how = await shareOut(propertyTitle(p), shareText(p, appUrl("/p/" + link.token)));
    if (!how) return;
    supabase.rpc("log_property_send", { p_property: p.id, p_channel: "lien" }).then(() => {}, () => {});
    setMsg(how === "copie" ? "Texte et lien copiés." : null);
  };
  const cut = async () => {
    const { error } = await supabase.rpc("revoke_property_link", { p_token: link.token });
    if (error) return setError(error.message);
    setLink(null); setMsg("Ce lien ne s'ouvre plus.");
  };
  return (
    <section className="section">
      <div className="section-title">À une personne hors du réseau</div>
      <p className="muted small">{allowed ? "Elle voit le bien sans la rue, sans le partage des honoraires et sans le nom du détenteur. Votre contact s'affiche."
        : !features.anonymized ? "Le partage hors du réseau n'est pas activé."
          : !p.shared || p.status !== "disponible" ? "Possible seulement pour un bien disponible et partagé."
            : "Le détenteur n'a pas autorisé le partage hors du réseau."}</p>
      {allowed && !link && <button className="btn" style={{ marginTop: 10 }} disabled={busy} onClick={make}>{Icon.link(16)} {busy ? "Préparation…" : "Créer un lien"}</button>}
      {link && <>
        <button className="btn" style={{ marginTop: 10 }} onClick={share}>{Icon.share(16)} Partager le lien</button>
        <p className="muted small" style={{ marginTop: 8 }}>Valable jusqu'au {dateFr(link.expires_at)}{link.opens > 0 ? `, ouvert ${link.opens} fois` : ""}. <button className="linklike" onClick={cut}>Couper ce lien</button></p>
      </>}
      {msg && <p className="field-hint" role="status">{msg}</p>}
      {error && <p className="error">{error}</p>}
    </section>
  );
}
