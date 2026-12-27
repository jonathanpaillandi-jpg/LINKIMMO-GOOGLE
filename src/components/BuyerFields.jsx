import { useState } from "react";
import { useApp } from "../context";
import { Icon } from "./ui";
import { shareOut } from "../lib/format";
import { normPhone } from "../lib/phone";

export const EMPTY_BUYER = { last_name: "", first_name: "", phone: "", phone2: "" };
export const buyerName = (b) => (b ? [b.last_name?.toUpperCase(), b.first_name].filter(Boolean).join(" ") : "");
export const cleanBuyer = (b) => ({ last_name: b.last_name.trim(), first_name: b.first_name.trim(), phone: b.phone.trim() || null, ...(b.phone2?.trim() || b.had2 ? { phone2: b.phone2?.trim() || null } : {}) });
export const buyerError = (b) => (!b.last_name.trim() ? "Indiquez au moins le nom." : !normPhone(b.phone) ? "Indiquez un numéro de téléphone valable : il permet de reconnaître l'acquéreur sans erreur de nom." : b.phone2?.trim() && !normPhone(b.phone2) ? "Le second numéro n'est pas reconnu." : null);

// Mention d'information à remettre à l'acquéreur (RGPD), au nom du membre qui l'enregistre
export function rgpdText(me) {
  const who = [me?.display_name, me?.agency].filter(Boolean).join(", ") || "votre conseiller";
  return `Vos nom, prénom et numéro de téléphone sont enregistrés par ${who}, uniquement pour vous proposer des biens correspondant à votre recherche, y compris en collaboration avec des confrères du réseau Link'Immo. Ces informations ne leur sont pas affichées ; votre nom est communiqué au professionnel qui vend un bien seulement pour organiser votre visite. Votre numéro sert aussi à vérifier automatiquement si ce professionnel vous connaît déjà, sans lui révéler cette vérification. Avec votre accord, votre budget, votre financement, votre métier et votre projet peuvent lui être transmis sans votre nom ni votre numéro. Ils peuvent aussi servir à des statistiques regroupées qui ne permettent pas de vous reconnaître. Ces informations sont conservées le temps de votre recherche, et au plus 3 ans après notre dernier échange. Vous pouvez y accéder, les faire corriger ou supprimer à tout moment en me contactant${me?.phone ? ` au ${me.phone}` : ""}.`;
}

export function RgpdNotice() {
  const { me } = useApp();
  const [copied, setCopied] = useState(false);
  const text = rgpdText(me);
  const copy = async () => { try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* */ } };
  const share = async () => { if (await shareOut("Mention d'information", text) === "copie") { setCopied(true); setTimeout(() => setCopied(false), 1800); } };
  return (
    <details className="field">
      <summary className="small" style={{ cursor: "pointer", fontWeight: 600 }}>Mention d'information à transmettre à l'acquéreur</summary>
      <p className="rgpd" style={{ marginTop: 6 }}>{text}</p>
      <div style={{ display: "flex", gap: 6, marginTop: 6, flexWrap: "wrap" }}>
        <button type="button" className="btn btn-sm" onClick={copy}>{copied ? "Copiée" : "Copier"}</button>
        <button type="button" className="btn btn-sm" onClick={share}>{Icon.share(14)} Envoyer</button>
      </div>
    </details>
  );
}

// Fiche acquéreur : nom, prénom et un ou deux numéros (un couple, par exemple)
export default function BuyerFields({ value, onChange, invalid }) {
  const set = (k, v) => onChange({ ...value, [k]: v });
  return (
    <>
      <div className="grid-3">
        <label className="field"><span>Nom <b className="req">*</b></span><input className={invalid && !value.last_name.trim() ? "invalid" : ""} value={value.last_name} onChange={(e) => set("last_name", e.target.value)} autoComplete="off" /></label>
        <label className="field"><span>Prénom</span><input value={value.first_name} onChange={(e) => set("first_name", e.target.value)} autoComplete="off" /></label>
        <label className="field"><span>Téléphone <b className="req">*</b></span><input className={invalid && !normPhone(value.phone) ? "invalid" : ""} type="tel" inputMode="tel" value={value.phone} onChange={(e) => set("phone", e.target.value)} autoComplete="off" /></label>
        <label className="field"><span>Second téléphone</span><input type="tel" inputMode="tel" value={value.phone2 || ""} onChange={(e) => set("phone2", e.target.value)} autoComplete="off" placeholder="Facultatif" /></label>
      </div>
      <RgpdNotice />
    </>
  );
}
