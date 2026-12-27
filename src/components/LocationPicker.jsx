import { useEffect, useRef, useState } from "react";
import { COMMUNES, SECTEURS } from "../lib/constants";
import { irisAt, irisForCommune } from "../lib/iris";
import { guessSecteur } from "../lib/secteur";

function useAddressSearch(type) {
  const [items, setItems] = useState([]);
  const timer = useRef(null);
  const search = (q) => {
    clearTimeout(timer.current);
    if (q.trim().length < 3) return setItems([]);
    timer.current = setTimeout(async () => {
      try {
        const r = await fetch(`https://api-adresse.data.gouv.fr/search/?q=${encodeURIComponent(q)}&limit=6&lat=44.85&lon=-0.6${type ? "&type=" + type : ""}`);
        setItems((await r.json()).features || []);
      } catch { setItems([]); }
    }, 280);
  };
  return [items, search, () => setItems([])];
}

export default function LocationPicker({ value: v, onChange }) {
  const [streetQ, setStreetQ] = useState(v.street ? [v.street, v.city].filter(Boolean).join(", ") : "");
  const [streets, searchStreets, clearStreets] = useAddressSearch("street");
  const [helperQ, setHelperQ] = useState("");
  const [helper, searchHelper, clearHelper] = useAddressSearch("");
  const [commune, setCommune] = useState(() => COMMUNES.find((c) => c.name === v.city)?.code || (v.iris_code ? v.iris_code.slice(0, 5) : ""));
  const [irisList, setIrisList] = useState([]);
  const [irisError, setIrisError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!commune) return setIrisList([]);
    setIrisError(null);
    irisForCommune(commune).then(setIrisList).catch(() => setIrisError("Liste des IRIS indisponible pour le moment."));
  }, [commune]);

  const pickStreet = async (feat) => {
    const pr = feat.properties;
    const [lng, lat] = feat.geometry.coordinates;
    const street = pr.street || pr.name;
    setStreetQ(`${street}, ${pr.city}`);
    clearStreets();
    setBusy(true);
    const iris = await irisAt(lat, lng);
    setBusy(false);
    onChange({
      street, city: pr.city, lat, lng,
      iris_code: iris?.code || null, iris_name: iris?.name || null,
      secteur: v.secteur || guessSecteur({ city: pr.city, postcode: pr.postcode, irisName: iris?.name }),
    });
  };

  const pickIris = (code) => {
    const it = irisList.find((x) => x.code === code);
    const c = COMMUNES.find((x) => x.code === commune);
    onChange({
      iris_code: it?.code || null, iris_name: it?.name || null, lat: it?.lat ?? null, lng: it?.lng ?? null,
      city: c?.name || v.city,
      secteur: v.secteur || guessSecteur({ city: c?.name, irisName: it?.name }),
    });
  };

  const pickHelper = async (feat) => {
    const [lng, lat] = feat.geometry.coordinates;
    setHelperQ("");
    clearHelper();
    setBusy(true);
    const iris = await irisAt(lat, lng);
    setBusy(false);
    if (!iris) return setIrisError("Aucune zone IRIS trouvée pour cette adresse.");
    setCommune(iris.communeCode);
    onChange({
      iris_code: iris.code, iris_name: iris.name, lat: iris.lat, lng: iris.lng, city: iris.communeName,
      secteur: v.secteur || guessSecteur({ city: iris.communeName, postcode: feat.properties.postcode, irisName: iris.name }),
    });
  };

  return (
    <div>
      <div className="seg" style={{ marginBottom: 14 }} role="radiogroup" aria-label="Mode de localisation">
        <button type="button" role="radio" aria-checked={v.location_mode === "rue"} className={"seg-btn" + (v.location_mode === "rue" ? " active" : "")} onClick={() => onChange({ location_mode: "rue" })}>
          Rue (sans numéro)
        </button>
        <button type="button" role="radio" aria-checked={v.location_mode === "zone"} className={"seg-btn" + (v.location_mode === "zone" ? " active" : "")} onClick={() => onChange({ location_mode: "zone" })}>
          Zone + IRIS
        </button>
      </div>

      {v.location_mode === "rue" ? (
        <div className="field">
          <span>Rue</span>
          <input value={streetQ} onChange={(e) => { setStreetQ(e.target.value); searchStreets(e.target.value); }} placeholder="Ex. avenue Charles de Gaulle, Le Bouscat" autoComplete="off" />
          {streets.length > 0 && (
            <ul className="suggestions">
              {streets.map((s) => (
                <li key={s.properties.id}><button type="button" onClick={() => pickStreet(s)}>{s.properties.street || s.properties.name}, {s.properties.postcode} {s.properties.city}</button></li>
              ))}
            </ul>
          )}
          {busy && <p className="field-hint">Recherche de la zone IRIS…</p>}
          {!busy && v.street && v.lat != null && (
            <p className="field-hint ok">Rue localisée{v.iris_name ? ` · IRIS ${v.iris_name}` : ""}. Le numéro n'est jamais demandé.</p>
          )}
        </div>
      ) : (
        <>
          <div className="grid-2">
            <label className="field"><span>Commune</span>
              <select value={commune} onChange={(e) => { setCommune(e.target.value); onChange({ iris_code: null, iris_name: null, lat: null, lng: null, city: COMMUNES.find((c) => c.code === e.target.value)?.name || "" }); }}>
                <option value="">Choisir…</option>
                {COMMUNES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
              </select>
            </label>
            <label className="field"><span>Zone IRIS</span>
              <select value={v.iris_code || ""} onChange={(e) => pickIris(e.target.value)} disabled={!commune || !irisList.length}>
                <option value="">{commune ? (irisList.length ? "Choisir…" : "Chargement…") : "Choisir d'abord la commune"}</option>
                {irisList.map((i) => <option key={i.code} value={i.code}>{i.name}</option>)}
              </select>
            </label>
          </div>
          <div className="field">
            <span>Trouver la zone à partir d'une adresse (l'adresse n'est pas enregistrée)</span>
            <input value={helperQ} onChange={(e) => { setHelperQ(e.target.value); searchHelper(e.target.value); }} placeholder="Adresse du bien, utilisée seulement pour trouver l'IRIS" autoComplete="off" />
            {helper.length > 0 && (
              <ul className="suggestions">
                {helper.map((s) => <li key={s.properties.id}><button type="button" onClick={() => pickHelper(s)}>{s.properties.label}</button></li>)}
              </ul>
            )}
            {busy && <p className="field-hint">Recherche de la zone IRIS…</p>}
            {!busy && v.iris_name && <p className="field-hint ok">Zone retenue : {v.city} · IRIS {v.iris_name}</p>}
          </div>
          {irisError && <p className="error">{irisError}</p>}
        </>
      )}

      <label className="field"><span>Secteur (pour les filtres)</span>
        <select value={v.secteur || ""} onChange={(e) => onChange({ secteur: e.target.value })}>
          <option value="">Non précisé</option>
          {SECTEURS.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </label>
    </div>
  );
}
