import { supabase } from "../supabase";

// Envoie un blob déjà préparé (sortie du recadreur) vers le stockage.
export async function uploadAvatarBlob(userId, blob) {
  const path = `${userId}.jpg`;
  const { error } = await supabase.storage
    .from("avatars")
    .upload(path, blob, { upsert: true, contentType: "image/jpeg" });
  if (error) throw error;
  const { data } = supabase.storage.from("avatars").getPublicUrl(path);
  return `${data.publicUrl}?t=${Date.now()}`;
}

// Photo d'un partenaire : enregistrée par le membre qui l'a ajouté, ou par l'administrateur
export async function uploadPartnerPhoto(partnerId, blob) {
  return uploadAvatarBlob(`partner-${partnerId}`, blob);
}
