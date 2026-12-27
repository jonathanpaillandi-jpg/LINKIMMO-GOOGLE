// Même règle que private.norm_phone dans la base : 06…, +33 6… et 0033 6… sont un seul numéro
export function normPhone(t) {
  let d = String(t || "").replace("(0)", "");
  const intl = /^\s*(\+|00)/.test(d);
  d = d.replace(/\D/g, "");
  if (intl) d = d.replace(/^00/, "");
  else if (/^0[1-9]/.test(d)) d = "33" + d.slice(1);
  d = d.replace(/^330([1-9])/, "33$1");
  if (d.length < 8 || d.length > 15 || (d.startsWith("33") && d.length !== 11)) return null;
  return d;
}
