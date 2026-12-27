import { useRef, useState } from "react";
import { supabase } from "../supabase";
import { PushToggle } from "./AppSetup";
import { useApp } from "../context";
import { uploadAvatarBlob } from "../lib/avatar";
import { ROLES, USER_COLORS } from "../lib/constants";
import AvatarCropper from "./AvatarCropper";
import { Avatar, Sheet } from "./ui";

const FIELDS = ["display_name", "agency", "role", "phone", "contact_email", "bio", "instagram", "facebook", "linkedin", "website", "color"];

export default function MyProfile({ onClose, onboarding, onDone }) {
  const { me, reload } = useApp();
  const [f, setF] = useState(() => Object.fromEntries(FIELDS.map((k) => [k, me[k] ?? ""])));
  const [avatar, setAvatar] = useState(me.avatar_url);
  const [cropFile, setCropFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);
  const fileRef = useRef();
  const set = (k, v) => { setF((x) => ({ ...x, [k]: v })); setSaved(false); };

  const onCrop = async (blob) => {
    setCropFile(null);
    setBusy(true);
    setError(null);
    try {
      const url = await uploadAvatarBlob(me.id, blob);
      const { error } = await supabase.from("profiles").update({ avatar_url: url }).eq("id", me.id);
      if (error) throw error;
      setAvatar(url);
      reload();
    } catch {
      setError("Photo impossible à enregistrer. Réessayez avec une autre image.");
    }
    setBusy(false);
  };

  const save = async () => {
    if (!f.display_name.trim()) return setError("Le nom est obligatoire.");
    if (onboarding && (!f.agency.trim() || !f.phone.trim())) return setError("Indiquez au minimum votre nom, votre agence ou enseigne et votre mobile.");
    setBusy(true);
    setError(null);
    const row = Object.fromEntries(FIELDS.map((k) => [k, typeof f[k] === "string" ? f[k].trim() || null : f[k]]));
    row.display_name = f.display_name.trim();
    row.role = f.role || "agent";
    row.color = f.color || "#23407A";
    const { error } = await supabase.from("profiles").update(row).eq("id", me.id);
    if (error) { setBusy(false); return setError("Enregistrement impossible : " + error.message); }
    if (onboarding) {
      const res = await supabase.rpc("complete_profile");
      setBusy(false);
      if (res.error) return setError(res.error.message);
      return onDone();
    }
    setBusy(false);
    setSaved(true);
    reload();
  };

  return (
    <Sheet title={onboarding ? "Complétez votre fiche" : "Mon profil"} onClose={onClose} size="medium" locked noClose={onboarding}
      footer={<>{saved && <span className="field-hint ok" style={{ marginRight: "auto", alignSelf: "center" }}>Profil enregistré</span>}
        <button className="btn" onClick={onClose}>{onboarding ? "Se déconnecter" : "Fermer"}</button>
        <button className="btn btn-primary" onClick={save} disabled={busy}>{busy ? "…" : onboarding ? "Valider ma fiche et accéder à l'outil" : "Enregistrer"}</button></>}>
      {!onboarding && <PushToggle />}
      {onboarding && (
        <p className="notice" style={{ marginBottom: 14 }}>Bienvenue ! Votre fiche est visible par les membres avec qui vous travaillez. Nom, agence et mobile sont obligatoires ; une photo est vivement conseillée.</p>
      )}
      <section className="section">
        <div style={{ display: "flex", gap: 16, alignItems: "center", marginBottom: 16 }}>
          <Avatar profile={{ ...me, avatar_url: avatar, color: f.color }} size={84} />
          <div>
            <button className="btn btn-sm" onClick={() => fileRef.current?.click()} disabled={busy}>{avatar ? "Changer la photo" : "Ajouter une photo"}</button>
            <p className="field-hint">Visible par tous les membres et sur la carte.</p>
          </div>
          <input type="file" accept="image/*" hidden ref={fileRef} onChange={(e) => { const x = e.target.files?.[0]; if (x) setCropFile(x); e.target.value = ""; }} />
        </div>
        <div className="grid-2">
          <label className="field"><span>Prénom et nom *</span><input value={f.display_name} onChange={(e) => set("display_name", e.target.value)} /></label>
          <label className="field"><span>Agence ou enseigne *</span><input value={f.agency} onChange={(e) => set("agency", e.target.value)} /></label>
          <label className="field"><span>Métier</span>
            <select value={f.role} onChange={(e) => set("role", e.target.value)}>{Object.entries(ROLES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          </label>
          <label className="field"><span>Mobile *</span><input value={f.phone} onChange={(e) => set("phone", e.target.value)} inputMode="tel" /></label>
          <label className="field"><span>Email de contact</span><input type="email" value={f.contact_email} onChange={(e) => set("contact_email", e.target.value)} /></label>
          <label className="field"><span>Site internet</span><input value={f.website} onChange={(e) => set("website", e.target.value)} placeholder="www.…" /></label>
          <label className="field"><span>Instagram</span><input value={f.instagram} onChange={(e) => set("instagram", e.target.value)} placeholder="@compte ou lien" /></label>
          <label className="field"><span>Facebook</span><input value={f.facebook} onChange={(e) => set("facebook", e.target.value)} placeholder="page ou lien" /></label>
          <label className="field"><span>LinkedIn</span><input value={f.linkedin} onChange={(e) => set("linkedin", e.target.value)} placeholder="Lien du profil" /></label>
        </div>
        <label className="field"><span>Présentation</span><textarea rows={3} value={f.bio} onChange={(e) => set("bio", e.target.value)} placeholder="Secteurs, spécialités, type de clientèle…" /></label>
        <div className="field"><span>Couleur de repère</span>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {USER_COLORS.map((c) => (
              <button key={c} type="button" onClick={() => set("color", c)} aria-label={"Couleur " + c} aria-pressed={f.color === c}
                style={{ width: 34, height: 34, borderRadius: "50%", background: c, border: f.color === c ? "3px solid var(--ink)" : "3px solid #fff", boxShadow: "0 0 0 1px var(--line-2)" }} />
            ))}
          </div>
        </div>
        {error && <p className="error">{error}</p>}
      </section>
      {cropFile && <AvatarCropper file={cropFile} onCancel={() => setCropFile(null)} onConfirm={onCrop} />}
    </Sheet>
  );
}
