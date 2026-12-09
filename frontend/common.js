// Fonctions partagées par index.html et lot.html.
// Statut d'un lot : créé (neutre), en cours (bleu, avec l'icône de l'étape), livré (vert), litige (rouge).
const STATUS_BADGE = ["neutral", "info", "info", "info", "info", "ok", "bad"];
const STATUS_ICON = ["created", "pickup", "customs", "storage", "transit", "delivered", "dispute"];
// Les quatre profils du canevas de spécifications, avec leur nom exact et ce qu'ils font.
const ROLE_LABELS = { supplier: "Fournisseur", carrier: "Transporteur", manager: "Gestionnaire", recipient: "Destinataire" };
const ROLE_DESC = {
  supplier: "Crée les lots et obtient leur QR Code.",
  carrier: "Enregistre les étapes du transport et les mesures des capteurs.",
  manager: "Valide les accès, suit les lots et les alertes, règle les seuils.",
  recipient: "Valide la réception d'une livraison ou ouvre un litige.",
};

const ROLE_IDS = { supplier: 1, carrier: 2, manager: 3, recipient: 4 }; // enum Role du contrat
const ROLE_KEYS = [null, "supplier", "carrier", "manager", "recipient"];
const STATUS_LABELS = ["Créé", "Pris en charge", "En douane", "En stockage", "En transit", "Livré", "Litige"]; // enum Status

// Messages du Smart Contract (sans accents, sans contexte) → phrase lisible avec la marche à suivre.
const CONTRACT_ERRORS = {
  "Role non autorise": "Votre compte n'a pas le rôle requis pour cette action. Les rôles sont attribués par le Gestionnaire : demandez-le depuis « Mon compte », dans le menu de votre compte en haut à droite.",
  "Lot inconnu": "Ce lot n'existe pas sur ce réseau. Vérifiez le QR Code, ou attendez que cette machine soit synchronisée.",
  "Lot cloture": "Ce lot est déjà clôturé (livré ou en litige) : il ne peut plus être modifié.",
  "Role invalide": "Choisissez un rôle dans la liste.",
  "Nom invalide": "Le nom doit compter entre 1 et 64 caractères.",
  "Seuils invalides": "La température minimale doit être inférieure ou égale à la température maximale.",
  "Destinataire invalide": "Ce destinataire n'a pas (ou plus) le rôle Destinataire. Choisissez-en un autre, ou demandez au Gestionnaire de le valider.",
  "Date limite passee": "L'échéance choisie est déjà passée : indiquez une date future.",
  "Statut interdit": "Un transporteur ne peut enregistrer que : pris en charge, en douane, en stockage ou en transit.",
  "Pas le destinataire": "Seul le destinataire désigné de ce lot peut signer sa réception ou ouvrir un litige.",
};
// Messages techniques du nœud ou du navigateur (en anglais) → phrase en français, avec la suite.
const TECH_ERRORS = [
  [/internal error/i, "Le nœud de cette machine n'a pas pu répondre (erreur interne). Nouvel essai automatique dans quelques secondes ; si cela dure, consultez la page Réseau."],
  [/failed to fetch|networkerror|load failed/i, "L'application ne répond plus sur cette machine. Vérifiez qu'elle tourne toujours, puis rechargez la page."],
  [/timeout|timed out/i, "Le nœud met trop de temps à répondre. Nouvel essai automatique dans quelques secondes."],
  [/ECONNREFUSED|socket hang up|ECONNRESET/i, "Le nœud de cette machine ne répond pas : il redémarre peut-être. Nouvel essai automatique dans quelques secondes."],
];
const humanError = (msg) => CONTRACT_ERRORS[msg] || TECH_ERRORS.find(([re]) => re.test(msg || ""))?.[1] || msg || "Erreur inattendue.";

// Raisons d'anomalie émises par le contrat (sans accents) → libellé affiché.
const ANOMALIES = {
  "Rupture de la chaine du froid": "Rupture de la chaîne du froid",
  "Delai de livraison depasse": "Délai de livraison dépassé",
};
const anomalyLabel = (r) => ANOMALIES[r] || r;

// Les erreurs gardent les étapes déjà franchies (affichées dans les détails techniques).
// api.actionId, s'il est posé au moment de l'appel, accompagne la requête : le serveur garde alors
// le résultat de la transaction, que la page retrouve même rechargée (voir app.js, act).
async function api(path, body) {
  const headers = { "content-type": "application/json" };
  if (api.actionId) headers["x-action-id"] = api.actionId;
  const r = await fetch(`/api${path}`, body === undefined ? {} : { method: "POST", headers, body: JSON.stringify(body) });
  const json = await r.json().catch(() => ({ error: `Réponse illisible du serveur (${r.status}).` }));
  if (!r.ok) throw Object.assign(new Error(humanError(json.error)), { steps: json.steps, raw: json.error });
  return json;
}

const short = (h) => (h ? `${h.slice(0, 6)}…${h.slice(-4)}` : "");
const fmtTime = (ts) => new Date(ts * 1000).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
const fmtClock = (ts) => new Date(ts * 1000).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
const fmtN = (n) => Number(n).toLocaleString("fr-FR");
const fmtTemp = (v) => `${Number(v).toLocaleString("fr-FR", { maximumFractionDigits: 1 })}\u00a0°C`;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;

// Icônes : Carbon Icons d'IBM (licence Apache-2.0, https://github.com/carbon-design-system/carbon,
// paquet @carbon/icons 11.93.0), tracés recopiés tels quels sur leur grille de 32 px.
const ICONS = {
  home: '<path d="M16.6123,2.2138a1.01,1.01,0,0,0-1.2427,0L1,13.4194l1.2427,1.5717L4,13.6209V26a2.0041,2.0041,0,0,0,2,2H26a2.0037,2.0037,0,0,0,2-2V13.63L29.7573,15,31,13.4282ZM18,26H14V18h4Zm2,0V18a2.0023,2.0023,0,0,0-2-2H14a2.002,2.002,0,0,0-2,2v8H6V12.0615l10-7.79,10,7.8005V26Z"/>',
  lots: '<path d="M20,21H12a2,2,0,0,1-2-2V17a2,2,0,0,1,2-2h8a2,2,0,0,1,2,2v2A2,2,0,0,1,20,21Zm-8-4v2h8V17Z"/><path d="M28,4H4A2,2,0,0,0,2,6v4a2,2,0,0,0,2,2V28a2,2,0,0,0,2,2H26a2,2,0,0,0,2-2V12a2,2,0,0,0,2-2V6A2,2,0,0,0,28,4ZM26,28H6V12H26Zm2-18H4V6H28v4Z"/>',
  alerts: '<path d="M16,23a1.5,1.5,0,1,0,1.5,1.5A1.5,1.5,0,0,0,16,23Z"/><path d="M15 12H17V21H15z"/><path d="M29,30H3a1,1,0,0,1-.8872-1.4614l13-25a1,1,0,0,1,1.7744,0l13,25A1,1,0,0,1,29,30ZM4.6507,28H27.3493l.002-.0033L16.002,6.1714h-.004L4.6487,27.9967Z"/>',
  network: '<path d="M30,30H22V22h8Zm-6-2h4V24H24Z"/><path d="M20,27H8A6,6,0,0,1,8,15h2v2H8a4,4,0,0,0,0,8H20Z"/><path d="M20,20H12V12h8Zm-6-2h4V14H14Z"/><path d="M24,17H22V15h2a4,4,0,0,0,0-8H12V5H24a6,6,0,0,1,0,12Z"/><path d="M10,10H2V2h8ZM4,8H8V4H4Z"/>',
  ledger: '<path d="M26,2H8A2,2,0,0,0,6,4V8H4v2H6v5H4v2H6v5H4v2H6v4a2,2,0,0,0,2,2H26a2,2,0,0,0,2-2V4A2,2,0,0,0,26,2Zm0,26H8V24h2V22H8V17h2V15H8V10h2V8H8V4H26Z"/><path d="M14 8H22V10H14z"/><path d="M14 15H22V17H14z"/><path d="M14 22H22V24H14z"/>',
  menu: '<path d="M4 6H28V8H4z"/><path d="M4 24H28V26H4z"/><path d="M4 12H28V14H4z"/><path d="M4 18H28V20H4z"/>',
  close: '<path d="M17.4141 16 24 9.4141 22.5859 8 16 14.5859 9.4143 8 8 9.4141 14.5859 16 8 22.5859 9.4143 24 16 17.4141 22.5859 24 24 22.5859 17.4141 16z"/>',
  user: '<path d="M16,8a5,5,0,1,0,5,5A5,5,0,0,0,16,8Zm0,8a3,3,0,1,1,3-3A3.0034,3.0034,0,0,1,16,16Z"/><path d="M16,2A14,14,0,1,0,30,16,14.0158,14.0158,0,0,0,16,2ZM10,26.3765V25a3.0033,3.0033,0,0,1,3-3h6a3.0033,3.0033,0,0,1,3,3v1.3765a11.8989,11.8989,0,0,1-12,0Zm13.9925-1.4507A5.0016,5.0016,0,0,0,19,20H13a5.0016,5.0016,0,0,0-4.9925,4.9258,12,12,0,1,1,15.985,0Z"/>',
  logout: '<path d="M6,30H18a2.0023,2.0023,0,0,0,2-2V25H18v3H6V4H18V7h2V4a2.0023,2.0023,0,0,0-2-2H6A2.0023,2.0023,0,0,0,4,4V28A2.0023,2.0023,0,0,0,6,30Z"/><path d="M20.586 20.586 24.172 17 10 17 10 15 24.172 15 20.586 11.414 22 10 28 16 22 22 20.586 20.586z"/>',
  switchUser: '<path d="M30,30H28V25a5.0057,5.0057,0,0,0-5-5V18a7.0078,7.0078,0,0,1,7,7Z"/><path d="M22,30H20V25a5.0059,5.0059,0,0,0-5-5H9a5.0059,5.0059,0,0,0-5,5v5H2V25a7.0082,7.0082,0,0,1,7-7h6a7.0082,7.0082,0,0,1,7,7Z"/><path d="M20,2V4a5,5,0,0,1,0,10v2A7,7,0,0,0,20,2Z"/><path d="M12,4A5,5,0,1,1,7,9a5,5,0,0,1,5-5m0-2a7,7,0,1,0,7,7A7,7,0,0,0,12,2Z"/>',
  chevron: '<path d="M16 22 6 12 7.4 10.6 16 19.2 24.6 10.6 26 12z"/>',
  check: '<path d="M13 24 4 15 5.414 13.586 13 21.171 26.586 7.586 28 9 13 24z"/>',
  checkFilled: '<path d="M16,2A14,14,0,1,0,30,16,14,14,0,0,0,16,2ZM14,21.5908l-5-5L10.5906,15,14,18.4092,21.41,11l1.5957,1.5859Z"/>',
  alert: '<path d="M16.002,6.1714h-.004L4.6487,27.9966,4.6506,28H27.3494l.0019-.0034ZM14.875,12h2.25v9h-2.25ZM16,26a1.5,1.5,0,1,1,1.5-1.5A1.5,1.5,0,0,1,16,26Z"/><path d="M29,30H3a1,1,0,0,1-.8872-1.4614l13-25a1,1,0,0,1,1.7744,0l13,25A1,1,0,0,1,29,30ZM4.6507,28H27.3493l.002-.0033L16.002,6.1714h-.004L4.6487,27.9967Z"/>',
  warn: '<path d="M16,2C8.3,2,2,8.3,2,16s6.3,14,14,14s14-6.3,14-14C30,8.3,23.7,2,16,2z M14.9,8h2.2v11h-2.2V8z M16,25 c-0.8,0-1.5-0.7-1.5-1.5S15.2,22,16,22c0.8,0,1.5,0.7,1.5,1.5S16.8,25,16,25z"/>',
  error: '<path d="M16,2A13.914,13.914,0,0,0,2,16,13.914,13.914,0,0,0,16,30,13.914,13.914,0,0,0,30,16,13.914,13.914,0,0,0,16,2Zm5.4449,21L9,10.5557,10.5557,9,23,21.4448Z"/>',
  info: '<path d="M16,2A14,14,0,1,0,30,16,14,14,0,0,0,16,2Zm0,6a1.5,1.5,0,1,1-1.5,1.5A1.5,1.5,0,0,1,16,8Zm4,16.125H12v-2.25h2.875v-5.75H13v-2.25h4.125v8H20Z"/>',
  x: '<path d="M17.4141 16 24 9.4141 22.5859 8 16 14.5859 9.4143 8 8 9.4141 14.5859 16 8 22.5859 9.4143 24 16 17.4141 22.5859 24 24 22.5859 17.4141 16z"/>',
  copy: '<path d="M28,10V28H10V10H28m0-2H10a2,2,0,0,0-2,2V28a2,2,0,0,0,2,2H28a2,2,0,0,0,2-2V10a2,2,0,0,0-2-2Z"/><path d="M4,18H2V4A2,2,0,0,1,4,2H18V4H4Z"/>',
  arrow: '<path d="M18 6 16.57 7.393 24.15 15 4 15 4 17 24.15 17 16.57 24.573 18 26 28 16 18 6z"/>',
  back: '<path d="M14 26 15.41 24.59 7.83 17 28 17 28 15 7.83 15 15.41 7.41 14 6 4 16 14 26z"/>',
  launch: '<path d="M26,28H6a2.0027,2.0027,0,0,1-2-2V6A2.0027,2.0027,0,0,1,6,4H16V6H6V26H26V16h2V26A2.0027,2.0027,0,0,1,26,28Z"/><path d="M20 2 20 4 26.586 4 18 12.586 19.414 14 28 5.414 28 12 30 12 30 2 20 2z"/>',
  scan: '<path d="M21,29H5a2,2,0,0,1-2-2V5A2,2,0,0,1,5,3H21V5H5V27H21Z"/><path d="M15 9H17V23H15z"/><path d="M27 9H29V23H27z"/><path d="M21 9H23V23H21z"/>',
  pin: '<path d="M16,18a5,5,0,1,1,5-5A5.0057,5.0057,0,0,1,16,18Zm0-8a3,3,0,1,0,3,3A3.0033,3.0033,0,0,0,16,10Z"/><path d="M16,30,7.5645,20.0513c-.0479-.0571-.3482-.4515-.3482-.4515A10.8888,10.8888,0,0,1,5,13a11,11,0,0,1,22,0,10.8844,10.8844,0,0,1-2.2148,6.5973l-.0015.0025s-.3.3944-.3447.4474ZM8.8125,18.395c.001.0007.2334.3082.2866.3744L16,26.9079l6.91-8.15c.0439-.0552.2783-.3649.2788-.3657A8.901,8.901,0,0,0,25,13,9,9,0,1,0,7,13a8.9054,8.9054,0,0,0,1.8125,5.395Z"/>',
  seal: '<path d="M6 16H12V18H6z"/><path d="M6 12H16V14H6z"/><path d="M6 8H16V10H6z"/><path d="M14,26H4V6H28V16h2V6a2,2,0,0,0-2-2H4A2,2,0,0,0,2,6V26a2,2,0,0,0,2,2H14Z"/><path d="M22 25.59 19.41 23 18 24.41 22 28.41 30 20.41 28.59 19 22 25.59z"/>',
  clock: '<path d="M16,30A14,14,0,1,1,30,16,14,14,0,0,1,16,30ZM16,4A12,12,0,1,0,28,16,12,12,0,0,0,16,4Z"/><path d="M20.59 22 15 16.41 15 7 17 7 17 15.58 22 20.59 20.59 22z"/>',
  print: '<path d="M28,9H25V3H7V9H4a2,2,0,0,0-2,2V21a2,2,0,0,0,2,2H7v6H25V23h3a2,2,0,0,0,2-2V11A2,2,0,0,0,28,9ZM9,5H23V9H9ZM23,27H9V17H23Zm5-6H25V15H7v6H4V11H28Z"/>',
  search: '<path d="M29,27.5859l-7.5521-7.5521a11.0177,11.0177,0,1,0-1.4141,1.4141L27.5859,29ZM4,13a9,9,0,1,1,9,9A9.01,9.01,0,0,1,4,13Z"/>',
  created: '<path d="M20,21H12a2,2,0,0,1-2-2V17a2,2,0,0,1,2-2h8a2,2,0,0,1,2,2v2A2,2,0,0,1,20,21Zm-8-4v2h8V17Z"/><path d="M28,4H4A2,2,0,0,0,2,6v4a2,2,0,0,0,2,2V28a2,2,0,0,0,2,2H26a2,2,0,0,0,2-2V12a2,2,0,0,0,2-2V6A2,2,0,0,0,28,4ZM26,28H6V12H26Zm2-18H4V6H28v4Z"/>',
  pickup: '<path d="M29.4819,8.624l-10-5.5a1,1,0,0,0-.9638,0l-10,5.5a1,1,0,0,0,0,1.752L18,15.5913V26.3086l-3.0362-1.6693L14,26.3912l4.5181,2.4848a.9984.9984,0,0,0,.9638,0l10-5.5A1,1,0,0,0,30,22.5V9.5A1,1,0,0,0,29.4819,8.624ZM19,5.1416,26.9248,9.5,19,13.8584,11.0752,9.5Zm9,16.7671-8,4.4V15.5913l8-4.4Z"/><path d="M2 14H10V16H2z" transform="matrix(-1 0 0 -1 12 30)"/><path d="M4 22H12V24H4z" transform="matrix(-1 0 0 -1 16 46)"/><path d="M6 18H14V20H6z" transform="matrix(-1 0 0 -1 20 38)"/>',
  customs: '<path d="M26,18H20V14.8982a7.4938,7.4938,0,0,1,1.1587-3.8542,5.9751,5.9751,0,0,0-1.3735-7.7006,5.9968,5.9968,0,0,0-9.6829,3.54,5.91,5.91,0,0,0,.7478,4.175A7.2573,7.2573,0,0,1,12,14.7942V18H6a2.002,2.002,0,0,0-2,2v4a2.0025,2.0025,0,0,0,2,2v2a2.0025,2.0025,0,0,0,2,2H24a2.0025,2.0025,0,0,0,2-2V26a2.0025,2.0025,0,0,0,2-2V20A2.002,2.002,0,0,0,26,18ZM12.07,7.244a3.9994,3.9994,0,1,1,7.3728,2.7731A9.76,9.76,0,0,0,18.0664,14H13.94a9.5433,9.5433,0,0,0-1.376-3.9736A3.9366,3.9366,0,0,1,12.07,7.244ZM18,16v2H14V16Zm6,12H8V26H24ZM6,24V20H26v4Z"/>',
  storage: '<path d="M28,2H16a2.002,2.002,0,0,0-2,2V14H4a2.002,2.002,0,0,0-2,2V30H30V4A2.0023,2.0023,0,0,0,28,2ZM9,28V21h4v7Zm19,0H15V20a1,1,0,0,0-1-1H8a1,1,0,0,0-1,1v8H4V16H16V4H28Z"/><path d="M18 8H20V10H18z"/><path d="M24 8H26V10H24z"/><path d="M18 14H20V16H18z"/><path d="M24 14H26V16H24z"/><path d="M18 20H20V22H18z"/><path d="M24 20H26V22H24z"/>',
  transit: '<path d="M29.92,16.61l-3-7A1,1,0,0,0,26,9H23V7a1,1,0,0,0-1-1H3A1,1,0,0,0,2,7V24a1,1,0,0,0,1,1H5.14a4,4,0,0,0,7.72,0h6.28a4,4,0,0,0,7.72,0H29a1,1,0,0,0,1-1V17A1,1,0,0,0,29.92,16.61ZM23,11h2.34l2.14,5H23ZM9,26a2,2,0,1,1,2-2A2,2,0,0,1,9,26Zm10.14-3H12.86a4,4,0,0,0-7.72,0H4V8H21V20.56A4,4,0,0,0,19.14,23ZM23,26a2,2,0,1,1,2-2A2,2,0,0,1,23,26Zm5-3H26.86A4,4,0,0,0,23,20V18h5Z"/>',
  delivered: '<path d="M16,2A14,14,0,1,0,30,16,14,14,0,0,0,16,2ZM14,21.5908l-5-5L10.5906,15,14,18.4092,21.41,11l1.5957,1.5859Z"/>',
  dispute: '<path d="M16,2C8.3,2,2,8.3,2,16s6.3,14,14,14s14-6.3,14-14S23.7,2,16,2z M21.4,23L16,17.6L10.6,23L9,21.4l5.4-5.4L9,10.6L10.6,9 l5.4,5.4L21.4,9l1.6,1.6L17.6,16l5.4,5.4L21.4,23z"/>',
  thermo: '<path d="M13,17.26V6A4,4,0,0,0,5,6V17.26a7,7,0,1,0,8,0ZM9,4a2,2,0,0,1,2,2v7H7V6A2,2,0,0,1,9,4ZM9,28a5,5,0,0,1-2.5-9.33l.5-.28V15h4v3.39l.5.28A5,5,0,0,1,9,28Z"/><path d="M20 4H30V6H20z"/><path d="M20 10H27V12H20z"/><path d="M20 16H30V18H20z"/><path d="M20 22H27V24H20z"/>',
  login: '<path d="M26,30H14a2,2,0,0,1-2-2V25h2v3H26V4H14V7H12V4a2,2,0,0,1,2-2H26a2,2,0,0,1,2,2V28A2,2,0,0,1,26,30Z"/><path d="M14.59 20.59 18.17 17 4 17 4 15 18.17 15 14.59 11.41 16 10 22 16 16 22 14.59 20.59z"/>',
  add: '<path d="M17 15 17 8 15 8 15 15 8 15 8 17 15 17 15 24 17 24 17 17 24 17 24 15z"/>',
  bell: '<path d="M28.7071,19.293,26,16.5859V13a10.0136,10.0136,0,0,0-9-9.9492V1H15V3.0508A10.0136,10.0136,0,0,0,6,13v3.5859L3.2929,19.293A1,1,0,0,0,3,20v3a1,1,0,0,0,1,1h7v.7768a5.152,5.152,0,0,0,4.5,5.1987A5.0057,5.0057,0,0,0,21,25V24h7a1,1,0,0,0,1-1V20A1,1,0,0,0,28.7071,19.293ZM19,25a3,3,0,0,1-6,0V24h6Zm8-3H5V20.4141L7.707,17.707A1,1,0,0,0,8,17V13a8,8,0,0,1,16,0v4a1,1,0,0,0,.293.707L27,20.4141Z"/>',
  chart: '<path d="M4.67,28l6.39-12,7.3,6.49a2,2,0,0,0,1.7.47,2,2,0,0,0,1.42-1.07L27,10.9,25.18,10,19.69,21l-7.3-6.49A2,2,0,0,0,10.71,14a2,2,0,0,0-1.42,1L4,25V2H2V28a2,2,0,0,0,2,2H30V28Z"/>',
  table: '<path d="M8 18H12V20H8z"/><path d="M14 18H18V20H14z"/><path d="M8 14H12V16H8z"/><path d="M14 22H18V24H14z"/><path d="M20 14H24V16H20z"/><path d="M20 22H24V24H20z"/><path d="M27,3H5A2.0025,2.0025,0,0,0,3,5V27a2.0025,2.0025,0,0,0,2,2H27a2.0025,2.0025,0,0,0,2-2V5A2.0025,2.0025,0,0,0,27,3Zm0,2,0,4H5V5ZM5,27V11H27l0,16Z"/>',
  edit: '<path d="M2 26H30V28H2z"/><path d="M25.4,9c0.8-0.8,0.8-2,0-2.8c0,0,0,0,0,0l-3.6-3.6c-0.8-0.8-2-0.8-2.8,0c0,0,0,0,0,0l-15,15V24h6.4L25.4,9z M20.4,4L24,7.6 l-3,3L17.4,7L20.4,4z M6,22v-3.6l10-10l3.6,3.6l-10,10H6z"/>',
  qr: '<path d="M24 26H26V28H24z" transform="rotate(-90 25 27)"/><path d="M18 22H20V24H18z" transform="rotate(-90 19 23)"/><path d="M18 30 22 30 22 28 20 28 20 26 18 26 18 30z"/><path d="M25 23H29V25H25z" transform="rotate(-90 27 24)"/><path d="M28 26 30 26 30 30 26 30 26 28 28 28 28 26z"/><path d="M26 20 26 18 30 18 30 22 28 22 28 20 26 20z"/><path d="M24 20 22 20 22 24 20 24 20 26 24 26 24 20z"/><path d="M19 17H21V21H19z" transform="rotate(-90 20 19)"/><path d="M6 22H10V26H6z"/><path d="M14,30H2V18H14ZM4,28h8V20H4Z"/><path d="M22 6H26V10H22z"/><path d="M30,14H18V2H30ZM20,12h8V4H20Z"/><path d="M6 6H10V10H6z"/><path d="M14,14H2V2H14ZM4,12h8V4H4Z"/>',
  skipped: '<path d="M7.7,4.7a14.7,14.7,0,0,0-3,3.1L6.3,9A13.26,13.26,0,0,1,8.9,6.3Z"/><path d="M4.6,12.3l-1.9-.6A12.51,12.51,0,0,0,2,16H4A11.48,11.48,0,0,1,4.6,12.3Z"/><path d="M2.7,20.4a14.4,14.4,0,0,0,2,3.9l1.6-1.2a12.89,12.89,0,0,1-1.7-3.3Z"/><path d="M7.8,27.3a14.4,14.4,0,0,0,3.9,2l.6-1.9A12.89,12.89,0,0,1,9,25.7Z"/><path d="M11.7,2.7l.6,1.9A11.48,11.48,0,0,1,16,4V2A12.51,12.51,0,0,0,11.7,2.7Z"/><path d="M24.2,27.3a15.18,15.18,0,0,0,3.1-3.1L25.7,23A11.53,11.53,0,0,1,23,25.7Z"/><path d="M27.4,19.7l1.9.6A15.47,15.47,0,0,0,30,16H28A11.48,11.48,0,0,1,27.4,19.7Z"/><path d="M29.2,11.6a14.4,14.4,0,0,0-2-3.9L25.6,8.9a12.89,12.89,0,0,1,1.7,3.3Z"/><path d="M24.1,4.6a14.4,14.4,0,0,0-3.9-2l-.6,1.9a12.89,12.89,0,0,1,3.3,1.7Z"/><path d="M20.3,29.3l-.6-1.9A11.48,11.48,0,0,1,16,28v2A21.42,21.42,0,0,0,20.3,29.3Z"/>',
  block: '<path d="M28.5039,8.1362l-12-7a1,1,0,0,0-1.0078,0l-12,7A1,1,0,0,0,3,9V23a1,1,0,0,0,.4961.8638l12,7a1,1,0,0,0,1.0078,0l12-7A1,1,0,0,0,29,23V9A1,1,0,0,0,28.5039,8.1362ZM16,3.1577,26.0156,9,16,14.8423,5.9844,9ZM5,10.7412l10,5.833V28.2588L5,22.4258ZM17,28.2588V16.5742l10-5.833V22.4258Z"/>',
  link: '<path d="M29.25,6.76a6,6,0,0,0-8.5,0l1.42,1.42a4,4,0,1,1,5.67,5.67l-8,8a4,4,0,1,1-5.67-5.66l1.41-1.42-1.41-1.42-1.42,1.42a6,6,0,0,0,0,8.5A6,6,0,0,0,17,25a6,6,0,0,0,4.27-1.76l8-8A6,6,0,0,0,29.25,6.76Z"/><path d="M4.19,24.82a4,4,0,0,1,0-5.67l8-8a4,4,0,0,1,5.67,0A3.94,3.94,0,0,1,19,14a4,4,0,0,1-1.17,2.85L15.71,19l1.42,1.42,2.12-2.12a6,6,0,0,0-8.51-8.51l-8,8a6,6,0,0,0,0,8.51A6,6,0,0,0,7,28a6.07,6.07,0,0,0,4.28-1.76L9.86,24.82A4,4,0,0,1,4.19,24.82Z"/>',
  unlink: '<path d="M5 3.59H7V8.42H5z" transform="rotate(-45.01 5.996 6.005)"/><path d="M25 23.58H27V28.409999999999997H25z" transform="rotate(-44.99 25.995 25.999)"/><path d="M11 2H13V6H11z"/><path d="M2 11H6V13H2z"/><path d="M26 19H30V21H26z"/><path d="M19 26H21V30H19z"/><path d="M16.58,21.07l-3.71,3.72a4,4,0,1,1-5.66-5.66l3.72-3.72L9.51,14,5.8,17.72a6,6,0,0,0-.06,8.54A6,6,0,0,0,10,28a6.07,6.07,0,0,0,4.32-1.8L18,22.49Z"/><path d="M15.41,10.93l3.72-3.72a4,4,0,1,1,5.66,5.66l-3.72,3.72L22.49,18l3.71-3.72a6,6,0,0,0,.06-8.54A6,6,0,0,0,22,4a6.07,6.07,0,0,0-4.32,1.8L14,9.51Z"/>',
  send: '<path d="M27.45,15.11l-22-11a1,1,0,0,0-1.08.12,1,1,0,0,0-.33,1L7,16,4,26.74A1,1,0,0,0,5,28a1,1,0,0,0,.45-.11l22-11a1,1,0,0,0,0-1.78Zm-20.9,10L8.76,17H18V15H8.76L6.55,6.89,24.76,16Z"/>',
  key: '<path d="M21,2a8.9977,8.9977,0,0,0-8.6119,11.6118L2,24v6H8L18.3881,19.6118A9,9,0,1,0,21,2Zm0,16a7.0125,7.0125,0,0,1-2.0322-.3022L17.821,17.35l-.8472.8472-3.1811,3.1812L12.4141,20,11,21.4141l1.3787,1.3786-1.5859,1.586L9.4141,23,8,24.4141l1.3787,1.3786L7.1716,28H4V24.8284l9.8023-9.8023.8472-.8474-.3473-1.1467A7,7,0,1,1,21,18Z"/><circle cx="22" cy="10" r="2"/>',
  activity: '<path d="M12,29a1,1,0,0,1-.92-.62L6.33,17H2V15H7a1,1,0,0,1,.92.62L12,25.28,20.06,3.65A1,1,0,0,1,21,3a1,1,0,0,1,.93.68L25.72,15H30v2H25a1,1,0,0,1-.95-.68L21,7,12.94,28.35A1,1,0,0,1,12,29Z"/>',
  flow: '<path d="M27,22.14V17a2,2,0,0,0-2-2H17V9.86a4,4,0,1,0-2,0V15H7a2,2,0,0,0-2,2v5.14a4,4,0,1,0,2,0V17H25v5.14a4,4,0,1,0,2,0ZM8,26a2,2,0,1,1-2-2A2,2,0,0,1,8,26ZM14,6a2,2,0,1,1,2,2A2,2,0,0,1,14,6ZM26,28a2,2,0,1,1,2-2A2,2,0,0,1,26,28Z"/>',
  renew: '<path d="M12,10H6.78A11,11,0,0,1,27,16h2A13,13,0,0,0,6,7.68V4H4v8h8Z"/><path d="M20,22h5.22A11,11,0,0,1,5,16H3a13,13,0,0,0,23,8.32V28h2V20H20Z"/>',
  view: '<path d="M30.94,15.66A16.69,16.69,0,0,0,16,5,16.69,16.69,0,0,0,1.06,15.66a1,1,0,0,0,0,.68A16.69,16.69,0,0,0,16,27,16.69,16.69,0,0,0,30.94,16.34,1,1,0,0,0,30.94,15.66ZM16,25c-5.3,0-10.9-3.93-12.93-9C5.1,10.93,10.7,7,16,7s10.9,3.93,12.93,9C26.9,21.07,21.3,25,16,25Z"/><path d="M16,10a6,6,0,1,0,6,6A6,6,0,0,0,16,10Zm0,10a4,4,0,1,1,4-4A4,4,0,0,1,16,20Z"/>',
  locked: '<path d="M24,14H22V8A6,6,0,0,0,10,8v6H8a2,2,0,0,0-2,2V28a2,2,0,0,0,2,2H24a2,2,0,0,0,2-2V16A2,2,0,0,0,24,14ZM12,8a4,4,0,0,1,8,0v6H12ZM24,28H8V16H24Z"/>',
  flash: '<path d="M11.61,29.92a1,1,0,0,1-.6-1.07L12.83,17H8a1,1,0,0,1-1-1.23l3-13A1,1,0,0,1,11,2H21a1,1,0,0,1,.78.37,1,1,0,0,1,.2.85L20.25,11H25a1,1,0,0,1,.9.56,1,1,0,0,1-.11,1l-13,17A1,1,0,0,1,12,30,1.09,1.09,0,0,1,11.61,29.92ZM17.75,13l2-9H11.8L9.26,15h5.91L13.58,25.28,23,13Z"/>',
  help: '<path d="M16,2A14,14,0,1,0,30,16,14,14,0,0,0,16,2Zm0,26A12,12,0,1,1,28,16,12,12,0,0,1,16,28Z"/><circle cx="16" cy="23.5" r="1.5"/><path d="M17,8H15.5A4.49,4.49,0,0,0,11,12.5V13h2v-.5A2.5,2.5,0,0,1,15.5,10H17a2.5,2.5,0,0,1,0,5H15v4.5h2V17a4.5,4.5,0,0,0,0-9Z"/>',
  book: '<path d="M19 10H26V12H19z"/><path d="M19 15H26V17H19z"/><path d="M19 20H26V22H19z"/><path d="M6 10H13V12H6z"/><path d="M6 15H13V17H6z"/><path d="M6 20H13V22H6z"/><path d="M28,5H4A2.002,2.002,0,0,0,2,7V25a2.002,2.002,0,0,0,2,2H28a2.002,2.002,0,0,0,2-2V7A2.002,2.002,0,0,0,28,5ZM4,7H15V25H4ZM17,25V7H28V25Z"/>',
  share: '<path d="M23,20a5,5,0,0,0-3.89,1.89L11.8,17.32a4.46,4.46,0,0,0,0-2.64l7.31-4.57A5,5,0,1,0,18,7a4.79,4.79,0,0,0,.2,1.32l-7.31,4.57a5,5,0,1,0,0,6.22l7.31,4.57A4.79,4.79,0,0,0,18,25a5,5,0,1,0,5-5ZM23,4a3,3,0,1,1-3,3A3,3,0,0,1,23,4ZM7,19a3,3,0,1,1,3-3A3,3,0,0,1,7,19Zm16,9a3,3,0,1,1,3-3A3,3,0,0,1,23,28Z"/>',
  sidePanel: '<path d="m2,6v20c0,1.1045.8955,2,2,2h24c1.1045,0,2-.8955,2-2V6c0-1.1045-.8955-2-2-2H4c-1.1045,0-2,.8955-2,2Zm20,0h6v20h-6V6Zm-18,0h16v9h-10.1699s3.5798-3.5898,3.5798-3.5898l-1.4099-1.4102-6,6,6,6,1.4099-1.4102-3.5798-3.5898h10.1699v9H4V6Z"/>',
  sidePanelClose: '<path d="m2,6v20c0,1.1045.8955,2,2,2h24c1.1045,0,2-.8955,2-2V6c0-1.1045-.8955-2-2-2H4c-1.1045,0-2,.8955-2,2Zm20,0h6v20h-6V6Zm-18,0h16v20H4v-9h10.1699s-3.5801,3.5898-3.5801,3.5898l1.4102,1.4102,6-6-6-6-1.4102,1.4102,3.5801,3.5898H4V6Z"/>',
};
const icon = (name, cls = "") =>
  `<svg class="icon ${cls}" viewBox="0 0 32 32" width="16" height="16" fill="currentColor" aria-hidden="true" focusable="false">${ICONS[name]}</svg>`;

// Plage tolérée : le texte, précédé d'une jauge à échelle fixe (−25 °C à +25 °C, trait à 0 °C).
// La même échelle partout : on voit d'un coup d'œil un lot surgelé, réfrigéré ou à température ambiante.
const GAUGE = { lo: -25, hi: 25, w: 64 };
function rangeGauge(min, max, breach = false) {
  const x = (t) => (Math.min(GAUGE.hi, Math.max(GAUGE.lo, t)) - GAUGE.lo) * GAUGE.w / (GAUGE.hi - GAUGE.lo);
  const a = x(min), w = Math.max(4, x(max) - a), z = x(0);
  // La bande glacier posée sur une barre-thermomètre ; le trait vertical marque 0 °C. Rupture constatée :
  // la bande est cerclée de rouge (le contrat dit qu'une mesure en est sortie, pas de combien).
  return `<svg class="gauge${breach ? " breach" : ""}" viewBox="-2 0 ${GAUGE.w + 4} 14" width="${GAUGE.w + 4}" height="14" aria-hidden="true">` +
    `<rect class="g-track" x="0" y="5" width="${GAUGE.w}" height="4" rx="2"/>` +
    `<rect class="g-band" x="${a.toFixed(1)}" y="3" width="${w.toFixed(1)}" height="8" rx="1"/>` +
    `<rect class="g-zero" x="${(z - 0.5).toFixed(1)}" y="0" width="1" height="14"/></svg>`;
}
// Catégorie lisible de la plage : le mot dit ce que la jauge montre.
function rangeKind(min, max) {
  if (max <= -10) return "Surgelé";
  if (min >= -5 && max <= 10) return "Réfrigéré";
  if (min >= 10) return "Ambiant";
  return "Plage large";
}
const rangeText = (min, max, breach = false) =>
  `<span class="range" title="Plage tolérée, placée sur l'échelle de −25 °C à +25 °C (trait : 0 °C)">${rangeGauge(min, max, breach)}` +
  `<span class="range-text"><span class="range-kind">${rangeKind(min, max)}</span> <span class="num">${fmtTemp(min)} à ${fmtTemp(max)}</span></span></span>`;

// Identifiant technique affiché court, avec le complet en infobulle et un bouton de copie.
const hashChip = (h) => (h ? `<span class="hash"><span class="mono" title="${esc(h)}">${short(h)}</span><button type="button" class="copy" data-copy="${esc(h)}" aria-label="Copier ${esc(h)}">${icon("copy")}</button></span>` : "");

function statusBadge(lot) {
  return `<span class="badge ${STATUS_BADGE[lot.status]}">${icon(STATUS_ICON[lot.status])}${esc(lot.statusLabel)}</span>`;
}

// Les drapeaux sont posés par le contrat ; "overdue" signale un retard pas encore constaté on-chain.
// « Conforme » exige des mesures : sans aucune, rien n'a été vérifié, le lot est « non surveillé ».
function flags(lot) {
  const out = [];
  if (lot.coldChainBreach) out.push(`<span class="badge bad">${icon("thermo")}Chaîne du froid rompue</span>`);
  if (lot.late) out.push(`<span class="badge bad">${icon("clock")}En retard</span>`);
  else if (lot.status < 5 && Date.now() / 1000 > lot.deadline) out.push(`<span class="badge warn">${icon("clock")}Échéance dépassée</span>`);
  if (out.length) return out.join(" ");
  return lot.readingCount === 0
    ? `<span class="badge neutral" title="Aucune température n'a été mesurée : le respect de la chaîne du froid n'est pas vérifiable.">Aucune mesure</span>`
    : `<span class="badge ok">${icon("checkFilled")}Conforme</span>`;
}

// Libellé technique du réseau (vue blockchain, en-tête et Registre).
function networkLabel(n) {
  const v = n.consensus.validators.length;
  const c = v ? `${n.consensus.name} · ${plural(v, "validateur", "validateurs")} · ${plural(n.peers, "pair", "pairs")}` : n.consensus.name;
  return `Chaîne ${n.chainId} · ${c} · bloc #${n.block}`;
}

// Remplace le contenu d'un élément seulement s'il a changé, en gardant le focus clavier :
// la boucle de rafraîchissement (3 s) ne doit ni voler le focus ni déplacer un bouton sous le pointeur.
const FOCUS_KEYS = ["id", "data-row", "data-key", "data-grant", "data-vote", "data-forget", "data-ack", "data-print", "data-copy", "data-filter", "data-goto", "name"];
function patch(el, html) {
  if (!el || el._html === html) return false;
  const active = document.activeElement;
  let selector = null;
  if (active && active !== document.body && el.contains(active)) {
    const key = FOCUS_KEYS.find((k) => active.hasAttribute(k));
    if (key) selector = `${active.tagName}[${key}="${CSS.escape(active.getAttribute(key))}"]`;
  }
  el.innerHTML = html;
  el._html = html;
  if (selector) el.querySelector(selector)?.focus({ preventScroll: true });
  return true;
}

// Annonce courte (role=status), ou alerte (role=alert) gardée plus longtemps. Une nouvelle action la
// remplace (hideToast) : un message ne doit pas rester affiché sous l'action suivante.
function toast(msg, { alert = false } = {}) {
  const t = document.getElementById("toast");
  t.className = `show${alert ? " alert" : ""}`;
  t.setAttribute("role", alert ? "alert" : "status");
  t.innerHTML = `${alert ? icon("alert") : ""}<span>${esc(msg)}</span><button type="button" class="close" aria-label="Fermer">${icon("x")}</button>`;
  t.querySelector(".close").onclick = hideToast;
  clearTimeout(toast.timer);
  // Survolée ou sous le focus, elle reste affichée le temps qu'on la lise.
  const later = () => { toast.timer = setTimeout(() => { if (t.matches(":hover, :focus-within")) later(); else hideToast(); }, alert ? 12000 : 5000); };
  later();
}
function hideToast() {
  clearTimeout(toast.timer);
  document.getElementById("toast").className = "";
}

// Copie d'un identifiant (délégué : les tableaux sont reconstruits par la boucle).
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-copy]");
  if (!b) return;
  navigator.clipboard?.writeText(b.dataset.copy).then(() => toast("Identifiant copié"), () => toast("Copie impossible : sélectionnez le texte"));
});

// ───────────── Dossier d'un lot : verdict, durées, mesures, courbe (page publique et application) ─────────────
const INTEGRITY = {
  ok: ["ok", "check", "Données privées intactes : leur empreinte (hash) correspond à celle inscrite sur la blockchain."],
  tampered: ["bad", "alert", "Données privées MODIFIÉES : leur empreinte ne correspond plus à celle inscrite sur la blockchain."],
  missing: ["warn", "clock", "Données privées non disponibles sur cette machine : elles restent chez le fournisseur, seule leur empreinte est partagée."],
};
const range = (p) => `${fmtTemp(p.min)} à ${fmtTemp(p.max)}`;
const sameRange = (a, b) => a.min === b.min && a.max === b.max;

// Durée lisible : « 35 min », « 1 h 40 », « 2 j 4 h ».
function fmtDuration(sec) {
  sec = Math.max(0, Math.round(sec));
  if (sec < 60) return "moins d'1 min";
  const m = Math.floor(sec / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60), mm = m % 60;
  if (h < 24) return mm ? `${h} h ${String(mm).padStart(2, "0")}` : `${h} h`;
  const d = Math.floor(h / 24), hh = h % 24;
  return hh ? `${d} j ${hh} h` : `${d} j`;
}
// Écart à maintenant : « il y a 5 min », « dans 3 h ».
function relTime(ts) {
  const diff = ts - Date.now() / 1000;
  if (Math.abs(diff) < 60) return "à l'instant";
  return diff < 0 ? `il y a ${fmtDuration(-diff)}` : `dans ${fmtDuration(diff)}`;
}

// Mesures d'un lot : extrêmes, moyenne, et périodes hors plage. Une période commence à la première mesure
// hors de la plage en vigueur et se termine à la mesure suivante revenue dans la plage ; sans retour,
// elle court jusqu'à la clôture du lot (ou jusqu'à maintenant s'il est en cours : « ouverte »).
function readingStats(readings, closedAt = null) {
  const n = readings.length;
  if (!n) return { n: 0, outCount: 0, outSeconds: 0, excursions: [] };
  const temps = readings.map((r) => r.temperature);
  const excursions = [];
  let start = null;
  readings.forEach((r, i) => {
    if (r.out && start === null) start = i;
    if (!r.out && start !== null) { excursions.push({ from: readings[start].timestamp, to: r.timestamp, a: start, b: i, open: false }); start = null; }
  });
  if (start !== null) {
    const end = closedAt ?? Date.now() / 1000;
    excursions.push({ from: readings[start].timestamp, to: Math.max(end, readings[start].timestamp), a: start, b: n - 1, open: closedAt === null });
  }
  return {
    n, min: Math.min(...temps), max: Math.max(...temps), avg: temps.reduce((a, b) => a + b, 0) / n,
    outCount: readings.filter((r) => r.out).length, excursions,
    outSeconds: excursions.reduce((s, e) => s + (e.to - e.from), 0),
    first: readings[0].timestamp, last: readings[n - 1].timestamp, lastReading: readings[n - 1],
  };
}

// Verdict en une phrase. Chaque mesure est jugée contre la plage en vigueur à son instant (calculé par
// le serveur, r.out) : modifier les règles après coup ne réécrit pas l'histoire. Sans aucune mesure,
// rien n'est vérifié : le verdict n'est jamais vert. Des données privées modifiées priment sur tout.
function verdict(t) {
  const { lot, history, anomalies, readings, rules } = t;
  const now = rules[rules.length - 1];
  const changed = rules.length > 1;
  const end = history.find((h) => h.status >= 5);
  const lastStep = history[history.length - 1];
  const pickedUp = history.some((h) => h.status >= 1 && h.status <= 4);
  const firstOut = readings.find((r) => r.out);
  const breach = anomalies.find((a) => anomalyLabel(a.reason).includes("froid"));
  const lateAt = anomalies.find((a) => !anomalyLabel(a.reason).includes("froid"));
  const delivered = end && end.status === 5 ? ` Livré le ${fmtTime(end.timestamp)}.` : "";
  const n = readings.length;
  const inRange = `${plural(n, "mesure", "mesures")}, toutes dans la plage ${changed ? "en vigueur au moment de chaque mesure" : `tolérée (${range(now)})`}`;
  const cold = n ? `Chaîne du froid respectée (${inRange}).` : "Aucune mesure de température enregistrée : chaîne du froid non vérifiable.";
  const noPickup = pickedUp ? "" : " Aucune prise en charge par un transporteur n'a été enregistrée.";
  const supplier = lot.supplierName || "nom inconnu";
  const checkYourself = "Contrôlez le produit vous-même avant de l'utiliser : rien ne prouve que la température a été respectée.";

  if (lot.status === 6) return ["bad", "alert", "Livraison refusée par le destinataire",
    `Litige ouvert le ${fmtTime(end.timestamp)}${end.note ? ` : « ${end.note.replace(/[\s.]+$/, "")} »` : ""}.${lot.coldChainBreach ? " La chaîne du froid avait aussi été rompue." : ""}`,
    `N'utilisez pas ce lot sans l'accord du fournisseur (${supplier}).`];
  if (lot.coldChainBreach) {
    const at = firstOut || breach || now;
    return ["bad", "alert", "Chaîne du froid rompue",
      `${firstOut ? `${fmtTemp(firstOut.temperature)} mesuré` : "Mesure hors plage"}${firstOut || breach ? ` le ${fmtTime((firstOut || breach).timestamp)}` : ""}, pour une plage tolérée de ${range(at)} à ce moment-là.` +
      `${sameRange(at, now) ? "" : ` La plage a ensuite été modifiée (${range(now)}) : la rupture reste inscrite.`}${delivered}`,
      `N'utilisez pas ce produit sans l'avis du fournisseur (${supplier}) : il a pu être altéré par la chaleur ou le froid.`];
  }
  if (lot.late) return ["warn", "clock", lot.status === 5 ? "Livré en retard" : "En retard",
    `L'échéance du ${fmtTime(lateAt?.deadline ?? lot.deadline)} a été dépassée. ${cold}${delivered}`,
    lot.status !== 5 ? `Pour connaître la nouvelle date de livraison, contactez le fournisseur (${supplier}).`
      : n ? "Vérifiez l'état du colis à l'ouverture : la température, elle, est restée dans la plage." : checkYourself];
  if (lot.status === 5) {
    if (!n) return ["warn", "alert", "Livré sans contrôle de température",
      `Reçu et signé par ${lot.recipientName || "le destinataire"} le ${fmtTime(end.timestamp)}, sans aucune mesure de température pendant le transport.${noPickup}`,
      checkYourself];
    return ["ok", "check", "Livré conforme",
      `Reçu et signé par ${lot.recipientName || "le destinataire"} le ${fmtTime(end.timestamp)}. ${cold}${noPickup}`,
      "Rien à faire : le lot est arrivé dans les règles."];
  }
  const sofar = n ? `Chaîne du froid respectée jusqu'ici (${inRange}).` : "Aucune mesure de température reçue pour l'instant.";
  if (Date.now() / 1000 > lot.deadline) return ["warn", "clock", "Échéance dépassée",
    `Le lot devait être livré avant le ${fmtTime(lot.deadline)}. ${sofar}`,
    `Pour connaître la nouvelle date de livraison, contactez le fournisseur (${supplier}).`];
  return ["info", "clock", "En cours d'acheminement",
    `${sofar} Dernière étape : ${lastStep.statusLabel.toLowerCase()} le ${fmtTime(lastStep.timestamp)}${lastStep.note ? `, ${lastStep.note}` : ""}.`,
    "Rien à faire pour l'instant : cette page se met à jour pendant le transport."];
}

// Graduation du temps : un pas « rond » (30 s … 2 jours) qui laisse environ 90 px entre deux repères.
const TIME_STEPS = [30, 60, 120, 300, 600, 900, 1800, 3600, 7200, 10800, 21600, 43200, 86400, 172800];
function timeTicks(first, last, width) {
  const span = last - first;
  if (span <= 0) return [];
  const step = TIME_STEPS.find((s) => span / s <= Math.max(2, width / 90)) || TIME_STEPS[TIME_STEPS.length - 1];
  const offset = new Date().getTimezoneOffset() * 60; // repères à l'heure locale ronde
  const ticks = [];
  for (let t = Math.ceil((first - offset) / step) * step + offset; t <= last; t += step) ticks.push(t);
  return ticks;
}

let chartSeq = 0;
// Courbe : bande = plage en vigueur à chaque instant (elle change de hauteur si le Gestionnaire a modifié
// les règles pendant le transport), losanges rouges = mesures hors de cette plage, zone rouge = période
// hors plage. Sous la courbe, toutes les mesures en tableau : lisibles au clavier et au lecteur d'écran.
function chartBlock(readings, rules, closed, width = 720, { closedAt = null, height = 200, table = true, blocks = false } = {}) {
  if (!readings.length) return closed
    ? '<p class="empty">Aucune mesure n\'a été enregistrée pendant le transport.</p>'
    : '<p class="empty">Aucune mesure reçue pour l\'instant. Les capteurs du colis envoient une mesure à intervalle régulier.</p>';
  const temps = readings.map((r) => r.temperature);
  const out = readings.filter((r) => r.out);
  const varies = readings.some((r) => !sameRange(r, readings[0]));
  const peak = readings.reduce((a, r) => (r.temperature > a.temperature ? r : a));
  const first = readings[0].timestamp, lastTs = readings[readings.length - 1].timestamp;
  // Une période hors plage sans retour dans la plage court jusqu'à maintenant (lot en cours) ou jusqu'à la
  // clôture : l'axe du temps va jusque-là, pour que la zone rouge mesure la même durée que le chiffre clé.
  const stats = readingStats(readings, closed ? closedAt : null);
  const openExc = stats.excursions.find((e) => e.to > lastTs);
  const endTs = openExc ? openExc.to : lastTs;
  const live = Boolean(openExc && !closed);
  // Moins de 10 min : les secondes comptent (dans le résumé, sur les mesures ; sur l'axe, sur sa durée).
  const hms = (secs) => (ts) => new Date(ts * 1000).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", ...(secs ? { second: "2-digit" } : {}) });
  const clock = hms(lastTs - first < 600), axisClock = hms(endTs - first < 600);
  const sameDay = new Date(first * 1000).toDateString() === new Date(endTs * 1000).toDateString();
  const day = (ts) => new Date(ts * 1000).toLocaleDateString("fr-FR");
  const where = varies ? "de la plage en vigueur au moment de la mesure" : `de la plage tolérée (${range(readings[0])})`;
  // Le résumé reste neutre : seul le constat hors plage passe en rouge.
  const when = readings.length === 1 ? `le ${day(first)} à ${clock(first)}`
    : sameDay ? `le ${day(first)}, de ${clock(first)} à ${clock(lastTs)}` : `du ${day(first)} ${clock(first)} au ${day(lastTs)} ${clock(lastTs)}`;
  const lead = `${plural(readings.length, "mesure", "mesures")} ${when}. `;
  const verdictText = out.length ? `${plural(out.length, "mesure", "mesures")} hors ${where} ; maximum ${fmtTemp(peak.temperature)} à ${clock(peak.timestamp)}.`
    : `Toutes dans la plage ${varies ? "en vigueur au moment de chaque mesure" : `tolérée (${range(readings[0])})`} ; entre ${fmtTemp(Math.min(...temps))} et ${fmtTemp(Math.max(...temps))}.`;
  const tail = varies ? " La plage a été modifiée pendant le transport : la bande suit la plage en vigueur à chaque instant." : "";
  const summary = lead + verdictText + tail;
  const summaryHtml = esc(lead) + (out.length ? `<b class="bad-text">${esc(verdictText)}</b>` : esc(verdictText)) + esc(tail);

  const W = Math.max(280, Math.round(width));
  const H = height, L = 44, R = 12, T = 14, B = 26;
  const lo = Math.floor(Math.min(...readings.map((r) => r.min), ...temps) - 1), hi = Math.ceil(Math.max(...readings.map((r) => r.max), ...temps) + 1);
  const n = readings.length;
  const span = endTs - first;
  const xt = (ts) => L + ((ts - first) / span) * (W - L - R);
  const x = (r, i) => (span > 0 ? xt(r.timestamp) : n === 1 ? L + 0.5 * (W - L - R) : L + (i / (n - 1)) * (W - L - R));
  const y = (v) => T + ((hi - v) * (H - T - B)) / (hi - lo);

  // Segments de la bande : une période de règles par segment, ramenée à la fenêtre des mesures.
  let segs = [];
  if (span > 0) {
    rules.forEach((p, k) => {
      const a = Math.max(p.at, first), b = Math.min(rules[k + 1]?.at ?? Infinity, endTs);
      if (b > a) segs.push({ x1: xt(a), x2: xt(b), min: p.min, max: p.max });
    });
  }
  if (!segs.length) segs = [{ x1: L, x2: W - R, min: readings[0].min, max: readings[0].max }];
  const labelled = [y(segs[0].max), y(segs[0].min)];
  const band = segs.map((g, k) => `<rect class="band" x="${g.x1.toFixed(1)}" y="${y(g.max)}" width="${(g.x2 - g.x1).toFixed(1)}" height="${y(g.min) - y(g.max)}"/>
      <line class="band-edge" x1="${g.x1.toFixed(1)}" x2="${g.x2.toFixed(1)}" y1="${y(g.max)}" y2="${y(g.max)}"/><line class="band-edge" x1="${g.x1.toFixed(1)}" x2="${g.x2.toFixed(1)}" y1="${y(g.min)}" y2="${y(g.min)}"/>
      ${k === 0 ? `<text x="${L - 6}" y="${y(g.max) + 4}" text-anchor="end">${fmtTemp(g.max)}</text><text x="${L - 6}" y="${y(g.min) + 4}" text-anchor="end">${fmtTemp(g.min)}</text>`
        : `<line class="band-step" x1="${g.x1.toFixed(1)}" x2="${g.x1.toFixed(1)}" y1="${T}" y2="${H - B}"/><text class="band-label" x="${(g.x1 + 4).toFixed(1)}" y="${y(g.max) - 5}">${fmtTemp(g.max)}</text>`}`).join("");

  // Repères de température : pas rond, sans doubler les bornes de la bande déjà écrites à gauche.
  const tStep = [1, 2, 5, 10, 20].find((s) => (hi - lo) / s <= 5) || 20;
  const grid = [];
  for (let v = Math.ceil(lo / tStep) * tStep; v <= hi; v += tStep) {
    const gy = y(v);
    grid.push(`<line class="grid" x1="${L}" x2="${W - R}" y1="${gy}" y2="${gy}"/>`
      + (labelled.some((ly) => Math.abs(ly - gy) < 12) ? "" : `<text x="${L - 6}" y="${gy + 4}" text-anchor="end">${fmtTemp(v)}</text>`));
  }
  // Repères de temps : les deux bouts de l'axe toujours écrits, des repères ronds entre les deux.
  const tLabel = (ts) => (sameDay ? axisClock(ts) : new Date(ts * 1000).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }));
  const xr = W - R;
  const tick = (px, label, anchor = "middle") => `<line class="tick" x1="${px.toFixed(1)}" x2="${px.toFixed(1)}" y1="${H - B}" y2="${H - B + 4}"/><text x="${px.toFixed(1)}" y="${H - 8}" text-anchor="${anchor}">${label}</text>`;
  const xAxis = span > 0
    ? tick(L, tLabel(first), "start") + tick(xr, live ? "maintenant" : tLabel(endTs), "end")
      + (() => { // un repère n'est écrit que s'il ne touche ni les bouts de l'axe ni le repère précédent
        const w = (txt) => String(txt).length * 6.6;
        let left = L + w(tLabel(first)) + 8;
        const right = xr - (live ? w("maintenant") : w(tLabel(endTs))) - 8;
        return timeTicks(first, endTs, W - L - R).filter((t) => {
          const half = w(tLabel(t)) / 2, px = xt(t);
          if (px - half < left || px + half > right) return false;
          left = px + half + 12;
          return true;
        }).map((t) => tick(xt(t), tLabel(t))).join("");
      })()
    : `<text x="${(n === 1 ? L + 0.5 * (W - L - R) : L).toFixed(1)}" y="${H - 8}" text-anchor="${n === 1 ? "middle" : "start"}">${tLabel(first)}</text>`;
  const nowEdge = live ? `<line class="now-edge" x1="${xr}" x2="${xr}" y1="${T}" y2="${H - B}"/>` : "";

  // Périodes hors plage. La bande reste glacier ; la rupture se dessine hors d'elle : l'aire entre la
  // courbe et le bord franchi en rouge, ce bord tracé en rouge, et une teinte rouge de ce côté de la bande
  // depuis le franchissement jusqu'au retour dans la plage (ou jusqu'à maintenant, ou la clôture).
  const cross = (p, q) => { // instant où la courbe p → q franchit le bord de la plage
    const o = q.out ? q : p, edge = o.temperature > o.max ? o.max : o.min;
    const f = q.temperature === p.temperature ? 0 : (edge - p.temperature) / (q.temperature - p.temperature);
    return p.timestamp + Math.min(1, Math.max(0, f)) * (q.timestamp - p.timestamp);
  };
  const clipId = `out-${++chartSeq}`;
  const outside = segs.map((g) => `<rect x="${g.x1.toFixed(1)}" y="${T}" width="${(g.x2 - g.x1).toFixed(1)}" height="${(y(g.max) - T).toFixed(1)}"/><rect x="${g.x1.toFixed(1)}" y="${y(g.min)}" width="${(g.x2 - g.x1).toFixed(1)}" height="${(H - B - y(g.min)).toFixed(1)}"/>`).join("");
  const shade = stats.excursions.map((e) => {
    const r = readings[e.a], above = r.temperature > r.max;
    let x1, x2;
    if (span > 0) {
      x1 = xt(e.a > 0 ? cross(readings[e.a - 1], r) : e.from);
      x2 = xt(e.to > readings[e.b].timestamp || e.b === e.a ? e.to : cross(readings[e.b - 1], readings[e.b]));
    } else { x1 = x(r, e.a); x2 = x(readings[e.b], e.b); }
    if (x2 - x1 < 6) { const c = (x1 + x2) / 2; x1 = c - 3; x2 = c + 3; }
    const ey = y(above ? r.max : r.min);
    const [ry, rh] = above ? [T, ey - T] : [ey, H - B - ey];
    return `<rect class="excursion" x="${x1.toFixed(1)}" y="${ry.toFixed(1)}" width="${(x2 - x1).toFixed(1)}" height="${Math.max(0, rh).toFixed(1)}"/><line class="excursion-edge" x1="${x1.toFixed(1)}" x2="${x2.toFixed(1)}" y1="${ey}" y2="${ey}"/>`;
  }).join("");
  // Aire entre la courbe et le milieu de la bande, rognée à l'extérieur de la bande : il n'en reste que
  // la part de la courbe sortie de la plage.
  const mid = (g) => y((g.min + g.max) / 2);
  const areaPts = n > 1 && out.length ? readings.map((r, i) => `${x(r, i).toFixed(1)},${y(r.temperature).toFixed(1)}`)
    .concat(segs.slice().reverse().flatMap((g) => [`${Math.min(g.x2, x(readings[n - 1], n - 1)).toFixed(1)},${mid(g).toFixed(1)}`, `${g.x1.toFixed(1)},${mid(g).toFixed(1)}`])).join(" ") : "";
  const area = areaPts ? `<clipPath id="${clipId}">${outside}</clipPath><polygon class="excursion-area" clip-path="url(#${clipId})" points="${areaPts}"/>` : "";

  const pts = readings.map((r, i) => `${x(r, i).toFixed(1)},${y(r.temperature).toFixed(1)}`).join(" ");
  // Mesures dans la plage trop serrées (moins de 8 px) : seul le trait les montre, les points se
  // confondraient. Les mesures hors plage gardent toujours leur losange ; le tableau donne chaque mesure.
  let lastDot = -Infinity;
  const marks = readings.map((r, i) => {
    const cx = x(r, i).toFixed(1), cy = y(r.temperature).toFixed(1);
    if (!r.out) { if (+cx - lastDot < 8 && i !== n - 1) return ""; lastDot = +cx; }
    const tip = `<title>${fmtTemp(r.temperature)} · ${fmtTime(r.timestamp)}${r.out ? ` · hors plage (${range(r)} à cet instant)` : ""}</title>`;
    return r.out
      ? `<rect class="pt out" x="${cx - 5}" y="${cy - 5}" width="10" height="10" transform="rotate(45 ${cx} ${cy})">${tip}</rect>`
      : `<circle class="pt" cx="${cx}" cy="${cy}" r="3.5">${tip}</circle>`;
  }).join("");
  const peakLabel = out.length ? `<text class="peak" x="${Math.min(x(peak, readings.indexOf(peak)) + 9, W - R - 50)}" y="${Math.max(y(peak.temperature) - 9, T + 10)}">${fmtTemp(peak.temperature)}</text>` : "";
  const pos = (r) => (r.lat == null ? '<span class="muted">non transmise</span>'
    : `${r.lat.toLocaleString("fr-FR", { maximumFractionDigits: 4 })} ; ${r.lon.toLocaleString("fr-FR", { maximumFractionDigits: 4 })}`);

  return `<p class="chart-summary">${summaryHtml}</p>
    <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Courbe de température. ${esc(summary)}">
      ${grid.join("")}${band}${shade}${area}${nowEdge}
      <line class="axis" x1="${L}" y1="${H - B}" x2="${W - R}" y2="${H - B}"/>
      ${xAxis}
      <polyline class="line" points="${pts}"/>
      ${marks}${peakLabel}
    </svg>
    <p class="legend"><span class="legend-item"><span class="key band-key"></span>plage tolérée${varies ? " en vigueur" : ""}</span><span class="legend-item"><span class="key out-key"></span>mesure hors plage</span>${stats.excursions.length ? '<span class="legend-item"><span class="key exc-key"></span>période hors plage</span>' : ""}${live ? '<span class="legend-item"><span class="key now-key"></span>maintenant</span>' : ""}</p>
    ${table ? `<details class="readings"><summary>${icon("table")}Voir les ${plural(n, "mesure", "mesures")} en tableau</summary>
      <div class="table-wrap"><table class="stack"><thead><tr><th scope="col">Heure</th><th scope="col">Température</th>${blocks && !varies ? "" : '<th scope="col">Plage en vigueur</th>'}<th scope="col">Position</th>${blocks ? '<th scope="col">Bloc</th>' : ""}</tr></thead><tbody>
      ${readings.slice().reverse().map((r) => `<tr class="${r.out ? "out" : ""}"><td data-label="Heure" class="num nowrap">${fmtTime(r.timestamp)}</td>
        <td data-label="Température" class="num">${r.out ? `<b class="bad-text">${fmtTemp(r.temperature)}</b> <span class="badge bad">hors plage</span>` : fmtTemp(r.temperature)}</td>
        ${blocks && !varies ? "" : `<td data-label="Plage" class="num">${range(r)}</td>`}<td data-label="Position" class="num">${pos(r)}</td>${blocks ? `<td data-label="Bloc" class="num">${r.block !== undefined ? `#${Number(r.block).toLocaleString("fr-FR")}` : ""}</td>` : ""}</tr>`).join("")}
      </tbody></table></div></details>` : ""}`;
}

// ───────────── Glossaire ─────────────
// Les mots du métier et de la blockchain, chacun en une phrase simple. Un mot suivi d'un « ? » ouvre
// sa définition sur place ; la page Glossaire de l'application les rassemble. `tech` dit ce qui se
// passe en coulisses : affiché seulement en Vue blockchain, et toujours sur la page Glossaire.
const GLOSSARY_GROUPS = [["lot", "Le lot et son transport"], ["chain", "La blockchain"], ["roles", "Les rôles"]];
const GLOSSARY = {
  lot: { group: "lot", term: "Lot", def: "Un envoi de produits suivi de sa création à sa réception : nature, quantité, fournisseur, destinataire et règles de transport." },
  plage: { group: "lot", term: "Plage tolérée", def: "Les températures minimale et maximale entre lesquelles le produit doit rester pendant tout le transport.", tech: "Inscrite dans le Smart Contract à la création du lot ; chaque mesure est comparée à la plage en vigueur à son instant." },
  rupture: { group: "lot", term: "Rupture de la chaîne du froid", def: "Une mesure sortie de la plage tolérée. L'alerte est levée automatiquement et reste inscrite, même si la température revient ensuite dans la plage.", tech: "Événement AnomalyRaised émis par le contrat dans la transaction qui enregistre la mesure." },
  echeance: { group: "lot", term: "Échéance", def: "La date et l'heure avant lesquelles le lot doit être livré. Passée cette heure, une alerte de retard est levée." },
  litige: { group: "lot", term: "Litige", def: "Le destinataire refuse la livraison et donne son motif. Le lot est alors clôturé : le Gestionnaire et le fournisseur règlent la suite entre eux." },
  prives: { group: "lot", term: "Données privées", def: "Les informations commerciales du fournisseur (n° de lot interne, prix). Elles restent sur sa machine ; seule leur empreinte est inscrite sur la blockchain.", tech: "Hash keccak256 du JSON trié, comparé à chaque lecture avec celui du contrat." },
  qrcode: { group: "lot", term: "QR Code", def: "Le code collé sur le colis. Scanné avec un téléphone, il ouvre la page publique du lot, sans compte." },
  blockchain: { group: "chain", term: "Blockchain", def: "Un registre partagé : chaque organisation en garde une copie complète, et une inscription validée ne peut plus être modifiée ni effacée.", tech: "Réseau Hyperledger Besu, consensus QBFT." },
  bloc: { group: "chain", term: "Bloc", def: "Une page du registre. Un nouveau bloc est ajouté toutes les 2 secondes, avec les inscriptions arrivées entre-temps ; il peut être vide." },
  inscription: { group: "chain", term: "Inscription", def: "Une action signée et enregistrée dans un bloc : création d'un lot, étape, mesure, réception, litige, changement de règles.", tech: "Une transaction envoyée au Smart Contract." },
  empreinte: { group: "chain", term: "Empreinte", def: "Un code calculé à partir d'un contenu. Changer une seule lettre du contenu change toute l'empreinte : c'est ce qui rend une modification visible.", tech: "Un hash (keccak256 pour les données, hash d'en-tête pour les blocs)." },
  lien: { group: "chain", term: "Lien entre blocs", def: "Chaque bloc porte l'empreinte du bloc précédent. Modifier un ancien bloc casserait tous les liens qui le suivent." },
  signature: { group: "chain", term: "Signature", def: "La preuve qu'une action vient bien du compte qui la revendique. Personne d'autre ne peut signer à sa place.", tech: "Signature ECDSA de la transaction avec la clé privée du compte." },
  sceau: { group: "chain", term: "Sceau", def: "L'approbation d'un bloc par un validateur. Un bloc est scellé quand assez de validateurs l'ont approuvé ; il ne peut plus changer.", tech: "Les « committed seals » QBFT, rangés dans le champ extraData du bloc." },
  validateur: { group: "chain", term: "Validateur", def: "Une machine du réseau autorisée à approuver les nouveaux blocs. Les validateurs sont ajoutés ou retirés par un vote." },
  accord: { group: "chain", term: "Accord du réseau", def: "Il faut qu'au moins deux tiers des validateurs soient en ligne et d'accord pour ajouter un bloc. Sinon le réseau se met en pause, sans rien perdre.", tech: "Consensus QBFT : quorum de ⌈2n/3⌉ validateurs." },
  pause: { group: "chain", term: "Réseau en pause", def: "Trop de validateurs sont hors ligne pour approuver un bloc. Les actions attendent en file et sont inscrites dès leur retour." },
  noeud: { group: "chain", term: "Machine (nœud)", def: "Un ordinateur qui fait tourner sa propre copie de la blockchain et l'application. Chaque organisation a la sienne." },
  contrat: { group: "chain", term: "Smart Contract", def: "Le programme qui applique les règles sur la blockchain : qui peut faire quoi, et quand lever une alerte. Il s'exécute à l'identique sur chaque machine.", tech: "Contrat Solidity LogisticsTraceability, déployé une fois à la création du réseau." },
  invitation: { group: "chain", term: "Code d'invitation", def: "La clé qu'une machine membre donne à une nouvelle machine pour qu'elle rejoigne le réseau." },
  fournisseur: { group: "roles", term: "Fournisseur", def: "Crée les lots, imprime leur étiquette à QR Code et garde leurs données privées." },
  transporteur: { group: "roles", term: "Transporteur", def: "Prend le lot en charge, signe chaque étape du transport et envoie les mesures de température." },
  gestionnaire: { group: "roles", term: "Gestionnaire", def: "Valide les demandes d'accès, suit les lots et les alertes, et peut modifier les règles d'un lot en donnant un motif." },
  destinataire: { group: "roles", term: "Destinataire", def: "Reçoit le lot et signe sa réception, conforme ou non conforme (litige)." },
};

// Un mot du glossaire, avec son bouton « ? ». `label` remplace le mot affiché (accord, pluriel…).
const term = (key, label) => {
  const g = GLOSSARY[key];
  if (!g) return esc(label ?? key);
  return `<span class="term">${esc(label ?? g.term.toLowerCase())}<button type="button" class="term-q" data-term="${key}" aria-label="Qu'est-ce que « ${esc(g.term)} » ?" aria-expanded="false">${icon("help")}</button></span>`;
};

// Une seule bulle pour toute la page, placée sous le « ? » qui l'a ouverte.
let termPop = null, termFrom = null;
function openTerm(btn) {
  const g = GLOSSARY[btn.dataset.term];
  if (!g || !btn.getClientRects().length) return; // bouton caché : rien à placer
  if (!termPop) {
    termPop = document.createElement("div");
    termPop.id = "term-pop";
    termPop.className = "term-pop";
    termPop.setAttribute("popover", "");
    termPop.setAttribute("role", "dialog");
    termPop.addEventListener("toggle", (e) => {
      if (e.newState === "closed" && termFrom) { termFrom.setAttribute("aria-expanded", "false"); termFrom = null; }
    });
    document.body.append(termPop);
  }
  if (termFrom === btn && termPop.matches(":popover-open")) { termPop.hidePopover(); return; }
  termPop.setAttribute("aria-label", g.term);
  // Page publique : ni lien vers le glossaire de l'application, ni ligne technique (pas de Vue blockchain).
  const inApp = document.body.dataset.view !== undefined && !document.body.classList.contains("public");
  const glossaryLink = inApp;
  termPop.innerHTML = `<p class="term-title">${esc(g.term)}</p><p>${esc(g.def)}</p>${g.tech && inApp ? `<p class="term-tech tech">${esc(g.tech)}</p>` : ""}
    ${glossaryLink ? `<a class="term-more" href="#glossaire/${btn.dataset.term}">${icon("book")}Tout le glossaire</a>` : ""}`;
  if (termPop.matches(":popover-open")) termPop.hidePopover();
  termPop.showPopover();
  termFrom = btn;
  btn.setAttribute("aria-expanded", "true");
  placeTerm();
}
function placeTerm() {
  if (!termFrom || !termPop?.matches(":popover-open")) return;
  const r = termFrom.getBoundingClientRect(), w = termPop.offsetWidth, h = termPop.offsetHeight;
  const left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2));
  const below = r.bottom + 6 + h <= innerHeight - 8 || r.top - 6 - h < 8;
  termPop.style.left = `${left}px`;
  termPop.style.top = `${below ? r.bottom + 6 : r.top - 6 - h}px`;
}
document.addEventListener("click", (e) => {
  const b = e.target.closest(".term-q");
  if (b) { e.preventDefault(); e.stopPropagation(); openTerm(b); return; }
  if (e.target.closest(".term-more") && termPop?.matches(":popover-open")) termPop.hidePopover();
}, true);
addEventListener("scroll", placeTerm, { passive: true, capture: true });
addEventListener("hashchange", () => { if (termPop?.matches(":popover-open")) termPop.hidePopover(); });
addEventListener("resize", placeTerm);
// Les « ? » écrits directement dans le HTML reçoivent leur icône au chargement.
document.querySelectorAll(".term-q:empty").forEach((b) => { b.innerHTML = icon("help"); });
