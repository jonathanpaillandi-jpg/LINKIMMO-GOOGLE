// Zones IRIS (INSEE) via le jeu de données public « georef-france-iris » (Opendatasoft).
const BASE = "https://public.opendatasoft.com/api/explore/v2.1/catalog/datasets/georef-france-iris";
const first = (v) => (Array.isArray(v) ? v[0] : v);

// Appel direct, puis relais Netlify (/api/iris) si le navigateur bloque l'appel direct.
async function odsFetch(path, query) {
  try {
    const r = await fetch(`${BASE}/${path}?${query}`);
    if (r.ok) return r.json();
  } catch { /* on tente le relais */ }
  const r = await fetch(`/api/iris?path=${encodeURIComponent(path)}&${query}`);
  if (!r.ok) throw new Error("IRIS indisponibles");
  return r.json();
}

const listCache = new Map();
const shapeCache = new Map();

// Liste des IRIS d'une commune, triée par nom
export async function irisForCommune(code) {
  if (listCache.has(code)) return listCache.get(code);
  const data = await odsFetch("records", `where=${encodeURIComponent(`com_code="${code}"`)}&select=iris_code,iris_name,geo_point_2d&limit=100&order_by=iris_name`);
  const list = (data.results || []).map((x) => ({
    code: first(x.iris_code),
    name: first(x.iris_name),
    lat: x.geo_point_2d?.lat,
    lng: x.geo_point_2d?.lon,
  }));
  listCache.set(code, list);
  return list;
}

// IRIS contenant un point
export async function irisAt(lat, lng) {
  const where = `intersects(geo_shape, geom'POINT(${lng} ${lat})')`;
  try {
    const x = (await odsFetch("records", `where=${encodeURIComponent(where)}&select=iris_code,iris_name,com_code,com_name,geo_point_2d&limit=1`)).results?.[0];
    if (!x) return null;
    return {
      code: first(x.iris_code),
      name: first(x.iris_name),
      communeCode: first(x.com_code),
      communeName: first(x.com_name),
      lat: x.geo_point_2d?.lat,
      lng: x.geo_point_2d?.lon,
    };
  } catch {
    return null;
  }
}

// Contours de plusieurs IRIS (GeoJSON), avec cache
export async function irisShapes(codes) {
  const missing = [...new Set(codes)].filter((c) => c && !shapeCache.has(c));
  for (let i = 0; i < missing.length; i += 40) {
    const chunk = missing.slice(i, i + 40);
    const where = `iris_code in (${chunk.map((c) => `"${c}"`).join(",")})`;
    try {
      const data = await odsFetch("exports/geojson", `where=${encodeURIComponent(where)}&select=iris_code,iris_name`);
      for (const f of data.features || []) shapeCache.set(first(f.properties?.iris_code), f);
    } catch {
      /* contours facultatifs */
    }
  }
  return codes.map((c) => shapeCache.get(c)).filter(Boolean);
}
