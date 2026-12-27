// Prochaine présentation en réunion (réglée par l'administrateur dans le mode réunion)
export function nextPresentation(settings) {
  const v = settings?.next_presentation_at;
  const d = v ? new Date(v) : null;
  return d && !isNaN(d) ? d : null;
}
// Fin du jour de la présentation : les sélections sont remises à zéro ensuite
export function presentationDayEnd(d) {
  if (!d) return null;
  const e = new Date(d); e.setHours(24, 0, 0, 0);
  return e;
}
export const presentationLabel = (d) =>
  d ? d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }) + " à " + d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : "";
