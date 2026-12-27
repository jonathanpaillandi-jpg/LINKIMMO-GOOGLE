import { useState } from "react";
import { supabase } from "../supabase";
import { useApp } from "../context";
import { ROLES } from "../lib/constants";
import { dateFr } from "../lib/format";
import { Avatar, Icon, Sheet } from "./ui";
import InviteSheet, { InvitationsList } from "./InviteSheet";

const FEATURES = [
  ["feature_meeting", "Réunion et résumé du réseau", "Affiche le menu Réunion, le bouton « Présenter en réunion » et, pour les fondatrices et vous, le résumé de la semaine dans le journal."],
  ["feature_personal_invites", "Réseau personnel", "Chaque utilisateur invite ses propres confrères (lien personnel, essai puis abonnement)."],
  ["feature_groups", "Groupes de partage", "Créer des groupes et choisir les destinataires d'un bien un par un, membres Link'Immo compris."],
  ["feature_anonymized_share", "Lien hors du réseau", "Envoyer un bien à une personne sans compte : elle le voit sans la rue, le partage des honoraires ni le nom du détenteur, si celui-ci l'autorise."],
];

export default function AdminPanel({ onClose }) {
  const { profiles, userId, settings, reload, reloadNetwork, network, networkMemberIds, networkRoles, features, reloadPartners, reloadSocial, dbMissing, checkDb } = useApp();
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState(null);
  const [weeks, setWeeks] = useState(settings.trial_weeks || "4");
  const [weeksSaved, setWeeksSaved] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [listKey, setListKey] = useState(0);

  const inNetwork = (p) => p.id === userId || networkMemberIds.has(p.id);
  const members = profiles.filter(inNetwork);
  const outside = profiles.filter((p) => !inNetwork(p));
  const pending = outside.filter((p) => !p.trial_ends_at && p.subscription_status !== "active");
  const trials = outside.filter((p) => p.trial_ends_at || p.subscription_status === "active");

  const call = async (id, fn, args) => {
    setBusyId(id);
    setError(null);
    const { error } = await supabase.rpc(fn, args);
    setBusyId(null);
    if (error) return setError(error.message);
    await reloadNetwork();
    reload();
  };
  const setMember = (p, approved, admin) => call(p.id, "admin_set_member", { p_id: p.id, p_approved: approved, p_admin: admin });
  const setSub = (p, status, plan) => call(p.id, "admin_set_subscription", { p_id: p.id, p_status: status, p_plan: plan });
  const setFounder = (p, on) => call(p.id, "admin_set_founder", { p_id: p.id, p_founder: on });

  // Comptes fictifs : identifiants réservés, commençant par de50de50
  const [demoMsg, setDemoMsg] = useState(null);
  const demo = profiles.some((p) => p.id.startsWith("de50de50-"));
  const setDemo = async (on) => {
    setBusyId("demo"); setDemoMsg(null);
    const { data, error } = await supabase.rpc("demo_mode", { p_on: on });
    if (error) { setBusyId(null); return setDemoMsg({ bad: true, text: error.code === "PGRST202" ? "Le mode présentation n'est pas installé dans la base : collez le dernier texte SQL dans Supabase." : `Le mode présentation n'a pas pu ${on ? "démarrer" : "s'arrêter"}. Message de la base : ${error.message}` }); }
    await reloadNetwork(); await reload(); await reloadPartners?.(); await reloadSocial?.();
    setBusyId(null);
    const notes = data?.notes || [];
    setDemoMsg({ text: on ? "C'est prêt : six biens de démonstration sont dans « Biens », avec une question et une proposition dans la cloche." + (notes.length ? ` Non créé : ${notes.join(" ; ")}.` : "") : "Tout ce qui était fictif a été effacé." });
  };

  const saveSetting = async (key, value, done) => {
    setError(null);
    const { data, error } = await supabase.from("app_settings").update({ value }).eq("key", key).select("key");
    if (error) return setError(error.message);
    if (!data?.length) return setError("Cette option attend la dernière mise à jour de la base.");
    done(true);
    reload();
  };
  const row = (p, actions, extra) => (
    <div key={p.id} className="admin-row">
      <Avatar profile={p} size={42} />
      <div style={{ flex: 1, minWidth: 180 }}>
        <strong>{p.display_name}</strong> {p.is_admin && <span className="chip" style={{ background: "var(--accent)" }}>admin</span>}
        {networkRoles[p.id] === "founder" && <span className="chip chip-blush" style={{ marginLeft: 4 }}>fondatrice</span>}
        {!p.profile_completed_at && <span className="chip chip-soft" style={{ marginLeft: 4 }}>fiche à compléter</span>}
        <div className="muted small">{[ROLES[p.role], p.agency, p.contact_email, p.phone].filter(Boolean).join(" · ")}</div>
        <div className="muted small">Inscrit le {dateFr(p.created_at)}{extra ? ` · ${extra}` : ""}</div>
      </div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{actions}</div>
    </div>
  );

  return (
    <Sheet title="Administration" onClose={onClose} size="medium">
      {error && <p className="error">{error}</p>}

      <section className="section">
        <div className="section-title">Invitations au réseau {network?.name}
          <button className="btn btn-primary btn-sm" onClick={() => setInviting(true)}>{Icon.plus(14)} Inviter</button>
        </div>
        <p className="muted small" style={{ marginBottom: 10 }}>Seules les fondatrices (et vous) peuvent inviter au réseau. Chaque lien ne sert qu'une fois ; la personne crée son compte puis complète sa fiche avant d'accéder à l'outil.</p>
        <InvitationsList all key={listKey} />
      </section>

      {pending.length > 0 && (
        <section className="section">
          <div className="section-title">Comptes sans invitation <span className="match-pill">{pending.length}</span></div>
          <p className="muted small" style={{ marginBottom: 8 }}>Ces personnes ont créé un compte sans lien d'invitation.</p>
          {pending.map((p) => row(p, <button className="btn btn-primary btn-sm" disabled={busyId === p.id} onClick={() => setMember(p, true, false)}>Ajouter à {network?.name}</button>))}
        </section>
      )}

      {features.personal && trials.length > 0 && (
        <section className="section">
          <div className="section-title">Confrères hors réseau <span className="match-pill">{trials.length}</span></div>
          {trials.map((p) => {
            const active = p.subscription_status === "active";
            const extra = active ? `abonnement ${p.subscription_plan || ""}`.trim()
              : new Date(p.trial_ends_at) > new Date() ? `essai jusqu'au ${dateFr(p.trial_ends_at)}` : `essai terminé le ${dateFr(p.trial_ends_at)}`;
            return row(p, active
              ? <button className="btn btn-sm" disabled={busyId === p.id} onClick={() => setSub(p, "cancelled", null)}>Arrêter l'abonnement</button>
              : <>
                  <button className="btn btn-sm" disabled={busyId === p.id} onClick={() => setSub(p, "active", "mensuel")}>Abonnement mensuel</button>
                  <button className="btn btn-sm" disabled={busyId === p.id} onClick={() => setSub(p, "active", "annuel")}>Annuel</button>
                </>, extra);
          })}
          <p className="muted small" style={{ marginTop: 8 }}>En attendant le paiement en ligne, l'abonnement s'active ici à la main.</p>
        </section>
      )}

      <section className="section">
        <div className="section-title">Membres {network?.name} <span className="match-pill">{members.length}</span></div>
        {members.map((p) => row(p, p.id === userId ? <span className="muted small">vous</span> : (
          <>
            {!p.is_admin && <button className="btn btn-sm" disabled={busyId === p.id} onClick={() => setFounder(p, networkRoles[p.id] !== "founder")}>{networkRoles[p.id] === "founder" ? "Retirer fondatrice" : "Fondatrice"}</button>}
            <button className="btn btn-sm" disabled={busyId === p.id} onClick={() => setMember(p, true, !p.is_admin)}>{p.is_admin ? "Retirer admin" : "Nommer admin"}</button>
            <button className="btn btn-sm" style={{ color: "var(--danger)" }} disabled={busyId === p.id} onClick={() => setMember(p, false, false)}>Retirer du réseau</button>
          </>
        )))}
      </section>

      <section className="section">
        <div className="section-title">Base de données</div>
        <div className="admin-row">
          <div style={{ flex: 1, minWidth: 200 }}>
            {dbMissing === undefined ? <span className="muted">Vérification…</span>
              : dbMissing === null ? <span className="muted">La vérification n'a pas pu se faire. Réessayez dans un instant.</span>
              : dbMissing.length === 0 ? <strong className="ok-text">À jour</strong>
              : <><strong className="error" style={{ margin: 0 }}>Mise à jour à installer</strong>
                <ul className="db-list">{dbMissing.map((m) => <li key={m.what}><b>{m.version}</b> {m.what}</li>)}</ul>
                <p className="muted small">Collez le dernier texte de rattrapage dans Supabase, puis vérifiez de nouveau. Vous êtes le seul à voir ce message.</p></>}
          </div>
          <button className="btn btn-sm" disabled={dbMissing === undefined} onClick={checkDb}>Vérifier</button>
        </div>
      </section>

      <section className="section">
        <div className="section-title">Mode présentation</div>
        <div className="admin-row">
          <div style={{ flex: 1, minWidth: 200 }}><strong>Confrères et biens fictifs</strong>
            <div className="muted small">Ajoute « Utilisateur 1 » et « Utilisateur 2 », six biens, des recherches et des échanges en cours. Tous les membres les voient. Désactiver efface tout, y compris ce que vous avez fait sur ces biens.</div></div>
          <label className={"switch" + (demo ? " on" : "")}>
            <input type="checkbox" checked={demo} disabled={busyId === "demo"} onChange={(e) => setDemo(e.target.checked)} />
            {busyId === "demo" ? "Patientez…" : demo ? "Active" : "Désactivé"}
          </label>
        </div>
        {demoMsg && <p className={demoMsg.bad ? "error" : "field-hint"} role="status">{demoMsg.text}</p>}
      </section>

      <section className="section">
        <div className="section-title">Options du réseau</div>
        <p className="muted small" style={{ marginBottom: 10 }}>Désactivées, elles n'apparaissent pour personne. Vous seul pouvez les activer.</p>
        {FEATURES.map(([key, label, hint]) => {
          const on = settings[key] === "on";
          return (
            <div key={key} className="admin-row">
              <div style={{ flex: 1, minWidth: 200 }}><strong>{label}</strong><div className="muted small">{hint}</div></div>
              <label className={"switch" + (on ? " on" : "")}>
                <input type="checkbox" checked={on} onChange={(e) => saveSetting(key, e.target.checked ? "on" : "off", () => {})} />
                {on ? "Active" : "Désactivée"}
              </label>
            </div>
          );
        })}
      </section>

      {features.personal && <section className="section">
        <div className="section-title">Période d'essai</div>
        <p className="muted small" style={{ marginBottom: 10 }}>Durée offerte aux confrères invités hors réseau, avant l'abonnement. Les membres {network?.name} n'ont pas d'abonnement à payer.</p>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <input className="input" style={{ maxWidth: 90 }} inputMode="numeric" value={weeks} onChange={(e) => { setWeeks(e.target.value.replace(/\D/g, "")); setWeeksSaved(false); }} aria-label="Durée de l'essai en semaines" />
          <span className="muted">semaines</span>
          <button className="btn btn-primary" onClick={() => saveSetting("trial_weeks", String(Math.max(1, Number(weeks) || 4)), setWeeksSaved)}>Enregistrer</button>
        </div>
        {weeksSaved && <p className="field-hint ok">Durée enregistrée.</p>}
      </section>}

      {inviting && <InviteSheet onClose={() => setInviting(false)} onCreated={() => setListKey((k) => k + 1)} />}
    </Sheet>
  );
}
