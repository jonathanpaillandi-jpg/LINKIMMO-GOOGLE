import { useEffect, useState } from "react";
import { supabase } from "../supabase";
import { Avatar, feesText, Gallery, Icon, LongText, placeLabel } from "./ui";
import { CONDITIONS, QUALITIES } from "../lib/constants";
import { euros, propertyTitle } from "../lib/format";
import KeyFacts from "./KeyFacts";
import PropertyHead from "./PropertyHead";
import Lightbox from "./Lightbox";
import { comfortRows, coproRows, inCopro } from "../lib/copro";

const Rows = ({ rows }) => <div className="rows">{rows.map(([k, v]) => <div key={k} className="row"><span className="k">{k}</span><span className="v">{v}</span></div>)}</div>;

// Bien ouvert par un lien, sans compte. La base n'envoie que ce que cette page a le droit d'afficher.
export default function SharedProperty({ token, onMember }) {
  const [d, setD] = useState(null);
  const [photo, setPhoto] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  useEffect(() => {
    let on = true;
    supabase.rpc("open_property_link", { p_token: token }).then(({ data, error }) => {
      if (!on) return;
      if (error) return setD({ state: "erreur" });
      if (data?.state === "membre") return onMember(data.property_id);
      setD(data || { state: "inconnu" });
    });
    return () => { on = false; };
  }, [token]); // eslint-disable-line

  const head = <header className="topbar"><span className="brand">Link'Immo <span>inter-cabinet</span></span><a className="btn btn-sm" href="#/accueil">Espace membres</a></header>;
  if (!d) return <>{head}<div className="loading">Ouverture du bien…</div></>;
  if (d.state !== "ouvert") {
    return <>{head}<div className="page" style={{ maxWidth: 560 }}><section className="section">
      <h1 style={{ fontSize: 24, marginBottom: 8 }}>{d.state === "erreur" ? "Le bien n'a pas pu s'ouvrir" : "Ce lien n'est plus valable"}</h1>
      <p>{d.state === "erreur" ? "Vérifiez votre connexion, puis rechargez la page." : "Le bien n'est plus disponible, ou le lien a expiré. Demandez un nouveau lien à la personne qui vous l'a envoyé."}</p>
    </section></div></>;
  }
  const p = d.property, c = d.contact;
  const photos = p.photos?.length ? p.photos : p.link_image ? [p.link_image] : [];
  const rows = [
    ["Cuisine", p.kitchen], ...comfortRows(p), ["État", CONDITIONS[p.condition]],
    ["Qualités", (p.qualities || []).map((q) => QUALITIES[q] || q).join(", ") || null], ["Taxe foncière", p.taxe_fonciere != null ? `${euros(p.taxe_fonciere)} / an` : null],
  ].filter(([, v]) => v);
  const copro = coproRows(p);
  const msg = `Bonjour ${c.display_name}, je vous contacte au sujet du bien ${propertyTitle(p)}, ${placeLabel(p)}, ${euros(p.current_price)}.`;
  return (
    <>
      {head}
      <main className="page ext">
        <div className="fiche-photo">
          <Gallery className="gallery-main" photos={photos} index={photo} onIndex={setPhoto} onOpen={photos.length ? () => setZoomed(true) : undefined} openLabel="Voir les photos en plein écran" />
        </div>
        <PropertyHead p={p}>{p.fees_ttc ? <p className="fees">Honoraires inclus : {feesText(p.fees_ttc, p.fees_charge, p.fees_charge === "acquereur" ? p.current_price - p.fees_ttc : p.current_price)}{p.fees_charge === "acquereur" ? `. Prix hors honoraires : ${euros(p.current_price - p.fees_ttc)}` : ""}.</p> : null}</PropertyHead>
        <section className="section who-row">
          <span className="who-btn"><Avatar profile={c} size={46} /><span><strong style={{ display: "block" }}>{c.display_name}</strong><span className="muted small">{c.agency}</span></span></span>
          {c.phone && <span className="contact">
            <a className="btn btn-sm btn-icon" href={`tel:${c.phone}`} aria-label={`Appeler ${c.display_name}`} title="Appeler">{Icon.phone(18)}</a>
          </span>}
        </section>
        <section className="section">
          <div className="section-title">L'essentiel</div>
          <KeyFacts p={p} />
          {p.description && <div style={{ marginTop: 12 }}><LongText text={p.description} /></div>}
          {p.features && <p style={{ marginTop: 8 }}>{p.features}</p>}
        </section>
        {rows.length > 0 && <section className="section"><div className="section-title">Détails</div><Rows rows={rows} /></section>}
        {inCopro(p) && <section className="section"><div className="section-title">Copropriété</div><p className="muted small" style={{ marginBottom: 6 }}>Bien soumis au statut de la copropriété.</p><Rows rows={copro} /></section>}
        {d.faq?.length > 0 && <section className="section comments"><div className="section-title">Questions et réponses</div>
          {d.faq.map((q, i) => <div key={i} className="cm"><div className="cm-txt"><p><strong>{q.q}</strong></p><p>{q.a}</p></div></div>)}</section>}
        <p className="muted small">Les informations sur les risques auxquels ce bien est exposé sont disponibles sur <a href="https://www.georisques.gouv.fr" target="_blank" rel="noreferrer">www.georisques.gouv.fr</a>.</p>
      </main>
      {c.phone && (
        <div className="ext-bar">
          <a className="btn btn-primary" href={`sms:${c.phone}?&body=${encodeURIComponent(msg)}`}>{Icon.comment(19)} Écrire à {c.display_name?.split(" ")[0]}</a>
          <a className="btn" href={`tel:${c.phone}`}>{Icon.phone(18)} Appeler</a>
        </div>
      )}
      {zoomed && <Lightbox photos={photos} index={photo} onIndex={setPhoto} onClose={() => setZoomed(false)} />}
    </>
  );
}
