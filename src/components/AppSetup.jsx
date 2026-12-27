import { useEffect, useState } from "react";
import { Icon } from "./ui";
import { disablePush, enablePush, isIOS, isStandalone, pushState } from "../lib/push";

// Bandeau d'installation sur l'écran d'accueil (masquable) et réglage des notifications push
let deferred = null;
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e; window.dispatchEvent(new Event("li-installable")); });
}

export function InstallBanner() {
  const [hidden, setHidden] = useState(() => isStandalone() || localStorage.getItem("li-install-hidden") === "1");
  const [canPrompt, setCanPrompt] = useState(!!deferred);
  useEffect(() => { const f = () => setCanPrompt(true); window.addEventListener("li-installable", f); return () => window.removeEventListener("li-installable", f); }, []);
  if (hidden) return null;
  const mobile = window.innerWidth < 860;
  if (!mobile && !canPrompt) return null;
  const hide = () => { try { localStorage.setItem("li-install-hidden", "1"); } catch { /* */ } setHidden(true); };
  return (
    <div className="install-banner">
      <img src="/icon-192.png" alt="" width="30" height="30" />
      <span style={{ flex: 1 }}><strong>Installer sur {mobile ? "le téléphone" : "l'ordinateur"}</strong>
        <span className="small" style={{ display: "block" }}>
          {canPrompt ? "Une icône, et les notifications comme une application." : isIOS() ? "Dans Safari : bouton Partager, puis « Sur l'écran d'accueil »." : "Menu du navigateur, puis « Installer l'application » ou « Ajouter à l'écran d'accueil »."}
        </span></span>
      {canPrompt && <button className="btn btn-primary btn-sm" onClick={async () => { deferred.prompt(); await deferred.userChoice.catch(() => null); deferred = null; setCanPrompt(false); hide(); }}>Installer</button>}
      <button className="btn btn-ghost btn-sm" onClick={hide} aria-label="Masquer">✕</button>
    </div>
  );
}

export function PushToggle() {
  const [state, setState] = useState("…");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const refresh = () => pushState().then(setState).catch(() => setState("indisponible"));
  useEffect(() => { refresh(); }, []);
  const run = async (fn) => { setBusy(true); setError(null); try { await fn(); } catch (e) { setError(e.message || String(e)); } setBusy(false); refresh(); };
  const TEXT = {
    actif: "Activées sur cet appareil.",
    inactif: "Recevez questions, propositions de biens, réponses et rappel de réunion, même application fermée.",
    installer: "Sur iPhone, installez d'abord l'application (Partager, puis « Sur l'écran d'accueil »), puis ouvrez-la depuis l'icône.",
    refuse: "Bloquées dans les réglages de l'appareil ou du navigateur pour ce site.",
    indisponible: "Ce navigateur ne permet pas les notifications.",
    non_configure: "Bientôt disponible (réglage en cours côté serveur).",
    "…": "",
  };
  return (
    <div className="push-toggle">
      <span style={{ flex: 1 }}><strong>{Icon.bell(15)} Notifications sur cet appareil</strong><span className="muted small" style={{ display: "block" }}>{TEXT[state]}</span></span>
      {state === "inactif" && <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => run(enablePush)}>Activer</button>}
      {state === "actif" && <button className="btn btn-sm" disabled={busy} onClick={() => run(disablePush)}>Désactiver</button>}
      {error && <p className="error small" style={{ flexBasis: "100%" }}>{error}</p>}
    </div>
  );
}
