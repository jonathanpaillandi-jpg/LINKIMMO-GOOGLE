// Imite les appels à la base : lire, ajouter, modifier, supprimer et appeler une fonction.
// Tout reste en mémoire : recharger la page remet les données de départ.
import { D, T, U, iso, now } from "./data";

const id = () => "n" + Math.random().toString(36).slice(2, 10);
const stamp = () => new Date().toISOString();
const REF = { properties: "B", searches: "R", buyers: "A" };
const OWNER = { properties: "created_by", searches: "created_by", buyers: "created_by", partners: "created_by", property_shares: "user_id", likes: "user_id", follows: "user_id", search_follows: "user_id", partner_recommendations: "user_id", search_property_actions: "user_id" };

function complete(table, row) {
  const r = { id: id(), created_at: stamp(), updated_at: stamp(), ...row };
  if (OWNER[table] && !r[OWNER[table]]) r[OWNER[table]] = U;
  if (REF[table] && !r.ref) r.ref = `${REF[table]}-001-${String((T[table] || []).length + 1).padStart(4, "0")}`;
  if (table === "properties") r.photos ||= [];
  if (table === "searches") { r.status ||= "active"; r.search_comments ||= [{ count: 0 }]; }
  if (table === "property_questions") T.question_authors[r.id] = U;
  return r;
}

function from(table) {
  T[table] ||= [];
  const tests = [];
  let single = false, write = null, max = Infinity, sort = null;
  const run = () => {
    const ok = (r) => tests.every((t) => t(r));
    let rows;
    if (write?.[0] === "insert") { rows = [].concat(write[1]).map((x) => complete(table, x)); T[table].unshift(...rows); }
    else if (write?.[0] === "upsert") {
      rows = [].concat(write[1]).map((x) => {
        const key = write[2]?.onConflict || (x.id ? "id" : Object.keys(x)[0]);
        const old = T[table].find((r) => r[key] === x[key]);
        if (old) return Object.assign(old, x);
        const r = complete(table, x); T[table].unshift(r); return r;
      });
    } else {
      rows = T[table].filter(ok);
      if (write?.[0] === "update") rows.forEach((r) => Object.assign(r, write[1], { updated_at: stamp() }));
      if (write?.[0] === "delete") T[table] = T[table].filter((r) => !rows.includes(r));
      if (sort) rows = [...rows].sort((a, b) => (a[sort[0]] > b[sort[0]] ? 1 : a[sort[0]] < b[sort[0]] ? -1 : 0) * sort[1]);
    }
    rows = rows.slice(0, max).map((r) => ({ ...r }));
    return { data: single ? rows[0] || null : rows, error: null };
  };
  const b = {
    select: () => b, is: () => b, gte: () => b,
    order: (k, o) => { sort = [k, o?.ascending === false ? -1 : 1]; return b; },
    limit: (n) => { max = n; return b; },
    eq: (k, v) => { tests.push((r) => !(k in r) || r[k] === v); return b; },
    neq: (k, v) => { tests.push((r) => r[k] !== v); return b; },
    in: (k, v) => { tests.push((r) => v.includes(r[k])); return b; },
    single: () => { single = true; return b; }, maybeSingle: () => { single = true; return b; },
    insert: (d) => { write = ["insert", d]; return b; }, upsert: (d, o) => { write = ["upsert", d, o]; return b; },
    update: (d) => { write = ["update", d]; return b; }, delete: () => { write = ["delete"]; return b; },
    then: (ok, ko) => Promise.resolve().then(run).then(ok, ko),
  };
  return b;
}

const set = (table, key, x) => { const r = T[table].find((y) => y.id === key); if (r) Object.assign(r, x); return null; };
const publicPage = () => {
  const { created_by, commission_ttc, ...p } = T.properties.find((x) => x.id === "p1"); // eslint-disable-line no-unused-vars
  return { state: "ouvert", property: { ...p, fees_ttc: commission_ttc, fees_charge: "vendeur", in_copro: true }, faq: T.property_questions.filter((q) => q.property_id === "p1" && q.answer).map((q) => ({ q: q.question, a: q.answer })), contact: T.profiles[0] };
};
const fail = (message) => { throw new Error(message); };

// Les fonctions de la base réelle. Leurs règles (droits, anonymat, limites) s'appliquent sur le serveur.
const RPC = {
  my_access: () => [{ access: true, reason: "reseau" }],
  my_question_ids: () => Object.entries(T.question_authors).filter(([, u]) => u === U).map(([q]) => q),
  my_received_questions: () => Object.entries(T.question_authors).filter(([, u]) => u !== U).map(([q, u]) => ({ id: q, author_id: u })),
  my_seen_properties: () => [{ property_id: "p4", last_at: iso(2 * D) }],
  my_property_views: () => [{ property_id: "p2", viewers: 3 }, { property_id: "p3", viewers: 1 }],
  my_property_sends: () => [{ property_id: "p2", sends: 4, link_opens: 0 }, { property_id: "p3", sends: 0, link_opens: 0 }],
  shared_tracking: () => [{ property_id: "p1", visits: 8, offers_count: 2 }],
  presentation_rollover: () => false,
  answer_question: (a) => set("property_questions", a.p_id, { answer: a.p_answer, answered_at: stamp() }),
  answer_suggestion: (a) => set("property_suggestions", a.p_id, { status: a.p_status, answered_at: stamp() }),
  answer_offer: (a) => set("buyer_offers", a.p_id, { status: a.p_status, answered_at: stamp() }),
  suggest_property: (a) => { T.property_suggestions.unshift({ id: id(), search_id: a.p_search, property_id: a.p_property, suggested_by: U, message: a.p_message, status: "nouveau", created_at: stamp() }); return null; },
  // Un membre sans accès à la fiche ne reçoit rien. Ici, tous les membres y ont accès.
  send_card: (a) => a.p_to,
  check_buyer_phone: (a) => {
    const done = T.buyer_checks.filter((c) => c.property_id === a.p_property).length;
    if (done >= 3) fail("Vous avez atteint les trois vérifications du jour pour ce bien");
    const result = a.p_phone.endsWith("56") ? "deja" : "libre";
    T.buyer_checks.unshift({ id: id(), property_id: a.p_property, checked_by: U, full_name: a.p_label, name_key: "33" + a.p_phone.slice(1), result, created_at: stamp() });
    return [{ result, incomplete: false, checked_at: stamp(), remaining: 2 - done }];
  },
  offer_buyer: (a) => {
    const buyer = T.buyers.find((b) => b.id === a.p_buyer);
    const r = { id: id(), property_id: a.p_property, search_id: a.p_search, offered_by: U, buyer_ref: buyer?.ref, message: a.p_message, status: "nouveau", created_at: stamp() };
    T.buyer_offers.unshift(r); return r.id;
  },
  create_property_link: () => [{ token: "demo", expires_at: new Date(now + 30 * D).toISOString(), opens: 3 }],
  open_property_link: publicPage,
  create_invitation: () => "demo",
};

const session = new URLSearchParams(window.location.search).has("out") ? null : { user: { id: U, email: "camille@exemple.fr" } };
const files = {};
export const supabase = {
  from,
  rpc: (name, args = {}) => Promise.resolve().then(() => ({ data: RPC[name] ? RPC[name](args) : null, error: null })).catch((e) => ({ data: null, error: { message: e.message } })),
  auth: {
    getSession: async () => ({ data: { session } }), getUser: async () => ({ data: { user: session?.user } }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }), signOut: async () => ({ error: null }),
    signInWithPassword: async () => ({ error: { message: "Copie de démonstration : ouvrez l'adresse sans ?out" } }), signUp: async () => ({ data: {}, error: null }),
    resetPasswordForEmail: async () => ({ error: null }), updateUser: async () => ({ error: null }),
  },
  storage: { from: () => ({
    upload: async (path, blob) => { files[path] = URL.createObjectURL(blob); return { error: null }; }, remove: async () => ({ error: null }),
    getPublicUrl: (path) => ({ data: { publicUrl: files[path] || "" } }), createSignedUrl: async (path) => ({ data: { signedUrl: files[path] || "#" }, error: null }),
  }) },
};
