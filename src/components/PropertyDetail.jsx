import { useEffect, useMemo, useState } from "react";
import { supabase } from "../supabase";
import { useApp } from "../context";
import { Confirm, DpeText, feesText, FollowButton, Gallery, Icon, PhotoPrice, placeLabel, ProRow, SendButton, Sheet, StatusText, Fold, LongText } from "./ui";
import { MANDATES, CONDITIONS, OCCUPANCIES, QUALITIES } from "../lib/constants";
import { commissionSplit, dateFr, dateTimeFr, daysSince, euros, num, pct, pctChange, propertyTitle, timeAgo, fileSize } from "../lib/format";
import { comfortRows, coproMissing, coproRows, inCopro } from "../lib/copro";
import { normPhone } from "../lib/phone";
import { buyerName } from "./BuyerFields";
import { evaluate, matchingSearches } from "../lib/match";
import { OfferSheet, OfferState, OwnerMatches, whyText } from "./Rapprochement";
import { deletePropertyPhoto, ficheUrl } from "../lib/photos";
import { eventText } from "./JournalView";
import QuestionsSection from "./QuestionsSection";
import KeyFacts, { Pic } from "./KeyFacts";
import Lightbox from "./Lightbox";

export default function PropertyDetail({ property: p, onClose }) {
  const app = useApp();
  const { userId, isAdmin, editProperty, openMember, searches, events, reload, propertyViews = {}, propertySends = {}, markSeen } = app;
  const isOwner = p.created_by === userId;
  const [photo, setPhoto] = useState(0);
  const [tracking, setTracking] = useState(null);
  const [mentions, setMentions] = useState([]);
  const [checks, setChecks] = useState([]);
  const [listRequests, setListRequests] = useState([]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadPrivate = async () => {
    const [ch, tr, mn, rq] = await Promise.all([
      supabase.from("buyer_checks").select("*").eq("property_id", p.id).order("created_at", { ascending: false }),
      isOwner ? supabase.from("property_tracking").select("*").eq("property_id", p.id).maybeSingle() : Promise.resolve({ data: null }),
      isOwner ? supabase.from("buyer_mentions").select("*").eq("property_id", p.id).order("created_at", { ascending: false }) : Promise.resolve({ data: [] }),
      supabase.from("buyer_list_requests").select("*").eq("property_id", p.id).order("created_at", { ascending: false }),
    ]);
    setListRequests(rq.error ? [] : rq.data || []);
    setChecks(ch.data || []);
    setTracking(tr.data || null);
    setMentions(mn.data || []);
  };
  useEffect(() => { loadPrivate(); }, [p.id]); // eslint-disable-line

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const s = commissionSplit(p);
  const change = pctChange(p.initial_price, p.current_price);
  const matches = useMemo(() => matchingSearches(p, searches), [p, searches]);
  // Consultation enregistrée (sans effet pour le détenteur) : le détenteur voit combien de membres ont ouvert sa fiche
  useEffect(() => {
    if (isOwner) return;
    supabase.rpc("log_property_view", { p_property: p.id }).then(() => {}, () => {});
    markSeen(p.id);
  }, [p.id, isOwner]); // eslint-disable-line
  const viewers = propertyViews[p.id]?.viewers || 0;
  const history = useMemo(() => events.filter((e) => e.property_id === p.id).slice(0, 8), [events, p.id]);
  const owner = p.owner;
  const photos = p.photos?.length ? p.photos : p.link_image ? [p.link_image] : [];
  const fromListing = !p.photos?.length && !!p.link_image;
  const canEdit = isOwner || isAdmin;
  const sharedT = isOwner ? null : p.sharedTracking;
  const [savingPres, setSavingPres] = useState(false);
  const detailRows = [
    ["Référence", p.ref],
    ["Prix de départ", p.initial_price && p.initial_price !== p.current_price ? `${euros(p.initial_price)}${change != null && Math.abs(change) >= 0.1 ? ` (${pct(change)})` : ""}` : null],
    ["Honoraires", p.commission_ttc ? feesText(p.commission_ttc, p.commission_charge, p.current_price) : null],
    ["Cuisine", p.kitchen],
    ...comfortRows(p),
    ["État", CONDITIONS[p.condition]],
    ["Occupation", OCCUPANCIES[p.occupancy]],
    ["Taxe foncière", p.taxe_fonciere != null ? `${euros(p.taxe_fonciere)} / an` : null],
    ["Qualités", (p.qualities || []).map((q) => QUALITIES[q] || q).join(", ") || null],
    ["Mandat", MANDATES[p.mandate_type]],
    ["Diffusion", p.off_market ? "Off-market" : null],
    [p.managed_since ? "Géré depuis" : "Ajouté le", p.managed_since ? `le ${dateFr(p.managed_since)} (${daysSince(p.managed_since)} jours)` : dateFr(p.created_at)],
    ["Mis à jour le", dateFr(p.updated_at)],
  ].filter(([, v]) => v != null && v !== "");
  const [dlBusy, setDlBusy] = useState(false);
  const downloadFiche = async () => {
    setDlBusy(true);
    try { window.open(await ficheUrl(p.document_path, p.document_name), "_blank", "noopener"); }
    catch (e) { alert("Téléchargement impossible : " + (e.message || e)); }
    finally { setDlBusy(false); }
  };
  const togglePresentation = async () => {
    setSavingPres(true);
    const { error } = await supabase.from("properties").update({ in_presentation: !p.in_presentation }).eq("id", p.id);
    setSavingPres(false);
    if (error) return alert("Modification impossible : " + error.message);
    reload();
  };
  const [audience, setAudience] = useState(null);
  useEffect(() => {
    if (!isOwner) return;
    supabase.from("property_shares").select("user_id, group_id").eq("property_id", p.id).then(({ data }) => setAudience(data || []));
  }, [isOwner, p.id, p.share_networks, p.share_connections, p.updated_at]);
  const audienceText = useMemo(() => {
    if (!isOwner || !p.shared || !audience) return null;
    const parts = [];
    if (p.share_networks !== false && app.network) parts.push(`réseau ${app.network.name}`);
    if (p.share_connections) parts.push("tous mes confrères");
    const g = audience.filter((x) => x.group_id).map((x) => app.groups.find((y) => y.id === x.group_id)?.name).filter(Boolean);
    if (g.length) parts.push(g.length === 1 ? `groupe ${g[0]}` : `groupes ${g.join(", ")}`);
    const u = audience.filter((x) => x.user_id).length;
    if (u) parts.push(`${u} confrère${u > 1 ? "s" : ""} choisi${u > 1 ? "s" : ""}`);
    return parts.length ? "Diffusé à : " + parts.join(", ") : "Diffusé à personne pour l'instant";
  }, [isOwner, p, audience, app.network, app.groups]);


  const doDelete = async () => {
    setDeleting(true);
    const { data: gone, error } = await supabase.from("properties").delete().eq("id", p.id).select("id");
    if (error || !gone?.length) { setDeleting(false); return alert("Suppression impossible : " + (error?.message || "la base n'a rien effacé. Seul le détenteur ou l'administrateur peut supprimer ce bien.")); }
    await Promise.all(photos.map((u) => deletePropertyPhoto(u).catch(() => null)));
    await reload();
    onClose();
  };

  // Les questions s'ouvrent d'un clic : sous la photo, sur leur titre, ou depuis un lien direct
  const [askSignal] = useState(() => (window.location.hash.endsWith("/questions") ? 1 : 0));
  const toBuyers = () => { setTab("acquereurs"); setCheckSignal((n) => n + 1); };
  const [tab, setTab] = useState(() => ({ questions: "questions", acquereurs: "acquereurs", rapprochement: "acquereurs", gestion: canEdit ? "gestion" : "details" })[window.location.hash.split("/").pop()] || "details");
  const [checkSignal, setCheckSignal] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const historyFold = history.length > 0 && (
            <Fold title="Historique du bien" count={history.length}>
              <div className="list-rows">
                {history.map((e) => (
                  <div key={e.id}><span>{eventText(e, app, { short: true })}</span><span className="muted small" style={{ whiteSpace: "nowrap" }}>{dateFr(e.created_at)}</span></div>
                ))}
              </div>
            </Fold>
          );
  const asked = (app.questions || []).filter((q) => q.property_id === p.id).length;
  const mineFit = isOwner ? 0 : searches.filter((x) => x.created_by === userId && x.status === "active" && evaluate(x, p).ok).length;
  const panels = [["details", "Fiche"], ["acquereurs", "Rapprochement", isOwner ? matches.length : mineFit], ["questions", "Questions", asked]];
  const manage = canEdit && <button className={"btn" + (tab === "gestion" ? " on" : "")} aria-pressed={tab === "gestion"} onClick={() => setTab(tab === "gestion" ? "details" : "gestion")}>Gérer</button>;
  const bar = <>
    {isOwner ? <button className="btn btn-primary" onClick={() => editProperty(p)}>{Icon.edit(17)} Modifier</button>
      : <button className="btn btn-primary" onClick={toBuyers}>Vérifier mon acquéreur</button>}
    {manage}
  </>;
  const note = !p.shared ? "Visible par vous seul" : p.off_market ? "Off-market" : p.mandate_type === "exclusif" ? "Exclusif" : null;
  const land = p.property_type === "terrain";
  const size = land ? p.land_m2 : p.surface_m2;
  const m2 = (v) => `${Number(v).toLocaleString("fr-FR")} m²`;

  return (
    <Sheet title={propertyTitle(p)} compact size="drawer" onClose={onClose} footer={bar} footerClass="fiche-bar"
      head={(
        <div className="f-head">
          <p className="meta">{p.ref && <span>{p.ref}</span>}<StatusText status={p.status} /></p>
          <h2>{propertyTitle(p)}</h2>
          <p className="f-place"><Pic k="secteur" size={15} />{placeLabel(p) || "Localisation non renseignée"}</p>
        </div>
      )}>
      <div className="fiche-photo">
        <Gallery className="gallery-main shade" photos={photos} index={photo} onIndex={setPhoto} onOpen={photos.length ? () => setZoomed(true) : undefined} openLabel="Voir les photos en plein écran">
          <PhotoPrice p={p} />
          {note && <span className="ph-note">{note}</span>}
        </Gallery>
      </div>
      <dl className="trio">
        <div><dt>{land ? "Terrain" : "Surface"}</dt><dd>{size ? m2(size) : "À préciser"}</dd></div>
        <div><dt>Prix au m²</dt><dd>{size && p.current_price ? euros(p.current_price / size) : "À préciser"}</dd></div>
        <div><dt>{land ? "Diffusion" : "Énergie"}</dt><dd>{land ? (p.off_market ? "Off-market" : "Réseau") : p.dpe ? <DpeText value={p.dpe} /> : "À préciser"}</dd></div>
      </dl>
      {fromListing && <p className="muted small" style={{ marginTop: 10 }}>Photo de l'annonce en ligne</p>}

      <div className="acts">
        <FollowButton p={p} size={18} label className="act" />
        <SendButton p={p} label="Envoyer" className="act" />
        {!isOwner && owner?.phone && <a className="act" href={`tel:${owner.phone}`} aria-label={`Appeler ${owner.display_name}`}>{Icon.phone(17)}<span>Appeler</span></a>}
        {isOwner && p.shared && app.features.meeting && <button type="button" className={"act" + (p.in_presentation ? " on" : "")} onClick={togglePresentation} disabled={savingPres} aria-pressed={!!p.in_presentation}>{Icon.screen(18)}<span>{p.in_presentation ? "En réunion" : "Présenter en réunion"}</span></button>}
      </div>

      <div className="tabs-in" role="tablist" aria-label="Rubriques de la fiche">
        {panels.map(([k, l, c]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}{c > 0 && <b>{c}</b>}</button>)}
      </div>

      <div className="tabp" role="tabpanel" hidden={tab !== "details"}>
          {(p.description || p.link_description || p.link_url) && (
            <section className="section">
              {p.description ? <LongText text={p.description} /> : p.link_description ? <><div className="section-title">Description de l'annonce en ligne</div><LongText text={p.link_description} /></> : null}
              {p.link_url && <a className="f-link" href={p.link_url} target="_blank" rel="noreferrer">{Icon.link(15)} {p.link_title || "Voir l'annonce en ligne"}</a>}
            </section>
          )}
          <section className="section">
            <div className="section-title">L'essentiel</div>
            <KeyFacts p={p} />
          </section>

          {detailRows.length > 0 && (
            <Fold title="Détails du bien">
              <div className="rows">{detailRows.map(([k, v]) => <div key={k} className="row"><span className="k">{k}</span><span className="v">{v}</span></div>)}</div>
              {p.features && <p style={{ marginTop: 14 }}><strong>Autres atouts : </strong>{p.features}</p>}
            </Fold>
          )}

          {inCopro(p) && (coproRows(p).length > 0 || isOwner) && (
            <section className="section">
              <div className="section-title">Copropriété</div>
              {coproRows(p).length > 0 && <div className="rows">{coproRows(p).map(([k, v]) => <div key={k} className="row"><span className="k">{k}</span><span className="v">{v}</span></div>)}</div>}
              {isOwner && coproMissing(p).length > 0 && <p className="todo">À compléter avant de publier une annonce : {coproMissing(p).join(", ")}. <button className="linklike" onClick={() => editProperty(p)}>Compléter</button></p>}
            </section>
          )}
          {p.document_path && (
            <section className="section">
              <div className="section-title">Fiche du bien</div>
              <button className="btn btn-primary btn-sm" onClick={downloadFiche} disabled={dlBusy}>{Icon.link(15)} {dlBusy ? "Préparation…" : "Télécharger la fiche"}</button>
              <p className="muted small" style={{ marginTop: 6 }}>{p.document_name}{p.document_size ? ` · ${fileSize(p.document_size)}` : ""}</p>
            </section>
          )}
          {!isOwner && owner && (
            <section className="section">
              <div className="section-title">Détenteur du mandat</div>
              <ProRow profile={owner} onClick={() => openMember(p.created_by)} />
            </section>
          )}
          <Fold title="Honoraires et partage"><FeesSection p={p} s={s} owner={owner} isOwner={isOwner} audience={audienceText} /></Fold>
          {!isOwner && <TrackingSection isOwner={false} shared={sharedT} />}
          {!canEdit && historyFold}
      </div>

      <div className="tabp" role="tabpanel" hidden={tab !== "acquereurs"}>
          {!isOwner && <BuyerCheck p={p} signal={checkSignal} checks={checks} requests={listRequests} onChecked={() => { loadPrivate(); reload?.(); }} />}
          {isOwner && <OwnerMatches p={p} />}
      </div>

      <div className="tabp" role="tabpanel" hidden={tab !== "questions"}>
          <QuestionsSection p={p} signal={askSignal} defaultOpen />
      </div>

      {canEdit && (
        <div className="tabp" role="tabpanel" hidden={tab !== "gestion"}>
          {canEdit && (
            <section className="section">
              <div className="section-title">Gérer ce bien</div>
              {isOwner && p.shared && (
                <div className="signals">
                  <button className="signal" onClick={() => setTab("acquereurs")}>{Icon.search(15)} {matches.length} recherche{matches.length > 1 ? "s" : ""}</button>
                  <span className="signal">{Icon.eye(16)} {viewers} vue{viewers > 1 ? "s" : ""}</span>
                  <span className="signal">{Icon.share(14)} {propertySends[p.id] || 0} partage{(propertySends[p.id] || 0) > 1 ? "s" : ""}</span>
                </div>
              )}
              <div className="owner-tools">
                {!isOwner && <button className="btn btn-sm" onClick={() => editProperty(p)}>{Icon.edit(16)} Modifier</button>}
                <button className="btn btn-sm" onClick={() => setConfirmDelete(true)} style={{ color: "var(--danger)" }}>{Icon.trash(16)} Supprimer</button>
              </div>
            </section>
          )}
          {isOwner && <OwnerBuyers p={p} mentions={mentions} requests={listRequests} onChange={() => { loadPrivate(); reload?.(); }} />}
          {isOwner && <TrackingSection isOwner tracking={tracking} onEdit={() => editProperty(p)} />}
          {historyFold}
        </div>
      )}

      {zoomed && <Lightbox photos={photos} index={photo} onIndex={setPhoto} onClose={() => setZoomed(false)} />}
      {confirmDelete && (
        <Confirm title="Supprimer ce bien ?" danger busy={deleting} confirmLabel="Supprimer définitivement"
          text="La fiche, ses photos, son suivi et la liste des acquéreurs proposés seront supprimés. Cette action est irréversible. Pour simplement le retirer du réseau, passez son statut à « Retiré » ou décochez le partage."
          onCancel={() => setConfirmDelete(false)} onConfirm={doDelete} />
      )}
    </Sheet>
  );
}

// Onglet Partage : les honoraires, leur répartition entre professionnels, et la diffusion du bien
function FeesSection({ p, s, owner, isOwner, audience }) {
  const Row = ([k, v]) => <div key={k} className="row"><span className="k">{k}</span><span className="v">{v}</span></div>;
  const spread = [
    isOwner && ["Diffusé à", !p.shared ? "Vous seul" : audience?.replace(/^Diffusé à :? ?/, "")],
    ["Diffusion", p.off_market ? "Off-market" : null],
    ["Envoi hors du réseau par un confrère", p.allow_anonymized ? "Autorisé" : "Non autorisé"],
  ].filter((x) => x && x[1]);
  return (
    <>
      <section className="section">
        <div className="section-title">Honoraires</div>
        {p.commission_ttc ? (
          <div className="rows">{[
            ["Montant TTC", euros(p.commission_ttc)], s.rate && ["Taux", `${s.rate.toFixed(2).replace(".", ",").replace(",00", "")} % du prix`],
            p.commission_charge && ["À la charge", p.commission_charge === "acquereur" ? "de l'acquéreur" : "du vendeur"], s.net != null && ["Net vendeur", euros(s.net)],
          ].filter(Boolean).map(Row)}</div>
        ) : <p className="muted small">Honoraires non renseignés.</p>}
      </section>
      {p.commission_ttc > 0 && (
        <section className="section">
          <div className="section-title">Répartition entre professionnels</div>
          <div className="split-2">
            <div><span>Détenteur du mandat</span><strong>{euros(s.holderAmount)}</strong><span>{s.holderPct} %{owner?.display_name ? `, ${owner.display_name}` : ""}</span></div>
            <div><span>Apporteur de l'acquéreur</span><strong>{euros(s.otherAmount)}</strong><span>{s.otherPct} %</span></div>
          </div>
          <div className="split-bar" role="img" aria-label={`Répartition ${s.holderPct} % détenteur, ${s.otherPct} % apporteur`}>
            {s.holderPct > 0 && <div style={{ flex: s.holderPct, background: "var(--navy)" }} />}
            {s.otherPct > 0 && <div style={{ flex: s.otherPct, background: "var(--brume-2)" }} />}
          </div>
        </section>
      )}
      <section className="section">
        <div className="section-title">Diffusion</div>
        <div className="rows">{spread.map(Row)}</div>
      </section>
    </>
  );
}

function TrackingSection({ isOwner, tracking, shared, onEdit }) {
  if (isOwner) {
    const t = tracking || {};
    const rows = [
      ["Prix plancher / prix possible", t.floor_price != null ? euros(t.floor_price) : null, t.share_floor_price],
      ["Visites", t.visits != null ? num(t.visits) : null, t.share_visits],
      ["Offres reçues", t.offers_count != null ? num(t.offers_count) : null, t.share_offers_count],
      ["Montant des offres", t.refused_offers, t.share_refused_offers],
      ["Raisons des refus", t.refusal_reasons, t.share_refusal_reasons],
    ];
    const filled = rows.filter((r) => r[1]);
    return (
      <Fold title="Suivi de commercialisation" action={<button className="btn btn-sm" onClick={onEdit}>Mettre à jour</button>}>
        {filled.length === 0 && !t.private_notes ? (
          <p className="muted small">Facultatif. Renseignez visites, offres et prix plancher, puis choisissez ce que le réseau peut voir.</p>
        ) : (
          <div className="list-rows">
            {filled.map(([k, v, sh]) => (
              <div key={k}>
                <span><span className="muted">{k} : </span><strong style={{ whiteSpace: "pre-wrap" }}>{v}</strong></span>
                <span className={"chip " + (sh ? "" : "chip-soft")} style={sh ? { background: "var(--ok)" } : undefined}>{sh ? "Visible" : "Confidentiel"}</span>
              </div>
            ))}
            {t.private_notes && <div><span><span className="muted">Notes privées : </span>{t.private_notes}</span><span className="chip chip-soft">Confidentiel</span></div>}
          </div>
        )}
      </Fold>
    );
  }
  if (!shared) return null;
  const tiles = [
    ["Visites", shared.visits],
    ["Offres reçues", shared.offers_count],
    ["Prix possible", shared.floor_price != null ? euros(shared.floor_price) : null],
  ].filter(([, v]) => v != null);
  return (
    <Fold title="Suivi partagé par le détenteur">
      {tiles.length > 0 && (
        <div className="stat-tiles">{tiles.map(([k, v]) => <div key={k} className="stat-tile"><div className="k">{k}</div><div className="v">{v}</div></div>)}</div>
      )}
      {shared.refused_offers && <p style={{ marginTop: 12, whiteSpace: "pre-wrap" }}><strong>Montant des offres : </strong>{shared.refused_offers}</p>}
      {shared.refusal_reasons && <p style={{ marginTop: 8, whiteSpace: "pre-wrap" }}><strong>Raisons des refus : </strong>{shared.refusal_reasons}</p>}
    </Fold>
  );
}

const RESULT = {
  libre: "Libre",
  deja: "Déjà connu du détenteur",
  possible: "Nom proche déjà enregistré", // anciennes vérifications par nom
};

// Fraîcheur de la liste des clients suivis du détenteur, et demande de mise à jour (après 24 h, une fois par 24 h)
const DAY = 864e5;
function BuyersStamp({ p, isOwner, requests, onDone }) {
  const { profilesById, userId } = useApp();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  if (!p.buyers_updated_at) return null;
  const at = new Date(p.buyers_updated_at).getTime();
  const stale = Date.now() - at > DAY;
  const pending = requests.filter((r) => !r.answered_at);
  const myLast = requests.find((r) => r.requested_by === userId);
  const myPending = myLast && !myLast.answered_at;
  const nextReq = Math.max(at + DAY, myLast ? new Date(myLast.created_at).getTime() + DAY : 0);
  const run = async (fn, okText) => {
    setBusy(true); setMsg(null);
    const { error } = await supabase.rpc(fn, { p_property: p.id });
    setBusy(false);
    if (error) return setMsg({ error: true, text: error.message.includes("function") ? "Fonction pas encore activée (migration v7 à exécuter)." : error.message });
    setMsg({ text: okText });
    onDone();
  };
  return (
    <div className={"buyers-stamp" + (stale ? " stale" : "")}>
      <span>{isOwner ? "Votre liste" : "Liste du détenteur"} mise à jour {timeAgo(p.buyers_updated_at)}.</span>{" "}
      {isOwner ? (
        <>
          {pending.length > 0 && (
            <p className="small" style={{ marginTop: 6 }}>
              <strong>{pending.length === 1 ? "1 demande de mise à jour" : `${pending.length} demandes de mise à jour`}</strong> : {pending.map((r) => `${profilesById[r.requested_by]?.display_name || "un membre"} (${dateTimeFr(r.created_at)})`).join(", ")}
            </p>
          )}
          <button className="btn btn-primary btn-sm" style={{ marginTop: 8 }} disabled={busy} onClick={() => run("confirm_buyer_list", pending.length ? "Liste confirmée : les membres qui l'ont demandée sont prévenus." : "Liste confirmée.")}>
            {Icon.check(14)} Ma liste est à jour
          </button>
        </>
      ) : myPending ? (
        <p className="small muted" style={{ marginTop: 6 }}>Mise à jour demandée le {dateTimeFr(myLast.created_at)}. Vous serez notifié dès que {p.owner?.display_name || "le détenteur"} aura mis sa liste à jour.</p>
      ) : Date.now() >= nextReq ? (
        <button className="linklike" disabled={busy} onClick={() => run("request_buyer_update", "Demande envoyée : le détenteur est notifié.")}>Demander une mise à jour</button>
      ) : (
        <p className="small muted" style={{ marginTop: 6 }}>Une demande de mise à jour sera possible à partir du {dateTimeFr(nextReq)}.</p>
      )}
      {msg && <p className={msg.error ? "error" : "small ok-text"} style={{ marginTop: 6 }}>{msg.text}</p>}
    </div>
  );
}

// Mes recherches qui correspondent à ce bien. L'ordre est imposé : vérifier, puis proposer si l'acquéreur est inconnu du détenteur.
// La vérification est anonyme : le détenteur ne sait ni qui vérifie, ni quel client.
function BuyerCheck({ p, signal, checks, requests, onChecked }) {
  const { searches, userId, buyers = [], buyersById = {}, actions = [], offers = [], reloadActions, openSearch, openBuyer } = useApp();
  const [busy, setBusy] = useState(null);
  const [errors, setErrors] = useState({});
  const [other, setOther] = useState("");
  const [offering, setOffering] = useState(null);
  const { fit, rest } = useMemo(() => {
    const all = searches.filter((s) => s.created_by === userId && s.status === "active").map((s) => ({ s, ev: evaluate(s, p) }));
    const out = (x) => actions.some((a) => a.search_id === x.s.id && a.property_id === p.id && a.action === "ecarte");
    return {
      fit: all.filter((x) => x.ev.ok && !out(x)).sort((a, b) => Number(!!b.s.urgent) - Number(!!a.s.urgent) || b.ev.score - a.ev.score),
      rest: all.filter((x) => !x.ev.ok || out(x)),
    };
  }, [searches, userId, p, actions]);
  // Hors critères : mes autres recherches, et mes acquéreurs qui n'ont pas de recherche en cours
  const alone = useMemo(() => {
    const busyIds = new Set([...fit, ...rest].map((x) => x.s.buyer_id));
    return buyers.filter((b) => !busyIds.has(b.id)).map((b) => ({ s: { id: "b:" + b.id, buyer_id: b.id, client_label: buyerName(b), alone: true }, ev: { ok: false, items: [] } }));
  }, [buyers, fit, rest]);
  const open = (s) => (s.alone ? openBuyer(s.buyer_id) : openSearch(s.id));
  const list = other ? [...[...rest, ...alone].filter((x) => x.s.id === other), ...fit] : fit;
  const today = new Date().toDateString();

  const check = async (s, b) => {
    setBusy(s.id); setErrors((e) => ({ ...e, [s.id]: null }));
    const { error } = await supabase.rpc("check_buyer_phone", { p_property: p.id, p_phone: b.phone, p_label: buyerName(b), p_phone2: b.phone2 || null });
    setBusy(null);
    if (error) return setErrors((e) => ({ ...e, [s.id]: /function|schema cache/.test(error.message) ? "La vérification par téléphone attend la mise à jour v13 de la base." : error.message }));
    onChecked();
  };
  const record = async (s, action) => {
    if (s.alone) return;              // sans recherche, il n'y a pas d'historique à compléter
    const { error } = await supabase.from("search_property_actions").insert({ search_id: s.id, property_id: p.id, property_label: propertyTitle(p), action });
    if (error) return setErrors((e) => ({ ...e, [s.id]: error.message }));
    if (other === s.id) setOther("");
    await reloadActions?.();
  };

  return (
    <Fold title="Vérifier mon acquéreur" count={fit.length} signal={signal} defaultOpen>
      <p className="muted small" style={{ marginBottom: 12 }}>{fit.length ? "Vos recherches qui correspondent à ce bien. " : "Aucune de vos recherches ne correspond à ce bien. "}La vérification est anonyme et limitée à trois par jour sur ce bien. Si l'acquéreur est libre, vous pouvez le proposer.</p>
      {list.map(({ s, ev }) => {
        const b = s.buyer_id ? buyersById[s.buyer_id] : null;
        const key = normPhone(b?.phone);
        const last = key && checks.find((c) => c.name_key === key);
        const fresh = last && new Date(last.created_at).toDateString() === today;
        const offer = b && offers.find((o) => o.property_id === p.id && o.offered_by === userId && o.buyer_ref === b.ref);
        const why = ev.ok || ev.items.length ? whyText(ev) : "Sans recherche en cours";
        return (
          <div key={s.id} className="b-row">
            <div className="b-line">
              <button className="b-main" onClick={() => open(s)}>
                <span className="b-top"><strong>{b ? buyerName(b) : s.client_label}</strong>{ev.ok ? <b className={ev.score >= 80 ? "good" : ""}>{ev.score}{"\u00a0"}%</b> : <span>hors critères</span>}{s.urgent && <span className="late">Urgent</span>}</span>
                <span className="b-why">{why}</span>
              </button>
              {offer ? null : !key ? <button className="btn btn-sm" onClick={() => open(s)}>Compléter le numéro</button>
                : fresh && last.result === "libre" ? <button className="btn btn-primary btn-sm" onClick={() => setOffering({ s, b })}>Proposer</button>
                  : !(fresh && last.result === "deja") && <button className="btn btn-sm" disabled={!!busy} onClick={() => check(s, b)}>{busy === s.id ? "…" : last ? "Revérifier" : "Vérifier"}</button>}
              {ev.ok && !offer && <button className="btn btn-sm btn-x" disabled={!!busy} onClick={() => record(s, "ecarte")} aria-label={`Écarter pour ${b ? buyerName(b) : s.client_label}`} title="Écarter">{Icon.cross(15)}</button>}
            </div>
            {last && !offer && <p className={"verdict " + last.result}>{last.result === "deja" ? Icon.cross(15) : last.result === "libre" ? Icon.check(15) : Icon.ask(15)} <strong>{RESULT[last.result]}</strong> <span>{fresh ? "vérifié aujourd'hui" : `vérifié ${timeAgo(last.created_at)}`}</span></p>}
            {offer && <OfferState o={offer} p={p} />}
            {errors[s.id] && <p className="error">{errors[s.id]}</p>}
          </div>
        );
      })}
      {rest.length + alone.length > 0 && (
        <label className="field" style={{ marginTop: 16 }}><span>Proposer un autre acquéreur, même hors critères</span>
          <select value={other} onChange={(e) => setOther(e.target.value)}>
            <option value="">Choisir un acquéreur…</option>
            {alone.map(({ s }) => <option key={s.id} value={s.id}>{s.client_label}, sans recherche en cours</option>)}
            {rest.map(({ s }) => <option key={s.id} value={s.id}>{[s.buyer_id && buyerName(buyersById[s.buyer_id]), s.client_label].filter(Boolean).join(", ")}</option>)}
          </select>
        </label>
      )}
      {offering && <OfferSheet p={p} s={offering.s} buyer={offering.b} onClose={() => setOffering(null)}
        onDone={async () => { const { s } = offering; setOffering(null); if (!actions.some((a) => a.search_id === s.id && a.property_id === p.id && a.action === "contacte")) await record(s, "contacte"); reloadActions?.(); }} />}
      <BuyersStamp p={p} isOwner={false} requests={requests} onDone={onChecked} />
    </Fold>
  );
}

function OwnerBuyers({ p, mentions, requests, onChange }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [phone2, setPhone2] = useState("");
  const [kind, setKind] = useState("propose");
  const [fix, setFix] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const todo = mentions.filter((m) => !m.phones?.length).length;

  const run = async (q, after) => {
    setError(null); setBusy(true);
    const { error } = await q;
    setBusy(false);
    if (error) return setError(/phones|schema cache/.test(error.message) ? "L'ajout par téléphone attend la mise à jour v13 de la base." : error.message);
    after(); onChange();
  };
  const add = (e) => {
    e.preventDefault();
    if (phone2.trim() && !normPhone(phone2)) return setError("Le second numéro n'est pas reconnu.");
    run(supabase.from("buyer_mentions").insert({ property_id: p.id, full_name: name.trim(), phones: [phone, phone2].filter((x) => x.trim()), kind }), () => { setName(""); setPhone(""); setPhone2(""); });
  };

  return (
    <Fold title="Mes clients suivis (privé)" count={mentions.length}>
      <p className="muted small" style={{ marginBottom: 12 }}>Visible par vous seul. Vos confrères peuvent seulement vérifier si un numéro y figure, sans que vous en soyez averti. Chaque ajout est daté et ne peut plus être modifié.</p>
      <BuyersStamp p={p} isOwner requests={requests} onDone={onChange} />
      {todo > 0 && <p className="todo">{todo} client{todo > 1 ? "s" : ""} sans numéro : complétez pour que vos confrères ne vous présentent pas un client que vous suivez déjà.</p>}
      <form onSubmit={add}>
        <label className="field" style={{ marginBottom: 8 }}><span>Nom</span><input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" /></label>
        <div className="grid-2">
          <label className="field" style={{ marginBottom: 8 }}><span>Téléphone</span><input type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="off" /></label>
          <label className="field" style={{ marginBottom: 8 }}><span>Second (facultatif)</span><input type="tel" inputMode="tel" value={phone2} onChange={(e) => setPhone2(e.target.value)} autoComplete="off" /></label>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <select className="input" value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Type">
            <option value="propose">Proposé</option>
            <option value="visite">A visité</option>
          </select>
          <button className="btn btn-primary" disabled={busy || !name.trim() || !normPhone(phone)}>Ajouter</button>
        </div>
      </form>
      {error && <p className="error">{error}</p>}
      {mentions.length > 0 && (
        <div className="list-rows" style={{ marginTop: 10 }}>
          {mentions.map((m) => (
            <div key={m.id} className="small" style={{ flexWrap: "wrap" }}><span><strong>{m.full_name}</strong> · {m.kind === "visite" ? "visite" : "proposé"}</span><span className="muted">{dateTimeFr(m.created_at)}</span>
              {!m.phones?.length && (
                <span style={{ display: "flex", gap: 6, flex: "1 1 100%" }}>
                  <input className="input" type="tel" inputMode="tel" placeholder="Ajouter son numéro" aria-label={`Téléphone de ${m.full_name}`} value={fix[m.id] || ""} onChange={(e) => setFix((x) => ({ ...x, [m.id]: e.target.value }))} />
                  <button className="btn btn-sm" disabled={busy || !normPhone(fix[m.id])} onClick={() => run(supabase.rpc("set_mention_phone", { p_id: m.id, p_phone: fix[m.id] }), () => {})}>Enregistrer</button>
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </Fold>
  );
}
