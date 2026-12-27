const DAY = 864e5;
export const NEW_DAYS = 14;

// État d'un bien pour le membre : « nouveau » (ajouté depuis moins de 14 jours, jamais ouvert), « vu » (déjà ouvert) ou rien.
// seen vaut null tant que la mise à jour v14 de la base n'est pas installée : rien ne s'affiche alors.
export function seenState(p, seen, me) {
  if (!seen || p.created_by === me) return null;
  if (seen[p.id]) return "vu";
  return Date.now() - new Date(p.created_at).getTime() < NEW_DAYS * DAY ? "nouveau" : null;
}
