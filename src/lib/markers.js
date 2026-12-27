import L from "leaflet";
import { initials, shortEuros } from "./format";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Pastille identique à Prospection Terrain : photo (ou initiales) dans un rond cerclé de la couleur du membre.
// La photo est posée en fond (background-image) pour toujours remplir le rond, centrée.
export function propertyIcon(profile, { active = false, faded = false } = {}) {
  const color = profile?.color || "#FFFFFF";
  const url = profile?.avatar_url;
  const base =
    `width:44px;height:44px;border-radius:50%;box-sizing:border-box;` +
    `border:2.5px solid ${esc(color)};background-color:#1a1f2b;` +
    `box-shadow:0 4px 14px rgba(0,0,0,.6);` +
    `display:flex;align-items:center;justify-content:center;overflow:hidden;` +
    (faded ? "opacity:.6;" : "");
  const photo = url
    ? `background-image:url('${esc(url)}');background-size:cover;background-position:center;background-repeat:no-repeat;`
    : "";
  const label = url
    ? ""
    : `<span style="font-weight:700;font-size:15px;color:#fff;font-family:Inter Variable,system-ui,sans-serif;line-height:1;">${esc(initials(profile?.display_name))}</span>`;
  return L.divIcon({
    className: "",
    html: `<div class="pin-avatar${active ? " active" : ""}" style="${base}${photo}--ring:${esc(color)};">${label}</div>`,
    iconSize: [44, 44],
    iconAnchor: [22, 42],
    popupAnchor: [0, -40],
    tooltipAnchor: [0, -44],
  });
}

// Étiquette de prix, comme sur les portails. Grisée quand le bien n'est plus libre.
export function priceIcon(p, { active = false } = {}) {
  return L.divIcon({
    className: "", iconSize: [0, 0],
    html: `<span class="pin-price${active ? " active" : ""}${p.status !== "disponible" ? " faded" : ""}">${esc(shortEuros(p.current_price) || "Prix ?")}</span>`,
  });
}

export function clusterIcon(cluster) {
  const count = cluster.getChildCount();
  const size = count < 10 ? 40 : count < 50 ? 48 : 56;
  const style =
    `width:${size}px;height:${size}px;border-radius:50%;box-sizing:border-box;` +
    `display:flex;align-items:center;justify-content:center;` +
    `background:#0B2545;color:#fff;` +
    `font-weight:800;font-size:15px;font-family:Inter Variable,system-ui,sans-serif;` +
    `border:2px solid rgba(255,255,255,.85);box-shadow:0 4px 16px rgba(0,0,0,.6);`;
  return L.divIcon({ html: `<div style="${style}">${count}</div>`, className: "", iconSize: [size, size] });
}
