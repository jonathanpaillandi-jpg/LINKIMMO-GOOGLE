import { createPortal } from "react-dom";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "../supabase";
import { useApp } from "../context";
import { Confirm, ContactActs, FollowButton, Icon, ProRow, SendButton, Sheet, SheetHead, Tabs, placeLabel } from "./ui";
import MatchRow, { Place } from "./MatchRow";
import { CONDITIONS, FUNDING_MODES, FUNDING_STATES, PROJECTS, SEARCH_STATUSES, WISHES, WISH_LEVELS } from "../lib/constants";
import { dateTimeFr, euros, propertyTitle, timeAgo } from "../lib/format";
import { evaluate } from "../lib/match";
import { budgetTitle, searchZones, typesLabel } from "./SearchesView";
import { MiniFacts, Pic } from "./KeyFacts";
import { buyerName } from "./BuyerFields";
import { ACTIONS } from "./BuyersView";
import { ReceivedSuggestions, SuggestSheet } from "./Matching";
import QuestionsSection from "./QuestionsSection";

const WISH_PIC = {"jardin": "jardin", "terrasse": "terrasse", "piscine": "piscine", "garage": "garage", "stationnement": "parking", "bureau": "bureau", "plain_pied": "plain", "ascenseur": "ascenseur", "calme": "calme", "lumineux": "lumineux", "sans_vis_a_vis": "vue", "charme_ancien": "charme", "energie": "energie"};

const NOTE_LABELS = [
  ["non_negociables", "Non négociables"], ["redhibitoires", "Rédhibitoires"], ["compromis", "Compromis envisageables"],
  ["budget_cible", "Budget cible FAI"], ["apport", "Apport"], ["budget_travaux", "Budget travaux"],
  ["depuis", "Recherche depuis"], ["visites", "Visites effectuées"], ["refus", "Motifs de refus"],
  ["motivation", "Motivation"], ["situation", "Situation actuelle"], ["delai", "Délai souhaité"],
];

const critLine = (items) => {
  const c = (k) => items.filter((x) => x.status === k).length, ok = c("ok"), na = c("na"), ko = c("ko");
  return [`${ok} critère${ok > 1 ? "s" : ""} rempli${ok > 1 ? "s" : ""}`, na && `${na} à vérifier`, ko && `${ko} non rempli${ko > 1 ? "s" : ""}`].filter(Boolean).join(", ");
};

export default function SearchDetail({ search: s, onClose }) {
  const { userId, isAdmin, properties, editSearch, openProperty, openMember, go, features, reload, buyersById = {}, actions = [], reloadActions, openBuyer, suggestions = [] } = useApp();
  const isOwner = s.created_by === userId;
  const buyer = isOwner && s.buyer_id ? buyersById[s.buyer_id] : null;
  const myActions = actions.filter((a) => a.search_id === s.id);
  const lastAction = (pid) => myActions.find((a) => a.property_id === pid);
  const [notes, setNotes] = useState(null);
  const [discard, setDiscard] = useState(null);
  const [reason, setReason] = useState("");
  const [showDiscarded, setShowDiscarded] = useState(false);
  useEffect(() => {
    if (!isOwner) return;
    supabase.from("search_notes").select("data").eq("search_id", s.id).maybeSingle().then(({ data }) => setNotes(data?.data || null));
  }, [s.id, isOwner]);
  const [savingPres, setSavingPres] = useState(false);
  const togglePresentation = async () => {
    setSavingPres(true);
    const { error } = await supabase.from("searches").update({ in_presentation: !s.in_presentation }).eq("id", s.id);
    setSavingPres(false);
    if (error) return alert(/in_presentation/.test(error.message) ? "Fonction pas encore activée : exécutez migration_v9.sql dans Supabase." : "Modification impossible : " + error.message);
    reload();
  };
  const record = async (p, action, why) => {
    const { error } = await supabase.from("search_property_actions").insert({ search_id: s.id, property_id: p.id, property_label: propertyTitle(p), action, reason: why || null });
    if (error) { alert(/search_property_actions/.test(error.message) ? "Historique pas encore activé (migration v8 à exécuter)." : "Action impossible : " + error.message); return false; }
    await reloadActions?.(); reload();
    return true;
  };
  const [confirm, setConfirm] = useState(false);
  const [tab, setTab] = useState(() => ({ questions: "questions", biens: "biens" })[window.location.hash.split("/").pop()] || "criteres");
  const [askSignal] = useState(() => (window.location.hash.endsWith("/questions") ? 1 : 0));
  const evaluated = useMemo(() => properties.map((p) => ({ p, ev: evaluate(s, p) })).filter((x) => x.ev.ok).sort((a, b) => b.ev.score - a.ev.score), [s, properties]);
  const discardedIds = new Set(myActions.filter((a) => a.action === "ecarte").map((a) => a.property_id));
  const matches = evaluated.filter((x) => !(isOwner && discardedIds.has(x.p.id)));
  const discarded = evaluated.filter((x) => isOwner && discardedIds.has(x.p.id));
  const zones = searchZones(s, userId);
  const wishes = WISHES.filter((w) => s.wishes?.[w.k]?.level);

  const remove = async () => {
    const { data: gone, error } = await supabase.from("searches").delete().eq("id", s.id).select("id");
    if (error || !gone?.length) return alert("Suppression impossible : " + (error?.message || "la base n'a rien effacé. Seul le créateur ou l'administrateur peut supprimer cette recherche."));
    await reload();
    onClose();
  };

  const st = SEARCH_STATUSES[s.status];
  const places = zones.length ? zones.filter((z) => !z.alt).map((z) => z.label) : s.secteurs || [];
  const altPlaces = zones.filter((z) => z.alt).map((z) => z.label);
  const tol = Number(s.budget_tolerance_pct);
  const essentials = [
    ["surface", s.surface_ideal && `Idéalement ${s.surface_ideal} m²`], ["pieces", s.bedrooms_min && s.rooms_min && `${s.rooms_min} pièces ou plus`],
    ["terrain", s.land_min && `Terrain ${s.land_min} m² minimum`],
    ["etat", s.conditions?.length > 0 && s.conditions.map((c) => CONDITIONS[c]).join(", ")],
    ["budget", tol > 0 && s.budget_max && `Jusqu'à ${euros(s.budget_max * (1 + tol / 100))} avec la tolérance`],
  ].filter(([, v]) => v);
  const owner = s.owner;
  // Chez un confrère : mes biens d'abord, puisque ce sont ceux que je peux proposer
  const groups = isOwner ? [["Biens du réseau correspondants", matches]]
    : [["Mes biens qui correspondent", matches.filter((x) => x.p.created_by === userId)], ["Autres biens du réseau", matches.filter((x) => x.p.created_by !== userId)]];
  const [offer, setOffer] = useState(null);
  const offered = new Set(suggestions.filter((x) => x.search_id === s.id && x.suggested_by === userId).map((x) => x.property_id));
  const panels = [["criteres", "Critères"], ["biens", "Biens", matches.length], ["questions", "Questions"], ...(isOwner ? [["suivi", "Suivi privé"]] : [])];
  const zone = places.slice(0, 3).join(", ") + (places.length > 3 ? ` et ${places.length - 3} autre${places.length > 4 ? "s" : ""}` : "");
  const trio = [
    ["Surface", s.surface_min ? `${s.surface_min} m² min.` : "Indifférente"],
    s.bedrooms_min || !s.rooms_min ? ["Chambres", s.bedrooms_min ? `${s.bedrooms_min} ou plus` : "Indifférent"] : ["Pièces", `${s.rooms_min} ou plus`],
    ["Financement", { valide: "Validé", comptant: "Comptant", en_cours: "En cours" }[s.financing] || "À préciser"],
  ];

  return (
    <Sheet title={typesLabel(s)} compact onClose={onClose} size="drawer" footer={isOwner || isAdmin ? <button className={"btn" + (isOwner ? " btn-primary" : "")} onClick={() => editSearch(s)}>{Icon.edit(17)} Modifier</button> : null} footerClass="fiche-bar"
      head={<SheetHead title={typesLabel(s)}
        meta={<>{s.ref && <span>{s.ref}</span>}{s.urgent && <span className="late">Urgent</span>}<span className={s.status === "active" ? "good" : ""}>{st?.label}</span><span>{timeAgo(s.updated_at || s.created_at)}</span></>}
        sub={<><Pic k="secteur" size={15} />{zone || "Secteur à préciser"}</>} />}>
      <p className="q-big"><span>Budget</span><strong>{budgetTitle(s)}</strong></p>
      <dl className="trio">{trio.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>

      <div className="acts">
        <FollowButton s={s} size={18} label className="act" />
        <SendButton s={s} label="Envoyer" className="act" />
        {!isOwner && owner?.phone && <ContactActs name={owner.display_name} phone={owner.phone} />}
        {isOwner && features.meeting && <button type="button" className={"act" + (s.in_presentation ? " on" : "")} onClick={togglePresentation} disabled={savingPres} aria-pressed={!!s.in_presentation}>{Icon.screen(18)}<span>{s.in_presentation ? "En réunion" : "Présenter en réunion"}</span></button>}
      </div>

      <Tabs items={panels} value={tab} onChange={setTab} label="Rubriques de la recherche" />

      <div className="tabp" role="tabpanel" hidden={tab !== "criteres"}>
      {(essentials.length > 0 || places.length > 3 || altPlaces.length > 0 || s.area_notes || s.proximity) && (<section className="section">
        <div className="section-title">Critères</div>
        {essentials.length > 0 && <ul className="kf">{essentials.map(([k, v]) => <li key={k}><Pic k={k} />{v}</li>)}</ul>}
        {(places.length > 3 || altPlaces.length > 0) && <p className="q-zones"><Pic k="secteur" /><span>{places.join(", ")}{altPlaces.length > 0 && <span className="muted">En second choix : {altPlaces.join(", ")}</span>}</span></p>}
        {(s.area_notes || s.proximity) && <p className="small" style={{ marginTop: 10 }}>{s.area_notes && <><strong>Périmètre : </strong>{s.area_notes}<br /></>}{s.proximity && <><strong>Proximité : </strong>{s.proximity}</>}</p>}
      </section>)}

      {(wishes.length > 0 || s.criteria) && (
        <section className="section">
          <div className="section-title">Ce qui compte</div>
          {Object.entries(WISH_LEVELS).map(([lvl, label]) => {
            const ws = wishes.filter((w) => s.wishes[w.k].level === lvl);
            return ws.length > 0 && (
              <div key={lvl} className={"q-level l-" + lvl}><h3>{label}</h3>
                <ul className="kf">{ws.map((w) => <li key={w.k}><Pic k={WISH_PIC[w.k]} />{w.k === "energie" ? "DPE A à C" : w.label}{s.wishes[w.k].min ? ` ${s.wishes[w.k].min} ${w.unit || ""}` : ""}</li>)}</ul></div>
            );
          })}
          {s.criteria && <p className="long-text" style={{ marginTop: 12, whiteSpace: "pre-wrap" }}>{s.criteria}</p>}
        </section>
      )}
      {!isOwner && owner ? (
        <section className="section">
          <div className="section-title">Recherche de</div>
          <ProRow profile={owner} onClick={() => openMember(s.created_by)} />
        </section>
      ) : buyer && (
        <section className="section">
          <div className="section-title">Mon acquéreur <span className="private-tag">{Icon.lock(12)} visible par vous seul</span></div>
          <button className="f-pro" onClick={() => openBuyer(buyer.id)}><span className="round-ic">{Icon.member(19)}</span><span><strong>{buyerName(buyer)}</strong><span>{buyer.phone || "Numéro à compléter"}</span></span><span className="chev" aria-hidden="true">›</span></button>
        </section>
      )}
      {(isOwner || isAdmin) && <button className="btn btn-del" onClick={() => setConfirm(true)}>{Icon.trash(16)} Supprimer cette recherche</button>}

      </div>

      <div className="tabp" role="tabpanel" hidden={tab !== "biens"}>
      {isOwner && <ReceivedSuggestions s={s} />}
      {groups.map(([title, items], gi) => (gi === 0 || items.length > 0) && (
      <section className="section" key={title}>
        <div className="section-title">{title} <span className="match-pill">{items.length}</span></div>
        {items.length === 0 ? <p className="muted small">{isOwner ? "Aucun bien" : "Aucun de vos biens"} ne correspond pour l'instant. Vous serez averti dès qu'un bien du réseau correspond{isOwner ? ", même si la recherche est privée" : ""}.</p> : (
          <div>
            {items.map(({ p, ev }) => {
              const la = isOwner ? lastAction(p.id) : null;
              return (
                <div key={p.id} className="match-row">
                  <MatchRow p={p} who={propertyTitle(p)} score={ev.score} pro={p.owner} onClick={() => openProperty(p.id)} onPro={() => openMember(p.created_by)}>
                    <Place>{placeLabel(p) || "Localisation non renseignée"}</Place>
                    <span className="mr-facts"><strong>{p.current_price ? euros(p.current_price) : "Prix à préciser"}</strong><MiniFacts p={p} /></span>
                  </MatchRow>
                  <details className="crit-fold"><summary>{critLine(ev.items)}</summary>
                    <div className="crit">
                      {ev.items.map((it, i) => <span key={i} className={it.status}>{it.status === "ok" ? Icon.check(15) : it.status === "ko" ? Icon.cross(15) : Icon.ask(15)}<span>{it.label}{it.status === "na" ? " : à vérifier" : it.status === "ko" ? " : non" : ""}</span></span>)}
                    </div>
                  </details>
                  {!isOwner && p.created_by === userId && (
                    <div className="match-actions">
                      {offered.has(p.id) ? <span className="ok-text small">{Icon.check(15)} Proposé à {owner?.display_name}</span>
                        : !p.shared ? <span className="muted small">Partagez ce bien pour pouvoir le proposer.</span>
                        : ["disponible", "sous_offre"].includes(p.status) && <button className="btn btn-primary btn-sm" onClick={() => setOffer(p.id)}>Proposer ce bien</button>}
                    </div>
                  )}
                  {isOwner && p.created_by !== userId && (
                    <div className="match-actions">
                      {["disponible", "sous_offre"].includes(p.status) && <button className="btn btn-primary btn-sm" onClick={() => go("/bien/" + p.id + "/rapprochement")}>Vérifier</button>}
                      <button className="btn btn-sm" onClick={() => record(p, "propose")}>Noter comme proposé</button>
                      <button className="btn btn-sm btn-x" onClick={() => { setDiscard(p); setReason(""); }} aria-label="Écarter ce bien" title="Écarter">{Icon.cross(15)}</button>
                      {la && <span className="b-why">{ACTIONS[la.action]} {timeAgo(la.created_at)}</span>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        {gi === 0 && discarded.length > 0 && (
          <button className="btn btn-ghost btn-sm" style={{ marginTop: 8 }} onClick={() => setShowDiscarded((v) => !v)}>
            {showDiscarded ? "Masquer" : "Voir"} les {discarded.length} bien{discarded.length > 1 ? "s" : ""} écarté{discarded.length > 1 ? "s" : ""}
          </button>
        )}
        {gi === 0 && showDiscarded && discarded.map(({ p }) => (
          <div key={p.id} className="hist-row"><button className="linklike" onClick={() => openProperty(p.id)}>{propertyTitle(p)}</button>
            <span className="muted small">{lastAction(p.id)?.reason || "écarté"}</span></div>
        ))}
      </section>
      ))}

      </div>

      {isOwner && (
        <div className="tabp" role="tabpanel" hidden={tab !== "suivi"}>
      {isOwner && (buyer || notes) && (
        <section className="section">
          <div className="section-title">Mon acquéreur <span className="private-tag">{Icon.lock(12)} privé</span></div>
          {buyer && <p><button className="linklike" onClick={() => openBuyer(buyer.id)}><strong>{buyerName(buyer)}</strong></button>{buyer.phone ? <a className="muted" style={{ marginLeft: 10 }} href={`tel:${buyer.phone}`}>{buyer.phone}</a> : null}</p>}
          {notes && (
            <div className="kv" style={{ marginTop: 8 }}>
              {NOTE_LABELS.filter(([k]) => notes[k]).map(([k, l]) => <div key={k}><div className="k">{l}</div><div className="v">{["budget_cible", "apport", "budget_travaux"].includes(k) ? euros(String(notes[k]).replace(/\s/g, "")) || notes[k] : notes[k]}</div></div>)}
              {notes.funding_modes?.length > 0 && <div><div className="k">Financement</div><div className="v">{notes.funding_modes.map((m) => FUNDING_MODES[m]).join(", ")}{notes.funding_state ? ` · ${FUNDING_STATES[notes.funding_state]}` : ""}</div></div>}
              {notes.projet && <div><div className="k">Projet</div><div className="v">{PROJECTS[notes.projet]}</div></div>}
            </div>
          )}
        </section>
      )}

      {isOwner && myActions.length > 0 && (
        <section className="section">
          <div className="section-title">Biens traités <span className="match-pill">{new Set(myActions.map((a) => a.property_id || a.property_label)).size}</span> <span className="private-tag">seul le nombre est visible des confrères</span></div>
          {myActions.map((a) => (
            <div key={a.id} className="hist-row">
              <span><span className={"act-tag " + a.action}>{ACTIONS[a.action]}</span>{" "}
                {a.property_id ? <button className="linklike" onClick={() => openProperty(a.property_id)}>{a.property_label || "Bien"}</button> : <span>{a.property_label || "Bien supprimé"}</span>}
                {a.reason ? <span className="muted"> · {a.reason}</span> : null}</span>
              <span className="muted small" style={{ whiteSpace: "nowrap" }}>{dateTimeFr(a.created_at)}</span>
            </div>
          ))}
        </section>
      )}

        {!buyer && !notes && !myActions.length && <p className="muted small" style={{ padding: "18px 0" }}>L'acquéreur lié à cette recherche et les biens déjà traités apparaîtront ici.</p>}
        </div>
      )}

      {discard && (
        <Confirm title="Écarter ce bien ?" confirmLabel="Écarter" onCancel={() => setDiscard(null)}
          onConfirm={async () => { if (await record(discard, "ecarte", reason.trim())) setDiscard(null); }}
          text={<>
            <span>{propertyTitle(discard)} ne sera plus proposé pour cette recherche. Il reste dans l'historique des biens traités.</span>
            <input className="input" style={{ marginTop: 10, width: "100%" }} placeholder="Motif (facultatif) : trop de travaux, vis-à-vis…" value={reason} onChange={(e) => setReason(e.target.value)} aria-label="Motif" />
          </>} />
      )}

      <div className="tabp" role="tabpanel" hidden={tab !== "questions"}><QuestionsSection p={s} kind="search" signal={askSignal} defaultOpen /></div>

      {offer && createPortal(<SuggestSheet s={s} preselect={offer} onClose={() => setOffer(null)} />, document.body)}
      {confirm && <Confirm title="Supprimer cette recherche ?" danger confirmLabel="Supprimer" text="La recherche, ses questions et son historique seront supprimés." onCancel={() => setConfirm(false)} onConfirm={remove} />}
    </Sheet>
  );
}
