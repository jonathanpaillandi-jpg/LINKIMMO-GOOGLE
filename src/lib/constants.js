export const TYPES = {
  maison: "Maison",
  appartement: "Appartement",
  echoppe: "Échoppe",
  immeuble: "Immeuble",
  terrain: "Terrain",
  local: "Local",
  autre: "Autre",
};

export const STATUSES = {
  disponible: { label: "Disponible", color: "#1E7A46" },
  sous_offre: { label: "Sous offre", color: "#8C3219" },
  compromis: { label: "Sous compromis", color: "#0B2545" },
  vendu: { label: "Vendu", color: "#4A505C" },
  retire: { label: "Retiré", color: "#8A2433" },
};
export const ACTIVE_STATUSES = ["disponible", "sous_offre", "compromis"];

export const MANDATES = {
  exclusif: "Mandat exclusif",
  semi_exclusif: "Mandat semi-exclusif",
  simple: "Mandat simple",
  delegation: "Délégation de mandat",
};

export const ROLES = {
  agent: "Agent immobilier",
  mandataire: "Mandataire",
  chasseur: "Chasseur immobilier",
  autre: "Autre",
};

export const FINANCING = {
  valide: "Financement validé",
  en_cours: "Financement en cours",
  comptant: "Achat comptant",
  inconnu: "Financement non précisé",
};

export const SEARCH_STATUSES = {
  active: { label: "Active", color: "#1E7A46" },
  en_pause: { label: "En pause", color: "#4F5D73" },
  trouvee: { label: "Trouvée", color: "#4A505C" },
};

export const PROFESSIONS = [
  "Notaire",
  "Courtier en prêt",
  "Gestionnaire de patrimoine",
  "Avocat",
  "Diagnostiqueur",
  "Géomètre",
  "Architecte",
  "Architecte d'intérieur / décorateur",
  "Maître d'œuvre",
  "Entreprise de travaux / artisan",
  "Home staging / photographe",
  "Déménageur",
  "Syndic / gestion locative",
  "Autre",
];

export const KITCHENS = ["Indépendante", "Ouverte", "Semi-ouverte", "Américaine", "Kitchenette"];

export const DPE_LEVELS = ["A", "B", "C", "D", "E", "F", "G"];
// Échelle officielle des émissions de gaz à effet de serre : du bleu clair au violet
export const GES_COLORS = {
  A: ["#A4DBF8", "#0B2545"], B: ["#8CB4D3", "#0B2545"], C: ["#7792B1", "#0B2545"], D: ["#606F8F", "#fff"], E: ["#4D5271", "#fff"], F: ["#393551", "#fff"], G: ["#281B35", "#fff"],
};
export const DPE_COLORS = {
  A: ["#009C6D", "#0B2545"],
  B: ["#52B153", "#0B2545"],
  C: ["#78BD76", "#0B2545"],
  D: ["#F4E70F", "#0B2545"],
  E: ["#F0B50F", "#0B2545"],
  F: ["#EB8235", "#0B2545"],
  G: ["#D7221F", "#fff"],
  NC: ["#EDF2F6", "#0B2545"],
};

export const SECTEURS = [
  "Caudéran",
  "Saint-Seurin / Fondaudège",
  "Saint-Augustin",
  "Saint-Genès",
  "Chartrons",
  "Jardin Public",
  "Bordeaux Centre",
  "Saint-Michel / Victoire",
  "Nansouty / Saint-Jean",
  "Bastide",
  "Bacalan / Bassins à flot",
  "Le Bouscat",
  "Bruges",
  "Mérignac",
  "Talence",
  "Pessac",
  "Eysines",
  "Bègles",
  "Rive droite",
  "Bassin d'Arcachon",
  "Autre",
];

// Communes proposées pour le choix de la zone IRIS (codes INSEE)
export const COMMUNES = [
  { code: "33063", name: "Bordeaux" },
  { code: "33069", name: "Le Bouscat" },
  { code: "33075", name: "Bruges" },
  { code: "33281", name: "Mérignac" },
  { code: "33522", name: "Talence" },
  { code: "33318", name: "Pessac" },
  { code: "33162", name: "Eysines" },
  { code: "33039", name: "Bègles" },
  { code: "33119", name: "Cenon" },
  { code: "33167", name: "Floirac" },
  { code: "33249", name: "Lormont" },
  { code: "33192", name: "Gradignan" },
  { code: "33550", name: "Villenave-d'Ornon" },
  { code: "33056", name: "Blanquefort" },
  { code: "33449", name: "Saint-Médard-en-Jalles" },
  { code: "33009", name: "Arcachon" },
  { code: "33236", name: "Lège-Cap-Ferret" },
  { code: "33529", name: "La Teste-de-Buch" },
];

export const USER_COLORS = ["#23407A", "#7A2E3B", "#3E6B4F", "#8A5A12", "#4B3F8A", "#0F6E78", "#C2551F", "#15171C"];

export const MAP_CENTER = [44.852, -0.6];
export const MAP_ZOOM = 13;
// Fonds de carte (comme Prospection Terrain) : CARTO sombre ou clair si la clé VITE_CARTO_BASEMAP_KEY est fournie,
// sinon OpenStreetMap (assombri par filtre en mode sombre).
export const CARTO_KEY = import.meta.env.VITE_CARTO_BASEMAP_KEY || "";
const k = encodeURIComponent(CARTO_KEY);
export const DARK_TILES = CARTO_KEY ? `https://basemaps.cartocdn.com/rastertiles/dark_all/{z}/{x}/{y}{r}.png?key=${k}` : "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
export const LIGHT_TILES = CARTO_KEY ? `https://basemaps.cartocdn.com/rastertiles/light_all/{z}/{x}/{y}{r}.png?key=${k}` : "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
export const TILE_ATTR = CARTO_KEY
  ? '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
  : '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

// ---------- Fiche bien détaillée (v6) ----------
export const CONDITIONS = {
  neuf: "Neuf", renove: "Rénové", bon_etat: "Bon état", petits_travaux: "Petits travaux", gros_travaux: "Gros travaux",
};
export const OCCUPANCIES = { libre: "Libre", occupe_proprietaire: "Occupé par le propriétaire", loue: "Loué" };
export const QUALITIES = {
  calme: "Calme", lumineux: "Lumineux", sans_vis_a_vis: "Sans vis-à-vis", charme_ancien: "Charme de l'ancien", vue: "Belle vue",
};
export const DPE_EXTRA = { VIERGE: "Vierge", EN_COURS: "En cours" };
export const FICHE_MAX_MB = 10;

// ---------- Recherche détaillée (lot 5) ----------
// Critères à pondérer : I impératif, S souhaité, F flexible
export const WISH_LEVELS = { I: "Impératif", S: "Souhaité", F: "Flexible" };
export const WISHES = [
  { k: "jardin", label: "Jardin", unit: "m²" },
  { k: "terrasse", label: "Terrasse / balcon" },
  { k: "piscine", label: "Piscine" },
  { k: "garage", label: "Garage", unit: "pl." },
  { k: "stationnement", label: "Stationnement", unit: "pl." },
  { k: "bureau", label: "Bureau" },
  { k: "plain_pied", label: "Plain-pied" },
  { k: "ascenseur", label: "Ascenseur" },
  { k: "calme", label: "Calme" },
  { k: "lumineux", label: "Luminosité" },
  { k: "sans_vis_a_vis", label: "Absence de vis-à-vis" },
  { k: "charme_ancien", label: "Charme de l'ancien" },
  { k: "energie", label: "Performance énergétique (DPE A à C)" },
];
export const PROJECTS = { principale: "Résidence principale", secondaire: "Résidence secondaire", investissement: "Investissement" };
export const FUNDING_MODES = { comptant: "Comptant", credit: "Crédit", vente_prealable: "Vente préalable" };
export const FUNDING_STATES = { a_etudier: "À étudier", simulation: "Simulation", accord: "Accord de principe", fonds: "Fonds disponibles" };
