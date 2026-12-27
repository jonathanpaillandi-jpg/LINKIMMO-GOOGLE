import { useEffect, useState } from "react";
import { supabase } from "../supabase";
import { ROLES } from "../lib/constants";
import { InvitationCard, useInvitation } from "./Invitation";

export default function AuthScreen({ inviteToken }) {
  const invite = useInvitation(inviteToken);
  const [mode, setMode] = useState(inviteToken ? "signup" : "login");
  const [form, setForm] = useState({ email: "", password: "", name: "", agency: "", role: "agent", phone: "" });
  const [error, setError] = useState(null);
  const [info, setInfo] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const validInvite = !!(inviteToken && invite.info?.valid);

  // Pré-remplissage depuis l'invitation (nom, agence, métier)
  useEffect(() => {
    const pre = invite.info?.prefill || {};
    setForm((f) => ({
      ...f,
      name: f.name || pre.display_name || "",
      agency: f.agency || pre.agency || "",
      role: pre.role && ROLES[pre.role] ? pre.role : f.role,
    }));
  }, [invite.info]);

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    if (mode === "login") {
      const { error } = await supabase.auth.signInWithPassword({ email: form.email.trim(), password: form.password });
      if (error) setError("Connexion impossible : vérifiez l'email et le mot de passe.");
      setBusy(false);
      return;
    }
    if (mode === "reset") {
      const { error } = await supabase.auth.resetPasswordForEmail(form.email.trim(), { redirectTo: window.location.origin });
      setBusy(false);
      if (error) return setError("Envoi impossible : " + error.message);
      return setInfo("Un email de réinitialisation vient d'être envoyé.");
    }
    if (!form.name.trim()) {
      setBusy(false);
      return setError("Indiquez votre prénom et votre nom.");
    }
    if (form.password.length < 8) {
      setBusy(false);
      return setError("Le mot de passe doit faire au moins 8 caractères.");
    }
    const { data, error } = await supabase.auth.signUp({
      email: form.email.trim(),
      password: form.password,
      options: {
        data: { display_name: form.name.trim(), agency: form.agency.trim(), role: form.role, phone: form.phone.trim(), ...(validInvite ? { invite_token: inviteToken } : {}) },
        emailRedirectTo: window.location.origin,
      },
    });
    setBusy(false);
    if (error) return setError("Inscription impossible : " + error.message);
    if (!data.session) setInfo("Compte créé. Cliquez sur le lien reçu par email, puis connectez-vous.");
  };

  return (
    <form className="auth" onSubmit={submit}>
      <div className="auth-hero">
        <h1 className="auth-title">Link'Immo</h1>
        <p>Collaboration · Confiance · Performance</p>
      </div>
      {inviteToken ? <InvitationCard info={invite.info} loading={invite.loading} /> : <p className="auth-sub">L'inter-cabinet de confiance, sur invitation.</p>}

      {mode === "signup" && (
        <>
          <label className="field"><span>Prénom et nom</span>
            <input value={form.name} onChange={(e) => set("name", e.target.value)} autoComplete="name" required />
          </label>
          <label className="field"><span>Agence ou enseigne</span>
            <input value={form.agency} onChange={(e) => set("agency", e.target.value)} autoComplete="organization" />
          </label>
          <div className="grid-2">
            <label className="field"><span>Métier</span>
              <select value={form.role} onChange={(e) => set("role", e.target.value)}>
                {Object.entries(ROLES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </label>
            <label className="field"><span>Mobile</span>
              <input value={form.phone} onChange={(e) => set("phone", e.target.value)} autoComplete="tel" inputMode="tel" />
            </label>
          </div>
        </>
      )}

      <label className="field"><span>Email</span>
        <input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} autoComplete="email" required />
      </label>
      {mode !== "reset" && (
        <label className="field"><span>Mot de passe</span>
          <input type="password" value={form.password} onChange={(e) => set("password", e.target.value)}
            autoComplete={mode === "login" ? "current-password" : "new-password"} required />
        </label>
      )}

      {error && <p className="error">{error}</p>}
      {info && <p className="notice" style={{ marginBottom: 12 }}>{info}</p>}

      <button className="btn btn-primary btn-block" disabled={busy}>
        {busy ? "…" : mode === "login" ? (validInvite ? "Se connecter et accepter" : "Se connecter") : mode === "signup" ? (validInvite ? "Accepter et créer mon compte" : "Créer mon compte") : "Recevoir le lien"}
      </button>
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 14, gap: 8, flexWrap: "wrap" }}>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setMode(mode === "login" ? "signup" : "login"); setError(null); setInfo(null); }}>
          {mode === "login" ? "Créer un compte" : "J'ai déjà un compte"}
        </button>
        {mode === "login" && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setMode("reset"); setError(null); }}>Mot de passe oublié</button>
        )}
      </div>
      {mode === "signup" && !validInvite && (
        <p className="muted small" style={{ marginTop: 16 }}>
          Link'Immo fonctionne sur invitation. Sans lien d'invitation, votre compte reste en attente jusqu'à sa validation.
        </p>
      )}
    </form>
  );
}
