// Données entièrement fictives. Personnes, téléphones, biens et photos sont inventés.
export const now = Date.now(), H = 36e5, D = 864e5, iso = (d) => new Date(now - d).toISOString();
export const U = "u1";
const prof = (id, display_name, agency, color, role, x = {}) => ({ id, display_name, agency, color, role, phone: "0639980012", contact_email: id + "@exemple.fr", sectors: [], socials: {}, is_admin: false, journal_seen_at: iso(2 * D), notifications_seen_at: iso(2 * D), created_at: iso(60 * D), ...x });
const P = (id, by, o) => ({ id, ref: "B-00" + by.slice(1) + "-000" + id.slice(1), allow_anonymized: true, created_by: by, shared: true, share_networks: true, status: "disponible", property_type: "maison", photos: [], qualities: [], created_at: iso(3 * D), updated_at: iso(D), managed_since: iso(20 * D).slice(0, 10), city: "Bordeaux", mandate_type: "exclusif", commission_ttc: 19400, commission_charge: "vendeur", commission_split_holder: 50, split_holder: 50, holder_pct: 50, buyers_updated_at: iso(2 * D), ...o });
const S = (id, by, o) => ({ id, ref: "R-00" + by.slice(1) + "-000" + id.slice(1), created_by: by, status: "active", property_types: ["maison"], secteurs: ["Caudéran"], zones: [], zones_alt: [], wishes: {}, conditions: [], financing: "valide", budget_min: 450000, budget_max: 500000, budget_tolerance_pct: 5, client_label: "Recherche", created_at: iso(4 * D), updated_at: iso(D), handled_count: 2, search_comments: [{ count: 1 }], ...o });
export const T = {
  profiles: [prof(U, "Camille Martin", "Agence des Quais", "#23407A", "mandataire", { is_admin: true }), prof("u2", "Claire Dumas", "Agence Dumas", "#7A2E3B", "agent", { website: "www.agence-dumas.exemple", instagram: "@agencedumas", facebook: "agencedumas", linkedin: "linkedin.com/in/claire-dumas-exemple", bio: "Quinze ans de transaction aux Chartrons et à Bacalan." }), prof("u3", "Paul Renaud", "Renaud Immobilier", "#3E6B4F", "chasseur"), prof("u4", "Anne Lafitte", "Lafitte et associés", "#8A5A12", "agent")],
  properties: [
    P("p1", "u2", { photos: ["/demo/bien-d.jpg", "/demo/bien-e.jpg", "/demo/bien-a.jpg"], property_type: "appartement", secteur: "Chartrons", iris_name: "Chartrons 3", initial_price: 499000, current_price: 485000, surface_m2: 92, rooms: 4, bedrooms: 3, bathrooms: 1, toilets: 2, living_room_m2: 34, floor_area_m2: 104, outdoor: [{ type: "terrasse", m2: 18 }, { type: "balcon", m2: 7 }, { type: "balcon", m2: 4 }, { type: "jardin", m2: 40 }], parkings: [{ type: "interieur", n: 1 }, { type: "exterieur", n: 2 }, { type: "garage_louer", n: 1 }], dpe: "C", ges: "C", floor_level: 2, has_elevator: true, has_terrace: true, parking_spaces: 1, charges_copro: 1860, copro_procedure: false, works_voted: "Ravalement", works_amount: 4200, works_payer: "vendeur", works_fund: 1150, carrez_m2: 91.4, floors_total: 4, heating: "individuel", syndic: "professionnel", copro_lots: 18, taxe_fonciere: 1740, kitchen: "Ouverte", condition: "bon", description: "Appartement lumineux au deuxième étage d'un immeuble en pierre, à deux pas des quais.", lat: 44.853, lng: -0.57, link_url: "https://exemple.fr/annonce" }),
    P("p2", U, { photos: ["/demo/bien-b.jpg", "/demo/bien-d.jpg"], property_type: "echoppe", secteur: "Saint-Augustin", current_price: 498000, surface_m2: 105, rooms: 4, bedrooms: 3, land_m2: 210, dpe: "D", ges: "B", has_garden: true, lat: 44.832, lng: -0.607, in_presentation: true }),
    P("p3", U, { title: "Maison d'architecte avec piscine", photos: ["/demo/bien-c.jpg"], secteur: "Caudéran", current_price: 790000, surface_m2: 160, rooms: 6, bedrooms: 4, land_m2: 480, dpe: "E", has_pool: true, off_market: true, updated_at: iso(40 * D), created_at: iso(50 * D), lat: 44.85, lng: -0.62 }),
    P("p4", "u3", { photos: ["/demo/bien-g.jpg"], secteur: "Caudéran", current_price: 480000, surface_m2: 118, rooms: 5, bedrooms: 3, land_m2: 300, dpe: "F", status: "sous_offre", lat: 44.848, lng: -0.615 }),
    P("p5", "u4", { photos: ["/demo/bien-f.svg"], property_type: "terrain", secteur: "Le Bouscat", city: "Le Bouscat", current_price: 320000, land_m2: 520, shared: true, lat: 44.865, lng: -0.6 }),
    P("p6", "u4", { photos: ["/demo/bien-a.jpg", "/demo/bien-d.jpg"], property_type: "appartement", secteur: "Chartrons", current_price: 462000, surface_m2: 88, rooms: 4, bedrooms: 3, dpe: "B", has_terrace: true, garage_spaces: 1, qualities: ["calme"], created_at: iso(1 * D), lat: 44.858, lng: -0.565 }),
    P("p7", "u3", { photos: ["/demo/bien-e.jpg", "/demo/bien-d.jpg", "/demo/bien-b.jpg"], secteur: "Caudéran", current_price: 512000, surface_m2: 121, rooms: 5, bedrooms: 4, land_m2: 180, dpe: "C", has_garden: true, created_at: iso(2 * D), lat: 44.852, lng: -0.604 }),
  ],
  likes: [{ property_id: "p1", user_id: "u3" }, { property_id: "p1", user_id: U }], follows: [{ property_id: "p1" }],
  search_follows: [{ search_id: "s2" }],
  searches: [
    S("s1", U, { buyer_id: "b1", property_types: ["appartement", "maison"], secteurs: ["Chartrons", "Caudéran"], bedrooms_min: 3, urgent: true, client_label: "Maison ou appartement, 3 chambres", wishes: { terrasse: { level: "S" }, calme: { level: "S" }, garage: { level: "F" } } }),
    S("s4", U, { buyer_id: "b2", property_types: ["appartement"], secteurs: ["Chartrons"], bedrooms_min: 2, client_label: "Appartement 2 ch. aux Chartrons", wishes: {} }),
    S("s2", "u3", { property_types: ["echoppe"], secteurs: ["Saint-Augustin"], client_label: "Échoppe avec jardin", wishes: { jardin: { level: "I" }, calme: { level: "S" } } }),
    S("s3", "u4", { property_types: ["maison", "echoppe"], secteurs: ["Caudéran", "Saint-Augustin"], budget_min: 480000, budget_max: 850000, client_label: "Maison familiale", financing: "en_cours", wishes: { piscine: { level: "S" }, garage: { level: "S" }, calme: { level: "S" } } }),
  ],
  events: [
    { id: 1, type: "bien_ajoute", actor_id: "u2", property_id: "p1", data: { label: "Appartement aux Chartrons", price: 485000 }, created_at: iso(5 * H) },
    { id: 2, type: "prix", actor_id: "u2", property_id: "p1", data: { label: "Appartement aux Chartrons", old: 499000, new: 485000 }, created_at: iso(9 * H) },
    { id: 3, type: "statut", actor_id: "u3", property_id: "p4", data: { label: "Maison avec jardin", old: "disponible", new: "sous_offre" }, created_at: iso(30 * H) },
    { id: 5, type: "envoi", actor_id: "u4", audience: "u1", property_id: "p7", data: { kind: "bien", label: "Maison d'architecte avec piscine", message: "Pour ta cliente ?" }, created_at: iso(1 * H) },
    { id: 6, type: "acquereur_propose", actor_id: "u3", audience: "u1", property_id: "p2", data: { ref: "A-003-0004", label: "Échoppe à Saint-Augustin" }, created_at: iso(2 * H) },
    { id: 4, type: "bien_retire", actor_id: "u4", property_id: null, data: { label: "Loft Bacalan" }, created_at: iso(60 * H) },
  ],
  app_settings: [{ key: "feature_anonymized_share", value: "on" }, { key: "feature_meeting", value: "on" }, { key: "feature_personal_invites", value: "off" }, { key: "feature_groups", value: "off" }, { key: "next_presentation_at", value: new Date(now + 3 * D).toISOString() }],
  property_questions: [
    { id: "q2", property_id: "p1", question: "Le balcon donne-t-il sur la rue ou sur la cour ?", answer: "Sur la cour, plein sud. Il fait 7 m².", created_at: iso(26 * H), answered_at: iso(22 * H) },
    { id: "q3", property_id: "p1", question: "Le ravalement est-il voté ?", answer: "Oui, et payé par le vendeur.", created_at: iso(50 * H), answered_at: iso(48 * H) },
    { id: "q4", property_id: "p1", question: "Des visites sont-elles possibles le samedi ?", answer: null, created_at: iso(2 * H) },{ id: "q1", property_id: "p2", question: "Le jardin est-il exposé au sud ?", answer: null, created_at: iso(3 * H) }],
  networks: [{ id: "n1", name: "Link'Immo", created_at: iso(90 * D) }],
  network_members: ["u1", "u2", "u3", "u4"].map((u) => ({ network_id: "n1", user_id: u, role: u === "u4" ? "founder" : "member" })),
  connections: [], contact_groups: [], contact_group_members: [],
  buyers: [{ id: "b3", ref: "A-001-0003", last_name: "Roux", first_name: "Emma", phone: "0639980078", created_by: U, created_at: iso(1 * D) }, { id: "b1", ref: "A-001-0001", last_name: "Garnier", first_name: "Julie", phone: "0639980034", created_by: U, created_at: iso(10 * D) }, { id: "b2", ref: "A-001-0002", last_name: "Petit", first_name: "Hugo", phone: "0639980056", created_by: U, created_at: iso(5 * D) }],
  search_property_actions: [{ id: "a1", search_id: "s1", property_id: "p4", property_label: "Maison avec jardin", action: "propose", created_at: iso(2 * D) }],
  property_suggestions: [{ id: "g1", search_id: "s1", property_id: "p1", suggested_by: "u2", status: "nouveau", message: "Visite possible samedi", created_at: iso(6 * H) }],
  partners: [
    { id: "pa1", name: "Maître Leroy", profession: "Notaire", company: "Étude Leroy et associés", city: "Bordeaux", phone: "0536490056", email: "etude@exemple.fr", website: "etude-leroy.exemple", secteurs: ["Chartrons", "Caudéran", "Le Bouscat", "Bruges"], description: "Successions, démembrements et ventes en copropriété.", created_by: "u2", created_at: iso(9 * D) },
    { id: "pa2", name: "Sofia Benali", profession: "Courtier en prêt", company: "Capital Aquitaine", city: "Bordeaux", phone: "0639980091", secteurs: ["Saint-Augustin", "Caudéran"], created_by: "u3", created_at: iso(20 * D) },
    { id: "pa3", name: "Diag Gironde", profession: "Diagnostiqueur", city: "Mérignac", phone: "0536490078", secteurs: [], description: "Intervention sous 72 h, rapports clairs.", created_by: "u1", created_at: iso(30 * D) },
    { id: "pa4", name: "Studio Lumen", profession: "Home staging / photographe", city: "Bordeaux", phone: "0639980044", secteurs: ["Chartrons"], description: "Photos et visites virtuelles sous 48 h.", created_by: "u2", created_at: iso(12 * D) },
  ],
  partner_recommendations: [{ id: "r1", partner_id: "pa1", user_id: "u2", comment: "Très réactive sur les promesses en urgence et les dossiers de copropriété complexes.", created_at: iso(8 * D) }, { id: "r2", partner_id: "pa1", user_id: "u3", comment: null, created_at: iso(6 * D) }, { id: "r3", partner_id: "pa2", user_id: "u3", comment: "Attestations de financement sérieuses en 48 h avant chaque visite.", created_at: iso(4 * D) }],
  buyer_offers: [
    { id: "o1", property_id: "p2", search_id: "s2", offered_by: "u3", buyer_ref: "A-003-0004", message: "Financement validé, disponible samedi.", status: "nouveau", created_at: iso(2 * H) },
    { id: "o2", property_id: "p2", search_id: null, offered_by: "u4", buyer_ref: "A-004-0002", message: null, status: "pas_interesse", created_at: iso(4 * D), answered_at: iso(3 * D) },
    { id: "o3", property_id: "p4", search_id: "s4", offered_by: "u1", buyer_ref: "A-001-0002", message: null, status: "interesse", created_at: iso(1 * D) }],
  question_authors: { q4: "u1", q1: "u3" }, search_questions: [], search_notes: [], property_shares: [], buyer_checks: [], buyer_mentions: [{ id: "m1", property_id: "p2", full_name: "Durand Marc", kind: "visite", created_at: iso(5 * D) }], buyer_list_requests: [], search_comments: [], search_private_notes: [], property_tracking: [{ property_id: "p2", visits: 6, offers_count: 1, share_visits: true }], invitations: [],
};
