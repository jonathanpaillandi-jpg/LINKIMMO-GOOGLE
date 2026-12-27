import { useEffect, useMemo, useState } from "react";
import { MapContainer, TileLayer, GeoJSON } from "react-leaflet";
import { LEVELS, Resize, ZoneLabels } from "./PropertyMap";
import { LIGHT_TILES, MAP_CENTER, TILE_ATTR } from "../lib/constants";
import { buildSectors, loadContours, zoneKind } from "../lib/contours";
import { registerZones } from "../lib/match";

const norm = (s) => (s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

// Choix des secteurs d'une recherche : quartiers de Bordeaux, communes, zones IRIS.
// Chaque secteur est prioritaire (P) ou secondaire (S). On choisit d'abord le type, puis on ajoute
// les secteurs par la barre de recherche ou d'un clic sur la carte.
// Mode simple (partenaires) : pas de prioritaire/secondaire, on coche des secteurs par leur nom
export default function ZonePicker({ value = {}, onChange, invalid, simple, selectedLabels = [], onToggleLabel }) {
  const [mode, setMode] = useState("P");
  const [showMap, setShowMap] = useState(false);
  const [level, setLevel] = useState("vie");
  const zones0 = value.zones || [], zones_alt = value.zones_alt || [], zone_labels = value.zone_labels || {};
  const [sectors, setSectors] = useState([]);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [idx, setIdx] = useState(0);
  useEffect(() => { loadContours().then((c) => { const s = buildSectors(c); registerZones(s); setSectors(s); }).catch(() => {}); }, []);
  const all = sectors;
  const simpleIds = simple ? all.filter((z) => selectedLabels.includes(z.id.startsWith("i:") || (z.id.startsWith("q:") && z.insee && z.insee !== "33063") ? `${z.label} (${z.commune})` : z.label)).map((z) => z.id) : [];
  const zones = simple ? simpleIds : zones0;
  const chosen = new Set([...zones, ...zones_alt]);
  const sugg = useMemo(() => {
    const n = norm(q).trim();
    if (n.length < 2) return [];
    return all.filter((z) => !chosen.has(z.id) && (norm(z.label).includes(n) || (z.commune && norm(z.commune + " " + z.label).includes(n))))
      .sort((a, b) => Number(!norm(a.label).startsWith(n)) - Number(!norm(b.label).startsWith(n))).slice(0, 8);
  }, [q, all, zones, zones_alt]); // eslint-disable-line

  const labelOf = (id) => zone_labels[id] || all.find((z) => z.id === id)?.label || id.replace(/^[qcvi]:/, "");
  const labelFor = (z) => {
    const withCommune = z.id.startsWith("i:") || (z.id.startsWith("q:") && z.insee && z.insee !== "33063");
    return withCommune ? `${z.label} (${z.commune || "IRIS"})` : z.label;
  };
  const pick = (z) => {
    if (simple) { onToggleLabel(labelFor(z)); setQ(""); setOpen(false); setIdx(0); return; }
    const P = zones.filter((x) => x !== z.id), A = zones_alt.filter((x) => x !== z.id);
    onChange({ zones: mode === "P" ? [...P, z.id] : P, zones_alt: mode === "A" ? [...A, z.id] : A, zone_labels: { ...zone_labels, [z.id]: labelFor(z) } });
    setQ(""); setOpen(false); setIdx(0);
  };
  // Clic sur la carte : ajoute dans le type choisi, retire si déjà dans ce type, change de type sinon
  const clickZone = (id) => {
    const z = all.find((x) => x.id === id);
    if (!z) return;
    if (simple) return onToggleLabel(labelFor(z));
    if ((mode === "P" && zones.includes(id)) || (mode === "A" && zones_alt.includes(id))) return remove(id);
    pick(z);
  };
  const toggle = (id) => zones.includes(id)
    ? onChange({ zones: zones.filter((x) => x !== id), zones_alt: [...zones_alt, id], zone_labels })
    : onChange({ zones: [...zones, id], zones_alt: zones_alt.filter((x) => x !== id), zone_labels });
  const remove = (id) => {
    const { [id]: _drop, ...rest } = zone_labels;
    onChange({ zones: zones.filter((x) => x !== id), zones_alt: zones_alt.filter((x) => x !== id), zone_labels: rest });
  };
  const onKey = (e) => {
    if (!open || !sugg.length) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setIdx((i) => Math.min(i + 1, sugg.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); pick(sugg[idx] || sugg[0]); }
    else if (e.key === "Escape") setOpen(false);
  };

  return (
    <div>
      <div className="zp-mode">
        {!simple && <>
        <span className="small muted">Ajouter en</span>
        <div className="seg" role="group" aria-label="Type de secteur à ajouter">
          <button type="button" className={"seg-btn" + (mode === "P" ? " active" : "")} aria-pressed={mode === "P"} onClick={() => setMode("P")}>Prioritaire</button>
          <button type="button" className={"seg-btn" + (mode === "A" ? " active" : "")} aria-pressed={mode === "A"} onClick={() => setMode("A")}>Secondaire</button>
        </div>
        </>}
        <button type="button" className={"btn btn-sm" + (showMap ? " on" : "")} onClick={() => { setShowMap((v) => !v); }} aria-expanded={showMap}>
          {showMap ? "Masquer la carte" : "Choisir sur la carte"}
        </button>
      </div>
      <div className="search-wrap" style={{ minWidth: 0 }}>
        <input className={"input" + (invalid ? " invalid" : "")} style={{ width: "100%" }} value={q} placeholder="Quartier, commune ou zone IRIS…"
          onChange={(e) => { setQ(e.target.value); setOpen(true); setIdx(0); }} onFocus={() => { setOpen(true); }}
          onBlur={() => setTimeout(() => setOpen(false), 150)} onKeyDown={onKey}
          role="combobox" aria-expanded={open && sugg.length > 0} aria-controls="zp-suggest" aria-label="Ajouter un secteur" />
        {open && sugg.length > 0 && (
          <ul className="suggest" id="zp-suggest" role="listbox">
            {sugg.map((z, i) => (
              <li key={z.id} role="option" aria-selected={i === idx} className={i === idx ? "on" : ""}
                onMouseDown={(e) => { e.preventDefault(); pick(z); }} onMouseEnter={() => setIdx(i)}>
                <strong>{z.label}</strong><span>{zoneKind(z)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      {showMap && <SectorMap all={all} zones={zones} zonesAlt={zones_alt} level={level} setLevel={setLevel} onClick={clickZone} />}
      {simple ? (selectedLabels.length > 0 && (
        <div className="zone-chips">
          {selectedLabels.map((l) => (
            <span key={l} className="zone-chip">{l}<button type="button" className="x" onClick={() => onToggleLabel(l)} aria-label={`Retirer ${l}`}>✕</button></span>
          ))}
        </div>
      )) : chosen.size > 0 && (
        <div className="zone-chips">
          {[...zones.map((id) => [id, "P"]), ...zones_alt.map((id) => [id, "A"])].map(([id, lv]) => (
            <span key={id} className={"zone-chip " + lv}>
              <button type="button" className="lv" onClick={() => toggle(id)} title={lv === "P" ? "Prioritaire : toucher pour passer en secondaire" : "Secondaire : toucher pour passer en prioritaire"}>{lv === "P" ? "P" : "S"}</button>
              {labelOf(id)}
              <button type="button" className="x" onClick={() => remove(id)} aria-label={`Retirer ${labelOf(id)}`}>✕</button>
            </span>
          ))}
        </div>
      )}
      {!simple && <p className="field-hint">P : prioritaire, S : secondaire (touchez la lettre pour changer). Un bien en secteur secondaire reste proposé, avec un score un peu plus bas.</p>}
    </div>
  );
}

// Carte de choix des secteurs : prioritaires en rose, secondaires en beige, un clic ajoute ou retire
function SectorMap({ all, zones, zonesAlt, level, setLevel, onClick }) {
  const P = new Set(zones), A = new Set(zonesAlt);
  const key = [...P].join("|") + "/" + [...A].join("|");
  const fc = (list) => ({ type: "FeatureCollection", features: list.map((z) => ({ ...z.feature, properties: { ...z.feature.properties, __zone: z.id, __label: z.label } })) });
  const base = useMemo(() => fc(all.filter((z) => z.levels?.includes(level) && !P.has(z.id) && !A.has(z.id))), [all, level, key]); // eslint-disable-line
  const selP = useMemo(() => fc(all.filter((z) => P.has(z.id))), [all, key]); // eslint-disable-line
  const selA = useMemo(() => fc(all.filter((z) => A.has(z.id))), [all, key]); // eslint-disable-line
  const labels = useMemo(() => [
    ...base.features.map((f) => ({ label: f.properties.__label, feature: f })),
    ...selP.features.map((f) => ({ label: f.properties.__label, feature: f, selected: true })),
    ...selA.features.map((f) => ({ label: f.properties.__label, feature: f, selected: true, cls: "alt" })),
  ], [base, selP, selA]);
  const bind = (hover) => (feat, layer) => {
    if (hover) layer.bindTooltip(String(feat.properties.__label), { sticky: true, className: "quartier-tip" });
    layer.on("click", () => onClick(feat.properties.__zone));
    if (hover) {
      layer.on("mouseover", () => layer.setStyle({ fillOpacity: 0.18, weight: 2 }));
      layer.on("mouseout", () => layer.setStyle(baseStyle));
    }
  };
  const baseStyle = { color: "#1c6fd0", weight: 1, fillColor: "#1c6fd0", fillOpacity: 0.05, opacity: 0.45 };
  return (
    <div className="zp-map">
      <MapContainer center={MAP_CENTER} zoom={12} maxZoom={18} scrollWheelZoom style={{ height: "100%", width: "100%", background: "#f2f2ef" }}>
        <TileLayer attribution={TILE_ATTR} url={LIGHT_TILES} maxZoom={18} />
        <Resize />
        {base.features.length > 0 && <GeoJSON key={"b" + level + key + base.features.length} data={base} style={baseStyle} onEachFeature={bind(true)} />}
        {selA.features.length > 0 && <GeoJSON key={"a" + key} data={selA} style={{ color: "#5F7F9E", weight: 2.5, dashArray: "6 4", fillColor: "#EDF2F6", fillOpacity: 0.55 }} onEachFeature={bind(false)} />}
        {selP.features.length > 0 && <GeoJSON key={"p" + key} data={selP} style={{ color: "#0B2545", weight: 3, fillColor: "#9DB7D0", fillOpacity: 0.5 }} onEachFeature={bind(false)} />}
        <ZoneLabels items={labels} />
      </MapContainer>
      <div className="map-levels" role="group" aria-label="Découpage">
        {LEVELS.filter(([k]) => k !== "aucun").map(([k, l]) => (
          <button type="button" key={k} className={level === k ? "on" : ""} aria-pressed={level === k} onClick={() => setLevel(k)}>{l}</button>
        ))}
      </div>
    </div>
  );
}
