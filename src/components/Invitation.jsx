import { useEffect, useState } from "react";
import { supabase } from "../supabase";

export function useInvitation(token) {
  const [state, setState] = useState({ loading: !!token, info: null });
  useEffect(() => {
    if (!token) return;
    supabase.rpc("invitation_info", { p_token: token }).then(({ data, error }) => {
      setState({ loading: false, info: error ? null : (Array.isArray(data) ? data[0] : data) || null });
    });
  }, [token]);
  return state;
}

export function InvitationCard({ info, loading }) {
  if (loading) return <div className="invite-card"><p className="muted">Lecture de l'invitation…</p></div>;
  if (!info || !info.valid) {
    return (
      <div className="invite-card">
        <strong>Ce lien d'invitation n'est plus valable.</strong>
        <p className="muted small" style={{ marginTop: 6 }}>Il a peut-être déjà été utilisé ou annulé. Demandez un nouveau lien à la personne qui vous l'a envoyé.</p>
      </div>
    );
  }
  const who = [info.inviter_name, info.inviter_agency && `(${info.inviter_agency})`].filter(Boolean).join(" ");
  const hello = info.prefill?.display_name ? `Bonjour ${String(info.prefill.display_name).split(" ")[0]}, ` : "";
  return (
    <div className="invite-card">
      {info.kind === "network" ? (
        <>
          <strong>{hello}{who} vous invite à rejoindre l'inter-cabinet du réseau {info.network_name}.</strong>
          <ul className="steps small">
            <li>Les biens et les recherches des membres, sur une carte et en fiches claires.</li>
            <li>Commission, répartition et net vendeur affichés pour chaque bien.</li>
            <li>« Vérifier mon acheteur » : l'antériorité datée, sans voir la liste du confrère.</li>
          </ul>
          <p className="muted small" style={{ marginTop: 8 }}>Créez votre compte, complétez votre fiche (nom, agence, mobile, photo) : vous accédez ensuite à tout l'outil.</p>
        </>
      ) : (
        <>
          <strong>{hello}{who} vous invite à rejoindre son réseau d'inter-cabinet.</strong>
          <ul className="steps small">
            <li>Vous partagez vos biens et vos recherches avec les confrères que vous choisissez, bien par bien.</li>
            <li>Personne ne voit avec qui d'autre vous travaillez.</li>
            <li>{info.trial_weeks} semaines d'essai gratuit, puis un abonnement mensuel ou annuel.</li>
          </ul>
        </>
      )}
    </div>
  );
}

const RESULTS = {
  ok: "Invitation acceptée. Bienvenue !",
  deja: "Vous avez déjà accepté cette invitation.",
  soi: "C'est votre propre lien d'invitation : envoyez-le à un confrère.",
  utilisee: "Ce lien a déjà été utilisé. Demandez un nouveau lien.",
  invalide: "Ce lien n'est plus valable. Demandez un nouveau lien.",
};

// Personne déjà connectée qui ouvre un lien d'invitation
export function InvitationAccept({ token, onDone, onSignOut }) {
  const { loading, info } = useInvitation(token);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const accept = async () => {
    setBusy(true);
    const { data, error } = await supabase.rpc("accept_invitation", { p_token: token });
    setBusy(false);
    setResult(error ? { error: error.message } : { code: data });
  };
  const success = result?.code === "ok" || result?.code === "deja";
  return (
    <div className="auth">
      <div className="auth-hero">
        <h1 className="auth-title">Link'Immo</h1>
        <p>Collaboration · Confiance · Performance</p>
      </div>
      <InvitationCard info={info} loading={loading} />
      {result && <p className={success ? "notice" : "error"} style={{ margin: "12px 0" }}>{result.error || RESULTS[result.code] || result.code}</p>}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
        {!result && info?.valid && <button className="btn btn-primary" onClick={accept} disabled={busy}>{busy ? "…" : "Accepter l'invitation"}</button>}
        <button className="btn" onClick={onDone}>{success ? "Continuer" : "Retour à l'application"}</button>
        {onSignOut && !success && <button className="btn btn-ghost" onClick={onSignOut}>Changer de compte</button>}
      </div>
    </div>
  );
}
