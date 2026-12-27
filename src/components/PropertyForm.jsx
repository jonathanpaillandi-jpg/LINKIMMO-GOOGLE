import { legacySpaces, OLD_OUTDOOR, OLD_PARKING, OUTDOOR, outdoorOf, PARKING, parkingOf } from "../lib/spaces";
import { useEffect, useRef, useState } from "react";
import { supabase } from "../supabase";
import { useApp } from "../context";
import { Fold, Icon, Sheet } from "./ui";
import LocationPicker from "./LocationPicker";
import AudiencePicker, { EMPTY_AUDIENCE, loadAudience, saveAudience } from "./AudiencePicker";
import { DPE_LEVELS, KITCHENS, MANDATES, STATUSES, TYPES, CONDITIONS, OCCUPANCIES, QUALITIES, DPE_EXTRA, FICHE_MAX_MB } from "../lib/constants";
import { HEATING, HOT_WATER, SYNDICS } from "../lib/copro";
import { euros, fileSize, num, parseInt0, parseNum } from "../lib/format";
import { deleteFiche, deletePropertyPhoto, fetchListingPhotos, uploadFiche, uploadPropertyPhoto } from "../lib/photos";

const MONEY = ["initial_price", "current_price", "commission_ttc", "floor_price", "charges_copro", "taxe_fonciere", "works_amount", "works_fund"];
const fmt = (k, v) => (v == null ? "" : MONEY.includes(k) ? num(v) : String(v));

// Liste d'éléments du même genre : un bouton ajoute, chaque ligne a son type et sa valeur
function ItemList({ label, items, onChange, types, old, field, unit, flag }) {
  const name = (v) => (Array.isArray(v) ? v[0] : v);
  const patch = (i, p) => onChange(items.map((x, j) => (j === i ? { ...x, ...p } : x)));
  return (
    <div className="field il"><span>{label}{flag && <em className="auto-tag">à vérifier</em>}</span>
      {items.map((x, i) => (
        <div key={i} className="il-row">
          <select value={x.type} onChange={(e) => patch(i, { type: e.target.value })} aria-label={`Type, ligne ${i + 1}`}>
            {old[x.type] && <option value={x.type}>{name(old[x.type])}, à préciser</option>}
            {Object.entries(types).map(([k, l]) => <option key={k} value={k}>{name(l)}</option>)}
          </select>
          <input inputMode="decimal" value={x[field] ?? ""} onChange={(e) => patch(i, { [field]: e.target.value.replace(/[^\d,.]/g, "") })} aria-label={`${name(types[x.type] || old[x.type])}, ${unit}`} />
          <span className="muted small">{unit}</span>
          <button type="button" className="btn btn-sm btn-icon" onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label={`Retirer ${name(types[x.type] || old[x.type])}`}>✕</button>
        </div>
      ))}
      <div className="seg">{items.length < 20 && Object.entries(types).map(([k, l]) => <button key={k} type="button" className="seg-btn" onClick={() => onChange([...items, { type: k, [field]: field === "n" ? "1" : "" }])}>+ {name(l)}</button>)}</div>
    </div>
  );
}

const EMPTY = {
  property_type: "maison", title: "", status: "disponible", rooms: "", bedrooms: "", living_room_m2: "", kitchen: "",
  surface_m2: "", land_m2: "", floor_info: "", features: "", dpe: "", ges: "", description: "", link_url: "",
  initial_price: "", current_price: "", commission_ttc: "", commission_mode: "montant", commission_pct: "", commission_charge: "vendeur", split_holder_pct: 50,
  mandate_type: "", managed_since: "", off_market: false, shared: true, in_presentation: false, allow_anonymized: false,
  location_mode: "rue", street: "", city: "", secteur: "", iris_code: null, iris_name: null, lat: null, lng: null,
  condition: "", occupancy: "", has_pool: false, outdoor: [], parkings: [], floor_area_m2: "",
  has_office: false, single_storey: false, has_elevator: false, floor_level: "",
  charges_copro: "", copro_lots: "", taxe_fonciere: "",
  in_copro: "", copro_procedure: "", copro_procedure_note: "", works_voted: "", works_amount: "", works_payer: "", works_fund: "",
  carrez_m2: "", floors_total: "", heating: "", hot_water: "", has_cellar: false, syndic: "", bathrooms: "", toilets: "",
};
const V13_COLS = ["in_copro", "copro_procedure", "copro_procedure_note", "works_voted", "works_amount", "works_payer", "works_fund", "carrez_m2", "floors_total", "heating", "hot_water", "has_cellar", "syndic", "bathrooms", "toilets", "floor_area_m2", "outdoor", "parkings"];
const YESNO = { true: true, false: false };
const CHARGE_COLS = ["charges_copro", "copro_lots", "taxe_fonciere"];
const DETAIL_COLS = ["condition", "occupancy", "garden_m2", "has_garden", "has_terrace", "has_pool", "garage_spaces", "parking_spaces",
  "has_office", "single_storey", "has_elevator", "floor_level", "qualities", "document_path", "document_name", "document_size"];
const EMPTY_TRACK = {
  floor_price: "", share_floor_price: false, visits: "", share_visits: false, offers_count: "", share_offers_count: false,
  refused_offers: "", share_refused_offers: false, refusal_reasons: "", share_refusal_reasons: false, private_notes: "",
};

export default function PropertyForm({ editing, onClose, onSaved }) {
  const { userId, network } = useApp();
  const isOwner = !editing || editing.created_by === userId;
  const [f, setF] = useState(() => {
    if (!editing) return { ...EMPTY, qualities: [], managed_since: new Date().toISOString().slice(0, 10) };
    const x = { ...EMPTY };
    for (const k of Object.keys(EMPTY)) {
      const val = editing[k];
      x[k] = typeof EMPTY[k] === "boolean" || k === "split_holder_pct" || k === "lat" || k === "lng" || k === "iris_code" || k === "iris_name" ? (val ?? EMPTY[k]) : fmt(k, val);
    }
    x.commission_mode = editing.commission_mode === "pct" ? "pct" : "montant";
    const txt = (v) => (v == null ? "" : String(v).replace(".", ","));
    x.outdoor = outdoorOf(editing).map((o) => ({ type: o.type, m2: txt(o.m2) }));
    x.parkings = parkingOf(editing).map((o) => ({ type: o.type, n: txt(o.n) }));
    x.qualities = Array.isArray(editing.qualities) ? editing.qualities : [];
    x.commission_pct = editing.commission_pct != null ? String(editing.commission_pct).replace(".", ",") : "";
    return x;
  });
  const [t, setT] = useState(EMPTY_TRACK);
  const [audience, setAudience] = useState(() => ({ ...EMPTY_AUDIENCE, share_networks: !!network }));
  const [hadTracking, setHadTracking] = useState(false);
  const [photos, setPhotos] = useState(() => (editing?.photos || []).map((url) => ({ url })));
  const [removed, setRemoved] = useState([]);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState(null);
  const [reading, setReading] = useState(false);
  const [readMsg, setReadMsg] = useState(null);
  const [diffs, setDiffs] = useState([]);
  const applyDiff = (list) => {
    setF((x) => { const y = { ...x }; list.forEach((d) => { y[d.k] = d.val; }); return y; });
    setAuto((a) => new Set([...a, ...list.map((d) => d.k)]));
    setDiffs((all) => all.filter((d) => !list.includes(d)));
  };
  const CHARGE = { vendeur: "Vendeur", acquereur: "Acquéreur" };
  const [listing, setListing] = useState(null);
  const [auto, setAuto] = useState(() => new Set());
  const [doc, setDoc] = useState(() => (editing?.document_path ? { path: editing.document_path, name: editing.document_name, size: editing.document_size } : null));
  const [docFile, setDocFile] = useState(null);
  const docRef = useRef();
  const linkChanged = !!f.link_url.trim() && f.link_url.trim() !== (editing?.link_url || "");
  const fileRef = useRef();
  const set = (k, v) => { setF((x) => ({ ...x, [k]: v })); setAuto((a) => (a.has(k) ? new Set([...a].filter((z) => z !== k)) : a)); };
  const lbl = (text, k, req) => <span>{text}{req && <b className="req"> *</b>}{auto.has(k) && <em className="auto-tag">à vérifier</em>}</span>;
  const toggleQuality = (q) => set("qualities", f.qualities.includes(q) ? f.qualities.filter((x) => x !== q) : [...f.qualities, q]);
  const pickDoc = (file) => {
    if (!file) return;
    if (file.size > FICHE_MAX_MB * 1024 * 1024) return setError(`La fiche dépasse ${FICHE_MAX_MB} Mo. Compressez le PDF ou choisissez un fichier plus léger.`);
    if (!/^(application\/pdf|image\/(jpeg|png|webp))$/.test(file.type)) return setError("Formats acceptés pour la fiche : PDF, JPEG, PNG ou WebP.");
    setError(null);
    setDocFile(file);
  };
  const setTr = (k, v) => setT((x) => ({ ...x, [k]: v }));

  useEffect(() => {
    if (!editing || !isOwner) return;
    supabase.from("property_tracking").select("*").eq("property_id", editing.id).maybeSingle().then(({ data }) => {
      if (!data) return;
      setHadTracking(true);
      const x = { ...EMPTY_TRACK };
      for (const k of Object.keys(EMPTY_TRACK)) x[k] = typeof EMPTY_TRACK[k] === "boolean" ? !!data[k] : fmt(k, data[k]);
      setT(x);
    });
  }, [editing, isOwner]);

  useEffect(() => {
    if (!editing || !isOwner) return;
    loadAudience(supabase, "property_shares", "property_id", editing).then(setAudience);
  }, [editing, isOwner]);

  const addFiles = (files) => {
    const list = [...files].filter((file) => file.type.startsWith("image/")).map((file) => ({ file, preview: URL.createObjectURL(file) }));
    setPhotos((p) => [...p, ...list].slice(0, 20));
  };
  const removePhoto = (i) => {
    setPhotos((p) => {
      const x = p[i];
      if (x.url) setRemoved((r) => [...r, x.url]);
      return p.filter((_, j) => j !== i);
    });
  };
  const makeCover = (i) => movePhoto(i, 0);
  const movePhoto = (from, to) => setPhotos((p) => {
    if (to < 0 || to >= p.length || from === to) return p;
    const n = [...p]; n.splice(to, 0, n.splice(from, 1)[0]); return n;
  });
  // Déplacer une photo : on tire la poignée, les autres s'écartent
  const [held, setHeld] = useState(null);
  const heldRef = useRef(null);
  const hold = (e, i) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); heldRef.current = i; setHeld(i); };
  const dragPhoto = (e) => {
    if (heldRef.current == null) return;
    const over = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-photo]");
    const to = over ? Number(over.dataset.photo) : null;
    if (to != null && to !== heldRef.current) { movePhoto(heldRef.current, to); heldRef.current = to; setHeld(to); }
  };
  const drop = () => { heldRef.current = null; setHeld(null); };
  // Photos de l'annonce en ligne
  const [pulling, setPulling] = useState(null);
  const pullPhotos = async (urls) => {
    setPulling([0, urls.length]);
    const got = await fetchListingPhotos(urls, (a, b) => setPulling([a, b]));
    setPhotos((p) => [...p, ...got].slice(0, 20));
    setPulling(null);
    setPulled({ asked: urls.length, got: got.length });
  };
  const [pulled, setPulled] = useState(null);

  // Lecture gratuite de l'annonce : on ne remplit que les champs encore vides
  const readListing = async (pasted) => {
    const link = (typeof pasted === "string" ? pasted : f.link_url).trim();
    if (reading) return;
    if (!/^https?:\/\//i.test(link)) return setReadMsg({ error: true, text: "Collez d'abord le lien complet de l'annonce (https://…)." });
    setReading(true); setReadMsg(null);
    try {
      const r = await fetch(`/api/listing?v=4&url=${encodeURIComponent(link)}`);
      const d = await r.json();
      if (d.error) { setReadMsg({ error: true, text: d.error + " Remplissez la fiche à la main." }); return; }
      setListing(d);
      if (!photos.length && d.photos?.length) pullPhotos(d.photos);
      const filled = [];
      const keys = [];
      const diff = [];
      const y = { ...f, link_url: link };
      const same = (a, b) => String(a ?? "").replace(/\s/g, "").toLowerCase() === String(b ?? "").replace(/\s/g, "").toLowerCase();
      const put = (k, v, label, fmtv = (z) => String(z)) => {
        if (v == null || v === "") return;
        if (String(y[k] ?? "").trim() !== "") {
          if (!same(y[k], fmtv(v)) && parseNum(y[k]) !== Number(v)) diff.push({ k, label, cur: DPE_EXTRA[y[k]] || y[k], val: fmtv(v), show: DPE_EXTRA[fmtv(v)] });
          return;
        }
        y[k] = fmtv(v); filled.push(label); keys.push(k);
      };
      if (d.property_type && d.property_type !== y.property_type) {
        if (!editing) { y.property_type = d.property_type; filled.push("type"); }
        else diff.push({ k: "property_type", label: "type", cur: TYPES[y.property_type] || y.property_type, val: d.property_type, show: TYPES[d.property_type] });
      }
      put("current_price", d.price, "prix", num);
      put("initial_price", d.price, "prix de départ", num);
      put("surface_m2", d.surface, "surface");
      put("land_m2", d.land, "terrain");
      put("rooms", d.rooms, "pièces");
      put("bedrooms", d.bedrooms, "chambres");
      put("dpe", d.dpe, "DPE");
      put("ges", d.ges, "GES");
      if (d.commission_charge && d.commission_charge !== y.commission_charge) {
        if (!editing) { y.commission_charge = d.commission_charge; filled.push("charge des honoraires"); }
        else diff.push({ k: "commission_charge", label: "honoraires à la charge", cur: y.commission_charge, val: d.commission_charge });
      }
      if (d.city && !y.city) { y.city = d.city; filled.push("commune"); }
      // Détails du bien
      const det = [];
      const putD = (k, v, label, fmtv = (z) => String(z)) => {
        if (v == null || v === "" || v === false) return;
        const cur = y[k];
        if (cur === true || (typeof cur === "string" && cur.trim() !== "")) return;
        y[k] = typeof EMPTY[k] === "boolean" ? true : fmtv(v); det.push(label); keys.push(k);
      };
      putD("living_room_m2", d.living_room, "séjour");
      putD("kitchen", d.kitchen, "cuisine");
      putD("condition", d.condition, "état");
      putD("occupancy", d.occupancy, "occupation");
      // Les listes ne se complètent que si elles ne disent encore rien du sujet
      const add = (k, types, item, label) => { if (y[k].some((x) => types.includes(x.type))) return; y[k] = [...y[k], item]; det.push(label); keys.push(k); };
      if (d.has_garden || d.garden) add("outdoor", ["jardin"], { type: "jardin", m2: d.garden ? String(d.garden) : "" }, "jardin");
      if (d.has_terrace) add("outdoor", ["terrasse", "balcon", "terrasse_balcon"], { type: "terrasse_balcon", m2: "" }, "terrasse ou balcon, à préciser");
      putD("has_pool", d.has_pool, "piscine");
      if (d.garage) add("parkings", ["garage"], { type: "garage", n: String(d.garage) }, "garage");
      if (d.parking) add("parkings", ["interieur", "exterieur", "parking"], { type: "parking", n: String(d.parking) }, "parking, à préciser");
      putD("has_elevator", d.has_elevator, "ascenseur");
      putD("floor_level", d.floor_level, "étage");
      putD("single_storey", d.single_storey, "plain-pied");
      putD("has_office", d.has_office, "bureau");
      putD("charges_copro", d.charges_copro, "charges de copropriété", num);
      putD("copro_lots", d.copro_lots, "lots de copropriété");
      putD("taxe_fonciere", d.taxe_fonciere, "taxe foncière", num);
      if (d.description && !y.description.trim()) { y.description = d.description; det.push("description"); keys.push("description"); }
      else if (d.description && d.description.trim() !== y.description.trim() && d.description.length > y.description.length + 20)
        diff.push({ k: "description", label: "description", cur: `${y.description.length} caractères`, val: d.description, show: `texte complet (${d.description.length} caractères)` });
      const newQ = (d.qualities || []).filter((q) => !y.qualities.includes(q));
      if (newQ.length) { y.qualities = [...y.qualities, ...newQ]; det.push("qualités"); }
      setF(y);
      setAuto(new Set(keys));
      setDiffs(diff);
      setReadMsg(filled.length || det.length
        ? { text: `Rempli depuis l'annonce : ${[...filled, ...det].join(", ")}. Vérifiez chaque valeur marquée « à vérifier »${det.length ? " (y compris dans « Détails du bien »)" : ""}${!f.lat ? ", puis précisez la rue ou la zone IRIS" : ""}.` }
        : diff.length ? { text: "Annonce lue. Les champs étaient déjà remplis : comparez avec l'annonce ci-dessous." }
        : { error: true, text: "L'annonce a été lue, mais aucune nouvelle information n'a été reconnue." });
    } catch {
      setReadMsg({ error: true, text: "Lecture impossible pour le moment. Remplissez la fiche à la main." });
    } finally {
      setReading(false);
    }
  };

  const price = parseNum(f.current_price) ?? parseNum(f.initial_price);
  const pctRate = parseNum(f.commission_pct);
  // En %, le montant suit le prix ; en €, il reste fixe
  const ttc = f.commission_mode === "pct" ? (price && pctRate != null ? Math.round((price * pctRate) / 100) : null) : parseNum(f.commission_ttc);
  const holder = Number(f.split_holder_pct) || 0;

  const isLand = f.property_type === "terrain";
  const copro = YESNO[f.in_copro] ?? f.property_type === "appartement";
  const missing = () => {
    const m = [];
    if (!parseNum(f.current_price) && !parseNum(f.initial_price)) m.push("prix");
    if (!f.city && !f.secteur) m.push("localisation");
    if (isLand ? !parseNum(f.land_m2) : !parseNum(f.surface_m2)) m.push(isLand ? "surface du terrain" : "surface habitable");
    if (!isLand && !parseInt0(f.rooms)) m.push("pièces");
    if (!isLand && String(f.bedrooms).trim() === "") m.push("chambres");
    if (!isLand && !f.dpe) m.push("DPE (ou « vierge » / « en cours »)");
    if (!ttc) m.push("commission");
    if (!photos.length && !(listing?.image || editing?.link_image)) m.push("au moins une photo (ou le lien d'une annonce avec photo)");
    return m;
  };

  const save = async () => {
    setError(null);
    const miss = f.shared ? missing() : [];
    if (miss.length) return setError(`Champs obligatoires à compléter : ${miss.join(", ")}. Pour enregistrer un brouillon incomplet, décochez « Partager ce bien ».`);
    if (!parseNum(f.current_price) && !parseNum(f.initial_price)) return setError("Indiquez au moins un prix.");
    if (!f.city && !f.secteur) return setError("Indiquez la localisation : une rue, ou une commune avec sa zone IRIS.");
    if (f.location_mode === "zone" && !f.iris_code) return setError("Choisissez la zone IRIS, ou passez en mode « Rue ».");
    if (holder < 0 || holder > 100) return setError("La part du détenteur doit être comprise entre 0 et 100 %.");
    if (f.commission_mode !== "pct" && ttc > 0 && ttc < 100) return setError(`Commission de ${ttc} € : si vous vouliez dire ${ttc} %, touchez « % » à côté du montant.`);
    if (f.commission_mode === "pct" && pctRate != null && (pctRate <= 0 || pctRate > 20)) return setError("Le taux de commission doit être compris entre 0 et 20 %.");
    setSaving(true);
    try {
      const id = editing?.id || crypto.randomUUID();
      const ownerId = editing?.created_by || userId;

      const urls = [];
      for (let i = 0; i < photos.length; i++) {
        const ph = photos[i];
        if (ph.url) urls.push(ph.url);
        else {
          setProgress(`Envoi des photos ${i + 1}/${photos.length}…`);
          urls.push(await uploadPropertyPhoto(userId, id, ph.file));
        }
      }
      let ficheFailed = null;
      let document_path = doc?.path || null, document_name = doc?.name || null, document_size = doc?.size || null;
      if (docFile) {
        setProgress("Envoi de la fiche…");
        try {
          document_path = await uploadFiche(userId, id, docFile);
          document_name = docFile.name; document_size = docFile.size;
        } catch (e) {
          ficheFailed = e.message || String(e);
        }
      }
      setProgress("Enregistrement…");

      let link_title = editing?.link_title ?? null;
      let link_image = editing?.link_image ?? null;
      let link_description = editing?.link_description ?? null;
      const link = f.link_url.trim() || null;
      if (link && link !== editing?.link_url) {
        let og = listing && listing.source === link ? listing : null;
        if (!og) {
          try { og = await (await fetch(`/api/listing?v=4&url=${encodeURIComponent(link)}`)).json(); } catch { og = {}; }
        }
        link_title = og.title || null;
        link_image = og.image || null;
        link_description = og.description || null;
      }
      if (!link) { link_title = null; link_image = null; link_description = null; }

      const outdoor = f.outdoor.map((x) => ({ type: x.type, m2: parseNum(x.m2) }));
      const parkings = f.parkings.map((x) => ({ type: x.type, n: parseInt0(x.n) || 1 }));
      const initial = parseNum(f.initial_price) ?? parseNum(f.current_price);
      const row = {
        property_type: f.property_type, title: f.title.trim() || null, status: f.status,
        rooms: parseInt0(f.rooms), bedrooms: parseInt0(f.bedrooms), bathrooms: isLand ? null : parseInt0(f.bathrooms), toilets: isLand ? null : parseInt0(f.toilets), living_room_m2: parseNum(f.living_room_m2),
        kitchen: f.kitchen || null, surface_m2: parseNum(f.surface_m2), land_m2: parseNum(f.land_m2),
        floor_info: f.floor_info.trim() || null, features: f.features.trim() || null,
        dpe: f.dpe || null, ges: f.ges || null, description: f.description.trim() || null,
        link_url: link, link_title, link_image, link_description,
        initial_price: initial, current_price: parseNum(f.current_price) ?? initial,
        commission_ttc: ttc, commission_charge: f.commission_charge, split_holder_pct: holder,
        commission_mode: f.commission_mode, commission_pct: f.commission_mode === "pct" ? pctRate : null,
        mandate_type: f.mandate_type || null, managed_since: f.managed_since || null,
        off_market: !!f.off_market, shared: !!f.shared, in_presentation: !!f.in_presentation, allow_anonymized: !!f.allow_anonymized,
        ...(isOwner ? { share_networks: !!audience.share_networks && !!network, share_connections: !!audience.share_connections } : {}),
        location_mode: f.location_mode,
        street: f.location_mode === "rue" ? f.street || null : null,
        city: f.city || null, secteur: f.secteur || null, iris_code: f.iris_code || null, iris_name: f.iris_name || null,
        lat: f.lat, lng: f.lng, photos: urls,
        condition: f.condition || null, occupancy: f.occupancy || null,
        ...legacySpaces(outdoor, parkings), outdoor, parkings, floor_area_m2: isLand ? null : parseNum(f.floor_area_m2), has_pool: f.has_pool || null,
        has_office: f.has_office || null, single_storey: f.single_storey || null, has_elevator: f.has_elevator || null,
        floor_level: f.floor_level === "" ? null : parseInt0(f.floor_level), qualities: f.qualities,
        document_path, document_name, document_size,
        charges_copro: parseNum(f.charges_copro), copro_lots: parseInt0(f.copro_lots), taxe_fonciere: parseNum(f.taxe_fonciere),
        in_copro: YESNO[f.in_copro] ?? null, copro_procedure: copro ? YESNO[f.copro_procedure] ?? null : null,
        copro_procedure_note: copro && f.copro_procedure === "true" ? f.copro_procedure_note.trim() || null : null,
        works_voted: f.works_voted.trim() || null, works_amount: parseNum(f.works_amount), works_payer: f.works_payer || null, works_fund: parseNum(f.works_fund),
        carrez_m2: parseNum(f.carrez_m2), floors_total: parseInt0(f.floors_total), heating: f.heating || null, hot_water: f.hot_water || null,
        has_cellar: f.has_cellar || null, syndic: f.syndic || null,
      };
      const stripV6 = (r) => Object.fromEntries(Object.entries(r).filter(([k]) => !DETAIL_COLS.includes(k)));
      const write = (r) => editing
        ? supabase.from("properties").update(r).eq("id", id)
        : supabase.from("properties").insert({ ...r, id, created_by: ownerId });
      let res = await write(row);
      if (res.error && new RegExp(V13_COLS.join("|")).test(res.error.message)) {
        // Mise à jour SQL v13 pas encore installée : on enregistre sans le bloc copropriété
        for (const k of V13_COLS) delete row[k];
        res = await write(row);
      }
      if (res.error && new RegExp(CHARGE_COLS.join("|")).test(res.error.message)) {
        // Mise à jour SQL v12 pas encore installée : on enregistre sans les charges
        for (const k of CHARGE_COLS) delete row[k];
        res = await write(row);
      }
      if (res.error && new RegExp(DETAIL_COLS.join("|")).test(res.error.message)) {
        // Mise à jour SQL v6 pas encore installée : on enregistre sans les détails
        res = await write(stripV6(row));
      }
      if (res.error && /dpe_check|ges_check/.test(res.error.message)) throw new Error("le DPE « vierge » ou « en cours » nécessite la mise à jour v6 de la base.");
      if (res.error && /commission_mode|commission_pct/.test(res.error.message)) {
        // Mise à jour SQL v5 pas encore installée : on enregistre le montant calculé, sans le mode %
        const { commission_mode: _m, commission_pct: _p, ...rest } = stripV6(row);
        res = await write(rest);
      }
      if (res.error && /link_description/.test(res.error.message)) {
        // Mise à jour SQL v2 pas encore installée : on enregistre sans la description de l'annonce
        const { link_description: _omit, commission_mode: _m, commission_pct: _p, ...rest } = stripV6(row);
        res = await write(rest);
      }
      if (res.error) {
        if (/share_networks|in_presentation|allow_anonymized/.test(res.error.message)) throw new Error("la mise à jour v4 de la base n'est pas encore installée.");
        throw res.error;
      }
      if (isOwner) await saveAudience(supabase, "property_shares", "property_id", id, audience);

      const anyTracking = Object.entries(t).some(([k, v]) => typeof v === "string" ? v.trim() !== "" : false);
      if (isOwner && (anyTracking || hadTracking)) {
        const tr = {
          property_id: id,
          floor_price: parseNum(t.floor_price), share_floor_price: t.share_floor_price,
          visits: parseInt0(t.visits), share_visits: t.share_visits,
          offers_count: parseInt0(t.offers_count), share_offers_count: t.share_offers_count,
          refused_offers: t.refused_offers.trim() || null, share_refused_offers: t.share_refused_offers,
          refusal_reasons: t.refusal_reasons.trim() || null, share_refusal_reasons: t.share_refusal_reasons,
          private_notes: t.private_notes.trim() || null,
        };
        const { error } = await supabase.from("property_tracking").upsert(tr);
        if (error) throw error;
      }

      await Promise.all(removed.map((u) => deletePropertyPhoto(u).catch(() => null)));
      if (editing?.document_path && editing.document_path !== document_path) await deleteFiche(editing.document_path).catch(() => null);
      if (ficheFailed) alert("Le bien est enregistré, mais la fiche n'a pas pu être envoyée (" + ficheFailed + "). Réessayez depuis « Modifier ».");
      onSaved(id);
    } catch (e) {
      setError("Enregistrement impossible : " + (e.message || e));
      setSaving(false);
      setProgress("");
    }
  };

  const pick = (label, k, opts) => (
    <label className="field"><span>{label}</span>
      <select value={f[k]} onChange={(e) => set(k, e.target.value)}><option value="">–</option>{Object.entries(opts).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
    </label>
  );
  const shareSwitch = (k) => (
    <label className={"switch" + (t[k] ? " on" : "")}>
      <input type="checkbox" checked={t[k]} onChange={(e) => setTr(k, e.target.checked)} />
      {t[k] ? "Visible" : "Confidentiel"}
    </label>
  );

  return (
    <Sheet title={editing ? "Modifier la fiche" : "Nouveau bien"} onClose={onClose} size="medium" locked
      footer={<>
        {progress && <span className="muted small" style={{ marginRight: "auto", alignSelf: "center" }}>{progress}</span>}
        <button className="btn" onClick={onClose} disabled={saving}>Annuler</button>
        <button className="btn btn-primary" onClick={save} disabled={saving || !!pulling || reading}>{saving ? "Enregistrement…" : reading ? "Lecture du lien…" : pulling ? "Photos en cours…" : "Enregistrer"}</button>
      </>}>

      <section className="section">
        <div className="section-title">Annonce en ligne <span className="muted" style={{ textTransform: "none", letterSpacing: 0, fontWeight: 500 }}>facultatif</span></div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <input className="input" style={{ flex: "1 1 240px" }} type="url" value={f.link_url} onChange={(e) => { set("link_url", e.target.value); setReadMsg(null); }}
            onPaste={(e) => { const v = e.clipboardData.getData("text").trim(); if (/^https?:\/\/\S+$/i.test(v)) { e.preventDefault(); set("link_url", v); setReadMsg(null); readListing(v); } }}
            onBlur={() => { if (linkChanged && !readMsg && !reading && listing?.source !== f.link_url.trim() && /^https?:\/\/\S+\.\S+/i.test(f.link_url.trim())) readListing(); }} placeholder="Lien de l'annonce (site de l'agence, portail…)" aria-label="Lien de l'annonce" />
          <button type="button" className="btn btn-primary" onClick={() => readListing()} disabled={reading || !f.link_url.trim()}>{reading ? "Lecture…" : "Remplir depuis l'annonce"}</button>
        </div>
        {linkChanged && !readMsg && <p className="notice warn" style={{ marginTop: 8 }}>Les informations pré-remplies automatiquement doivent toujours être vérifiées : une annonce peut contenir des erreurs ou des oublis.</p>}
        {readMsg && <p className={readMsg.error ? "error" : "notice warn"} style={{ marginTop: 8 }}>{readMsg.text}</p>}
        {diffs.length > 0 && (
          <div className="diffs">
            <div className="diffs-head"><strong>L'annonce indique autre chose</strong>
              <button type="button" className="btn btn-sm btn-primary" onClick={() => applyDiff(diffs)}>Tout remplacer</button></div>
            {diffs.map((d) => (
              <div key={d.k} className="diff-row">
                <span><b>{d.label}</b> : fiche <s>{d.k === "commission_charge" ? CHARGE[d.cur] || "–" : String(d.cur)}</s> → annonce <b>{d.show || (d.k === "commission_charge" ? CHARGE[d.val] : d.val)}</b></span>
                <button type="button" className="btn btn-sm" onClick={() => applyDiff([d])}>Remplacer</button>
              </div>
            ))}
          </div>
        )}
        <p className="field-hint">Collez le lien : la lecture se lance seule. Elle reprend les photos, le prix, les surfaces, les pièces, le DPE, la description et les détails (état, jardin, piscine, garage, étage…) quand l'annonce les affiche. Elle marche sur la plupart des sites d'agences ; les grands portails la bloquent souvent.</p>
      </section>

      <section className="section essential">
        <div className="section-title">Essentiel <span className="muted" style={{ textTransform: "none", letterSpacing: 0, fontWeight: 500 }}><b className="req">*</b> obligatoire pour partager le bien</span></div>
        <div className="field">
          {lbl("Type", "property_type", true)}
          <div className="seg">
            {Object.entries(TYPES).map(([k, l]) => (
              <button key={k} type="button" className={"seg-btn" + (f.property_type === k ? " active" : "")} onClick={() => set("property_type", k)}>{l}</button>
            ))}
          </div>
        </div>
        <div className="grid-2">
          <label className="field">{lbl("Statut", "status", true)}
            <select value={f.status} onChange={(e) => set("status", e.target.value)}>
              {Object.entries(STATUSES).map(([k, st]) => <option key={k} value={k}>{st.label}</option>)}
            </select>
          </label>
          <label className="field">{lbl("Prix (honoraires inclus)", "current_price", true)}<input inputMode="numeric" value={f.current_price} onChange={(e) => set("current_price", e.target.value)} placeholder="Ex. 1 290 000" /></label>
        </div>
        <div className="grid-4">
          {isLand
            ? <label className="field">{lbl("Terrain (m²)", "land_m2", true)}<input inputMode="decimal" value={f.land_m2} onChange={(e) => set("land_m2", e.target.value)} /></label>
            : <label className="field">{lbl("Surface habitable (m²)", "surface_m2", true)}<input inputMode="decimal" value={f.surface_m2} onChange={(e) => set("surface_m2", e.target.value)} /></label>}
          {!isLand && <label className="field">{lbl("Pièces", "rooms", true)}<input inputMode="numeric" value={f.rooms} onChange={(e) => set("rooms", e.target.value)} /></label>}
          {!isLand && <label className="field">{lbl("Chambres", "bedrooms", true)}<input inputMode="numeric" value={f.bedrooms} onChange={(e) => set("bedrooms", e.target.value)} /></label>}
          {!isLand && <label className="field">{lbl("Surface de plancher (m²)", "floor_area_m2")}<input inputMode="decimal" value={f.floor_area_m2} onChange={(e) => set("floor_area_m2", e.target.value)} /></label>}
          {!isLand && <label className="field">{lbl("Salles de bains ou d'eau", "bathrooms")}<input inputMode="numeric" value={f.bathrooms} onChange={(e) => set("bathrooms", e.target.value)} /></label>}
          {!isLand && <label className="field">{lbl("WC", "toilets")}<input inputMode="numeric" value={f.toilets} onChange={(e) => set("toilets", e.target.value)} /></label>}
          {!isLand && (
            <label className="field">{lbl("DPE", "dpe", true)}
              <select value={f.dpe} onChange={(e) => set("dpe", e.target.value)}>
                <option value="">–</option>{DPE_LEVELS.map((d) => <option key={d} value={d}>{d}</option>)}
                {Object.entries(DPE_EXTRA).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                <option value="NC">Non concerné</option>
              </select>
            </label>
          )}
        </div>

        <div className="field" style={{ marginTop: 4 }}>{lbl("Localisation", "city", true)}</div>
        <LocationPicker value={f} onChange={(patch) => setF((x) => ({ ...x, ...patch }))} />

        <div className="grid-2" style={{ marginTop: 12 }}>
          <div className="field">{lbl("Commission TTC", "commission_ttc", true)}
            <div style={{ display: "flex", gap: 6 }}>
              {f.commission_mode === "pct"
                ? <input className="input" inputMode="decimal" value={f.commission_pct} onChange={(e) => set("commission_pct", e.target.value.replace(/[^\d,.]/g, ""))} placeholder="Ex. 5" aria-label="Commission en % TTC du prix" />
                : <input className="input" inputMode="numeric" value={f.commission_ttc} onChange={(e) => set("commission_ttc", e.target.value)} aria-label="Commission en euros TTC" />}
              <div className="seg" role="group" aria-label="Unité de la commission" style={{ flexWrap: "nowrap" }}>
                <button type="button" className={"seg-btn" + (f.commission_mode !== "pct" ? " active" : "")} onClick={() => set("commission_mode", "montant")}>€</button>
                <button type="button" className={"seg-btn" + (f.commission_mode === "pct" ? " active" : "")} onClick={() => set("commission_mode", "pct")}>%</button>
              </div>
            </div>
            {f.commission_mode === "pct" && <p className="field-hint">{ttc ? `Soit ${euros(ttc)} TTC. ` : ""}En %, le montant suit le prix si celui-ci change.</p>}
          </div>
          <div className="field">{lbl("Répartition détenteur / apporteur", "split_holder_pct", true)}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
              {[50, 60, 40, 70].map((n) => (
                <button key={n} type="button" className={"seg-btn" + (holder === n ? " active" : "")} onClick={() => set("split_holder_pct", n)}>{n}/{100 - n}</button>
              ))}
              <input className="input" style={{ width: 70 }} inputMode="numeric" aria-label="Part du détenteur en %" value={f.split_holder_pct} onChange={(e) => set("split_holder_pct", e.target.value.replace(/\D/g, "").slice(0, 3))} />
              <span className="muted small">%</span>
            </div>
          </div>
        </div>
        <div className="field">{lbl("Honoraires à la charge de", "commission_charge")}
          <div className="seg">
            {[["vendeur", "Vendeur"], ["acquereur", "Acquéreur"]].map(([k, l]) => (
              <button key={k} type="button" className={"seg-btn" + (f.commission_charge === k ? " active" : "")} onClick={() => set("commission_charge", k)}>{l}</button>
            ))}
          </div>
        </div>
        {ttc ? (
          <p className="field-hint">
            Détenteur {euros((ttc * holder) / 100)} · apporteur {euros((ttc * (100 - holder)) / 100)}
            {price ? ` · ${((ttc / price) * 100).toFixed(2).replace(".", ",")} % du prix · net vendeur ${euros(price - ttc)}` : ""}
          </p>
        ) : null}

        <div className="field" style={{ marginTop: 10 }}>{lbl(`Photos (${photos.length}/20, la première est la photo d'affichage)`, "photos", true)}</div>
        <div className="photo-grid">
          {photos.map((ph, i) => (
            <div key={ph.url || ph.preview} data-photo={i} className={"photo-item" + (held === i ? " held" : "")}>
              <img src={ph.url || ph.preview} alt="" draggable="false" />
              <span className="ph-num">{i + 1}</span>
              <button type="button" className="ph-grip" aria-label={`Déplacer la photo ${i + 1}`} onPointerDown={(e) => hold(e, i)} onPointerMove={dragPhoto} onPointerUp={drop} onPointerCancel={drop}>
                <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">{[3, 8, 13].map((y) => [5, 11].map((x) => <circle key={x + "-" + y} cx={x} cy={y} r="1.5" />))}</svg></button>
              <div className="ph-actions">
                <button type="button" onClick={() => movePhoto(i, i - 1)} disabled={!i} aria-label="Reculer d'une place">‹</button>
                <button type="button" onClick={() => movePhoto(i, i + 1)} disabled={i === photos.length - 1} aria-label="Avancer d'une place">›</button>
                {i > 0 ? <button type="button" className="ph-first" onClick={() => makeCover(i)}>En premier</button> : <span className="ph-first">Affichage</span>}
                <button type="button" onClick={() => removePhoto(i)} aria-label="Retirer la photo">✕</button>
              </div>
            </div>
          ))}
          {photos.length < 20 && <button type="button" className="photo-add" onClick={() => fileRef.current?.click()}>+ Ajouter</button>}
        </div>
        {photos.length > 1 && <p className="field-hint">Tirez la poignée pour changer l'ordre. La première photo est celle de l'affichage.</p>}
        {pulling && <p className="field-hint">Copie des photos de l'annonce : {pulling[0]} sur {pulling[1]}…</p>}
        {!pulling && pulled && <p className="field-hint">{pulled.got === pulled.asked ? `${pulled.got} photo${pulled.got > 1 ? "s" : ""} reprise${pulled.got > 1 ? "s" : ""} de l'annonce.` : `${pulled.got} photo(s) reprise(s) sur ${pulled.asked} : le site a refusé les autres.`}</p>}
        {!pulling && !pulled && photos.length > 0 && photos.length < 20 && listing?.photos?.length > 0 && <button type="button" className="btn btn-sm" style={{ marginTop: 8 }} onClick={() => pullPhotos(listing.photos.slice(0, 20 - photos.length))}>Ajouter les photos de l'annonce ({Math.min(listing.photos.length, 20 - photos.length)})</button>}
        {!photos.length && (listing?.image || editing?.link_image) && <p className="field-hint">Sans photo ajoutée, celle de l'annonce en ligne sera utilisée.</p>}
        <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
      </section>

      {!isLand && (
        <section className="section">
          <div className="section-title">Copropriété</div>
          <label className="check"><input type="checkbox" checked={copro} onChange={(e) => set("in_copro", String(e.target.checked))} /> Ce bien est en copropriété</label>
          {copro && (
            <div style={{ marginTop: 14 }}>
              <p className="muted small" style={{ marginBottom: 10 }}>Les trois premières informations sont obligatoires dans une annonce. Vous pouvez partager le bien sans elles et les compléter plus tard.</p>
              <div className="grid-3">
                <label className="field">{lbl("Nombre de lots", "copro_lots")}<input inputMode="numeric" value={f.copro_lots} onChange={(e) => set("copro_lots", e.target.value.replace(/\D/g, "").slice(0, 4))} /></label>
                <label className="field">{lbl("Charges (€/an)", "charges_copro")}<input inputMode="numeric" value={f.charges_copro} onChange={(e) => set("charges_copro", e.target.value)} placeholder="Part du vendeur" /></label>
                {pick("Procédure en cours", "copro_procedure", { false: "Aucune", true: "Oui" })}
              </div>
              {f.copro_procedure === "true" && <label className="field"><span>Nature de la procédure</span><input value={f.copro_procedure_note} onChange={(e) => set("copro_procedure_note", e.target.value)} /></label>}
              <label className="field"><span>Travaux votés</span><input value={f.works_voted} onChange={(e) => set("works_voted", e.target.value)} placeholder="Ex. ravalement" /></label>
              <div className="grid-3">
                <label className="field"><span>Montant pour le lot (€)</span><input inputMode="numeric" value={f.works_amount} onChange={(e) => set("works_amount", e.target.value)} /></label>
                {pick("Payés par", "works_payer", { vendeur: "Le vendeur", acquereur: "L'acquéreur", partage: "Partagés" })}
                <label className="field"><span>Fonds de travaux (€)</span><input inputMode="numeric" value={f.works_fund} onChange={(e) => set("works_fund", e.target.value)} /></label>
                <label className="field"><span>Surface Carrez (m²)</span><input inputMode="decimal" value={f.carrez_m2} onChange={(e) => set("carrez_m2", e.target.value)} /></label>
                {pick("Syndic", "syndic", SYNDICS)}
              </div>
            </div>
          )}
        </section>
      )}

      <Fold title="Détails du bien (facultatif)">
        <div className="grid-2">
          <label className="field">{lbl("Titre", "title")}<input value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="Ex. Maison d'architecte avec piscine" /></label>
          <label className="field">{lbl("Prix de départ", "initial_price")}<input inputMode="numeric" value={f.initial_price} onChange={(e) => set("initial_price", e.target.value)} placeholder="Si différent du prix actuel" /></label>
        </div>
        <div className="grid-4">
          <label className="field">{lbl("Séjour (m²)", "living_room_m2")}<input inputMode="decimal" value={f.living_room_m2} onChange={(e) => set("living_room_m2", e.target.value)} /></label>
          <label className="field">{lbl("Cuisine", "kitchen")}
            <select value={f.kitchen} onChange={(e) => set("kitchen", e.target.value)}>
              <option value="">–</option>{KITCHENS.map((k) => <option key={k} value={k}>{k}</option>)}
            </select>
          </label>
          {!isLand && <label className="field">{lbl("Terrain (m²)", "land_m2")}<input inputMode="decimal" value={f.land_m2} onChange={(e) => set("land_m2", e.target.value)} /></label>}
          <label className="field">{lbl("GES", "ges")}
            <select value={f.ges} onChange={(e) => set("ges", e.target.value)}>
              <option value="">–</option>{DPE_LEVELS.map((d) => <option key={d} value={d}>{d}</option>)}
              {Object.entries(DPE_EXTRA).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              <option value="NC">Non concerné</option>
            </select>
          </label>
          <label className="field">{lbl("Étage", "floor_level")}<input inputMode="numeric" value={f.floor_level} onChange={(e) => set("floor_level", e.target.value.replace(/\D/g, "").slice(0, 2))} placeholder="0 = RDC" /></label>
          <label className="field"><span>Étages de l'immeuble</span><input inputMode="numeric" value={f.floors_total} onChange={(e) => set("floors_total", e.target.value.replace(/\D/g, "").slice(0, 2))} /></label>
          {pick("Chauffage", "heating", HEATING)}
          {pick("Eau chaude", "hot_water", HOT_WATER)}
          <label className="field">{lbl("Taxe foncière (€/an)", "taxe_fonciere")}<input inputMode="numeric" value={f.taxe_fonciere} onChange={(e) => set("taxe_fonciere", e.target.value)} /></label>
        </div>
        <div className="field">{lbl("État", "condition")}
          <div className="seg">
            {Object.entries(CONDITIONS).map(([k, l]) => (
              <button key={k} type="button" className={"seg-btn" + (f.condition === k ? " active" : "")} onClick={() => set("condition", f.condition === k ? "" : k)}>{l}</button>
            ))}
          </div>
        </div>
        <div className="field">{lbl("Occupation", "occupancy")}
          <div className="seg">
            {Object.entries(OCCUPANCIES).map(([k, l]) => (
              <button key={k} type="button" className={"seg-btn" + (f.occupancy === k ? " active" : "")} onClick={() => set("occupancy", f.occupancy === k ? "" : k)}>{l}</button>
            ))}
          </div>
        </div>
        <ItemList label="Extérieurs" items={f.outdoor} onChange={(v) => set("outdoor", v)} types={OUTDOOR} old={OLD_OUTDOOR} field="m2" unit="m²" flag={auto.has("outdoor")} />
        <ItemList label="Stationnement" items={f.parkings} onChange={(v) => set("parkings", v)} types={PARKING} old={OLD_PARKING} field="n" unit="pl." flag={auto.has("parkings")} />
        <div className="field"><span>Équipements</span>
          <div className="seg">
            {[["has_pool", "Piscine"], ["has_elevator", "Ascenseur"], ["has_cellar", "Cave"], ["single_storey", "Plain-pied"], ["has_office", "Bureau"]].map(([k, l]) => (
              <button key={k} type="button" className={"seg-btn" + (f[k] ? " active" : "") + (auto.has(k) ? " auto" : "")} onClick={() => set(k, !f[k])} aria-pressed={!!f[k]}>{l}</button>
            ))}
          </div>
        </div>
        <div className="field"><span>Qualités</span>
          <div className="seg">
            {Object.entries(QUALITIES).map(([k, l]) => (
              <button key={k} type="button" className={"seg-btn" + (f.qualities.includes(k) ? " active" : "")} onClick={() => toggleQuality(k)} aria-pressed={f.qualities.includes(k)}>{l}</button>
            ))}
          </div>
        </div>
        <label className="field">{lbl("Autres atouts", "features")}<input value={f.features} onChange={(e) => set("features", e.target.value)} placeholder="Dépendance, cave, cheminée…" /></label>
        <label className="field">{lbl("Description", "description")}<textarea rows={5} value={f.description} onChange={(e) => set("description", e.target.value)} /></label>
        <div className="grid-2">
          <label className="field"><span>Mandat</span>
            <select value={f.mandate_type} onChange={(e) => set("mandate_type", e.target.value)}>
              <option value="">Non précisé</option>{Object.entries(MANDATES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>
          <label className="field"><span>Bien géré depuis le</span><input type="date" value={f.managed_since} onChange={(e) => set("managed_since", e.target.value)} /></label>
        </div>
        <label className="check"><input type="checkbox" checked={f.off_market} onChange={(e) => set("off_market", e.target.checked)} /> Bien off-market (non diffusé sur les portails)</label>

        <div className="field" style={{ marginTop: 14 }}><span>Fiche du bien à télécharger (PDF ou image, {FICHE_MAX_MB} Mo maximum)</span>
          {docFile || doc ? (
            <div className="doc-row">
              {Icon.link(16)} <strong>{docFile?.name || doc.name || "Fiche du bien"}</strong>
              <span className="muted small">{fileSize(docFile?.size || doc?.size)}</span>
              <button type="button" className="btn btn-sm" onClick={() => docRef.current?.click()}>Remplacer</button>
              <button type="button" className="btn btn-sm" style={{ color: "var(--danger)" }} onClick={() => { setDocFile(null); setDoc(null); }}>Retirer</button>
            </div>
          ) : (
            <button type="button" className="btn btn-sm" style={{ alignSelf: "flex-start" }} onClick={() => docRef.current?.click()}>+ Joindre la fiche</button>
          )}
          <input ref={docRef} type="file" accept="application/pdf,image/jpeg,image/png,image/webp" hidden onChange={(e) => { pickDoc(e.target.files?.[0]); e.target.value = ""; }} />
          <p className="field-hint">Les membres qui voient ce bien pourront la télécharger.</p>
        </div>
      </Fold>

      {isOwner && (
        <Fold title="Suivi de commercialisation (facultatif, confidentiel par défaut)">
          <p className="muted small" style={{ marginBottom: 12 }}>Chaque information reste confidentielle (visible par vous seul). Basculez sur « Visible » uniquement ce que vous acceptez de montrer aux destinataires du bien.</p>
          <div className="share-row">
            <label className="field"><span>Prix plancher ou prix de vente possible</span><input inputMode="numeric" value={t.floor_price} onChange={(e) => setTr("floor_price", e.target.value)} /></label>
            {shareSwitch("share_floor_price")}
          </div>
          <div className="share-row">
            <label className="field"><span>Nombre de visites</span><input inputMode="numeric" value={t.visits} onChange={(e) => setTr("visits", e.target.value)} /></label>
            {shareSwitch("share_visits")}
          </div>
          <div className="share-row">
            <label className="field"><span>Nombre d'offres</span><input inputMode="numeric" value={t.offers_count} onChange={(e) => setTr("offers_count", e.target.value)} /></label>
            {shareSwitch("share_offers_count")}
          </div>
          <div className="share-row">
            <label className="field"><span>Montant des offres</span><input value={t.refused_offers} onChange={(e) => setTr("refused_offers", e.target.value)} placeholder="Ex. 1 150 000 € ; 1 200 000 €" /></label>
            {shareSwitch("share_refused_offers")}
          </div>
          <div className="share-row">
            <label className="field"><span>Raisons des refus</span><textarea rows={2} value={t.refusal_reasons} onChange={(e) => setTr("refusal_reasons", e.target.value)} /></label>
            {shareSwitch("share_refusal_reasons")}
          </div>
          <label className="field"><span>Notes privées (jamais partagées)</span><textarea rows={2} value={t.private_notes} onChange={(e) => setTr("private_notes", e.target.value)} /></label>
        </Fold>
      )}

      <section className="section">
        <div className="section-title">Diffusion</div>
        <label className="check"><input type="checkbox" checked={f.shared} onChange={(e) => set("shared", e.target.checked)} /> Partager ce bien</label>
        <p className="muted small" style={{ margin: "6px 0 14px" }}>Décoché, la fiche reste visible par vous seul (brouillon ou bien que vous ne souhaitez pas proposer).</p>
        {f.shared && isOwner && <AudiencePicker value={audience} onChange={setAudience} />}
      </section>

      <section className="section">
        <div className="section-title">Partage hors du réseau</div>
        <label className="check"><input type="checkbox" checked={f.allow_anonymized} onChange={(e) => set("allow_anonymized", e.target.checked)} /> Autoriser mes confrères à envoyer ce bien hors du réseau</label>
        <p className="muted small" style={{ marginTop: 6 }}>Une personne sans compte verra le bien sans votre nom, votre agence, la rue ni le partage des honoraires. Le montant des honoraires est affiché. Le contact affiché est le confrère qui envoie le lien. Le titre et la description sont montrés tels quels : n'y indiquez ni adresse ni coordonnées.</p>
      </section>

      <section className="section">
        <div className="section-title">Présentation en réunion</div>
        <label className="check"><input type="checkbox" checked={f.in_presentation} onChange={(e) => set("in_presentation", e.target.checked)} /> Présenter ce bien à la prochaine réunion</label>
        <p className="muted small" style={{ marginTop: 6 }}>La diapositive affiche la dernière mise à jour du bien : nouveau, baisse de prix, offre, compromis, vendu… Seuls les biens partagés au réseau apparaissent en réunion.</p>
      </section>

      {error && <p className="error">{error}</p>}
    </Sheet>
  );
}
