import { useMemo, useRef, useState } from "react";
import { supabase } from "../supabase";
import { useApp } from "../context";
import { Avatar, Confirm, ContactActs, Icon, Pills, SendButton, Sheet, SheetHead, FField, FilterButton, FilterPanel, NewButton } from "./ui";
import { PROFESSIONS } from "../lib/constants";
import AvatarCropper from "./AvatarCropper";
import { uploadPartnerPhoto } from "../lib/avatar";
import ZonePicker from "./ZonePicker";
import { Pic } from "./KeyFacts";
import { dateFr, timeAgo } from "../lib/format";

const norm = (x) => (x || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const site = (v) => (!v ? null : /^https?:\/\//i.test(v) ? v : "https://" + v);

// Un partenaire s'affiche comme un membre : sa photo, sinon ses initiales
const asProfile = (p) => ({ display_name: p.name, avatar_url: p.photo_url, color: "#2A4D74" });

function Recommenders({ recos, profilesById, max = 5 }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center" }}>
      {recos.slice(0, max).map((r, i) => (
        <span key={r.user_id} style={{ marginLeft: i ? -8 : 0, borderRadius: "50%", boxShadow: "0 0 0 2px #fff" }}>
          <Avatar profile={profilesById[r.user_id]} size={26} />
        </span>
      ))}
      {recos.length > max && <span className="small muted" style={{ marginLeft: 6 }}>+{recos.length - max}</span>}
    </span>
  );
}

export function RecommendButton({ partner, recos }) {
  const { userId, reloadPartners } = useApp();
  const mine = recos.find((r) => r.user_id === userId);
  const [open, setOpen] = useState(false);
  const [comment, setComment] = useState(mine?.comment || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const save = async () => {
    setBusy(true); setError(null);
    const row = { partner_id: partner.id, comment: comment.trim() || null };
    const res = mine
      ? await supabase.from("partner_recommendations").update({ comment: row.comment }).eq("partner_id", partner.id).eq("user_id", userId)
      : await supabase.from("partner_recommendations").insert(row);
    setBusy(false);
    if (res.error) return setError(res.error.message);
    setOpen(false);
    reloadPartners();
  };
  const withdraw = async () => {
    setBusy(true);
    await supabase.from("partner_recommendations").delete().eq("partner_id", partner.id).eq("user_id", userId);
    setBusy(false);
    setOpen(false);
    reloadPartners();
  };

  return (
    <>
      <button className={"btn" + (mine ? "" : " btn-primary")} onClick={() => { setComment(mine?.comment || ""); setOpen(true); }}>
        {mine ? "Modifier mon avis" : "Je recommande"}
      </button>
      {open && (
        <Sheet title={mine ? "Mon avis" : `Je recommande ${partner.name}`} onClose={() => setOpen(false)} size="narrow" locked
          footer={<>
            {mine && <button className="btn" style={{ marginRight: "auto", color: "var(--danger)" }} onClick={withdraw} disabled={busy}>Retirer ma recommandation</button>}
            <button className="btn" onClick={() => setOpen(false)}>Annuler</button>
            <button className="btn btn-primary" onClick={save} disabled={busy}>{busy ? "…" : "Enregistrer"}</button>
          </>}>
          <label className="field"><span>Votre expérience (facultatif, visible par les membres)</span>
            <textarea rows={4} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Ex. Très réactif, a débloqué un dossier de prêt en 10 jours." />
          </label>
          <p className="muted small">Restez factuel et professionnel : l'avis est signé de votre nom.</p>
          {error && <p className="error">{error}</p>}
        </Sheet>
      )}
    </>
  );
}

export function PartnerCard({ p }) {
  const { partnerRecos, profilesById, openPartner } = useApp();
  const recos = (partnerRecos || []).filter((r) => r.partner_id === p.id);
  const last = [...recos].reverse().find((r) => r.comment);
  const where = p.secteurs?.length ? p.secteurs.slice(0, 3).join(", ") + (p.secteurs.length > 3 ? ` et ${p.secteurs.length - 3} autre${p.secteurs.length > 4 ? "s" : ""}` : "") : p.city;
  const words = last?.comment || p.description;
  return (
    <article className="pt-card">
      <button className="pt-main" onClick={() => openPartner(p.id)}>
        <span className="pt-head">
          <span><span className="meta"><span>{p.profession}</span>{p.company && <span>{p.company}</span>}</span><span className="card-title">{p.name}</span></span>
          <Avatar profile={asProfile(p)} size={42} />
        </span>
        {words && <span className="pt-words">{last ? `« ${words} »` : words}</span>}
        {where && <span className="mr-place"><Pic k="secteur" size={15} />{where}</span>}
      </button>
      <div className="card-foot">
        <button className="foot-pro" onClick={() => openPartner(p.id)}>{recos.length > 0 && <Recommenders recos={recos} profilesById={profilesById} max={3} />}<span>{recos.length ? `${recos.length} recommandation${recos.length > 1 ? "s" : ""}` : "Pas encore recommandé"}</span></button>
        {p.phone ? <a className="pa" href={`tel:${p.phone.replace(/\s/g, "")}`} aria-label={`Appeler ${p.name}`} title="Appeler">{Icon.phone(19)}</a>
          : p.email && <a className="pa" href={`mailto:${p.email}`} aria-label={`Écrire un e-mail à ${p.name}`} title="E-mail">{Icon.mail(19)}</a>}
      </div>
    </article>
  );
}

export default function PartnersView() {
  const { partners, partnerRecos, contacts, editPartner } = useApp();
  const [f, setF] = useState({ q: "", profession: "", secteur: "", member: "" });
  const [pOpen, setPOpen] = useState(false);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));

  const recosBy = useMemo(() => {
    const m = {};
    for (const r of partnerRecos || []) (m[r.partner_id] ||= []).push(r);
    return m;
  }, [partnerRecos]);

  if (partners == null) {
    return (
      <div className="page"><div className="empty">
        L'annuaire n'est pas encore activé. Un administrateur doit exécuter le fichier <strong>supabase/migration_v3.sql</strong> dans Supabase.
      </div></div>
    );
  }

  const list = partners
    .filter((p) => {
      const recos = recosBy[p.id] || [];
      if (f.profession && p.profession !== f.profession) return false;
      if (f.secteur && !(p.secteurs || []).some((x) => x.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").includes(f.secteur.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")))) return false;
      if (f.member && !recos.some((r) => r.user_id === f.member)) return false;
      if (f.q && !norm([p.name, p.company, p.city, p.description, p.profession].join(" ")).includes(norm(f.q))) return false;
      return true;
    })
    .sort((a, b) => (recosBy[b.id]?.length || 0) - (recosBy[a.id]?.length || 0) || a.name.localeCompare(b.name, "fr"));

  const usedProfessions = [...new Set(partners.map((p) => p.profession))];

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Partenaires</h1>
          <p>Notaires, courtiers, artisans… les professionnels que les membres recommandent, par secteur.</p>
        </div>
        <NewButton what="un partenaire" onClick={() => editPartner(null)} />
      </div>
      <div className="toolbar">
        <div className="search-wrap"><input className="input search" placeholder="Nom, société, métier…" value={f.q} onChange={(e) => set("q", e.target.value)} aria-label="Recherche" /></div>
        <FilterButton count={["secteur", "member"].filter((k) => f[k]).length} open={pOpen} onClick={() => setPOpen(true)} />
        <span className="tb-count">{list.length} partenaire{list.length > 1 ? "s" : ""}</span>
      </div>
      {usedProfessions.length > 1 && <Pills label="Métier" value={f.profession} onChange={(v) => set("profession", v)} items={[["", "Tous"], ...PROFESSIONS.filter((x) => usedProfessions.includes(x)).map((x) => [x, x])]} />}
      <FilterPanel open={pOpen} onClose={() => setPOpen(false)} count={["secteur", "member"].filter((k) => f[k]).length}
        onClear={() => { set("secteur", ""); set("member", ""); }} result={`Voir ${list.length} partenaire${list.length > 1 ? "s" : ""}`}>
        <FField label="Secteur"><input className="input" placeholder="Ex. Le Bouscat" value={f.secteur} onChange={(e) => set("secteur", e.target.value)} /></FField>
        <FField label="Recommandé par"><select value={f.member} onChange={(e) => set("member", e.target.value)}><option value="">Tous</option>{contacts.map((p) => <option key={p.id} value={p.id}>{p.display_name}</option>)}</select></FField>
      </FilterPanel>

      {list.length === 0 ? (
        <div className="empty">{partners.length ? "Aucun partenaire ne correspond." : "Aucun partenaire pour l'instant. Ajoutez le premier professionnel que vous recommandez."}</div>
      ) : (
        <div className="pt-list">
          {list.map((p) => <PartnerCard key={p.id} p={p} />)}
        </div>
      )}
    </div>
  );
}

export function PartnerSheet({ partner: p, onClose }) {
  const { partnerRecos, profilesById, userId, isAdmin, editPartner, reloadPartners, openMember } = useApp();
  const recos = (partnerRecos || []).filter((r) => r.partner_id === p.id);
  const [confirm, setConfirm] = useState(false);
  const canEdit = p.created_by === userId || isAdmin;

  const remove = async () => {
    const { error } = await supabase.from("partners").delete().eq("id", p.id);
    if (error) return alert("Suppression impossible : " + error.message);
    await reloadPartners();
    onClose();
  };

  return (
    <Sheet title={p.name} compact onClose={onClose} size="drawer" footerClass="fiche-bar"
      footer={<><RecommendButton partner={p} recos={recos} /><SendButton partner={p} label="Envoyer" className="btn" /></>}
      head={<SheetHead profile={asProfile(p)} title={p.name} meta={<><span>{p.profession}</span>{p.company && <span>{p.company}</span>}</>} sub={p.city && <><Pic k="secteur" size={15} />{p.city}</>} />}>
      {(p.phone || p.email || p.website) && <div className="acts"><ContactActs name={p.name} phone={p.phone} email={p.email} website={site(p.website)} /></div>}
      {p.description && <section className="section"><div className="section-title">Présentation</div><p className="long-text" style={{ whiteSpace: "pre-wrap" }}>{p.description}</p></section>}
      {p.secteurs?.length > 0 && <section className="section"><div className="section-title">Secteurs d'intervention</div><p className="long-text">{p.secteurs.join(", ")}</p></section>}
      <section className="section">
        <div className="section-title">Avis des membres <span className="match-pill">{recos.length}</span></div>
        {recos.length === 0 && <p className="muted small">Personne ne l'a encore recommandé.</p>}
        {recos.map((r) => (
          <div key={r.user_id} className="avis">
            <button onClick={() => openMember(r.user_id)} aria-label={`Voir le profil de ${profilesById[r.user_id]?.display_name || "ce membre"}`}><Avatar profile={profilesById[r.user_id]} size={34} /></button>
            <div><strong>{profilesById[r.user_id]?.display_name}</strong><span>{timeAgo(r.updated_at || r.created_at)}</span><p>{r.comment || "Recommande, sans commentaire."}</p></div>
          </div>
        ))}
      </section>
      {canEdit && (
        <section className="section"><div className="owner-tools">
          <button className="btn btn-sm" onClick={() => editPartner(p)}>{Icon.edit(16)} Modifier</button>
          <button className="btn btn-sm" style={{ color: "var(--danger)" }} onClick={() => setConfirm(true)}>{Icon.trash(16)} Supprimer</button>
        </div></section>
      )}

      <p className="b-why" style={{ padding: "14px 0" }}>Ajouté par {profilesById[p.created_by]?.display_name || "un membre"} le {dateFr(p.created_at)}</p>

      {confirm && <Confirm title="Supprimer ce partenaire ?" danger confirmLabel="Supprimer" text="La fiche et toutes ses recommandations seront supprimées." onCancel={() => setConfirm(false)} onConfirm={async () => { await remove(); }} />}
    </Sheet>
  );
}

export function PartnerForm({ editing, onClose, onSaved }) {
  const { partners, userId } = useApp();
  const [f, setF] = useState(() => ({
    name: editing?.name || "", profession: editing?.profession || "", company: editing?.company || "",
    phone: editing?.phone || "", email: editing?.email || "", website: editing?.website || "",
    city: editing?.city || "", secteurs: editing?.secteurs || [], description: editing?.description || "", comment: "",
  }));
  const [photo, setPhoto] = useState(null);        // nouvelle photo recadrée, envoyée à l'enregistrement
  const [cropFile, setCropFile] = useState(null);
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const toggle = (v) => setF((x) => ({ ...x, secteurs: x.secteurs.includes(v) ? x.secteurs.filter((y) => y !== v) : [...x.secteurs, v] }));

  const similar = !editing && f.name.trim().length >= 3
    ? (partners || []).filter((p) => norm(p.name).includes(norm(f.name.trim())) || norm(f.name.trim()).includes(norm(p.name)))
    : [];

  const save = async () => {
    setError(null);
    if (!f.name.trim()) return setError("Indiquez le nom.");
    if (!f.profession) return setError("Choisissez le métier.");
    setBusy(true);
    const row = {
      name: f.name.trim(), profession: f.profession, company: f.company.trim() || null, phone: f.phone.trim() || null,
      email: f.email.trim() || null, website: f.website.trim() || null, city: f.city.trim() || null,
      secteurs: f.secteurs, description: f.description.trim() || null,
    };
    const res = editing
      ? await supabase.from("partners").update(row).eq("id", editing.id).select("id").single()
      : await supabase.from("partners").insert(row).select("id").single();
    if (res.error) { setBusy(false); return setError(res.error.message); }
    if (!editing) {
      // Celui qui ajoute un partenaire le recommande d'office, avec son avis s'il en a donné un
      await supabase.from("partner_recommendations").insert({ partner_id: res.data.id, user_id: userId, comment: f.comment.trim() || null });
    }
    if (photo) {
      try {
        const url = await uploadPartnerPhoto(res.data.id, photo.blob);
        const up = await supabase.from("partners").update({ photo_url: url }).eq("id", res.data.id);
        if (up.error) throw up.error;
      } catch { alert("La fiche est enregistrée, mais pas la photo. Réessayez depuis « Modifier »."); }
    }
    setBusy(false);
    onSaved(res.data.id);
  };

  return (
    <Sheet title={editing ? "Modifier le partenaire" : "Nouveau partenaire"} onClose={onClose} size="medium" locked
      footer={<><button className="btn" onClick={onClose}>Annuler</button><button className="btn btn-primary" onClick={save} disabled={busy}>{busy ? "…" : "Enregistrer"}</button></>}>
      {cropFile && <AvatarCropper file={cropFile} onCancel={() => setCropFile(null)} onConfirm={(blob) => { setCropFile(null); setPhoto({ blob, preview: URL.createObjectURL(blob) }); }} />}
      <section className="section">
        <div style={{ display: "flex", gap: 16, alignItems: "center", marginBottom: 16 }}>
          <Avatar profile={{ display_name: f.name, avatar_url: photo?.preview || editing?.photo_url, color: "#2A4D74" }} size={84} />
          <button type="button" className="btn btn-sm" onClick={() => fileRef.current?.click()}>{photo || editing?.photo_url ? "Changer la photo" : "Ajouter une photo ou un logo"}</button>
          <input type="file" accept="image/*" hidden ref={fileRef} onChange={(e) => { const x = e.target.files?.[0]; if (x) setCropFile(x); e.target.value = ""; }} />
        </div>
        <div className="grid-2">
          <label className="field"><span>Nom (personne ou cabinet)</span><input value={f.name} onChange={(e) => set("name", e.target.value)} /></label>
          <label className="field"><span>Métier</span>
            <select value={f.profession} onChange={(e) => set("profession", e.target.value)}>
              <option value="">Choisir…</option>{PROFESSIONS.map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
          </label>
        </div>
        {similar.length > 0 && (
          <p className="notice" style={{ marginBottom: 12 }}>Déjà dans l'annuaire : {similar.map((p) => `${p.name} (${p.profession})`).join(", ")}. Si c'est la même personne, ouvrez sa fiche et cliquez sur « Je recommande ».</p>
        )}
        <div className="grid-2">
          <label className="field"><span>Société / étude</span><input value={f.company} onChange={(e) => set("company", e.target.value)} /></label>
          <label className="field"><span>Ville</span><input value={f.city} onChange={(e) => set("city", e.target.value)} /></label>
          <label className="field"><span>Téléphone</span><input value={f.phone} onChange={(e) => set("phone", e.target.value)} inputMode="tel" /></label>
          <label className="field"><span>Email</span><input type="email" value={f.email} onChange={(e) => set("email", e.target.value)} /></label>
        </div>
        <label className="field"><span>Site internet</span><input value={f.website} onChange={(e) => set("website", e.target.value)} placeholder="www.…" /></label>
        <div className="field"><span>Secteurs d'intervention</span>
          <ZonePicker simple selectedLabels={f.secteurs} onToggleLabel={toggle} />
        </div>
        <label className="field"><span>Présentation (spécialités, langues, délais…)</span><textarea rows={3} value={f.description} onChange={(e) => set("description", e.target.value)} /></label>
        {!editing && (
          <label className="field"><span>Votre expérience avec ce professionnel (facultatif)</span>
            <textarea rows={3} value={f.comment} onChange={(e) => set("comment", e.target.value)} placeholder="Vous le recommandez automatiquement en l'ajoutant." />
          </label>
        )}
        {error && <p className="error">{error}</p>}
      </section>
    </Sheet>
  );
}
