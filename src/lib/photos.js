import { supabase } from "../supabase";

// Redimensionne (1600 px max) et compresse en JPEG avant envoi.
function compress(file, max = 1600) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const ratio = Math.min(1, max / Math.max(img.width, img.height));
      const w = Math.round(img.width * ratio);
      const h = Math.round(img.height * ratio);
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      canvas.getContext("2d").drawImage(img, 0, 0, w, h);
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("compression"))), "image/jpeg", 0.82);
      URL.revokeObjectURL(img.src);
    };
    img.onerror = () => reject(new Error("image illisible"));
    img.src = URL.createObjectURL(file);
  });
}

export async function uploadPropertyPhoto(userId, propertyId, file) {
  const blob = await compress(file);
  const path = `${userId}/${propertyId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const { error } = await supabase.storage.from("photos").upload(path, blob, { contentType: "image/jpeg" });
  if (error) throw error;
  return supabase.storage.from("photos").getPublicUrl(path).data.publicUrl;
}

export async function deletePropertyPhoto(url) {
  const marker = "/object/public/photos/";
  const i = url.indexOf(marker);
  if (i === -1) return;
  await supabase.storage.from("photos").remove([decodeURIComponent(url.slice(i + marker.length))]);
}

// Fiche du bien téléchargeable (PDF ou image, 10 Mo maximum), dans un espace privé
export async function uploadFiche(userId, propertyId, file) {
  const ext = (file.name.split(".").pop() || "pdf").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "pdf";
  const path = `${userId}/${propertyId}/fiche-${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from("fiches").upload(path, file, { contentType: file.type || "application/pdf", upsert: false });
  if (error) throw error;
  return path;
}
export async function deleteFiche(path) {
  if (path) await supabase.storage.from("fiches").remove([path]);
}
export async function ficheUrl(path, name) {
  const { data, error } = await supabase.storage.from("fiches").createSignedUrl(path, 300, { download: name || true });
  if (error) throw error;
  return data.signedUrl;
}

// Un JPEG complet se termine par la marque FF D9 (parfois suivie de quelques octets)
async function wholeJpeg(blob) {
  if (!blob || blob.type !== "image/jpeg") return true;
  const end = new Uint8Array(await blob.slice(-4096).arrayBuffer());
  for (let k = end.length - 2; k >= 0; k--) if (end[k] === 0xff && end[k + 1] === 0xd9) return true;
  return false;
}

// Version allégée d'une photo, à la largeur utile. Fabriquée par l'hébergeur du site, à partir de la photo d'origine.
export function lightPhoto(url, width) {
  if (import.meta.env.PROD && location.protocol === "https:" && /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\/photos\//.test(url)) return `/.netlify/images?url=${encodeURIComponent(url)}&w=${width}&q=72`;
  if (/^https:\/\/images\.unsplash\.com\//.test(url)) return url.replace(/([?&]w=)\d+/, `$1${width}`);
  return url;
}

// Photos d'une annonce en ligne, copiées une à une par notre relais (3 à la fois), dans l'ordre de l'annonce
export async function fetchListingPhotos(urls, onProgress) {
  const out = new Array(urls.length).fill(null);
  let next = 0, done = 0;
  const work = async () => {
    while (next < urls.length) {
      const i = next++;
      for (let turn = 0; turn < 2 && !out[i]; turn++) try {
        const r = await fetch(`/api/photo?url=${encodeURIComponent(urls[i])}`);
        const blob = r.ok ? await r.blob() : null;
        if (!(await wholeJpeg(blob))) continue;      // téléchargement interrompu : un second essai
        if (blob && blob.size > 4000 && blob.type.startsWith("image/")) out[i] = { file: new File([blob], `annonce-${i + 1}`, { type: blob.type }), preview: URL.createObjectURL(blob) };
      } catch { /* photo illisible : on passe à la suivante */ }
      onProgress?.(++done, urls.length);
    }
  };
  await Promise.all([work(), work(), work()]);
  return out.filter(Boolean);
}
