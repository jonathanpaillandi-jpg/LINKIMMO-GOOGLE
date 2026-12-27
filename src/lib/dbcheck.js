import { supabase } from "../supabase";

// Ce que chaque mise à jour de la base apporte. À compléter à chaque nouveau texte SQL.
const CHECKS = [
  ["V9", "présentation des recherches en réunion", () => supabase.from("searches").select("in_presentation").limit(1)],
  ["V10", "biens proposés entre confrères", () => supabase.from("property_suggestions").select("id").limit(1)],
  ["V11", "questions sur les recherches", () => supabase.from("search_questions").select("id").limit(1)],
  ["V12", "charges de copropriété et taxe foncière", () => supabase.from("properties").select("charges_copro").limit(1)],
  ["V13", "références, copropriété, extérieurs", () => supabase.from("properties").select("ref, carrez_m2, outdoor").limit(1)],
  ["V14", "biens déjà vus et lien d'envoi", () => supabase.rpc("my_seen_properties")],
  ["V15", "photos des partenaires", () => supabase.from("partners").select("photo_url").limit(1)],
  ["V17", "suivi des recherches et questions anonymes", () => supabase.from("search_follows").select("search_id").limit(1)],
  ["V17", "auteur des questions visible du seul détenteur", () => supabase.rpc("my_received_questions")],
  ["V18", "envoi aux membres et acquéreurs proposés", () => supabase.from("buyer_offers").select("id").limit(1)],
];
// Codes renvoyés quand une colonne, une table ou une fonction n'existe pas. Une panne de réseau n'est pas un manque.
const ABSENT = ["42703", "42P01", "42883", "PGRST200", "PGRST202", "PGRST204", "PGRST205"];

// Liste des mises à jour manquantes : [{ version, what }], ou null si la vérification n'a pas pu se faire
export async function missingUpdates() {
  try {
    const res = await Promise.all(CHECKS.map(([, , run]) => run()));
    if (res.some((r) => r.error && !ABSENT.includes(r.error.code))) return null;
    return CHECKS.filter((_, i) => res[i].error).map(([version, what]) => ({ version, what }));
  } catch { return null; }
}
