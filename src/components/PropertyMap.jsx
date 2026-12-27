import { useEffect, useMemo, useState } from "react";
import { MapContainer, TileLayer, Marker, GeoJSON, useMap, useMapEvents, ZoomControl } from "react-leaflet";
import MarkerClusterGroup from "react-leaflet-cluster";
import { CARTO_KEY, DARK_TILES, LIGHT_TILES, MAP_CENTER, MAP_ZOOM, TILE_ATTR } from "../lib/constants";
import { propertyIcon, priceIcon, clusterIcon } from "../lib/markers";
import { irisShapes } from "../lib/iris";
import L from "leaflet";
import { loadContours, pointInFeature } from "../lib/contours";
import { euros, propertyTitle } from "../lib/format";
import { useApp } from "../context";
import { Avatar, Icon, Photo, placeLabel } from "./ui";
import { MiniFacts } from "./KeyFacts";
import { STATUSES } from "../lib/constants";

const pref = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v === "1"; } catch { return d; } };
const savePref = (k, v) => { try { localStorage.setItem(k, v ? "1" : "0"); } catch { /* */ } };

function FitBounds({ points, focusKey }) {
  const map = useMap();
  const key = focusKey || points.map((p) => p.join(",")).join("|");
  useEffect(() => {
    if (!points.length) return;
    if (points.length === 1) map.setView(points[0], 15);
    else map.fitBounds(points, { padding: [50, 50], maxZoom: 15 });
  }, [key]); // eslint-disable-line
  return null;
}

function FitZones({ zones }) {
  const map = useMap();
  const key = zones.map((z) => z.id).join("|");
  useEffect(() => {
    if (!zones.length) return;
    const coords = [];
    const walk = (c) => (typeof c[0] === "number" ? coords.push([c[1], c[0]]) : c.forEach(walk));
    zones.forEach((z) => z.feature?.geometry && walk(z.feature.geometry.coordinates));
    if (coords.length) map.fitBounds(coords, { padding: [30, 30], maxZoom: 15 });
  }, [key]); // eslint-disable-line
  return null;
}

export function Resize() {
  const map = useMap();
  useEffect(() => {
    const t = setTimeout(() => map.invalidateSize(), 150);
    return () => clearTimeout(t);
  });
  return null;
}

export const LEVELS = [["communes", "Communes"], ["quartiers", "Quartiers"], ["vie", "Secteurs"], ["aucun", "Masquer"]];

// Point où écrire le nom d'une zone : centre de son plus grand contour (ou un sommet moyen s'il tombe dehors)
function labelPoint(feature) {
  const g = feature?.geometry;
  if (!g) return null;
  const polys = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
  let best = null, bestArea = -1;
  for (const poly of polys) {
    const ring = poly[0] || [];
    let a = 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1]);
    if (Math.abs(a) > bestArea) { bestArea = Math.abs(a); best = ring; }
  }
  if (!best?.length) return null;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, sx = 0, sy = 0;
  best.forEach(([x, y]) => { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); sx += x; sy += y; });
  const c = [(minY + maxY) / 2, (minX + maxX) / 2];
  if (pointInFeature(c[0], c[1], feature)) return { at: c, area: bestArea };
  const m = [sy / best.length, sx / best.length];
  return { at: pointInFeature(m[0], m[1], feature) ? m : c, area: bestArea };
}

// Noms des zones : taille selon le zoom, et un nom qui chevaucherait un autre (ou déborderait de sa zone) est masqué.
// Les zones sélectionnées passent en premier, puis les plus grandes.
export function ZoneLabels({ items }) {
  const map = useMap();
  useEffect(() => {
    const layer = L.layerGroup().addTo(map);
    const marks = items.map((it) => {
      const lp = labelPoint(it.feature);
      if (!lp) return null;
      const m = L.marker(lp.at, { interactive: false, zIndexOffset: -2000, keyboard: false,
        icon: L.divIcon({ className: "zone-name" + (it.selected ? " sel" : "") + (it.cls ? " " + it.cls : ""), html: `<span>${it.label.replace(/[<>&]/g, "")}</span>`, iconSize: null }) });
      m.addTo(layer);
      return { m, it, area: lp.area, at: lp.at, gb: L.geoJSON(it.feature).getBounds() };
    }).filter(Boolean).sort((a, b) => Number(b.it.selected) - Number(a.it.selected) || b.area - a.area);
    const layout = () => {
      const z = map.getZoom();
      const size = Math.max(10, Math.min(14, 10 + (z - 12) * 1.2));
      const placed = [];
      for (const x of marks) {
        const el = x.m.getElement();
        if (!el) continue;
        el.style.fontSize = size + "px";
        const w = x.it.label.length * size * 0.58 + 14, h = size + 8;
        const b = map.latLngToContainerPoint(x.at);
        const box = [b.x - w / 2, b.y - h / 2, b.x + w / 2, b.y + h / 2];
        // largeur de la zone à l'écran : un nom bien plus large que sa zone est masqué (sauf zone choisie)
        const zw = map.latLngToContainerPoint(x.gb.getNorthEast()).x - map.latLngToContainerPoint(x.gb.getSouthWest()).x;
        const fits = x.it.selected || zw > w * 0.8;
        const free = !placed.some((o) => !(box[2] < o[0] || box[0] > o[2] || box[3] < o[1] || box[1] > o[3]));
        const show = fits && free;
        el.style.display = show ? "" : "none";
        if (show) placed.push(box);
      }
    };
    map.on("zoomend moveend resize", layout);
    setTimeout(layout, 0);
    return () => { map.off("zoomend moveend resize", layout); layer.remove(); };
  }, [map, items]);
  return null;
}

// Mentions obligatoires du fond de carte, sans la publicité de la bibliothèque
function Plain() { const map = useMap(); useEffect(() => { map.attributionControl?.setPrefix(false); }, [map]); return null; }

// Toucher la carte à côté d'un bien referme la mini-fiche
function CloseOnMap({ onClose }) { useMapEvents({ click: onClose }); return null; }

// Le bien choisi reste visible au-dessus de sa mini-fiche
function Uncover({ p }) {
  const map = useMap();
  useEffect(() => {
    if (!p) return;
    const y = map.latLngToContainerPoint([p.lat, p.lng]).y, room = map.getSize().y - 215;
    if (y > room) map.panBy([0, y - room + 24]);
  }, [p?.id]); // eslint-disable-line
  return null;
}

// Mini-fiche : la première photo et l'essentiel, sans quitter la carte
function MiniCard({ p, onOpen, onClose }) {
  const photo = p.photos?.[0] || p.link_image, st = STATUSES[p.status];
  return (
    <div className="mini">
      <button className="mini-main" onClick={onOpen} aria-label={"Ouvrir la fiche : " + propertyTitle(p)}>
        <span className="mini-img">{photo ? <Photo key={photo} src={photo} width={640} alt="" /> : Icon.home(30)}</span>
        <span className="mini-txt">
          <strong>{euros(p.current_price) || "Prix ?"}</strong>
          <span className="mini-title">{propertyTitle(p)}</span>
          <span className="mini-place">{placeLabel(p)}</span>
          <span className="specs"><MiniFacts p={p} /></span>
          <span className="mc-who"><Avatar profile={p.owner} size={26} /> {p.owner?.display_name}{p.status !== "disponible" && <em>{st?.label}</em>}</span>
        </span>
      </button>
      <button className="mini-x" onClick={onClose} aria-label="Fermer la mini-fiche">{Icon.cross(16)}</button>
    </div>
  );
}

// Carte reprise de Prospection Terrain (fond CARTO clair par défaut, pastilles photo, contours des communes).
// Sélection des secteurs au clic, sur deux niveaux : quartiers de Bordeaux et communes, ou zones IRIS.
// Les zones choisies restent en surbrillance avec leur nom, quel que soit le niveau affiché.
export default function PropertyMap({ properties, focusId, onHover, zones = [], selectedZones = [], level = "quartiers", onLevel, onToggleZone, irisState = "idle" }) {
  const { openProperty } = useApp();
  const [dark, setDark] = useState(() => pref("li-map-dark2", false));
  const [byPrice, setByPrice] = useState(() => pref("li-map-price", true));
  const [menu, setMenu] = useState(false);
  const [picked, setPicked] = useState(null);
  const chosen = properties.find((p) => p.id === picked);
  const [contours, setContours] = useState(null);
  const [shapes, setShapes] = useState([]);

  const located = useMemo(() => properties.filter((p) => p.lat != null && p.lng != null), [properties]);
  const irisCodes = useMemo(
    () => [...new Set(properties.filter((p) => p.location_mode === "zone" && p.iris_code).map((p) => p.iris_code))],
    [properties]
  );

  useEffect(() => {
    let alive = true;
    loadContours().then((c) => alive && setContours(c)).catch(() => {});
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    let alive = true;
    irisShapes(irisCodes).then((s) => alive && setShapes(s));
    return () => { alive = false; };
  }, [irisCodes.join(",")]); // eslint-disable-line

  const selectedIds = useMemo(() => new Set(selectedZones.map((z) => z.id)), [selectedZones]);
  const selKey = [...selectedIds].join("|");
  const clickable = useMemo(() => {
    const want = (z) => !!z.levels?.includes(level);
    const feats = zones.filter((z) => want(z) && !selectedIds.has(z.id)).map((z) => ({ ...z.feature, properties: { ...z.feature.properties, __zone: z.id, __label: z.label } }));
    return { type: "FeatureCollection", features: feats };
  }, [zones, level, selKey]); // eslint-disable-line
  const selectedFC = useMemo(() => ({
    type: "FeatureCollection",
    features: selectedZones.filter((z) => z.feature).map((z) => ({ ...z.feature, properties: { ...z.feature.properties, __zone: z.id, __label: z.label } })),
  }), [selKey]); // eslint-disable-line

  const shapesData = useMemo(() => ({ type: "FeatureCollection", features: shapes }), [shapes]);
  const points = located.map((p) => [p.lat, p.lng]);

  const communeStyle = { color: dark ? "#5B6478" : "#7A8296", weight: 1.5, fill: false, dashArray: "4 4", opacity: 0.75 };
  const zoneStyle = { color: dark ? "#3B9EFF" : "#1c6fd0", weight: 1, fill: true, fillColor: dark ? "#3B9EFF" : "#1c6fd0", fillOpacity: dark ? 0.05 : 0.05, opacity: 0.45 };
  const irisStyle = { color: "#8FA9C2", weight: 1.5, dashArray: "5 4", fillColor: "#D3DFEA", fillOpacity: dark ? 0.12 : 0.2 };
  const selectedStyle = { color: dark ? "#D3DFEA" : "#0B2545", weight: 3, fillColor: "#D3DFEA", fillOpacity: dark ? 0.3 : 0.42, opacity: 1 };

  const labelItems = useMemo(() => [
    ...clickable.features.map((f) => ({ label: f.properties.__label, feature: f, selected: false })),
    ...selectedFC.features.map((f) => ({ label: f.properties.__label, feature: f, selected: true })),
  ].filter((x) => x.label), [clickable, selectedFC]);

  const bindZone = (permanent) => (feat, layer) => {
    const id = feat.properties?.__zone, label = feat.properties?.__label;
    if (label && !permanent) layer.bindTooltip(String(label), { sticky: true, className: "quartier-tip" });
    layer.on("click", () => onToggleZone?.(id));
    layer.on("mouseover", () => !permanent && layer.setStyle({ fillOpacity: 0.18, weight: 2 }));
    layer.on("mouseout", () => !permanent && layer.setStyle(zoneStyle));
  };

  const showBy = (price) => { setByPrice(price); savePref("li-map-price", price); };
  const toggleDark = () => { setDark(!dark); savePref("li-map-dark2", !dark); };

  return (
    <div className={"map-shell" + (dark ? " dark" : "")} style={{ position: "relative", width: "100%", height: "100%" }}>
      <MapContainer center={MAP_CENTER} zoom={MAP_ZOOM} maxZoom={21} scrollWheelZoom zoomControl={false}
        className={"map" + (dark && !CARTO_KEY ? " osm-dark" : "")} style={{ background: dark ? "#0b0e14" : "#f2f2ef" }}>
        <TileLayer key={dark ? "d" : "l"} attribution={TILE_ATTR} url={dark ? DARK_TILES : LIGHT_TILES} maxZoom={21} maxNativeZoom={19} />
        <Resize />
        <ZoomControl position="bottomright" />
        <Plain />
        <Uncover p={chosen} />
        <CloseOnMap onClose={() => { setPicked(null); setMenu(false); }} />
        {selectedZones.length ? <FitZones zones={selectedZones} /> : <FitBounds points={points} />}

        {level !== "aucun" && contours?.communes && (
          <GeoJSON key={"c" + dark} data={contours.communes} style={communeStyle} interactive={false} />
        )}
        {clickable.features.length > 0 && (
          <GeoJSON key={"z" + level + dark + selKey + clickable.features.length} data={clickable} style={zoneStyle} onEachFeature={bindZone(false)} />
        )}
        {shapesData.features.length > 0 && level !== "iris" && (
          <GeoJSON key={"i" + dark + shapesData.features.map((s) => s.properties?.iris_code).join(",")} data={shapesData} style={irisStyle} interactive={false} />
        )}
        {selectedFC.features.length > 0 && (
          <GeoJSON key={"s" + dark + selKey} data={selectedFC} style={selectedStyle} onEachFeature={bindZone(true)} />
        )}

        {labelItems.length > 0 && <ZoneLabels items={labelItems} />}

        <MarkerClusterGroup key={byPrice ? "prix" : "membre"} iconCreateFunction={clusterIcon} maxClusterRadius={byPrice ? 52 : 45} showCoverageOnHover={false}
          disableClusteringAtZoom={19} spiderfyOnMaxZoom zoomToBoundsOnClick>
          {located.map((p) => (
            <Marker
              key={p.id}
              position={[p.lat, p.lng]}
              zIndexOffset={picked === p.id ? 1000 : 0}
              icon={byPrice ? priceIcon(p, { active: focusId === p.id || picked === p.id }) : propertyIcon(p.owner, { active: focusId === p.id || picked === p.id, faded: p.status !== "disponible" })}
              title={`${propertyTitle(p)} · ${euros(p.current_price)}`}
              eventHandlers={{ mouseover: () => onHover?.(p.id), mouseout: () => onHover?.(null), click: () => { setPicked(p.id); setMenu(false); } }}
            >
            </Marker>
          ))}
        </MarkerClusterGroup>
      </MapContainer>

      <div className="map-by" role="group" aria-label="Affichage des biens sur la carte">
        <button className={byPrice ? "on" : ""} aria-pressed={byPrice} onClick={() => showBy(true)}>Prix</button>
        <button className={byPrice ? "" : "on"} aria-pressed={!byPrice} onClick={() => showBy(false)}>Membre</button>
      </div>
      <div className="map-opt">
        <button className="map-btn" onClick={() => setMenu(!menu)} aria-expanded={menu} aria-label="Zones et fond de carte" title="Zones et fond de carte">{Icon.layers(20)}</button>
        {menu && (
          <div className="map-menu">
            <span>Zones à toucher pour filtrer</span>
            {LEVELS.map(([k, l]) => <button key={k} className={level === k ? "on" : ""} aria-pressed={level === k} onClick={() => { onLevel?.(k); setMenu(false); }}>{k === "aucun" ? "Aucune" : l}{level === k && Icon.check(16)}</button>)}
            <span>Fond de carte</span>
            <button onClick={() => { toggleDark(); setMenu(false); }}>{dark ? "Passer en clair" : "Passer en sombre"}</button>
          </div>
        )}
      </div>
      {chosen && <MiniCard key={chosen.id} p={chosen} onOpen={() => openProperty(chosen.id)} onClose={() => setPicked(null)} />}
    </div>
  );
}
