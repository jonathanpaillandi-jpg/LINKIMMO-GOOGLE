import { useEffect, useState } from "react";
import { supabase } from "../supabase";
import { useApp } from "../context";
import { appUrl, dateFr, shareOut } from "../lib/format";
import { Icon, Sheet } from "./ui";

// Qui peut inviter qui : fondatrices et administrateur pour le réseau, chacun pour son réseau personnel (fonction en préparation)
export function useInviteRights() {
  const { isAdmin, isFounder, features, network } = useApp();
  return {
    network: !!network && (isAdmin || isFounder),
    personal: !!features.personal,
  };
}

// Création d'un lien unique et envoi par email (par défaut), SMS ou le menu de partage du téléphone
export default function InviteSheet({ onClose, onCreated }) {
  const { isAdmin, network } = useApp();
  const rights = useInviteRights();
  const [kind, setKind] = useState(rights.network ? "network" : "personal");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [founder, setFounder] = useState(false);
  const [link, setLink] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  // Un lien par invitation : il est créé au premier envoi, puis réutilisé
  const ensureLink = async () => {
    if (link) return link;
    setBusy(true);
    setError(null);
    const { data, error } = await supabase.rpc("create_invitation", {
      p_kind: kind, p_label: name.trim() || email.trim() || phone.trim() || null, p_role: kind === "network" && founder ? "founder" : "member",
    });
    setBusy(false);
    if (error) { setError(error.message); return null; }
    const l = { token: data, url: appUrl("/invitation/" + data) };
    setLink(l);
    onCreated?.();
    return l;
  };

  const first = name.trim().split(" ")[0];
  const text = (url) => kind === "network"
    ? `Bonjour${first ? " " + first : ""}, voici ton invitation à l'inter-cabinet ${network?.name || "Link'Immo"}. Crée ton compte, complète ta fiche et tu accèdes aux biens et aux recherches des membres : ${url}`
    : `Bonjour${first ? " " + first : ""}, je t'invite à rejoindre mon réseau d'inter-cabinet sur Link'Immo pour partager nos biens et nos recherches en confiance : ${url}`;
  const subject = kind === "network" ? `Invitation à l'inter-cabinet ${network?.name || "Link'Immo"}` : "Rejoins mon réseau d'inter-cabinet";

  const send = async (channel) => {
    const l = await ensureLink();
    if (!l) return;
    const body = text(l.url);
    if (channel === "email") window.location.href = `mailto:${encodeURIComponent(email.trim())}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    if (channel === "share" && await shareOut(subject, body) === "copie") { setCopied(true); setTimeout(() => setCopied(false), 2000); }
    if (channel === "sms") window.location.href = `sms:${phone.replace(/\s/g, "")}?&body=${encodeURIComponent(body)}`;
    if (channel === "copy") {
      try { await navigator.clipboard.writeText(l.url); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* */ }
    }
  };

  const disable = async () => {
    const { error } = await supabase.rpc("revoke_invitation", { p_token: link.token });
    if (error) return setError(error.message);
    setLink(null);
    onCreated?.();
    onClose();
  };

  return (
    <Sheet title="Inviter" onClose={onClose} size="narrow">
      {rights.network && rights.personal && !link && (
        <div className="view-switch" role="group" aria-label="Type d'invitation" style={{ marginBottom: 14 }}>
          <button className={kind === "network" ? "on" : ""} onClick={() => setKind("network")}>Au réseau {network?.name}</button>
          <button className={kind === "personal" ? "on" : ""} onClick={() => setKind("personal")}>À mon réseau personnel</button>
        </div>
      )}
      <p className="muted small" style={{ marginBottom: 12 }}>
        {kind === "network"
          ? `La personne crée son compte, complète sa fiche, puis accède directement aux biens, recherches et partenaires des membres ${network?.name || ""}.`
          : "La personne crée son compte, complète sa fiche et devient votre confrère : vous choisissez, bien par bien, ce que vous lui partagez."}
        {" "}Le lien ne sert qu'une fois.
      </p>
      <label className="field"><span>Prénom et nom <em className="muted">(facultatif)</em></span><input value={name} onChange={(e) => setName(e.target.value)} disabled={!!link} /></label>
      <div className="grid-2">
        <label className="field"><span>Email</span><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className="field"><span>Mobile</span><input inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
      </div>
      {kind === "network" && isAdmin && !link && (
        <label className="check" style={{ marginBottom: 12 }}><input type="checkbox" checked={founder} onChange={(e) => setFounder(e.target.checked)} /> Fondatrice (pourra inviter à son tour)</label>
      )}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button className="btn btn-primary" disabled={busy} onClick={() => send("email")}>{Icon.mail(16)} Envoyer par email</button>
        <button className="btn" disabled={busy} onClick={() => send("share")}>{Icon.share(16)} Partager</button>
        <button className="btn" disabled={busy} onClick={() => send("sms")}>SMS</button>
        <button className="btn" disabled={busy} onClick={() => send("copy")}>{Icon.link(16)} {copied ? "Lien copié" : "Copier le lien"}</button>
      </div>
      {link && (
        <div className="notice" style={{ marginTop: 14 }}>
          Lien créé. Une erreur de destinataire ?{" "}
          <button className="linklike" onClick={disable}>Désactiver ce lien</button>
        </div>
      )}
      {error && <p className="error" style={{ marginTop: 10 }}>{error}</p>}
    </Sheet>
  );
}

// Liste des invitations envoyées, avec désactivation
export function InvitationsList({ all }) {
  const { userId, profilesById } = useApp();
  const [rows, setRows] = useState(null);
  const load = async () => {
    let qy = supabase.from("invitations").select("*").order("created_at", { ascending: false });
    if (!all) qy = qy.eq("inviter_id", userId);
    const { data } = await qy;
    setRows(data || []);
  };
  useEffect(() => { load(); }, []); // eslint-disable-line
  const revoke = async (token) => {
    const { error } = await supabase.rpc("revoke_invitation", { p_token: token });
    if (error) return alert(error.message);
    load();
  };
  if (!rows) return <p className="muted small">Chargement…</p>;
  if (!rows.length) return <p className="muted small">Aucune invitation envoyée pour l'instant.</p>;
  const status = (i) => i.revoked ? ["Désactivée", "#8A2433"] : i.max_uses != null && i.uses >= i.max_uses ? ["Acceptée", "#1E7A46"] : ["En attente", "#A85A0C"];
  return (
    <div>
      {rows.map((i) => {
        const [label, color] = status(i);
        return (
          <div key={i.token} className="admin-row">
            <div style={{ flex: 1, minWidth: 160 }}>
              <strong>{i.label || "Invitation sans nom"}</strong> <span className="chip" style={{ background: color }}>{label}</span>
              {i.network_role === "founder" && <span className="chip chip-blush" style={{ marginLeft: 4 }}>fondatrice</span>}
              <div className="muted small">
                {i.kind === "network" ? "Réseau" : "Réseau personnel"} · créée le {dateFr(i.created_at)}
                {all && i.inviter_id !== userId ? ` · par ${profilesById[i.inviter_id]?.display_name || "un membre"}` : ""}
              </div>
            </div>
            {label === "En attente" && (
              <div style={{ display: "flex", gap: 6 }}>
                <button className="btn btn-sm" onClick={() => navigator.clipboard?.writeText(appUrl("/invitation/" + i.token))}>Copier le lien</button>
                <button className="btn btn-sm" style={{ color: "var(--danger)" }} onClick={() => revoke(i.token)}>Désactiver</button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
