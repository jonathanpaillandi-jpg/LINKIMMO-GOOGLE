import { useState } from "react";
import { supabase } from "../supabase";
import { useApp } from "../context";
import { Avatar, Confirm, Icon } from "./ui";
import MemberGrid from "./MembersView";
import Directory from "./Directory";
import InviteSheet, { InvitationsList, useInviteRights } from "./InviteSheet";

export default function NetworkView() {
  const { network, connections, features } = useApp();
  const rights = useInviteRights();
  const canInvite = rights.network || rights.personal;
  const [tab, setTab] = useState("reseau");
  const [inviting, setInviting] = useState(false);
  const [listKey, setListKey] = useState(0);
  const tabs = [
    ["reseau", "Annuaire"],
    features.personal && ["confreres", `Mes confrères (${connections.length})`],
    features.groups && ["groupes", "Mes groupes"],
    canInvite && ["invitations", "Mes invitations"],
  ].filter(Boolean);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Réseau</h1>
          <p>{network ? "Les membres et les professionnels qu'ils recommandent, par métier." : "Votre réseau d'inter-cabinet."}</p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {canInvite && <button className="btn btn-primary btn-sm" onClick={() => setInviting(true)}>{Icon.plus(16)} Inviter</button>}
        </div>
      </div>
      {tabs.length > 1 && (
        <div className="filters">
          <div className="view-switch scroll-x" role="tablist" aria-label="Réseau">
            {tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>)}
          </div>
        </div>
      )}
      {tab === "reseau" && <Directory />}
      {tab === "confreres" && <Connections />}
      {tab === "groupes" && <Groups />}
      {tab === "invitations" && <section className="section" style={{ maxWidth: 760 }}><InvitationsList key={listKey} /></section>}
      {inviting && <InviteSheet onClose={() => setInviting(false)} onCreated={() => setListKey((k) => k + 1)} />}
    </div>
  );
}

function Connections() {
  const { connections, reloadNetwork, reload } = useApp();
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);
  if (!connections.length) {
    return <div className="empty">Aucun confrère pour l'instant. Invitez-en un avec le bouton « Inviter ».</div>;
  }
  const remove = async () => {
    setBusy(true);
    const { error } = await supabase.rpc("remove_connection", { p_user: removing.id });
    setBusy(false);
    if (error) return alert("Action impossible : " + error.message);
    setRemoving(null);
    await reloadNetwork();
    reload();
  };
  return (
    <>
      <MemberGrid members={connections} actions={(m) => (
        <button className="btn btn-sm m-out" onClick={() => setRemoving(m)}>Retirer</button>
      )} />
      {removing && (
        <Confirm title="Retirer ce confrère ?" danger busy={busy} confirmLabel="Retirer"
          text={`${removing.display_name} ne verra plus ce que vous lui partagez, et vous ne verrez plus ce qu'il vous partage. Il sort aussi de vos groupes.`}
          onCancel={() => setRemoving(null)} onConfirm={remove} />
      )}
    </>
  );
}

function Groups() {
  const { groups, people, reloadNetwork } = useApp();
  const [name, setName] = useState("");
  const [error, setError] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const run = async (q) => {
    setError(null);
    const { error } = await q;
    if (error) setError(error.message);
    await reloadNetwork();
  };
  const create = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    await run(supabase.from("contact_groups").insert({ name: name.trim() }));
    setName("");
  };
  const toggle = (g, uid) => run(g.member_ids.includes(uid)
    ? supabase.from("contact_group_members").delete().eq("group_id", g.id).eq("user_id", uid)
    : supabase.from("contact_group_members").insert({ group_id: g.id, user_id: uid }));
  const rename = (g) => {
    const n = window.prompt("Nouveau nom du groupe", g.name);
    if (n && n.trim()) run(supabase.from("contact_groups").update({ name: n.trim() }).eq("id", g.id));
  };

  return (
    <>
      <section className="section">
        <div className="section-title">Nouveau groupe</div>
        <p className="muted small" style={{ marginBottom: 10 }}>Un groupe réunit les membres et confrères avec qui vous travaillez en inter-cabinet sur un secteur ou un type de bien. Vous pourrez partager un bien ou une recherche à tout le groupe en un clic. Personne d'autre que vous ne voit vos groupes.</p>
        <form onSubmit={create} style={{ display: "flex", gap: 8 }}>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex. Caudéran, Prestige, Chasseurs" aria-label="Nom du groupe" />
          <button className="btn btn-primary" disabled={!name.trim()}>Créer</button>
        </form>
        {error && <p className="error" style={{ marginTop: 8 }}>{error}</p>}
      </section>
      {groups.map((g) => (
        <section key={g.id} className="section">
          <div className="section-title">
            <span>{g.name} · {g.member_ids.length} confrère{g.member_ids.length > 1 ? "s" : ""}</span>
            <span style={{ display: "flex", gap: 6 }}>
              <button className="btn btn-sm" onClick={() => rename(g)}>Renommer</button>
              <button className="btn btn-sm" style={{ color: "var(--danger)" }} onClick={() => setDeleting(g)}>Supprimer</button>
            </span>
          </div>
          {people.length ? (
            <div className="seg">
              {people.map((c) => (
                <button key={c.id} type="button" className={"seg-btn person" + (g.member_ids.includes(c.id) ? " active" : "")} onClick={() => toggle(g, c.id)} aria-pressed={g.member_ids.includes(c.id)}>
                  <Avatar profile={c} size={22} /> {c.display_name}
                </button>
              ))}
            </div>
          ) : <p className="muted small">Aucun membre ou confrère à ajouter pour l'instant.</p>}
        </section>
      ))}
      {deleting && (
        <Confirm title="Supprimer ce groupe ?" danger confirmLabel="Supprimer"
          text={`Les biens et recherches partagés au groupe « ${deleting.name} » ne seront plus visibles par ses membres (sauf s'ils y ont accès autrement).`}
          onCancel={() => setDeleting(null)}
          onConfirm={async () => { await run(supabase.from("contact_groups").delete().eq("id", deleting.id)); setDeleting(null); }} />
      )}
    </>
  );
}
