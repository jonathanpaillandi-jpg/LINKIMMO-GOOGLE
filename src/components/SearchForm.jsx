import { useEffect, useState } from "react";
import { supabase } from "../supabase";
import { useApp } from "../context";
import { Fold, Icon, Sheet } from "./ui";
import AudiencePicker, { EMPTY_AUDIENCE, loadAudience, saveAudience } from "./AudiencePicker";
import ZonePicker from "./ZonePicker";
import { searchTitle } from "../lib/searchTitle";
import BuyerFields, { buyerError, buyerName, cleanBuyer, EMPTY_BUYER } from "./BuyerFields";
import { CONDITIONS, FINANCING, FUNDING_MODES, FUNDING_STATES, PROJECTS, SEARCH_STATUSES, TYPES, WISHES, WISH_LEVELS } from "../lib/constants";
import { num, parseInt0, parseNum, shortEuros } from "../lib/format";

const txt = (v) => (v == null ? "" : String(v));
const NOTES_EMPTY = {
  non_negociables: "", redhibitoires: "", compromis: "",
  budget_cible: "", apport: "", budget_travaux: "", funding_modes: [], funding_state: "",
  depuis: "", visites: "", refus: "",
  projet: "", motivation: "", situation: "", delai: "",
};

// Recherche acquéreur en trois niveaux, inspirée de la fiche de recherche :
// critères de base (obligatoires), critères détaillés, informations complémentaires (privées).
export default function SearchForm({ editing, preset, onClose, onSaved }) {
  const { userId, network, buyers = [], reloadBuyers } = useApp();
  const isOwner = !editing || editing.created_by === userId;
  const [audience, setAudience] = useState(() => ({ ...EMPTY_AUDIENCE, share_networks: !!network }));
  useEffect(() => {
    if (editing && isOwner) loadAudience(supabase, "search_shares", "search_id", editing).then(setAudience);
  }, [editing, isOwner]);

  const [f, setF] = useState(() => ({
    buyer_id: editing?.buyer_id || preset?.buyer_id || "",
    client_label: txt(editing?.client_label),
    property_types: editing?.property_types || [],
    zones: editing?.zones || [], zones_alt: editing?.zones_alt || [], zone_labels: editing?.zone_labels || {},
    budget_min: editing?.budget_min != null ? num(editing.budget_min) : "", budget_max: editing?.budget_max != null ? num(editing.budget_max) : "",
    budget_tolerance_pct: editing?.budget_tolerance_pct != null ? txt(editing.budget_tolerance_pct).replace(".", ",").replace(",00", "") : "5",
    rooms_min: txt(editing?.rooms_min), bedrooms_min: txt(editing?.bedrooms_min),
    surface_min: txt(editing?.surface_min), surface_ideal: txt(editing?.surface_ideal), land_min: txt(editing?.land_min),
    conditions: editing?.conditions || [], wishes: editing?.wishes || {},
    area_notes: txt(editing?.area_notes), proximity: txt(editing?.proximity),
    criteria: txt(editing?.criteria), financing: editing?.financing || "inconnu", status: editing?.status || "active",
    urgent: !!editing?.urgent, show_alt_zones: editing?.show_alt_zones !== false, in_presentation: !!editing?.in_presentation,
  }));
  const [notes, setNotes] = useState(NOTES_EMPTY);
  useEffect(() => {
    if (!editing || !isOwner) return;
    supabase.from("search_notes").select("data").eq("search_id", editing.id).maybeSingle()
      .then(({ data }) => data?.data && setNotes({ ...NOTES_EMPTY, ...data.data }));
  }, [editing, isOwner]);
  // Aucun acquéreur encore enregistré : on commence directement par le créer
  const [newBuyer, setNewBuyer] = useState(() => (!editing && !preset?.buyer_id && !buyers.length ? { ...EMPTY_BUYER } : null));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [tried, setTried] = useState(false);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const setN = (k, v) => setNotes((x) => ({ ...x, [k]: v }));
  const toggle = (k, v) => setF((x) => ({ ...x, [k]: x[k].includes(v) ? x[k].filter((y) => y !== v) : [...x[k], v] }));
  const setWish = (k, patch) => setF((x) => {
    const cur = { ...(x.wishes[k] || {}), ...patch };
    const wishes = { ...x.wishes };
    if (!cur.level && !cur.min) delete wishes[k]; else wishes[k] = cur;
    return { ...x, wishes };
  });

  const onlyLand = f.property_types.length > 0 && f.property_types.every((t) => t === "terrain");
  const missing = () => {
    const m = [];
    if (isOwner && !f.buyer_id && !newBuyer) m.push("acquéreur");
    if (newBuyer && buyerError(newBuyer)) m.push("nom et téléphone de l'acquéreur");
    if (!f.property_types.length) m.push("type de bien");
    if (!f.zones.length && !(editing?.secteurs?.length)) m.push("au moins un secteur prioritaire");
    if (!parseNum(f.budget_max)) m.push("budget maximum");
    if (onlyLand ? !parseNum(f.land_min) : !parseNum(f.surface_min)) m.push(onlyLand ? "terrain minimum" : "surface habitable minimum");
    if (!onlyLand && f.bedrooms_min === "") m.push("chambres minimum");
    return m;
  };
  const bad = (what) => tried && missing().includes(what);
  // Titre non modifiable, composé des critères de base : type et chambres, secteurs prioritaires, budget, surface
  const autoLabel = () => searchTitle({ ...f, budget_max: parseNum(f.budget_max), bedrooms_min: f.bedrooms_min });

  const save = async () => {
    setError(null); setTried(true);
    const m = missing();
    if (m.length) return setError(`Critères de base à compléter : ${m.join(", ")}.`);
    setSaving(true);
    try {
      let buyerId = f.buyer_id || null;
      if (isOwner && newBuyer) {
        const r = await supabase.from("buyers").insert(cleanBuyer(newBuyer)).select("id").single();
        if (r.error) throw new Error(r.error.message.includes("buyers") ? "Base acquéreurs pas encore activée (migration v8 à exécuter)." : r.error.message);
        buyerId = r.data.id;
        // Si la suite échoue, un nouvel essai ne crée pas l'acquéreur une seconde fois
        await reloadBuyers?.();
        set("buyer_id", buyerId); setNewBuyer(null);
      }
      const tol = parseNum(f.budget_tolerance_pct);
      const row = {
        client_label: autoLabel(), property_types: f.property_types,
        zones: f.zones, zones_alt: f.zones_alt, zone_labels: f.zone_labels,
        secteurs: [...f.zones, ...(f.show_alt_zones ? f.zones_alt : [])].map((id) => (f.zone_labels[id] || id.replace(/^[qcvi]:/, "")).replace(/ \(.*\)$/, "")),
        budget_min: parseNum(f.budget_min), budget_max: parseNum(f.budget_max),
        budget_tolerance_pct: tol != null ? Math.min(50, Math.max(0, tol)) : 5,
        rooms_min: parseInt0(f.rooms_min), bedrooms_min: parseInt0(f.bedrooms_min),
        surface_min: parseNum(f.surface_min), surface_ideal: parseNum(f.surface_ideal), land_min: parseNum(f.land_min),
        conditions: f.conditions, wishes: f.wishes, area_notes: f.area_notes.trim() || null, proximity: f.proximity.trim() || null,
        criteria: f.criteria.trim() || null, financing: f.financing, status: f.status,
        urgent: f.urgent, show_alt_zones: f.show_alt_zones, ...(isOwner ? { in_presentation: f.in_presentation } : {}),
        ...(isOwner ? { buyer_id: buyerId, share_networks: !!audience.share_networks && !!network, share_connections: !!audience.share_connections } : {}),
      };
      const write = (r) => (editing
        ? supabase.from("searches").update(r).eq("id", editing.id).select("id").single()
        : supabase.from("searches").insert(r).select("id").single());
      let res = await write(row);
      if (res.error && /urgent|show_alt_zones|in_presentation/.test(res.error.message)) {
        // migration v9 pas encore exécutée : on enregistre sans « urgent », le choix d'affichage ni la présentation
        const { urgent: _u, show_alt_zones: _s, in_presentation: _p, ...rest } = row;
        res = await write(rest);
      }
      if (res.error) {
        if (/column|schema cache/.test(res.error.message)) throw new Error("La recherche détaillée n'est pas encore activée : exécutez migration_v8.sql dans Supabase.");
        throw new Error(res.error.message);
      }
      if (isOwner) {
        await saveAudience(supabase, "search_shares", "search_id", res.data.id, audience);
        const hasNotes = Object.values(notes).some((v) => (Array.isArray(v) ? v.length : String(v).trim()));
        if (hasNotes || editing) {
          const r = await supabase.from("search_notes").upsert({ search_id: res.data.id, data: notes }, { onConflict: "search_id" });
          if (r.error) throw new Error("Informations complémentaires non enregistrées : " + r.error.message);
        }
      }
      onSaved(res.data.id);
    } catch (e) {
      setError(e.message || String(e));
    } finally {
      setSaving(false);
    }
  };

  const req = <b className="req">*</b>;
  return (
    <Sheet title={editing ? "Modifier la recherche" : "Nouvelle recherche acquéreur"} onClose={onClose} size="medium" locked
      footer={<><button className="btn" onClick={onClose}>Annuler</button><button className="btn btn-primary" onClick={save} disabled={saving}>{saving ? "…" : "Enregistrer"}</button></>}>

      <section className="section essential">
        <div className="section-title">Critères de base <span className="muted" style={{ textTransform: "none", letterSpacing: 0, fontWeight: 500 }}>{req} obligatoire</span></div>

        {isOwner && (
          <div className="field">
            <span>Acquéreur {req} <span className="private-tag">{Icon.lock(12)} visible par vous seul</span></span>
            {newBuyer ? (
              <>
                <BuyerFields value={newBuyer} onChange={setNewBuyer} invalid={bad("nom et téléphone de l'acquéreur")} />
                {buyers.length > 0 && <button type="button" className="btn btn-ghost btn-sm" style={{ alignSelf: "flex-start" }} onClick={() => setNewBuyer(null)}>Choisir un acquéreur existant</button>}
              </>
            ) : (
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <select className={bad("acquéreur") ? "invalid" : ""} style={{ flex: "1 1 220px" }} value={f.buyer_id} onChange={(e) => set("buyer_id", e.target.value)} aria-label="Acquéreur">
                  <option value="">Choisir un acquéreur…</option>
                  {buyers.map((b) => <option key={b.id} value={b.id}>{buyerName(b)}</option>)}
                </select>
                <button type="button" className="btn btn-sm" onClick={() => { setNewBuyer({ ...EMPTY_BUYER }); set("buyer_id", ""); }}>+ Nouvel acquéreur</button>
              </div>
            )}
          </div>
        )}

        <div className="field"><span>Type de bien {req}</span>
          <div className="seg">{Object.entries(TYPES).map(([k, l]) => (
            <button key={k} type="button" className={"seg-btn" + (f.property_types.includes(k) ? " active" : "") + (bad("type de bien") ? " invalid" : "")} onClick={() => toggle("property_types", k)}>{l}</button>
          ))}</div>
        </div>

        <div className="field"><span>Secteurs {req}</span>
          <ZonePicker value={f} onChange={(z) => setF((x) => ({ ...x, ...z }))} invalid={bad("au moins un secteur prioritaire")} />
          {f.zones_alt.length > 0 && (
            <label className="check" style={{ marginTop: 6 }}><input type="checkbox" checked={f.show_alt_zones} onChange={(e) => set("show_alt_zones", e.target.checked)} /> Montrer les secteurs secondaires aux autres membres</label>
          )}
          {!f.zones.length && editing?.secteurs?.length > 0 && <p className="field-hint">Anciens secteurs : {editing.secteurs.join(", ")}. Choisissez-les ci-dessus pour la carte et les rapprochements précis.</p>}
        </div>

        <div className="grid-2">
          <label className="field"><span>Budget maximum (FAI) {req}</span>
            <input className={bad("budget maximum") ? "invalid" : ""} inputMode="numeric" value={f.budget_max} onChange={(e) => set("budget_max", e.target.value)} placeholder="Ex. 850 000" /></label>
          <label className="field"><span>Tolérance sur le budget (%)</span>
            <input inputMode="decimal" value={f.budget_tolerance_pct} onChange={(e) => set("budget_tolerance_pct", e.target.value.replace(/[^\d,.]/g, ""))} />
            {parseNum(f.budget_max) ? <span className="field-hint">Biens proposés jusqu'à {shortEuros(parseNum(f.budget_max) * (1 + (parseNum(f.budget_tolerance_pct) || 0) / 100))}</span> : null}
          </label>
        </div>
        <div className="grid-2">
          {onlyLand
            ? <label className="field"><span>Terrain minimum (m²) {req}</span><input className={bad("terrain minimum") ? "invalid" : ""} inputMode="numeric" value={f.land_min} onChange={(e) => set("land_min", e.target.value)} /></label>
            : <label className="field"><span>Surface habitable minimum (m²) {req}</span><input className={bad("surface habitable minimum") ? "invalid" : ""} inputMode="numeric" value={f.surface_min} onChange={(e) => set("surface_min", e.target.value)} /></label>}
          {!onlyLand && <label className="field"><span>Chambres minimum {req}</span><input className={bad("chambres minimum") ? "invalid" : ""} inputMode="numeric" value={f.bedrooms_min} onChange={(e) => set("bedrooms_min", e.target.value.replace(/\D/g, "").slice(0, 2))} /></label>}
        </div>
        <label className={"urgent-switch" + (f.urgent ? " on" : "")}>
          <input type="checkbox" checked={f.urgent} onChange={(e) => set("urgent", e.target.checked)} />
          <span><strong>Recherche urgente</strong><br /><span className="muted small">Mise en évidence et placée en tête des listes pour tous les membres qui la voient.</span></span>
        </label>
        {autoLabel() && <p className="field-hint" style={{ marginTop: 10 }}>Titre affiché : <strong>{autoLabel()}</strong></p>}
      </section>

      <Fold title="Critères détaillés (facultatif)">
        <div className="grid-4">
          <label className="field"><span>Budget minimum</span><input inputMode="numeric" value={f.budget_min} onChange={(e) => set("budget_min", e.target.value)} /></label>
          <label className="field"><span>Surface idéale (m²)</span><input inputMode="numeric" value={f.surface_ideal} onChange={(e) => set("surface_ideal", e.target.value)} /></label>
          {!onlyLand && <label className="field"><span>Terrain minimum (m²)</span><input inputMode="numeric" value={f.land_min} onChange={(e) => set("land_min", e.target.value)} /></label>}
          <label className="field"><span>Pièces minimum</span><input inputMode="numeric" value={f.rooms_min} onChange={(e) => set("rooms_min", e.target.value.replace(/\D/g, "").slice(0, 2))} /></label>
        </div>
        <div className="field"><span>État du bien accepté</span>
          <div className="seg">{Object.entries(CONDITIONS).map(([k, l]) => (
            <button key={k} type="button" className={"seg-btn" + (f.conditions.includes(k) ? " active" : "")} onClick={() => toggle("conditions", k)}>{l}</button>
          ))}</div>
          <p className="field-hint">Aucun choix : tous les états sont acceptés.</p>
        </div>
        <div className="field"><span>Critères pondérés</span>
          <table className="wish-table">
            <thead><tr><th>Critère</th><th title="Impératif">I</th><th title="Souhaité">S</th><th title="Flexible">F</th><th>Min.</th></tr></thead>
            <tbody>
              {WISHES.map((w) => {
                const cur = f.wishes[w.k] || {};
                return (
                  <tr key={w.k}>
                    <td>{w.label}</td>
                    {["I", "S", "F"].map((lv) => (
                      <td key={lv}><button type="button" className={"lvl " + lv + (cur.level === lv ? " on" : "")} aria-pressed={cur.level === lv}
                        aria-label={`${w.label} : ${WISH_LEVELS[lv]}`} onClick={() => setWish(w.k, { level: cur.level === lv ? undefined : lv })}>{lv}</button></td>
                    ))}
                    <td>{w.unit ? <input className="input" inputMode="numeric" value={cur.min || ""} placeholder={w.unit} aria-label={`${w.label} minimum`}
                      onChange={(e) => setWish(w.k, { min: e.target.value.replace(/\D/g, "") || undefined })} /> : null}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="field-hint">I : impératif (un bien qui ne l'a pas n'est pas proposé). S : souhaité. F : flexible. Une information absente de la fiche du bien est signalée « à vérifier ».</p>
        </div>
        <label className="field"><span>Autres secteurs, périmètre, limites</span><textarea rows={2} value={f.area_notes} onChange={(e) => set("area_notes", e.target.value)} /></label>
        <label className="field"><span>Proximité souhaitée (écoles, transports…)</span><input value={f.proximity} onChange={(e) => set("proximity", e.target.value)} /></label>
        <label className="field"><span>Précisions</span><textarea rows={2} value={f.criteria} onChange={(e) => set("criteria", e.target.value)} /></label>
        <div className="grid-2">
          <label className="field"><span>Financement (visible)</span>
            <select value={f.financing} onChange={(e) => set("financing", e.target.value)}>{Object.entries(FINANCING).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          </label>
          <label className="field"><span>Statut</span>
            <select value={f.status} onChange={(e) => set("status", e.target.value)}>{Object.entries(SEARCH_STATUSES).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}</select>
          </label>
        </div>
      </Fold>

      {isOwner && (
        <Fold title="Informations complémentaires (privées)">
          <p className="muted small" style={{ marginBottom: 10 }}>{Icon.lock(12)} Visibles par vous seul, jamais par les autres membres.</p>
          <div className="section-title" style={{ marginTop: 4 }}>Priorités et compromis</div>
          <label className="field"><span>Non négociables</span><input value={notes.non_negociables} onChange={(e) => setN("non_negociables", e.target.value)} /></label>
          <label className="field"><span>Rédhibitoires</span><input value={notes.redhibitoires} onChange={(e) => setN("redhibitoires", e.target.value)} /></label>
          <label className="field"><span>Compromis envisageables</span><input value={notes.compromis} onChange={(e) => setN("compromis", e.target.value)} /></label>
          <div className="section-title" style={{ marginTop: 10 }}>Budget et financement</div>
          <div className="grid-4">
            <label className="field"><span>Budget cible FAI</span><input inputMode="numeric" value={notes.budget_cible} onChange={(e) => setN("budget_cible", e.target.value)} /></label>
            <label className="field"><span>Apport</span><input inputMode="numeric" value={notes.apport} onChange={(e) => setN("apport", e.target.value)} /></label>
            <label className="field"><span>Budget travaux</span><input inputMode="numeric" value={notes.budget_travaux} onChange={(e) => setN("budget_travaux", e.target.value)} /></label>
          </div>
          <div className="seg" style={{ marginBottom: 8 }}>{Object.entries(FUNDING_MODES).map(([k, l]) => (
            <button key={k} type="button" className={"seg-btn" + (notes.funding_modes.includes(k) ? " active" : "")}
              onClick={() => setN("funding_modes", notes.funding_modes.includes(k) ? notes.funding_modes.filter((x) => x !== k) : [...notes.funding_modes, k])}>{l}</button>
          ))}</div>
          <div className="seg">{Object.entries(FUNDING_STATES).map(([k, l]) => (
            <button key={k} type="button" className={"seg-btn" + (notes.funding_state === k ? " active" : "")} onClick={() => setN("funding_state", notes.funding_state === k ? "" : k)}>{l}</button>
          ))}</div>
          <div className="section-title" style={{ marginTop: 14 }}>Avancement de la recherche</div>
          <div className="grid-2">
            <label className="field"><span>Recherche depuis</span><input type="month" value={notes.depuis} onChange={(e) => setN("depuis", e.target.value)} /></label>
            <label className="field"><span>Nombre de visites</span><input inputMode="numeric" value={notes.visites} onChange={(e) => setN("visites", e.target.value.replace(/\D/g, ""))} /></label>
          </div>
          <label className="field"><span>Motifs de refus des biens visités</span><textarea rows={2} value={notes.refus} onChange={(e) => setN("refus", e.target.value)} /></label>
          <div className="section-title" style={{ marginTop: 10 }}>Le projet</div>
          <div className="seg" style={{ marginBottom: 8 }}>{Object.entries(PROJECTS).map(([k, l]) => (
            <button key={k} type="button" className={"seg-btn" + (notes.projet === k ? " active" : "")} onClick={() => setN("projet", notes.projet === k ? "" : k)}>{l}</button>
          ))}</div>
          <div className="grid-2">
            <label className="field"><span>Motivation</span><input value={notes.motivation} onChange={(e) => setN("motivation", e.target.value)} /></label>
            <label className="field"><span>Situation actuelle</span><input value={notes.situation} onChange={(e) => setN("situation", e.target.value)} /></label>
          </div>
          <label className="field"><span>Délai souhaité</span><input value={notes.delai} onChange={(e) => setN("delai", e.target.value)} /></label>
        </Fold>
      )}

      {isOwner && (
        <section className="section">
          <div className="section-title">Diffusion</div>
          <AudiencePicker value={audience} onChange={setAudience} what="cette recherche" />
          <label className="check" style={{ marginTop: 8 }}><input type="checkbox" checked={f.in_presentation} onChange={(e) => set("in_presentation", e.target.checked)} /> Présenter cette recherche à la prochaine réunion</label>
          <p className="field-hint">Une recherche non diffusée reste privée : vous êtes quand même averti quand un bien du réseau lui correspond.</p>
        </section>
      )}
      {error && <p className="error">{error}</p>}
    </Sheet>
  );
}
