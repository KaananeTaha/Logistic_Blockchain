// Interface unique de l'application. Elle suit trois états :
//   1. machine vierge        → assistant « créer / rejoindre un réseau » ;
//   2. nœud démarré          → connexion ou création d'un compte utilisateur ;
//   3. utilisateur connecté  → l'accueil de son rôle (lu sur la blockchain), les lots, les alertes, le réseau, le registre.
// Après chaque action signée, un résultat s'affiche dans la carte de l'action ; le détail technique
// (« coulisses ») est replié en vue métier et ouvert en vue blockchain.
const $ = (id) => document.getElementById(id);
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

let state = {};         // /api/state : phase de la machine
let user = null;        // compte connecté (rôle lu on-chain)
let localAccounts = []; // comptes enregistrés sur cette machine
let members = [], lots = [], net = null;
let netStatus = null;     // /api/network/status : quorum, validateurs en ligne, adresse des QR Codes
let lotsLoaded = false;   // tant que faux, un lien collé ne peut pas encore être reconnu
let pendingPick = null;   // lien collé avant le chargement des lots : traité dès qu'ils arrivent
let waiting = [];         // actions envoyées depuis une page précédente, pas encore inscrites
let loginDrawn = false;   // la liste des comptes doit être dessinée dès le premier chargement
let txCount = 8;          // explorateur : nombre de blocs à transactions affichés
// Lien « agir sur ce lot » venu de la page publique (/?lot=0x…) : gardé le temps de se connecter,
// puis ouvert dans l'accueil du rôle (transporteur, destinataire, gestionnaire).
const session = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch { return null; } };
let deepLot = /^0x[0-9a-fA-F]{64}$/.test(new URLSearchParams(location.search).get("lot") || "") ? new URLSearchParams(location.search).get("lot") : session("deep-lot");
if (deepLot) { session("deep-lot", deepLot); history.replaceState(null, "", location.pathname); }
let mode = store("mode") === "technical" ? "technical" : "operator";
const filters = { lots: { q: "", f: "all" } };
let loginPick = store("last-account"); // compte choisi dans la liste de connexion

const nameOf = (addr) => members.find((m) => m.address.toLowerCase() === String(addr).toLowerCase())?.name || short(addr);
const roleBadge = (role) => (role ? `<span class="badge role">${ROLE_LABELS[role]}</span>` : '<span class="badge warn">Aucun rôle</span>');
const lotById = (id) => lots.find((l) => l.id.toLowerCase() === String(id).toLowerCase()); // les événements donnent l'id en minuscules
const lotTitle = (l) => `${l.nature} × ${l.quantity}`;
const isOverdue = (l) => l.status < 5 && Date.now() / 1000 > l.deadline;
const hasProblem = (l) => l.coldChainBreach || l.late || isOverdue(l);
// Réseau en pause : moins de validateurs en ligne que le quorum, aucun bloc ne peut être produit.
const paused = () => Boolean(netStatus && netStatus.validators > 1 && netStatus.validatorsOnline < netStatus.quorum);
const pauseText = () => `${plural(netStatus.validatorsOnline, "validateur en ligne", "validateurs en ligne")} sur ${netStatus.validators}, il en faut ${netStatus.quorum}`;
// ───────────── Vue métier / Vue blockchain ─────────────
function applyMode() {
  document.documentElement.dataset.mode = mode;
  document.querySelectorAll("[data-set-mode]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.setMode === mode)));
  updateHeader();
  layoutRail();
}
document.querySelectorAll("[data-set-mode]").forEach((b) => b.onclick = () => {
  mode = b.dataset.setMode;
  store("mode", mode);
  applyMode();
});

// Pastille du réseau : en-tête sur grand écran, pied du menu sur téléphone.
function updateHeader() {
  let html = "";
  if (state.phase === "ready") {
    const name = net?.name || state.network || "";
    const p = state.synced && paused();
    const label = !state.synced ? "synchronisation…" : p ? "en pause" : "";
    html = `<span class="dot ${!state.synced ? "warn" : p ? "bad" : "ok"}" aria-hidden="true"></span><span class="net-name">${esc(name)}</span>`
      + (label ? `<span class="net-state">${label}</span>` : "")
      + (net && state.synced ? `<span class="tech net-block num" title="${esc(networkLabel(net))}">bloc #${fmtN(tip()?.number ?? net.block)}</span>` : "");
  }
  for (const id of ["network", "network-nav"]) {
    const el = $(id);
    if (patch(el, html)) el.classList.toggle("bad", html.includes("dot bad"));
    if (el) el.hidden = !html;
  }
}

// Trois écrans : attente (démarrage, création), assistant de configuration, application. Le menu latéral
// n'existe que dans l'application.
function view(name) {
  for (const v of ["wait", "setup", "app"]) $(`view-${v}`).hidden = v !== name;
  const was = document.body.dataset.view;
  document.body.dataset.view = name;
  if (was !== name) layoutRail();
}

// ───────────── Aiguillage : une adresse par section (#accueil, #lots, #lots/0x…), le bouton Retour fonctionne ─────────────
const ROUTES = {
  accueil: { label: "Accueil", icon: "home" },
  lots: { label: "Lots", icon: "lots", needs: "user" },
  alertes: { label: "Alertes", icon: "alerts", needs: "user" },
  reseau: { label: "Réseau", icon: "network" },
  registre: { label: "Registre", icon: "ledger", needs: "synced" },
  glossaire: { label: "Glossaire", icon: "book", foot: true },
  tutoriel: { label: "Tutoriel", icon: "education", foot: true },
  compte: { needs: "user", hidden: true },
};
const baseOf = (r) => r.split("/")[0];
// Dossier d'un lot : #lots/<identifiant du lot>.
const lotOf = (r) => /^lots\/(0x[0-9a-fA-F]{64})$/.exec(r)?.[1] || null;
const routeOk = (r) => {
  const b = baseOf(r);
  if (r.includes("/") && !lotOf(r) && blockRoute(r) === null && !/^glossaire\/\w+$/.test(r)) return false;
  return Boolean(ROUTES[b]) && (ROUTES[b].needs === "user" ? Boolean(user) && state.synced
    : ROUTES[b].needs === "synced" ? state.synced : true);
};
// La page affichée pour une adresse. Accueil : la connexion, le rôle de la personne, ou son compte tant
// qu'aucun rôle n'est validé.
function panelOf(r) {
  if (lotOf(r)) return "lot";
  if (blockRoute(r) !== null) return "chain";
  if (r === "accueil") return !user ? "login" : user.role && state.synced ? user.role : "account";
  if (baseOf(r) === "glossaire") return "glossary";
  return { lots: "lots", alertes: "alerts", reseau: "network", registre: "chain", compte: "account", tutoriel: "tutorial" }[r];
}
const readRoute = () => decodeURIComponent(location.hash.slice(1)) || "accueil";
let route = readRoute();
const tabOf = () => panelOf(route);

function go(r) {
  if (location.hash.slice(1) !== r) location.hash = r; // hashchange fait le reste
  else { route = r; show(); refresh(); }
}
addEventListener("hashchange", () => {
  route = readRoute();
  closeNav();
  show();
  window.scrollTo(0, 0);
  $("main").focus({ preventScroll: true });
  refresh();
});

// Compteurs du menu : ce qui attend une décision, pas un total décoratif.
function navCounts() {
  if (!user || !state.synced) return {};
  const open = lots.filter((l) => l.status < 5);
  const counts = { alertes: [open.filter((l) => l.coldChainBreach || l.late).length, "lots en cours avec une alerte"] };
  if (user.role === "manager") counts.accueil = [inboxItems().length, "à traiter"];
  if (user.role === "recipient") counts.accueil = [open.filter(mineAsRecipient).length, "livraisons à réceptionner"];
  return counts;
}

function show() {
  if (!routeOk(route)) {
    route = "accueil";
    history.replaceState(null, "", "#accueil");
  }
  const counts = navCounts();
  patch($("nav-list"), Object.entries(ROUTES).filter(([k, r]) => !r.hidden && routeOk(k)).map(([k, r]) => {
    const [n, what] = counts[k] || [0];
    return `<li${r.foot ? ' class="nav-foot"' : ""}><a class="nav-item" href="#${k}" data-route="${k}" title="${r.label}">${icon(r.icon)}<span class="nav-label">${r.label}</span>`
      + (n ? `<span class="count${k === "alertes" ? " bad" : ""}" aria-hidden="true">${n}</span><span class="sr-only"> (${n} ${what})</span>` : "") + "</a></li>";
  }).join(""));
  // Le dossier d'un lot appartient à la section Lots : elle reste marquée dans le menu.
  $("nav-list").querySelectorAll("[data-route]").forEach((a) => {
    if (a.dataset.route === route) a.setAttribute("aria-current", "page");
    else if (a.dataset.route === baseOf(route)) a.setAttribute("aria-current", "true");
    else a.removeAttribute("aria-current");
  });
  const tab = tabOf();
  document.querySelectorAll("[data-panel]").forEach((p) => { p.hidden = p.dataset.panel !== tab; });
  if (tab === "glossary") showGlossary();
  if (tab === "tutorial") Tuto.page();
  if (tab !== "lot" && document.title !== "Traçabilité logistique") document.title = "Traçabilité logistique";
  renderAccountMenu();
}

// Menu sur téléphone : un tiroir derrière le bouton, fermé par Échap, le voile ou un choix.
function openNav(open) {
  document.body.classList.toggle("nav-open", open);
  $("nav-toggle").setAttribute("aria-expanded", String(open));
  $("nav-toggle").setAttribute("aria-label", open ? "Fermer le menu" : "Ouvrir le menu");
  $("nav-toggle").innerHTML = icon(open ? "close" : "menu");
  $("scrim").hidden = !open;
  if (open) $("nav-list").querySelector("a")?.focus();
}
const closeNav = () => { if (document.body.classList.contains("nav-open")) openNav(false); };
$("nav-toggle").innerHTML = icon("menu");
$("nav-toggle").onclick = () => openNav(!document.body.classList.contains("nav-open"));
$("scrim").onclick = closeNav;
addEventListener("keydown", (e) => { if (e.key === "Escape" && document.body.classList.contains("nav-open")) { closeNav(); $("nav-toggle").focus(); } });

// ───────────── Menu du compte ─────────────
const initials = (name) => String(name || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
function renderAccountMenu() {
  $("account-btn").hidden = !user;
  $("login-link").hidden = Boolean(user) || panelOf(route) === "login";
  patch($("login-link"), `${icon("login")}<span>Se connecter</span>`);
  if (!user) {
    try { $("account-menu").hidePopover(); } catch { /* déjà fermé */ }
    return;
  }
  patch($("account-btn"), `<span class="avatar" aria-hidden="true">${esc(initials(user.name))}</span><span class="account-name">${esc(user.name)}</span>${icon("chevron", "chev")}<span class="sr-only">, menu du compte</span>`);
  patch($("account-menu"), `<div class="menu-head"><span class="avatar big" aria-hidden="true">${esc(initials(user.name))}</span>
      <div><p class="menu-name">${esc(user.name)}</p>${roleBadge(user.role)}${user.requested ? ' <span class="badge neutral">demande en attente</span>' : ""}
      <p class="menu-addr">${hashChip(user.address)}</p></div></div>
    <ul class="menu-items">
      <li><a href="#compte" data-menu>${icon("user")}Mon compte</a></li>
      <li><button type="button" data-logout="switch">${icon("switchUser")}Changer de compte</button></li>
      <li><button type="button" data-logout="out">${icon("logout")}Se déconnecter</button></li>
    </ul>
    <div class="menu-mode"><p class="menu-label">Niveau de détail</p><div class="mode-switch" role="group" aria-label="Niveau de détail">
      <button type="button" data-set-mode="operator" aria-pressed="${mode === "operator"}">Vue métier</button><button type="button" data-set-mode="technical" aria-pressed="${mode === "technical"}">Vue blockchain</button></div></div>`);
}
$("account-menu").addEventListener("click", async (e) => {
  const m = e.target.closest("[data-set-mode]");
  if (m) { mode = m.dataset.setMode; store("mode", mode); applyMode(); renderAccountMenu(); return; }
  if (e.target.closest("[data-menu]")) $("account-menu").hidePopover();
  const out = e.target.closest("[data-logout]");
  if (!out) return;
  $("account-menu").hidePopover();
  await api("/auth/logout", {}).catch(() => {});
  $("account-outcome").innerHTML = "";
  if (out.dataset.logout === "switch") loginPick = null;
  go("accueil");
  await refresh();
  if (out.dataset.logout === "switch") document.querySelector("#login-accounts input")?.focus();
});

// ───────────── Boucle principale (toutes les 3 s) ─────────────
let busy = false, again = false;
async function refresh() {
  if (busy) { again = true; return; }
  busy = true;
  try { await load(); } finally {
    busy = false;
    if (again) { again = false; refresh(); }
  }
}

// Bandeaux de l'application : horloge, synchronisation, réseau en pause, actions en attente.
function drawBanner() {
  patch($("banner"), (state.warning ? `<div class="banner" role="status">${icon("alert")}<span>${esc(state.warning)}</span></div>` : "") + (state.synced ? ""
    : `<div class="banner" role="status">${icon("clock")}<span>Ce nœud n'a pas encore rattrapé la blockchain du réseau. Dès qu'il sera connecté à un autre nœud, la synchronisation se fera seule : suivez-la sur la page Réseau.</span></div>`)
    + (state.synced && paused() ? `<div class="banner bad" role="status">${icon("alert")}<span><b>Le réseau est en pause.</b> ${pauseText()} pour valider de nouvelles inscriptions : vos actions attendront leur retour. Détails sur la page Réseau.</span></div>` : "")
    + (waiting.length ? `<div class="banner" role="status">${icon("clock")}<span>${waiting.length > 1 ? `${waiting.length} actions envoyées attendent` : "Une action envoyée attend"} d'être inscrite${waiting.length > 1 ? "s" : ""} sur la blockchain. Un avis s'affichera ici dès l'inscription.</span></div>` : ""));
}

async function load() {
  try {
    state = await api("/state");
  } catch {
    view("wait");
    $("wait-title").textContent = "Application injoignable";
    $("wait-message").textContent = "Le service s'est arrêté sur cette machine. Relancez-le (npm start, ou double-clic sur Lancer), puis rechargez la page.";
    return;
  }
  if (state.phase === "setup") { session("setup-job", null); return renderSetup(); }
  if (state.phase !== "ready") return renderWait();
  session("setup-job", null);

  view("app");
  netStatus = await api("/network/status").then((r) => { lastOk = Date.now(); return r; }).catch(() => netStatus);
  drawRail();
  drawBanner();
  let failure = null;
  try {
    const me = await api("/auth/me");
    const changed = JSON.stringify([user, localAccounts]) !== JSON.stringify([me.user, me.accounts]);
    user = me.user;
    localAccounts = me.accounts;
    if (changed || !loginDrawn) { loginDrawn = true; show(); }
    renderLogin();

    if (state.synced) {
      // Une liste de lots illisible ne doit pas vider les pages Réseau et Registre : on affiche le
      // reste, puis l'erreur.
      const [n, m, l] = await Promise.all([api("/network"), api("/members"),
        api("/lots").catch((e) => { failure = new Error(`Lots illisibles : ${e.message}`); return null; })]);
      net = n;
      members = m;
      if (l) { lots = l; lotsLoaded = true; }
      await checkWaiting();
      drawBanner();
      show(); // un rôle vient peut-être d'être attribué
      renderLogin(); // les rôles des comptes viennent de l'annuaire
      fillRecipients();
      // Lien collé avant le chargement : traité maintenant que la liste des lots est remplie.
      if (pendingPick) { const id = pendingPick; pendingPick = null; if (pickLot(id)) $("carrier-link").value = ""; }
      if (deepLot && user?.role && lotsLoaded) openDeepLot();
      // Une lecture qui échoue s'affiche dans la page concernée, pas dans un bandeau global.
      const renders = {
        supplier: renderSupplier, carrier: renderCarrierHome, manager: renderManager, recipient: renderRecipientHome,
        lots: () => renderLotTable(), lot: renderLot, alerts: renderAlerts, chain: renderChain,
      };
      const tab = tabOf();
      if (renders[tab]) await guarded(tab, renders[tab]);
    } else {
      net = null;
      show();
    }
    updateHeader();
    renderAccount();
    await loadNotes();
    if (tabOf() === "network") await guarded("network", renderNetwork);
    if (failure) throw failure;
  } catch (e) {
    patch($("banner"), `<div class="banner bad" role="alert">${icon("alert")}<span>${esc(humanError(e.message))}</span></div>`);
  }
}

async function guarded(name, render) {
  try {
    await render();
    panelError(name, null);
  } catch (e) {
    panelError(name, e);
  }
}
function panelError(name, e) {
  const panel = $(`panel-${name}`);
  if (!panel) return;
  let box = panel.querySelector(":scope > .panel-error");
  if (!e) return box?.remove();
  if (!box) {
    box = document.createElement("div");
    box.className = "panel-error";
    box.setAttribute("role", "alert");
    panel.prepend(box);
  }
  patch(box, `<p class="callout bad">${icon("alert")}<span><b>Lecture impossible.</b> ${esc(humanError(e.message))}</span></p>`);
}

// Création ou adhésion : étapes, temps écoulé et durée habituelle, au lieu d'un compteur muet.
const SETUP_STEPS = {
  create: [["Démarrage du nœud de cette machine", /Téléchargement|Extraction|Démarrage du nœud/], ["Production du premier bloc", /premier bloc/],
    ["Installation des règles communes (le Smart Contract)", /Déploiement/]],
  join: [["Contact de la machine qui invite", /Contact de/], ["Recherche des autres nœuds", /Recherche des autres/],
    ["Démarrage du nœud de cette machine", /Téléchargement|Extraction|Démarrage du nœud/]],
};
const SETUP_USUAL = { create: [45, "d'habitude 30 à 45 secondes"], join: [60, "d'habitude 30 à 60 secondes, puis la copie de la blockchain continue en arrière-plan"] };
function renderWait() {
  view("wait");
  let job = null;
  try { job = JSON.parse(session("setup-job")); } catch {}
  const steps = state.phase === "starting" && job && SETUP_STEPS[job.flow];
  $("wait-title").textContent = state.phase === "error" ? "Le nœud n'a pas pu démarrer"
    : steps ? (job.flow === "create" ? "Création du réseau…" : "Adhésion au réseau…") : `${state.network || "Démarrage"}…`;
  const download = /Téléchargement|Extraction/.test(state.message || "");
  $("wait-message").textContent = state.error || (!steps || download ? state.message || "" : "");
  if (steps) {
    job.step = Math.max(job.step || 0, steps.findIndex(([, re]) => re.test(state.message || "")));
    session("setup-job", JSON.stringify(job));
    const secs = Math.round((Date.now() - job.at) / 1000);
    patch($("wait-steps"), `<ol class="progress">${steps.map(([label], k) => `<li class="${k < job.step ? "done" : k === job.step ? "now" : ""}">${
      k < job.step ? icon("check") : k === job.step ? '<span class="spin" aria-hidden="true"></span>' : '<span class="todo" aria-hidden="true"></span>'}<span>${label}</span></li>`).join("")}</ol>
      <p class="hint num">${download ? "Premier lancement : le logiciel du nœud se télécharge, comptez quelques minutes."
        : secs <= SETUP_USUAL[job.flow][0] ? `En cours depuis ${secs} s · ${SETUP_USUAL[job.flow][1]}.`
        : `En cours depuis ${secs} s : plus long que d'habitude. Le nœud attend sans doute une réponse du réseau ; si rien ne bouge après quelques minutes, relancez l'application.`}</p>`);
  } else {
    patch($("wait-steps"), "");
  }
  updateHeader();
}

// Lien venu de la page publique d'un lot (/?lot=0x…) : ouvre son dossier une fois connecté.
function openDeepLot() {
  const id = deepLot;
  deepLot = null;
  session("deep-lot", null);
  renderLogin();
  const l = lotById(id);
  if (!l) return toast("Ce lien ne correspond à aucun lot de ce réseau.", { alert: true });
  go(`lots/${l.id}`);
}

// ───────────── Résultat d'une action signée ─────────────
function outcomeBox(host) {
  let box = host.querySelector(":scope > .outcome");
  if (!box) { box = document.createElement("div"); box.className = "outcome"; host.append(box); }
  return box;
}

function renderOutcome(box, { ok, text, block, anomalies = [], warnings = [], steps = [], extra = "" }) {
  const alarm = anomalies.length || warnings.length;
  box.hidden = false;
  box.className = `outcome ${ok ? (alarm ? "warn" : "ok") : "bad"}`;
  box.setAttribute("role", ok && !alarm ? "status" : "alert");
  const seal = ok && block !== undefined ? `<p class="seal">${icon("seal")}<span>Signé avec votre clé · inscrit sur la blockchain<span class="tech"> au bloc&nbsp;#${fmtN(block)}</span></span></p>` : "";
  box.innerHTML = `<div class="outcome-head"><p class="outcome-title">${ok ? (alarm ? icon("alert") : icon("check")) : icon("alert")}<span>${esc(text)}</span></p>
      <button type="button" class="close" aria-label="Fermer ce message">${icon("x")}</button></div>
    ${anomalies.map((a) => `<p class="callout bad">${icon("alert")}<span>Alerte automatique : <b>${esc(a)}</b>.<span class="tech"> Levée par le Smart Contract.</span></span></p>`).join("")}
    ${warnings.map((w) => `<p class="callout warn">${icon("alert")}<span>${w}</span></p>`).join("")}
    ${ok ? seal : '<p class="hint">Rien n\'a été inscrit sur la blockchain.</p>'}
    ${extra}
    ${steps?.length ? `<p class="outcome-more"><button type="button" class="link" data-open-rail>${icon("activity")}Voir en coulisses</button><span class="hint"> : le parcours, de la signature au bloc</span></p>` : ""}`;
  box.querySelector(".close").onclick = () => { box.hidden = true; };
}

// ───────────── Coulisses : le parcours d'une signature, en direct ─────────────
// Vue blockchain : panneau ouvert à droite de chaque page (sur grand écran). Vue métier ou écran étroit :
// tiroir ouvert depuis « Voir en coulisses ». Le parcours est relu toutes les 350 ms pendant l'attente :
// le serveur publie chaque étape dès qu'elle a lieu (voir backend/src/chain.js, send).
const RAIL_KEY = "rail-action";
let railAction = (() => { try { return JSON.parse(session(RAIL_KEY)); } catch { return null; } })();
let railDrawer = false, railOpener = null, railTop = 0;
const wide = matchMedia("(min-width: 1056px)");
const fmtSec = (ms) => `+${(ms / 1000).toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`;
const clockSec = (ms) => new Date(ms).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
const railDocked = () => mode === "technical" && wide.matches && store("rail") !== "closed" && document.body.dataset.view === "app";
// La dernière action appartient au compte qui l'a signée : un autre compte connecté ensuite sur ce
// navigateur ne la voit pas comme la sienne.
const ownAction = () => (railAction && user && String(railAction.who || "").toLowerCase() === user.address.toLowerCase() ? railAction : null);
const myBlock = () => (ownAction()?.state === "done" ? railAction.block : null);
// Le bloc le plus récent connu de cette page : l'en-tête, les indicateurs et la fraîcheur le lisent
// tous ici, pour annoncer le même numéro.
const tip = () => {
  const r = netStatus?.recent?.[0];
  const b = beatData?.latest;
  if (r) return { number: r.number, timestamp: r.timestamp };
  return b ? { number: b.number, timestamp: b.timestamp } : net ? { number: net.block, timestamp: null } : null;
};

function saveRail() { session(RAIL_KEY, railAction ? JSON.stringify(railAction) : null); }

function layoutRail() {
  const docked = railDocked();
  if (docked) railDrawer = false;
  const open = docked || railDrawer;
  document.body.classList.toggle("rail-docked", docked);
  document.body.classList.toggle("rail-drawer", railDrawer);
  $("coulisses").hidden = !open;
  $("rail-scrim").hidden = !railDrawer;
  const b = $("rail-btn");
  b.hidden = document.body.dataset.view !== "app";
  b.setAttribute("aria-expanded", String(open));
  b.setAttribute("aria-label", open ? "Masquer les coulisses" : "Afficher les coulisses");
  b.setAttribute("title", open ? "Masquer les coulisses" : "Afficher les coulisses : ce que fait la blockchain, en direct");
  patch(b, `${icon(open ? "sidePanelClose" : "sidePanel")}<span class="rail-btn-label">Coulisses</span>`);
  if (open) drawRail();
}
function openRail(opener = null) {
  railOpener = opener;
  if (mode === "technical" && wide.matches) store("rail", "open");
  else railDrawer = true;
  layoutRail();
  $("coulisses").focus({ preventScroll: true });
}
function closeRail() {
  if (railDocked()) store("rail", "closed");
  const back = railDrawer && railOpener?.isConnected ? railOpener : null;
  railDrawer = false;
  layoutRail();
  (back || ($("rail-btn").offsetParent ? $("rail-btn") : null))?.focus();
}
$("rail-btn").onclick = () => ($("coulisses").hidden ? openRail($("rail-btn")) : closeRail());
$("rail-close").innerHTML = icon("close");
$("rail-close").onclick = closeRail;
$("rail-scrim").onclick = closeRail;
$("h-coulisses").insertAdjacentHTML("afterbegin", icon("activity"));
addEventListener("keydown", (e) => { if (e.key === "Escape" && railDrawer) closeRail(); });
wide.addEventListener("change", layoutRail);
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-open-rail]");
  if (!b) return;
  const box = b.closest(".outcome");
  if (box?.railAction) { railAction = box.railAction; saveRail(); }
  openRail(b);
});

// Cinq temps, toujours dans cet ordre ; une étape refusée par le contrat arrête le parcours.
function pipeGroups(a) {
  const steps = a.steps || [];
  const by = (...ph) => steps.filter((s) => ph.includes(s.phase));
  const blk = by("block")[0];
  const signer = by("sign")[0]?.title.replace(/^Signée par /, "").replace(/ \(.*\)$/, "");
  return [
    { k: "prep", ic: "edit", label: "Préparée", st: by("prepare", "build"), note: (s) => s.map((x) => x.title).join(" · ") },
    { k: "sign", ic: "key", label: signer ? `Signée par ${signer}` : "Signature avec votre clé", st: by("sign"), note: () => "Clé privée restée sur cette machine" },
    { k: "send", ic: "send", label: "Diffusée au réseau", st: by("broadcast"), note: () => "Transmise aux autres nœuds" },
    { k: "ok", ic: "checkFilled", label: blk ? `Approuvée par ${blk.quorum} validateur${blk.quorum > 1 ? "s" : ""} sur ${blk.validators}` : "Approbation par les validateurs",
      st: by("execute"), note: () => "Contrôles du Smart Contract passés sur chaque nœud" },
    { k: "block", ic: "block", label: blk ? `Inscrite au bloc #${fmtN(blk.block)}` : "Inscription dans un bloc", st: by("block", "events"),
      note: () => (blk?.proposer ? `Bloc proposé par ${blk.proposer}` : "") },
  ];
}
function pipeline(a, { compact = false } = {}) {
  const steps = a.steps || [];
  const t0 = steps[0]?.at || a.at;
  const refused = steps.find((s) => s.phase === "refused");
  const groups = pipeGroups(a);
  let cut = false;
  const items = groups.map((g) => {
    let state = g.st.length ? "done" : "todo";
    if (state === "todo" && !cut) {
      cut = true;
      state = refused && g.k === "sign" ? "bad" : a.state === "failed" ? "bad" : a.state === "pending" ? "now" : "todo";
    } else if (state === "todo" && (refused || a.state === "failed")) state = "skip";
    const label = state === "bad" ? (refused ? "Refusée par le Smart Contract" : "Interrompue") : state === "skip" ? g.label.replace(/^Inscription dans un bloc$/, "Non inscrite") : g.label;
    const ic = state === "done" ? icon(g.ic) : state === "now" ? '<span class="spin" aria-hidden="true"></span>' : state === "bad" ? icon("error") : icon(g.ic);
    if (compact) return `<li class="${state}">${ic}<span>${label}</span></li>`;
    const raw = [...g.st, ...(state === "bad" && refused ? [refused] : [])];
    const alertEv = g.k === "block" && g.st.some((s) => s.kind === "bad");
    const note = state === "bad" ? esc(refused ? humanError(/« (.*) »/.exec(refused.detail)?.[1] || "") : a.error || "")
      : state === "now" ? (g.k === "ok" && paused() ? `Réseau en pause : ${pauseText()}` : "En cours…") : state === "done" ? esc(g.note(g.st)) : "";
    return `<li class="pipe-step ${state}">${ic}<div class="pipe-body"><p class="pipe-label"><span>${label}</span>${state === "done" ? `<time class="num">${fmtSec(g.st[0].at - t0)}</time>` : ""}</p>
      ${note ? `<p class="pipe-note">${note}</p>` : ""}
      ${alertEv ? `<p class="pipe-alert">${icon("alert")}Alerte levée par le Smart Contract</p>` : ""}
      ${raw.length ? `<details class="raw"><summary>Données brutes</summary>${raw.map((s) => `<p class="raw-title">${esc(s.title)}</p><pre>${esc(s.detail)}</pre>${s.phase === "build" ? glossCall(s.detail) : ""}`).join("")}</details>` : ""}</div></li>`;
  });
  return compact ? `<ol class="mini-pipe" aria-hidden="true">${items.join("")}</ol>` : `<ol class="pipe">${items.join("")}</ol>`;
}

function drawRail() {
  if ($("coulisses").hidden) return;
  const a = ownAction();
  const st = a && { pending: ["", "En cours"], done: ["ok", "Inscrite"], failed: ["bad", "Non inscrite"] }[a.state];
  // Les détails ouverts (« Données brutes ») le restent quand le parcours avance.
  const open = [...$("rail-action").querySelectorAll(".pipe-step")].map((li) => Boolean(li.querySelector("details[open]")));
  patch($("rail-action"), a ? `<p class="rail-what">${esc(a.text)}</p>
      <p class="rail-meta"><span class="rail-state ${st[0]}">${st[1]}</span> · signée à ${clockSec(a.at)}</p>
      ${pipeline(a)}`
    : `<p class="rail-empty">Aucune action signée depuis ce navigateur. Créez un lot, enregistrez une étape ou une mesure : son parcours s'affiche ici, de la signature au bloc.</p>`);
  $("rail-action").querySelectorAll(".pipe-step").forEach((li, i) => { if (open[i]) li.querySelector("details")?.setAttribute("open", ""); });
  const recent = netStatus?.recent || [];
  const top = recent[0]?.number || 0;
  const mine = myBlock();
  patch($("rail-blocks"), recent.slice(0, 8).map((b) => `<li class="${b.txCount ? "has-tx" : ""}${b.number === mine ? " mine" : ""}${railTop && b.number > railTop ? " new" : ""}">
      <a href="#registre/${b.number}"><span class="rb-n num">#${fmtN(b.number)}</span><span class="rb-what">${b.number === mine ? "votre action" : b.txCount ? plural(b.txCount, "inscription", "inscriptions") : "vide"}</span>
      <span class="rb-who">${esc(b.proposer || short(b.validator))}</span><time class="num">${clockSec(b.timestamp * 1000)}</time></a></li>`).join("")
    || '<li class="rail-empty">Lecture des blocs…</li>');
  if (top) railTop = top;
}

// Une action signée commence : le parcours s'ouvre et se remplit au fil des étapes.
function railStart(id, text) {
  railAction = { id, text, state: "pending", steps: [], at: Date.now(), who: user?.address || "" };
  saveRail();
  drawRail();
}
function railUpdate(id, patchWith) {
  if (railAction?.id !== id) return;
  Object.assign(railAction, patchWith);
  saveRail();
  drawRail();
}

// Actions envoyées et pas encore inscrites, gardées dans le navigateur : si la page est rechargée ou
// fermée pendant l'attente (réseau en pause), le résultat est retrouvé auprès du serveur et annoncé.
const WAITING_KEY = "pending-actions";
const inflight = new Set(); // actions dont cette page attend elle-même la réponse
const savedWaiting = () => { try { return JSON.parse(store(WAITING_KEY) || "[]"); } catch { return []; } };
const saveWaiting = (list) => store(WAITING_KEY, JSON.stringify(list));
async function checkWaiting() {
  const keep = [];
  for (const a of savedWaiting()) {
    if (inflight.has(a.id)) { keep.push(a); continue; }
    const r = await api(`/actions/${a.id}`).catch(() => ({ state: "unknown" }));
    if (r.state === "done") toast(`${inscribed(r.block)} : ${a.text}`);
    else if (r.state === "failed") toast(`Non inscrit : ${humanError(r.error)}`, { alert: true });
    else if (r.state === "pending" || Date.now() - a.at < 120e3) keep.push(a); // inconnue : le serveur a redémarré
  }
  saveWaiting(keep);
  waiting = keep.filter((a) => !inflight.has(a.id));
}

const inscribed = (block) => (mode === "technical" ? `Inscrit au bloc #${block}` : "Inscrit sur la blockchain");

// Exécute une action signée par le compte connecté et affiche son résultat dans la carte concernée.
// `lot` : lot concerné. Le résultat est masqué si un autre lot est choisi ensuite (voir staleOutcomes).
async function act(button, fn, { describe = () => "Transaction inscrite sur la blockchain.", slot, extra, lot } = {}) {
  if (paused()) {
    const go = await confirmAction({
      title: "Le réseau est en pause",
      body: `<p>${pauseText()} pour inscrire un bloc. Votre action partira en file d'attente : elle ne sera inscrite qu'à leur retour.</p>
        <p class="hint">Vous pourrez fermer la page : un avis s'affichera dès l'inscription.</p>`,
      ok: "Envoyer quand même",
    });
    if (!go) return;
  }
  hideToast();
  const box = outcomeBox(slot || button.closest(".card"));
  if (lot) box.dataset.lot = lot; else delete box.dataset.lot;
  const label = button.innerHTML;
  const id = crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
  let summary = "action envoyée";
  try { summary = describe({}); } catch {}
  let dismissed = false, lost = false;
  button.disabled = true;
  button.setAttribute("aria-busy", "true");
  button.innerHTML = '<span class="spin" aria-hidden="true"></span>Signature et envoi…';
  box.hidden = false;
  box.className = "outcome pending";
  box.setAttribute("role", "status");
  railStart(id, summary);
  box.railAction = railAction;
  box.innerHTML = `<div class="outcome-head"><p class="outcome-title"><span class="spin" aria-hidden="true"></span><span>Signature avec votre clé, puis inscription sur la blockchain…</span></p>
      <button type="button" class="close" aria-label="Fermer ce message : l'action continue">${icon("x")}</button></div>
    ${pipeline(railAction, { compact: true })}
    <p class="hint">${paused() ? `Réseau en pause (${pauseText()}) : l'action attend leur retour pour être inscrite.` : "Quelques secondes : le temps que les validateurs approuvent l'inscription."}</p>`;
  box.querySelector(".close").onclick = () => { dismissed = true; box.hidden = true; };
  // Au-delà de 10 s, ce n'est plus « quelques secondes » : on dit pourquoi, et que l'on peut partir.
  const slow = setTimeout(() => {
    const hint = box.querySelector(":scope > .hint");
    if (box.classList.contains("pending") && hint) hint.textContent = paused()
      ? `Le réseau est en pause (${pauseText()}). L'action reste en file et sera inscrite dès leur retour. Vous pouvez fermer ce message ou la page : un avis s'affichera à l'inscription.`
      : "Plus long que d'habitude : les validateurs n'ont pas encore approuvé l'inscription. L'action reste en file ; vous pouvez fermer ce message, un avis s'affichera à l'inscription.";
  }, 10000);
  inflight.add(id);
  saveWaiting([...savedWaiting(), { id, text: summary, at: Date.now() }]);
  // Les étapes arrivent du serveur au fil de l'eau : le parcours se remplit pendant l'attente.
  const live = setInterval(async () => {
    const st = await api(`/actions/${id}`).catch(() => null);
    if (!st?.steps || railAction?.id !== id || railAction.state !== "pending") return;
    railUpdate(id, { steps: st.steps });
    const mini = box.querySelector(".mini-pipe");
    if (mini && box.classList.contains("pending")) mini.outerHTML = pipeline(railAction, { compact: true });
  }, 350);
  try {
    api.actionId = id; // lu par le premier appel api() de fn, fait avant toute attente
    const pending = fn();
    api.actionId = null;
    const r = await pending;
    const anomalies = (r.anomalies || []).map(anomalyLabel);
    // Le contrat ne lève l'alerte qu'à la première rupture : une mesure hors plage ensuite ne doit
    // pas pour autant s'afficher en vert.
    const warnings = r.outOfRange && !anomalies.length
      ? [`Mesure hors de la plage tolérée (${fmtTemp(r.outOfRange.min)} à ${fmtTemp(r.outOfRange.max)}). La rupture de la chaîne du froid est déjà inscrite pour ce lot : pas de nouvelle alerte.`] : [];
    clearInterval(live);
    railUpdate(id, { state: "done", steps: r.steps || railAction?.steps || [], block: r.block, text: describe(r) });
    renderOutcome(box, { ok: true, text: describe(r), block: r.block, anomalies, warnings, steps: r.steps, extra: extra ? extra(r) : "" });
    box.railAction = railAction;
    // Le résultat s'affiche dans la carte ; l'avis ne sert que si elle a été fermée pendant l'attente.
    if (dismissed) toast(anomalies.length ? `Alerte automatique : ${anomalies.join(", ")}. ${describe(r)}` : `${inscribed(r.block)} : ${describe(r)}`, { alert: anomalies.length > 0 });
    await refresh();
    return r;
  } catch (e) {
    api.actionId = null;
    // Requête coupée (page rechargée ou quittée, service injoignable) : la transaction a pu partir.
    // On garde l'action dans la liste d'attente ; la page suivante saura si elle a été inscrite.
    lost = e instanceof TypeError;
    clearInterval(live);
    railUpdate(id, lost ? { state: "pending" } : { state: "failed", error: e.message, steps: e.steps || railAction?.steps || [] });
    box.railAction = railAction;
    renderOutcome(box, lost
      ? { ok: false, text: "Liaison avec le service interrompue : l'action a peut-être été envoyée. Un avis s'affichera si elle est inscrite." }
      : { ok: false, text: e.message, steps: e.steps });
    if (dismissed && !lost) toast(`Non inscrit : ${e.message}`, { alert: true });
  } finally {
    clearInterval(live);
    clearTimeout(slow);
    inflight.delete(id);
    if (!lost) saveWaiting(savedWaiting().filter((a) => a.id !== id));
    button.disabled = false;
    button.removeAttribute("aria-busy");
    button.innerHTML = label;
    box.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "nearest" });
  }
}

// Résultats d'action restés sous un formulaire alors qu'un autre lot est maintenant choisi : masqués.
function staleOutcomes(container, lotId) {
  container.querySelectorAll(".outcome[data-lot]").forEach((b) => { if (b.dataset.lot !== lotId) b.hidden = true; });
}

// Confirmation des actions définitives ou lourdes de conséquences.
function confirmAction({ title, body, ok, danger = false }) {
  const d = $("confirm");
  $("confirm-title").textContent = title;
  $("confirm-body").innerHTML = body;
  $("confirm-ok").textContent = ok;
  $("confirm-ok").className = danger ? "danger" : "";
  // Un champ obligatoire dans le dialogue (motif, case « j'ai vérifié ») bloque la validation.
  const sync = () => { $("confirm-ok").disabled = [...$("confirm-body").querySelectorAll("input, textarea, select")].some((f) => !f.checkValidity()); };
  $("confirm-body").oninput = $("confirm-body").onchange = sync;
  sync();
  d.returnValue = "";
  d.showModal();
  return new Promise((res) => d.addEventListener("close", () => res(d.returnValue === "ok"), { once: true }));
}

// ───────────── Saisie : échéances, mots de passe ─────────────
const toLocalInput = (ms) => new Date(ms - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const minutesUntil = (value) => Math.round((new Date(value) - Date.now()) / 60000);

document.addEventListener("click", (e) => {
  const q = e.target.closest("[data-quick]");
  if (!q) return;
  const input = $(q.dataset.for);
  input.value = toLocalInput(Date.now() + q.dataset.quick * 60000);
  input.setCustomValidity("");
  input.dispatchEvent(new Event("input", { bubbles: true }));
});

function checkDeadline(input) {
  input.setCustomValidity(input.value && minutesUntil(input.value) < 1 ? "Choisissez une échéance dans le futur." : "");
}
function checkRange(min, max) {
  max.setCustomValidity(min.value !== "" && max.value !== "" && +min.value > +max.value ? "Le maximum doit être supérieur ou égal au minimum." : "");
}
function checkPasswords(form) {
  form.password2.setCustomValidity(form.password2.value && form.password.value !== form.password2.value ? "Les deux mots de passe ne correspondent pas." : "");
}
for (const f of [$("create-network"), $("register-form")]) f.addEventListener("input", () => checkPasswords(f));

// ───────────── 1. Assistant de configuration ─────────────
let setupDrawn = false, setupFailure = "";
function renderSetup() {
  view("setup");
  updateHeader();
  const err = state.error || setupFailure;
  patch($("setup-error"), err ? `<div class="result bad">${esc(err)}</div>` : "");
  $("setup-forms").hidden = !state.local;
  $("setup-tools").textContent = !state.local
    ? `La configuration se fait depuis la machine elle-même, à l'adresse http://localhost:${location.port || 80}.`
    : state.besuInstalled ? "Le logiciel du nœud est déjà installé : il démarrera en quelques secondes."
    : "Le logiciel du nœud (Besu et Java, environ 250 Mo) sera téléchargé au premier démarrage, en quelques minutes. Rien n'est installé dans le système.";
  if (setupDrawn || !state.local) return;
  setupDrawn = true;
  document.querySelectorAll("[name=nodeName]").forEach((i) => { i.value = state.hostname || ""; });
  $("cn-host").innerHTML = [...state.ips, { name: "cette machine uniquement", ip: "127.0.0.1" }]
    .map((i, n) => `<option value="${i.ip}">${i.ip} · ${esc(i.name)}${n === 0 && state.ips.length ? " (recommandée)" : ""}</option>`).join("");
}

async function startSetup(form, path) {
  if (form.password2) checkPasswords(form);
  if (!form.reportValidity()) return;
  const button = form.querySelector("button[type=submit]");
  button.disabled = true;
  const body = Object.fromEntries(new FormData(form));
  delete body.password2;
  setupFailure = "";
  const at = Date.now();
  try {
    await api(path, body);
    session("setup-job", JSON.stringify({ flow: path.endsWith("create") ? "create" : "join", at, step: 0 }));
    form.querySelectorAll("[type=password]").forEach((i) => { i.value = ""; });
    await refresh();
  } catch (e) {
    setupFailure = e.message;
    renderSetup();
  } finally {
    button.disabled = false;
  }
}
$("create-network").onsubmit = (ev) => { ev.preventDefault(); startSetup(ev.target, "/setup/create"); };
$("join-network").onsubmit = (ev) => { ev.preventDefault(); startSetup(ev.target, "/setup/join"); };

// ───────────── 2. Connexion et compte ─────────────
// Connexion : un choix parmi les comptes de cette machine (nom, rôle, adresse), puis le mot de passe.
let registerOpen = false;
function renderLogin() {
  const box = $("login-accounts");
  const html = localAccounts.map((a) => {
    const m = members.find((x) => x.address.toLowerCase() === a.address.toLowerCase());
    const role = m?.role ? ROLE_LABELS[m.role] : m?.requested ? `${ROLE_LABELS[m.requested]}, demande en attente` : state.synced ? "Aucun rôle" : "";
    return `<label class="tile-choice"><input type="radio" name="account" id="acc-${a.address}" value="${a.address}" required>
      <span class="avatar" aria-hidden="true">${esc(initials(a.name))}</span>
      <span class="tile-text"><b>${esc(a.name)}</b><span class="muted">${role ? `${role} · ` : ""}<span class="mono">${short(a.address)}</span></span></span></label>`;
  }).join("");
  patch(box, html);
  if (!localAccounts.some((a) => a.address === loginPick)) loginPick = localAccounts[0]?.address || null;
  box.querySelectorAll("input").forEach((i) => { i.checked = i.value === loginPick; });
  // Aucun compte sur cette machine : la création s'affiche d'emblée.
  showRegister(registerOpen || !localAccounts.length);
  patch($("login-context"), deepLot ? `<p class="callout info">${icon("info")}<span>Connectez-vous : le dossier du lot scanné s'ouvrira ensuite.</span></p>` : "");
}
function showRegister(open) {
  const none = !localAccounts.length;
  $("register-form").hidden = !open;
  $("login-form").hidden = open;
  $("to-register-line").hidden = open;
  $("to-login").hidden = none;
  const title = open ? "Créer un compte" : "Se connecter";
  if ($("h-login").textContent !== title) $("h-login").textContent = title;
  const desc = open ? (none ? "Aucun compte n'est encore enregistré sur cette machine. Créez le vôtre, puis demandez un rôle au Gestionnaire."
    : "Le compte est créé sur cette machine, puis le Gestionnaire valide le rôle demandé.")
    : "Comptes enregistrés sur cette machine. Le mot de passe déverrouille votre clé, qui signe ensuite vos actions.";
  const p = $("panel-login").querySelector(".page-desc");
  if (p.textContent !== desc) p.textContent = desc;
}
$("login-accounts").addEventListener("change", (e) => { loginPick = e.target.value; $("login-pass").focus(); });
$("to-register").onclick = () => { registerOpen = true; showRegister(true); $("rg-name").focus(); };
$("to-login").onclick = () => { registerOpen = false; showRegister(false); document.querySelector("#login-accounts input:checked, #login-accounts input")?.focus(); };
// Les quatre rôles, avec ce que chacun fait : on choisit en connaissance de cause.
$("rg-roles").innerHTML = ["supplier", "carrier", "recipient", "manager"].map((k, i) => `<label class="tile-choice">
    <input type="radio" name="role" value="${k}" ${i ? "" : "checked"} required><span class="tile-text"><b>${ROLE_LABELS[k]}</b><span class="muted">${ROLE_DESC[k]}</span></span></label>`).join("");

function renderAccount() {
  if (!user) return;
  const managers = members.filter((m) => m.role === "manager").map((m) => m.name);
  const who = managers.length ? `le Gestionnaire (${managers.map(esc).join(", ")})` : "le Gestionnaire";
  const roleOptions = (sel) => ["supplier", "carrier", "recipient", "manager"].map((k) => `<option value="${k}" ${k === sel ? "selected" : ""}>${ROLE_LABELS[k]}</option>`).join("");
  const desc = user.role ? `${ROLE_LABELS[user.role]} : ${ROLE_DESC[user.role].charAt(0).toLowerCase()}${ROLE_DESC[user.role].slice(1)}` : "Aucun rôle validé pour l'instant : votre compte ne peut encore rien signer.";
  if ($("account-desc").textContent !== desc) $("account-desc").textContent = desc;
  const pending = user.requested ? `<div class="callout info">${icon("clock")}<div>
      <p><b>Demande en attente : ${ROLE_LABELS[user.requested]}.</b> Elle doit être validée par ${who}, depuis son accueil. Prévenez-le : cette page se met à jour dès sa décision.</p>
      <div class="inline-form"><label for="ask-role">Changer le rôle demandé</label><select id="ask-role">${roleOptions(user.requested)}</select>
      <button type="button" class="secondary" id="btn-ask">Renvoyer la demande</button></div></div></div>` : "";
  const ask = !user.role && !user.requested && state.synced ? `<div class="inline-form"><label for="ask-role">Demander un rôle</label>
      <select id="ask-role">${roleOptions("supplier")}</select><button type="button" id="btn-ask">Envoyer la demande</button></div>` : "";
  patch($("account-card"), `<div class="who"><span class="avatar big" aria-hidden="true">${esc(initials(user.name))}</span><div><h2>${esc(user.name)}</h2>${roleBadge(user.role)}</div></div>
    ${pending}${ask}
    <dl class="keys">
      <dt>Adresse du compte</dt><dd>${hashChip(user.address)}</dd>
      <dt class="tech">Clé publique</dt><dd class="tech mono">${user.publicKey}</dd>
      <dt>Clé de signature</dt><dd>chiffrée sur cette machine, déverrouillée pour cette session</dd>
    </dl>`);
}

$("account-card").addEventListener("click", (e) => {
  const ask = e.target.closest("#btn-ask");
  if (ask) act(ask, () => api("/auth/request", { role: $("ask-role").value }),
    { slot: $("account-outcome"), describe: () => `Demande envoyée pour le rôle « ${ROLE_LABELS[$("ask-role").value]} ».` });
});

$("login-form").onsubmit = async (ev) => {
  ev.preventDefault();
  if (!ev.target.reportValidity()) return;
  const f = Object.fromEntries(new FormData(ev.target));
  const button = ev.target.querySelector("button[type=submit]");
  button.disabled = true;
  try {
    await api("/auth/login", f);
    store("last-account", f.account);
    ev.target.reset(); // efface le mot de passe sans le marquer « invalide » au retour sur cette page
    $("login-result").innerHTML = "";
    go("accueil");
    await refresh();
  } catch (e) {
    $("login-result").innerHTML = `<div class="result bad">${esc(e.message)}</div>`;
  } finally {
    button.disabled = false;
  }
};

$("register-form").onsubmit = (ev) => {
  ev.preventDefault();
  const form = ev.target;
  checkPasswords(form);
  if (!form.reportValidity()) return;
  const f = Object.fromEntries(new FormData(form));
  delete f.password2;
  act(form.querySelector("button[type=submit]"), async () => {
    const r = await api("/auth/register", f);
    form.reset();
    registerOpen = false;
    store("last-account", r.address);
    go("accueil");
    return r;
  }, { slot: $("account-outcome"), describe: () => `Compte « ${f.name} » créé. Votre demande de rôle « ${ROLE_LABELS[f.role]} » attend la validation du Gestionnaire.` });
};

// ───────────── 3. Listes de lots ─────────────
function fillRecipients() {
  const sel = $("sp-recipient");
  const list = members.filter((m) => m.role === "recipient");
  if (document.activeElement !== sel) {
    const keep = sel.value;
    if (patch(sel, list.map((a) => `<option value="${a.address}">${esc(a.name)}</option>`).join("") || "<option value=''>Aucun destinataire validé</option>") && keep) sel.value = keep;
  }
  sel.disabled = !list.length;
  const hint = $("sp-recipient-hint");
  hint.hidden = Boolean(list.length);
  hint.textContent = "Aucun destinataire n'a encore été validé. Le destinataire doit créer un compte avec le rôle « Destinataire », puis le Gestionnaire doit valider sa demande.";
  const submit = $("create-form").querySelector("button[type=submit]");
  if (!submit.hasAttribute("aria-busy")) submit.disabled = !list.length;
}

const same = (a, b) => String(a || "").toLowerCase() === String(b || "").toLowerCase();
const mineAsRecipient = (l) => same(l.recipient, user?.address);
const ownAsSupplier = (l) => same(l.supplier, user?.address);
const lotHref = (l) => `#lots/${l.id}`;
// Échéance d'un lot en cours, avec l'écart à maintenant ; un lot clôturé n'a plus d'échéance.
const dueCell = (l) => (l.status >= 5 ? `<span class="muted">${l.status === 5 ? "Livré" : "Clôturé en litige"}</span>`
  : `<span class="num">${fmtTime(l.deadline)}</span><div class="${isOverdue(l) ? "warn-text" : "muted"}">${isOverdue(l) ? `dépassée ${relTime(l.deadline).replace("il y a", "depuis")}` : relTime(l.deadline)}</div>`);
// Les plus urgents d'abord : anomalie, puis échéance la plus proche.
const byUrgency = (a, b) => Number(hasProblem(b)) - Number(hasProblem(a)) || a.deadline - b.deadline;

// Tableau de lots des pages d'accueil : colonnes choisies, une action par ligne au besoin.
const COLS = {
  lot: ["Lot", (l) => `<a href="${lotHref(l)}">${esc(lotTitle(l))}</a>${l.ref ? `<div class="muted">${esc(l.ref)}</div>` : ""}<div class="tech">${hashChip(l.id)}</div>`],
  route: ["Trajet", (l) => `${esc(nameOf(l.supplier))} <span class="muted" aria-label="vers">→</span> ${esc(nameOf(l.recipient))}`],
  from: ["Expéditeur", (l) => esc(nameOf(l.supplier))],
  to: ["Destinataire", (l) => esc(nameOf(l.recipient))],
  status: ["Statut", (l) => `<span class="badges col">${statusBadge(l)}${flags(l)}</span>`],
  range: ["Plage tolérée", (l) => rangeText(l.minTemp / 10, l.maxTemp / 10, l.coldChainBreach)],
  due: ["Échéance", dueCell],
};
function lotTable(el, list, cols, empty, action) {
  const head = `<thead><tr>${cols.map((c) => `<th scope="col">${COLS[c][0]}</th>`).join("")}${action ? '<th scope="col"><span class="sr-only">Action</span></th>' : ""}</tr></thead>`;
  const rows = list.map((l) => `<tr>${cols.map((c) => `<td data-label="${COLS[c][0]}">${COLS[c][1](l)}</td>`).join("")}${action ? `<td class="row-actions">${action(l)}</td>` : ""}</tr>`).join("");
  patch(el, `${head}<tbody>${rows || `<tr><td colspan="${cols.length + (action ? 1 : 0)}" class="empty">${empty}</td></tr>`}</tbody>`);
}

const FILTERS = {
  all: () => true,
  open: (l) => l.status < 5,
  problem: hasProblem,
  delivered: (l) => l.status === 5,
  dispute: (l) => l.status === 6,
};

// Une seule liste des lots, pour tous les rôles. Le fournisseur y imprime l'étiquette de ses lots ;
// le Gestionnaire y marque un litige comme traité. Le nom d'un lot ouvre son dossier.
function renderLotTable() {
  const { q, f } = filters.lots;
  const isManager = user?.role === "manager";
  // Le n° interne est une donnée privée : il n'existe que sur la machine du fournisseur qui l'a saisi.
  const ph = lots.some((l) => l.ref) ? "Rechercher : nature, n° interne, acteur, statut" : "Rechercher : nature, acteur, statut";
  if ($("lots-q").placeholder !== ph) $("lots-q").placeholder = ph;
  const printable = (l) => user?.role === "supplier" && ownAsSupplier(l);
  const needle = q.trim().toLowerCase();
  const list = lots.filter(FILTERS[f]).filter((l) => !needle ||
    [l.nature, l.ref, nameOf(l.supplier), nameOf(l.recipient), l.id, l.statusLabel].some((s) => String(s || "").toLowerCase().includes(needle)));
  const open = lots.filter((l) => l.status < 5).length, done = lots.filter((l) => l.status === 5).length, disputes = lots.filter((l) => l.status === 6).length;
  patch($("lots-totals"), lots.length ? `${plural(lots.length, "lot", "lots")} · ${open} en cours · ${plural(done, "livré", "livrés")}${disputes ? ` · ${plural(disputes, "litige", "litiges")}` : ""}` : "");
  const head = `<thead><tr><th scope="col">Lot</th><th scope="col">Trajet</th><th scope="col">Statut</th><th scope="col">Plage tolérée</th><th scope="col">Échéance</th></tr></thead>`;
  const empty = !lots.length ? "Aucun lot pour l'instant. Les lots apparaissent ici dès qu'un fournisseur les enregistre."
    : `Aucun lot ne correspond à ${needle ? `« ${esc(q)} »` : "ce filtre"}.`;
  const rows = list.slice().reverse().map((l) => `<tr>
      <td data-label="Lot"><a href="${lotHref(l)}">${esc(lotTitle(l))}</a>${l.ref ? `<div class="muted">${esc(l.ref)}</div>` : ""}<div class="tech">${hashChip(l.id)}</div>
        ${printable(l) ? `<button type="button" class="small secondary row-print" data-print="${l.id}" aria-label="Imprimer l'étiquette de ${esc(lotTitle(l))}">${icon("print")}Étiquette</button>` : ""}</td>
      <td data-label="Trajet">${COLS.route[1](l)}</td>
      <td data-label="Statut"><span class="badges col">${statusBadge(l)}${flags(l)}</span>${isManager && l.status === 6 ? (l.ack
        ? `<div class="muted">Traité : « ${esc(l.ack.comment)} »</div>`
        : `<div><button type="button" class="small secondary row-print" data-ack="${l.id}">Marquer comme traité…</button></div>`) : ""}</td>
      <td data-label="Plage">${rangeText(l.minTemp / 10, l.maxTemp / 10, l.coldChainBreach)}</td>
      <td data-label="Échéance">${dueCell(l)}</td>
    </tr>`).join("");
  patch($("lots-table"), `${head}<tbody>${rows || `<tr><td colspan="5" class="empty">${empty}</td></tr>`}</tbody>`);
}
$("lots-q-icon").innerHTML = icon("search");

document.addEventListener("input", (e) => {
  const s = e.target.closest("[data-search]");
  if (!s) return;
  filters.lots.q = s.value;
  renderLotTable();
});
document.addEventListener("click", (e) => {
  const c = e.target.closest("[data-chip]");
  if (c) setFilter(c.dataset.chip);
});
function setFilter(f) {
  filters.lots.f = f;
  document.querySelectorAll("[data-chip]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.chip === f)));
  renderLotTable();
}

// Alertes levées par le contrat : lisibles par tous les rôles (ce sont des faits publics de la chaîne).
async function renderAlerts() {
  const alerts = await api("/alerts");
  patch($("alerts"), `<thead><tr><th scope="col">Heure</th><th scope="col">Lot</th><th scope="col">Alerte</th><th scope="col">Statut du lot</th></tr></thead><tbody>` +
    (alerts.slice().sort((a, b) => b.timestamp - a.timestamp).map((a) => {
      const l = lotById(a.lotId);
      return `<tr><td data-label="Heure" class="num nowrap">${fmtTime(a.timestamp)}</td>
        <td data-label="Lot"><a href="#lots/${l ? l.id : a.lotId}">${l ? esc(lotTitle(l)) : `<span class="mono">${short(a.lotId)}</span>`}</a>${l ? `<div class="muted">${esc(nameOf(l.supplier))} → ${esc(nameOf(l.recipient))}</div>` : ""}</td>
        <td data-label="Alerte"><span class="badge bad">${icon(/froid/i.test(a.reason) ? "thermo" : "clock")}${esc(anomalyLabel(a.reason))}</span></td>
        <td data-label="Statut du lot">${l ? statusBadge(l) : ""}</td></tr>`;
    }).join("") || '<tr><td colspan="4" class="empty">Aucune alerte : toutes les mesures reçues sont dans les plages tolérées.</td></tr>') + "</tbody>");
}

// Date saisie relue en toutes lettres : le champ affiche le format du système (parfois mm/dd/yyyy).
function readDate(input, out) {
  const v = input.value;
  out.textContent = v && !Number.isNaN(new Date(v).getTime())
    ? `Soit le ${new Date(v).toLocaleString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })} (${relTime(new Date(v) / 1000)}).`
    : "";
}

// ───────────── Fournisseur ─────────────
function renderSupplier() {
  renderQrScope();
  // En cours d'abord (les plus urgents en tête), puis les lots clôturés, du plus récent au plus ancien.
  const own = lots.filter(ownAsSupplier);
  const mine = [...own.filter((l) => l.status < 5).sort(byUrgency), ...own.filter((l) => l.status >= 5).reverse()];
  const open = mine.filter((l) => l.status < 5).length;
  patch($("shipments-count"), mine.length ? `${plural(mine.length, "lot", "lots")} · ${open} en cours` : "");
  lotTable($("shipments"), mine, ["lot", "to", "status", "due"],
    "Aucune expédition pour l'instant. Enregistrez votre premier lot avec le formulaire : il apparaîtra ici avec son statut.",
    (l) => `<button type="button" class="small secondary" data-print="${l.id}" aria-label="Imprimer l'étiquette de ${esc(lotTitle(l))}">${icon("print")}Étiquette</button>`);
}

// Le QR Code imprimé mène à l'adresse de cette machine : on dit au fournisseur qui pourra l'ouvrir.
function renderQrScope() {
  const pb = netStatus?.publicBase;
  if (!pb) return patch($("sp-qr-scope"), "");
  const url = `<span class="mono">${esc(pb.url)}</span>`;
  patch($("sp-qr-scope"), pb.scope === "local"
    ? `<p class="callout warn">${icon("alert")}<span>Les QR Codes de cette machine mènent à ${url} : un téléphone qui les scanne n'ouvrira rien. Avant d'imprimer, indiquez l'adresse publique de la page de suivi sur la page Réseau (Réglages avancés).</span></p>`
    : pb.scope === "lan"
      ? `<p class="hint">Les QR Codes mènent à ${url} : ils ne s'ouvrent que sur le réseau local de l'entreprise. Pour un suivi par le public, indiquez une adresse publique sur la page Réseau (Réglages avancés).</p>`
      : `<p class="hint">Les QR Codes mènent à ${url}.</p>`);
}

$("create-form").addEventListener("input", (e) => {
  const form = $("create-form");
  checkRange(form.minTemp, form.maxTemp);
  // Aperçu de la plage saisie, sur la même jauge que la liste des lots.
  const lo = form.minTemp.value, hi = form.maxTemp.value;
  patch($("sp-range-preview"), lo !== "" && hi !== "" && +lo <= +hi ? rangeText(+lo, +hi) : "");
  if (e.target === form.deadline) { checkDeadline(form.deadline); readDate(form.deadline, $("sp-deadline-read")); }
  if (e.target === form.numeroLot) {
    const v = form.numeroLot.value.trim().toLowerCase();
    const dup = v && lots.find((l) => l.ref && l.ref.toLowerCase() === v);
    $("sp-ref-warning").hidden = !dup;
    $("sp-ref-warning").textContent = dup ? `Un lot porte déjà ce numéro interne (${dup.nature} × ${dup.quantity}, ${dup.statusLabel.toLowerCase()}). Vérifiez qu'il ne s'agit pas d'un doublon.` : "";
  }
});

$("create-form").onsubmit = async (ev) => {
  ev.preventDefault();
  const form = ev.target;
  checkRange(form.minTemp, form.maxTemp);
  checkDeadline(form.deadline);
  if (!form.reportValidity()) return;
  const f = Object.fromEntries(new FormData(form));
  // Un lot inscrit ne s'efface plus : on relit tout avant de signer.
  const priv = [f.numeroLot.trim() && `n° ${esc(f.numeroLot.trim())}`, f.prix !== "" && `${esc(f.prix)} MAD l'unité`].filter(Boolean);
  const ok = await confirmAction({
    title: `Enregistrer « ${f.nature.trim()} × ${f.quantity} » ?`,
    body: `<dl class="facts compact">
        <div><dt>Destinataire</dt><dd>${esc(nameOf(f.recipient))}</dd></div>
        <div><dt>Plage tolérée</dt><dd>${rangeText(+f.minTemp, +f.maxTemp)}</dd></div>
        <div><dt>Livraison avant</dt><dd class="num">${fmtTime(new Date(f.deadline) / 1000)}</dd></div>
        ${priv.length ? `<div><dt>Données privées</dt><dd>${priv.join(" · ")} <span class="muted">(restent sur cette machine)</span></dd></div>` : ""}
      </dl>
      <p><b>Action définitive.</b> Le lot ne pourra plus être supprimé ni renommé. Seul le Gestionnaire pourra changer sa plage ou son échéance, et ce changement restera visible de tous.</p>`,
    ok: "Signer et enregistrer",
  });
  if (!ok) return;
  const title = `${f.nature.trim()} × ${f.quantity}`;
  const r = await act(form.querySelector("button[type=submit]"), () => api("/lots", {
    recipient: f.recipient,
    nature: f.nature.trim(), quantity: +f.quantity, minTemp: +f.minTemp, maxTemp: +f.maxTemp, deadlineMinutes: minutesUntil(f.deadline),
    privateData: { numeroLot: f.numeroLot.trim(), prixUnitaireMAD: f.prix === "" ? null : +f.prix },
  }), { describe: () => `Lot « ${title} » enregistré pour ${nameOf(f.recipient)}.` });
  if (!r) return; // échec : le formulaire garde la saisie, l'erreur est affichée dessous
  // Réussite : l'étiquette passe au premier plan, le formulaire attend le lot suivant.
  const keep = form.recipient.value;
  form.reset();
  form.recipient.value = keep;
  $("sp-ref-warning").hidden = true;
  patch($("sp-range-preview"), "");
  $("sp-deadline-read").textContent = "";
  const done = $("create-success");
  done.innerHTML = `<h2 id="h-created">${icon("checkFilled", "ok-text")}Lot enregistré : ${esc(title)}</h2>
    <p>Pour ${esc(nameOf(f.recipient))}. Imprimez son étiquette et collez-la sur le colis : le QR Code mène à la page de suivi du lot.</p>
    <div class="qr big"><img src="/api/lots/${r.lotId}/qrcode" alt="QR Code du lot ${esc(title)}" width="200" height="200">
      <div class="actions stacked">
        <button type="button" data-print="${r.lotId}">${icon("print")}Imprimer l'étiquette</button>
        <a class="button secondary" href="#lots/${r.lotId}">Ouvrir le dossier du lot ${icon("arrow")}</a>
        <button type="button" class="ghost" id="btn-new-lot">${icon("add")}Créer un autre lot</button>
      </div></div>
    <p class="hint">Lien encodé : <span class="mono">${esc(r.trackingUrl || "")}</span></p><div class="tech">${hashChip(r.lotId)}</div>`;
  const box = form.querySelector(":scope > .outcome");
  if (box) done.append(box); // le reçu de la signature (et les coulisses) suit l'étiquette
  form.hidden = true;
  done.hidden = false;
  done.focus({ preventScroll: true });
  done.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "start" });
};
$("create-success").addEventListener("click", (e) => {
  if (!e.target.closest("#btn-new-lot")) return;
  $("create-success").hidden = true;
  $("create-success").querySelector(".outcome")?.remove();
  $("create-form").hidden = false;
  $("sp-nature").focus();
});

// Étiquette du colis : QR Code et l'essentiel lisible par un humain, imprimée seule (voir @media print).
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-print]");
  if (!b) return;
  const l = lotById(b.dataset.print);
  if (!l) return toast("Lot pas encore chargé : réessayez dans un instant.");
  const pb = netStatus?.publicBase;
  if (pb?.scope === "local" && !await confirmAction({
    title: "Ce QR Code ne s'ouvrira nulle part ailleurs",
    body: `<p>Il mène à <span class="mono">${esc(pb.url)}</span> : un téléphone qui le scanne n'ouvrira rien. Indiquez d'abord l'adresse publique de la page de suivi (page Réseau, Réglages avancés).</p>`,
    ok: "Imprimer quand même",
  })) return;
  const url = `${pb?.url || location.origin}/lot.html?id=${l.id}`;
  const label = $("print-label");
  label.innerHTML = `<img src="/api/lots/${l.id}/qrcode" alt="" width="260" height="260">
    <div><p class="pl-title">${esc(lotTitle(l))}</p>${l.ref ? `<p class="pl-ref">N° ${esc(l.ref)}</p>` : ""}
      <p>${esc(nameOf(l.supplier))} → ${esc(nameOf(l.recipient))}</p>
      <p><b>Conserver entre ${fmtTemp(l.minTemp / 10)} et ${fmtTemp(l.maxTemp / 10)}</b></p>
      <p>Livraison avant le ${fmtTime(l.deadline)}</p>
      <p class="pl-url">Scannez pour suivre le lot : ${esc(url)}</p></div>`;
  const img = label.querySelector("img");
  const go = () => window.print();
  if (img.complete) go(); else img.onload = img.onerror = go;
});

// ───────────── Transporteur ─────────────
// Missions : tous les lots en cours (un transporteur peut agir sur n'importe lequel), les plus urgents d'abord.
function renderCarrierHome() {
  const open = lots.filter((l) => l.status < 5).sort(byUrgency);
  patch($("missions-count"), open.length ? `${plural(open.length, "lot en cours", "lots en cours")}` : "");
  lotTable($("missions"), open, ["lot", "route", "status", "range", "due"],
    "Aucun lot en cours sur le réseau. Les nouveaux lots apparaissent ici dès qu'un fournisseur les enregistre.",
    (l) => `<a class="button small" href="${lotHref(l)}">Ouvrir</a>`);
}

const lotIdIn = (text) => /0x[0-9a-fA-F]{64}/.exec(text || "")?.[0];
// Lien collé ou QR Code scanné : ouvre le dossier du lot, où se signent étapes et mesures.
function pickLot(id) {
  const msg = $("carrier-link-msg");
  if (!lotsLoaded) { pendingPick = id; msg.textContent = "Chargement des lots du réseau…"; return false; }
  const l = lotById(id);
  if (!l) { msg.textContent = "Ce QR Code ne correspond à aucun lot de ce réseau."; return false; }
  msg.textContent = "";
  go(`lots/${l.id}`);
  return true;
}
$("carrier-link").addEventListener("input", (e) => {
  const id = lotIdIn(e.target.value);
  if (!id) { $("carrier-link-msg").textContent = e.target.value ? "Lien non reconnu : il doit contenir l'identifiant du lot (0x suivi de 64 caractères)." : ""; return; }
  if (pickLot(id)) e.target.value = "";
});

// Scan par la caméra, là où le navigateur sait lire les QR Codes. Caméra et position exigent une
// connexion sécurisée (https) : sur une adresse http du réseau local, on le dit au lieu de cacher.
if ("BarcodeDetector" in window && navigator.mediaDevices?.getUserMedia) $("btn-scan").hidden = false;
if (!isSecureContext) {
  $("carrier-scan-hint").hidden = false;
  $("carrier-scan-hint").textContent = "Sur cette adresse (http), le navigateur interdit la caméra et la localisation. Scannez le QR Code avec l'appareil photo du téléphone, copiez le lien, puis collez-le ici.";
  $("btn-geo").hidden = true;
  $("geo-msg").textContent = "Position automatique indisponible sans connexion sécurisée (https) : saisissez-la, ou laissez-la vide.";
}
$("btn-scan").innerHTML = `${icon("scan")}Scanner le QR Code`;
$("btn-paste").innerHTML = `${icon("launch")}Coller un lien`;
$("btn-paste").onclick = () => {
  const box = $("find-lot"), open = box.hidden;
  box.hidden = !open;
  $("btn-paste").setAttribute("aria-expanded", String(open));
  if (open) $("carrier-link").focus();
};
$("btn-scan").onclick = async () => {
  const d = $("scanner"), video = d.querySelector("video");
  let stream = null, open = true;
  d.addEventListener("close", () => { open = false; stream?.getTracks().forEach((t) => t.stop()); }, { once: true });
  $("scanner-msg").textContent = "Cadrez le QR Code collé sur le colis.";
  d.showModal();
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
    if (!open) return stream.getTracks().forEach((t) => t.stop());
    video.srcObject = stream;
    await video.play();
  } catch {
    $("scanner-msg").textContent = "Caméra inaccessible (autorisation refusée, ou page ouverte sans connexion sécurisée). Collez plutôt le lien du QR Code.";
    return;
  }
  const detector = new BarcodeDetector({ formats: ["qr_code"] });
  while (open) {
    const codes = await detector.detect(video).catch(() => []);
    const id = codes.map((c) => lotIdIn(c.rawValue)).find(Boolean);
    if (id) { if (pickLot(id)) { d.close(); break; } $("scanner-msg").textContent = $("carrier-link-msg").textContent; }
    await new Promise((r) => setTimeout(r, 250));
  }
};

// Étapes qu'un transporteur peut signer (le contrat refuse les autres) : choix visibles, pas une liste.
function drawStepChoices(l) {
  const box = $("step-choices");
  const html = `<legend class="sr-only">Nouvelle étape</legend>` + [1, 2, 3, 4].map((k) => `<label class="step-choice" for="step-${k}">
      <input type="radio" name="step" id="step-${k}" value="${k}" required>${icon(STATUS_ICON[k])}<span>${STATUS_LABELS[k]}</span>${l.status === k ? '<span class="muted">étape actuelle</span>' : ""}</label>`).join("");
  patch(box, html);
  // Nouveau lot ou nouvelle étape inscrite : l'étape suivante logique est proposée.
  const key = `${l.id}:${l.status}`;
  if (box.dataset.lot !== key || !box.querySelector("input:checked")) {
    box.dataset.lot = key;
    const next = Math.min(Math.max(l.status + 1, 1), 4);
    box.querySelector(`#step-${next}`).checked = true;
  }
  const picked = +(box.querySelector("input:checked")?.value || 0);
  $("carrier-status-hint").textContent = picked === l.status
    ? `Ce lot est déjà à l'étape « ${l.statusLabel} » : la signer à nouveau l'enregistrerait une deuxième fois dans le parcours.` : "";
}
$("step-choices").addEventListener("change", () => { const l = curLot(); if (l) drawStepChoices(l); });

$("status-form").onsubmit = async (ev) => {
  ev.preventDefault();
  const l = curLot();
  const picked = $("step-choices").querySelector("input:checked");
  if (!l || !picked) return;
  const status = +picked.value, label = STATUS_LABELS[status];
  if (status === l.status && !await confirmAction({
    title: `Enregistrer « ${label} » une deuxième fois ?`,
    body: `<p>${esc(lotTitle(l))} est déjà à cette étape. Chaque étape signée reste dans le parcours public du lot : un doublon ne pourra pas être effacé.</p>`,
    ok: "Enregistrer quand même",
  })) return;
  act(ev.target.querySelector("button[type=submit]"), async () => {
    const r = await api(`/lots/${l.id}/status`, { status, note: $("carrier-note").value.trim() });
    $("carrier-note").value = "";
    return r;
  }, { lot: l.id, slot: $("lot-outcome"), describe: () => `Étape « ${label} » enregistrée pour ${lotTitle(l)}.` });
};

// Mesure saisie : placée tout de suite contre la plage en vigueur, avant de signer.
function readTemp() {
  const l = curLot(), v = $("iot-temp").value, out = $("iot-temp-read");
  if (!l || v === "" || Number.isNaN(+v)) { patch(out, ""); out.className = "hint temp-read"; return; }
  const t = +v, lo = l.minTemp / 10, hi = l.maxTemp / 10, inside = t >= lo && t <= hi;
  out.className = `hint temp-read ${inside ? "ok-text" : "bad-text"}`;
  patch(out, inside
    ? `${icon("checkFilled")}Dans la plage tolérée (${fmtTemp(lo)} à ${fmtTemp(hi)}).`
    : `${icon("alert")}Hors de la plage tolérée (${fmtTemp(lo)} à ${fmtTemp(hi)}) : ${l.coldChainBreach ? "la rupture de la chaîne du froid est déjà inscrite pour ce lot." : "le Smart Contract inscrira une rupture de la chaîne du froid."}`);
}
$("iot-temp").addEventListener("input", () => { $("iot-temp").setCustomValidity(""); readTemp(); });

$("btn-geo").onclick = () => {
  const msg = $("geo-msg");
  if (!navigator.geolocation) { msg.textContent = "Ce navigateur ne donne pas accès à la position : saisissez-la."; return; }
  msg.textContent = "Recherche de votre position…";
  navigator.geolocation.getCurrentPosition((p) => {
    $("iot-lat").value = p.coords.latitude.toFixed(5);
    $("iot-lon").value = p.coords.longitude.toFixed(5);
    msg.textContent = `Position trouvée (précision ${Math.round(p.coords.accuracy)} m).`;
  }, () => { msg.textContent = "Position indisponible (autorisation refusée, ou page sans connexion sécurisée) : saisissez-la."; }, { timeout: 10000 });
};

// Position facultative, mais jamais à moitié : latitude et longitude vont ensemble.
function checkPosition() {
  const lat = $("iot-lat"), lon = $("iot-lon");
  lon.setCustomValidity(lat.value !== "" && lon.value === "" ? "Indiquez aussi la longitude, ou laissez les deux champs vides." : "");
  lat.setCustomValidity(lon.value !== "" && lat.value === "" ? "Indiquez aussi la latitude, ou laissez les deux champs vides." : "");
}
$("iot-form").addEventListener("input", checkPosition);
$("iot-form").onsubmit = (ev) => {
  ev.preventDefault();
  const form = ev.target;
  checkPosition();
  // Pas d'attribut required : le champ vidé après une mesure signée ne doit pas s'afficher en erreur.
  $("iot-temp").setCustomValidity($("iot-temp").value === "" ? "Indiquez la température mesurée." : "");
  if (!form.reportValidity()) return;
  const l = curLot();
  if (!l) return;
  const t = +$("iot-temp").value;
  const at = $("iot-lat").value === "" ? null : { lat: +$("iot-lat").value, lon: +$("iot-lon").value };
  act(form.querySelector("button[type=submit]"), async () => {
    const r = await api(`/iot/${l.id}`, { temperature: t, lat: at?.lat ?? null, lon: at?.lon ?? null });
    $("iot-temp").value = ""; // la position reste : le colis n'a pas bougé entre deux mesures
    readTemp();
    return r;
  }, { lot: l.id, slot: $("lot-outcome"), describe: () => `Mesure de ${fmtTemp(t)} enregistrée pour ${lotTitle(l)}${at ? "" : " (sans position)"}.` });
};

// ───────────── Gestionnaire ─────────────
// Ce qui attend le Gestionnaire, rangé par gravité : critique (produit peut-être altéré, client qui
// refuse), attention (retard, accès à valider), information (lot sans surveillance, échéance proche).
function inboxItems() {
  if (user?.role !== "manager") return [];
  const open = lots.filter((l) => l.status < 5);
  const now = Date.now() / 1000;
  const items = [];
  const lotLink = (l) => `<a href="${lotHref(l)}">${esc(lotTitle(l))}</a>`;
  const openBtn = (l) => `<a class="button small secondary" href="${lotHref(l)}">Ouvrir le dossier</a>`;
  for (const l of open.filter((x) => x.coldChainBreach)) items.push({ tier: "crit", icon: "thermo", key: `breach-${l.id}`,
    title: `Chaîne du froid rompue · ${lotLink(l)}`, detail: `En cours · pour ${esc(nameOf(l.recipient))} · plage tolérée ${fmtTemp(l.minTemp / 10)} à ${fmtTemp(l.maxTemp / 10)}`, action: openBtn(l) });
  for (const l of lots.filter((x) => x.status === 6 && !x.ack)) items.push({ tier: "crit", icon: "dispute", key: `dispute-${l.id}`,
    title: `Litige ouvert par ${esc(nameOf(l.recipient))} · ${lotLink(l)}`, detail: `Livraison refusée · fournisseur ${esc(nameOf(l.supplier))}`,
    action: `<button type="button" class="small secondary" data-ack="${l.id}">Marquer comme traité…</button>` });
  for (const l of open.filter((x) => x.late || isOverdue(x))) items.push({ tier: "warn", icon: "clock", key: `late-${l.id}`,
    title: `${l.late ? "En retard" : "Échéance dépassée"} · ${lotLink(l)}`, detail: `Échéance du ${fmtTime(l.deadline)}, ${relTime(l.deadline)} · pour ${esc(nameOf(l.recipient))}`, action: openBtn(l) });
  const requests = members.filter((m) => m.requested);
  if (requests.length) items.push({ tier: "warn", icon: "user", key: "requests",
    title: plural(requests.length, "demande d'accès à valider", "demandes d'accès à valider"),
    detail: requests.map((m) => `${esc(m.name)} (${ROLE_LABELS[m.requested]})`).join(", "),
    action: '<button type="button" class="small secondary" data-goto="requests-card">Voir les demandes</button>' });
  for (const l of open.filter((x) => x.status >= 1 && !x.readingCount)) items.push({ tier: "info", icon: "thermo", key: `unmonitored-${l.id}`,
    title: `Aucune mesure de température · ${lotLink(l)}`, detail: `Pris en charge, aucun capteur n'a encore envoyé de mesure : la chaîne du froid n'est pas vérifiable.`, action: openBtn(l) });
  for (const l of open.filter((x) => !x.late && x.deadline > now && x.deadline - now < 7200)) items.push({ tier: "info", icon: "clock", key: `soon-${l.id}`,
    title: `Échéance proche · ${lotLink(l)}`, detail: `Livraison attendue ${relTime(l.deadline)} (${fmtClock(l.deadline)}) · ${esc(l.statusLabel.toLowerCase())}`, action: openBtn(l) });
  return items;
}
const TIERS = [["crit", "error", "Critique"], ["warn", "warn", "Attention"], ["info", "info", "Information"]];

async function renderManager() {
  const requests = members.filter((m) => m.requested);
  const open = lots.filter((l) => l.status < 5);
  const breaches = open.filter((l) => l.coldChainBreach).length;
  const late = open.filter((l) => l.late || isOverdue(l)).length;
  const disputes = lots.filter((l) => l.status === 6 && !l.ack).length; // traités : sortis de la liste
  const delivered = lots.filter((l) => l.status === 5).length;
  // Chiffres clés : chacun mène à la liste qui le détaille.
  const kpi = (go, tone, label, value, note) => `<button type="button" class="kpi ${value ? tone : ""}" data-kpi="${go}">
      <span class="kpi-label">${value ? toneIcon(tone) : ""}${label}</span><span class="kpi-value num">${value}</span><span class="kpi-note">${note}</span></button>`;
  patch($("mgr-kpis"), kpi("open", "", "Lots en cours", open.length, `${plural(delivered, "livré", "livrés")} · ${plural(lots.length, "lot au total", "lots au total")}`)
    + kpi("problem", "bad", "Ruptures du froid", breaches, breaches ? "sur des lots en cours" : "aucune sur les lots en cours")
    + kpi("problem", "warn", "Retards", late, late ? "échéance dépassée" : "aucun lot en retard")
    + kpi("dispute", "bad", "Litiges à traiter", disputes, disputes ? "livraisons refusées" : "aucun litige ouvert")
    + kpi("requests", "info", "Demandes d'accès", requests.length, requests.length ? "à valider" : "aucune en attente"));

  const items = inboxItems();
  patch($("inbox"), `<div class="card-head padded"><h2 id="h-inbox">À traiter</h2><span class="muted num">${items.length ? plural(items.length, "élément", "éléments") : ""}</span></div>
    ${items.length ? TIERS.filter(([t]) => items.some((i) => i.tier === t)).map(([t, ico, label]) => {
      const list = items.filter((i) => i.tier === t);
      return `<div class="inbox-group ${t}"><h3>${icon(ico)}${label} <span class="muted num">${list.length}</span></h3><ul>${list.map((i) => `<li class="inbox-item" data-key="${esc(i.key)}">
          <span class="sev">${icon(i.icon)}</span><div class="what"><p class="what-title">${i.title}</p><p class="muted">${i.detail}</p></div><div class="item-action">${i.action}</div></li>`).join("")}</ul></div>`;
    }).join("") : `<p class="calm padded">${icon("checkFilled")}Rien à traiter pour l'instant : aucune anomalie, aucun litige, aucune demande d'accès.</p>`}`);

  $("requests-card").hidden = !requests.length;
  patch($("requests"), `<thead><tr><th scope="col">Acteur</th><th scope="col">Rôle demandé</th><th scope="col">Compte</th><th scope="col"><span class="sr-only">Décision</span></th></tr></thead><tbody>` +
    (requests.map((m) => `<tr><td data-label="Acteur">${esc(m.name)}${m.role ? `<div class="muted">a déjà : ${ROLE_LABELS[m.role]}</div>` : ""}</td><td data-label="Rôle demandé">${ROLE_LABELS[m.requested]}</td><td data-label="Compte">${hashChip(m.address)}</td>
      <td class="row-actions"><div class="actions tight"><button type="button" class="small" data-grant="${m.address}" data-kind="grant">Valider</button>
      <button type="button" class="small secondary" data-grant="${m.address}" data-kind="refuse">Refuser</button></div></td></tr>`).join("")
      || '<tr><td colspan="4" class="empty">Aucune demande en attente.</td></tr>') + "</tbody>");
  $("requests-bulk").hidden = requests.length < 2;
  patch($("requests-bulk"), requests.length > 1 ? `<button type="button" class="secondary" id="btn-grant-all">Valider les ${requests.length} demandes…</button>` : "");

  $("members-count").textContent = `(${members.length})`;
  patch($("members"), `<thead><tr><th scope="col">Acteur</th><th scope="col">Rôle</th><th scope="col">Compte</th><th scope="col"><span class="sr-only">Action</span></th></tr></thead><tbody>` +
    members.map((m) => `<tr><td data-label="Acteur">${esc(m.name)}</td><td data-label="Rôle">${roleBadge(m.role)}</td><td data-label="Compte">${hashChip(m.address)}</td>
      <td class="row-actions">${m.role && m.address !== user.address ? `<button type="button" class="small danger-outline" data-grant="${m.address}" data-kind="revoke">Retirer le rôle…</button>` : ""}</td></tr>`).join("") + "</tbody>");
}

$("panel-manager").addEventListener("click", (e) => {
  const k = e.target.closest("[data-kpi]");
  const g = e.target.closest("[data-goto]");
  const target = k?.dataset.kpi === "requests" ? "requests-card" : g?.dataset.goto;
  if (target) {
    const el = $(target);
    if (el.hidden) return toast("Aucune demande d'accès en attente.");
    el.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "start" });
    el.querySelector("button")?.focus({ preventScroll: true });
    return;
  }
  // Ruptures, retards, litiges, lots en cours : la liste des lots, déjà filtrée.
  if (k) { setFilter(k.dataset.kpi); go("lots"); }
});

document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-grant]");
  if (!b) return;
  const m = members.find((x) => x.address === b.dataset.grant);
  if (!m) return;
  const kind = b.dataset.kind;
  if (kind === "revoke") {
    const ok = await confirmAction({
      title: `Retirer le rôle de ${m.name} ?`,
      body: `<p>${esc(m.name)} perdra le rôle « ${ROLE_LABELS[m.role]} » et ne pourra plus signer les actions correspondantes.</p>
        <p class="hint">La décision est inscrite sur la blockchain. Vous pourrez lui réattribuer un rôle s'il en refait la demande.</p>`,
      ok: "Retirer le rôle", danger: true,
    });
    if (!ok) return;
  }
  const role = kind === "grant" ? ROLE_IDS[m.requested] : kind === "refuse" ? ROLE_IDS[m.role] || 0 : 0;
  const describe = {
    grant: () => `${m.name} a reçu le rôle « ${ROLE_LABELS[m.requested]} ».`,
    refuse: () => `Demande de ${m.name} refusée.${m.role ? ` Son rôle actuel est conservé.` : ""}`,
    revoke: () => `Rôle de ${m.name} retiré.`,
  }[kind];
  act(b, () => api("/roles", { address: m.address, role }), { describe, slot: b.closest(".card") });
});

$("requests-bulk").addEventListener("click", async (e) => {
  const b = e.target.closest("#btn-grant-all");
  if (!b) return;
  const requests = members.filter((m) => m.requested);
  const ok = await confirmAction({
    title: `Valider les ${requests.length} demandes ?`,
    body: `<ul>${requests.map((m) => `<li><b>${esc(m.name)}</b> : ${ROLE_LABELS[m.requested]}</li>`).join("")}</ul><p class="hint">Une transaction signée par demande.</p>`,
    ok: `Valider les ${requests.length} demandes`,
  });
  if (!ok) return;
  act(b, async () => {
    const steps = [];
    let last;
    for (const m of requests) {
      last = await api("/roles", { address: m.address, role: ROLE_IDS[m.requested] });
      steps.push(...last.steps);
    }
    return { ...last, steps };
  }, { slot: $("requests-card"), describe: () => `${plural(requests.length, "rôle attribué", "rôles attribués")}.` });
});

// Litige : le contrat ne prévoit pas de résolution. Le Gestionnaire note ce qui a été convenu, sur sa
// machine, et le litige sort de « À traiter ». Le lot reste clôturé en litige sur la blockchain.
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-ack]");
  if (!b) return;
  const l = lotById(b.dataset.ack);
  if (!l) return;
  const ok = await confirmAction({
    title: `Marquer le litige sur ${lotTitle(l)} comme traité ?`,
    body: `<p>Le lot reste clôturé « en litige » sur la blockchain : le contrat ne prévoit pas de résolution. Notez ce qui a été convenu avec ${esc(nameOf(l.supplier))} et ${esc(nameOf(l.recipient))} ; le litige sortira de votre liste « À traiter ».</p>
      <label for="ack-comment">Ce qui a été convenu</label>
      <textarea id="ack-comment" rows="3" maxlength="300" required placeholder="ex. Lot retourné au fournisseur, avoir émis le 05/12"></textarea>
      <p class="hint">Note conservée sur cette machine uniquement, pas sur la blockchain.</p>`,
    ok: "Marquer comme traité",
  });
  if (!ok) return;
  try {
    await api(`/lots/${l.id}/ack`, { comment: $("ack-comment").value.trim() });
    toast(`Litige sur ${lotTitle(l)} marqué comme traité.`);
    refresh();
  } catch (err) {
    toast(err.message, { alert: true });
  }
});

// Règles du lot ouvert, préremplies avec ses valeurs, sans écraser une saisie en cours.
function renderRules(l) {
  const form = $("rules-form");
  staleOutcomes($("lot-action"), l.id);
  $("rules-current").textContent = `Règles actuelles : ${fmtTemp(l.minTemp / 10)} à ${fmtTemp(l.maxTemp / 10)}, échéance ${fmtTime(l.deadline)}.`;
  const key = `${l.id}:${l.minTemp}:${l.maxTemp}:${l.deadline}`;
  if (form.dataset.lot !== key) {
    form.dataset.lot = key;
    $("rules-min").value = l.minTemp / 10;
    $("rules-max").value = l.maxTemp / 10;
    $("rules-deadline").value = l.deadline > Date.now() / 1000 ? toLocalInput(l.deadline * 1000) : "";
    readDate($("rules-deadline"), $("rules-deadline-read"));
  }
}
$("rules-form").addEventListener("input", (e) => {
  checkRange($("rules-min"), $("rules-max"));
  checkDeadline($("rules-deadline"));
  if (e.target === $("rules-deadline")) readDate($("rules-deadline"), $("rules-deadline-read"));
});
// Modifier les règles d'un lot déjà en route touche à la preuve : on montre l'avant / après, on
// rappelle ce qui a déjà été constaté, et un motif est exigé (affiché sur la page publique).
$("rules-form").onsubmit = async (ev) => {
  ev.preventDefault();
  const form = ev.target;
  checkRange($("rules-min"), $("rules-max"));
  checkDeadline($("rules-deadline"));
  if (!form.reportValidity()) return;
  const l = curLot();
  if (!l) return;
  const min = +$("rules-min").value, max = +$("rules-max").value, deadline = $("rules-deadline").value;
  const reason = $("rules-reason").value.trim();
  const oldMin = l.minTemp / 10, oldMax = l.maxTemp / 10, newDeadline = Math.floor(new Date(deadline) / 1000);
  const rows = [];
  if (min !== oldMin || max !== oldMax) rows.push(`<div><dt>Plage tolérée</dt><dd class="num">${fmtTemp(oldMin)} à ${fmtTemp(oldMax)} → <b>${fmtTemp(min)} à ${fmtTemp(max)}</b></dd></div>`);
  if (Math.abs(newDeadline - l.deadline) >= 60) rows.push(`<div><dt>Échéance</dt><dd class="num">${fmtTime(l.deadline)} → <b>${fmtTime(newDeadline)}</b></dd></div>`);
  if (!rows.length) return toast("Rien à modifier : ce sont déjà les règles de ce lot.");
  const widened = min < oldMin || max > oldMax;
  const warnings = [
    l.coldChainBreach && widened && "Une rupture de la chaîne du froid a déjà été constatée sur ce lot. Élargir la plage ne l'efface pas : elle reste inscrite, et chaque mesure reste jugée contre la plage en vigueur à son instant.",
    l.late && newDeadline > l.deadline && "Un retard a déjà été inscrit pour ce lot : repousser l'échéance ne le retire pas.",
    !l.late && isOverdue(l) && newDeadline > l.deadline && "L'échéance actuelle est déjà dépassée, mais le retard n'a pas encore été inscrit : la repousser évitera ce constat.",
  ].filter(Boolean);
  const ok = await confirmAction({
    title: `Modifier les règles de ${lotTitle(l)} ?`,
    body: `<dl class="facts compact">${rows.join("")}<div><dt>Motif</dt><dd>« ${esc(reason)} »</dd></div></dl>
      ${warnings.map((w) => `<p class="callout warn">${icon("alert")}<span>${w}</span></p>`).join("")}
      <p class="hint">Le changement, son auteur et son motif apparaîtront dans le parcours public du lot.</p>`,
    ok: "Signer les nouvelles règles",
  });
  if (!ok) return;
  act(form.querySelector("button[type=submit]"), async () => {
    const r = await api(`/lots/${l.id}/rules`, { minTemp: min, maxTemp: max, deadlineMinutes: minutesUntil(deadline), reason });
    form.dataset.lot = "";
    $("rules-reason").value = "";
    return r;
  }, { lot: l.id, slot: $("lot-outcome"), describe: () => `Règles de ${lotTitle(l)} : ${fmtTemp(min)} à ${fmtTemp(max)}, échéance ${fmtTime(newDeadline)}.` });
};

// ───────────── Destinataire ─────────────
function renderRecipientHome() {
  const mine = lots.filter(mineAsRecipient);
  const open = mine.filter((l) => l.status < 5).sort(byUrgency);
  const closed = mine.filter((l) => l.status >= 5).reverse();
  patch($("expected-count"), open.length ? plural(open.length, "livraison", "livraisons") : "");
  lotTable($("expected"), open, ["lot", "from", "status", "range", "due"],
    "Aucune livraison attendue pour votre compte. Les lots dont vous êtes le destinataire apparaissent ici dès leur enregistrement.",
    (l) => `<a class="button small" href="${lotHref(l)}">Réceptionner…</a>`);
  $("received-card").hidden = !closed.length;
  patch($("received-count"), `(${closed.length})`);
  lotTable($("received"), closed, ["lot", "from", "status"], "");
}

// Ce que la blockchain ne peut pas garantir sur ce lot : jamais présenté comme « conforme ».
function unmonitored(l) {
  const gaps = [l.status === 0 && "aucun transporteur ne l'a pris en charge", !l.readingCount && "aucune température n'a été mesurée"].filter(Boolean);
  return gaps.length ? `<p class="callout warn">${icon("alert")}<span>Pour ce lot, ${gaps.join(" et ")}. La blockchain ne peut rien garantir sur son transport : vérifiez le colis vous-même avant de signer.</span></p>` : "";
}

function updateReceiveButton() {
  const b = $("btn-receive");
  if (b.hasAttribute("aria-busy")) return;
  const v = $("receive-form").verdict.value;
  const l = curLot();
  $("dispute-box").hidden = v !== "dispute";
  $("dispute-reason").required = v === "dispute";
  b.disabled = !l || !v;
  b.className = v === "dispute" ? "danger" : "";
  b.textContent = !v ? "Choisissez votre constat" : v === "ok" ? "Signer la réception…" : "Ouvrir le litige…";
}
$("receive-form").addEventListener("change", updateReceiveButton);

$("receive-form").onsubmit = async (ev) => {
  ev.preventDefault();
  const form = ev.target;
  if (!form.reportValidity()) return;
  const l = curLot();
  const v = form.verdict.value;
  if (!l || !v) return;
  const reason = $("dispute-reason").value.trim();
  const facts = `<dl class="facts compact"><div><dt>Lot</dt><dd>${esc(lotTitle(l))}${l.ref ? ` · ${esc(l.ref)}` : ""}</dd></div>
    <div><dt>Fournisseur</dt><dd>${esc(nameOf(l.supplier))}</dd></div><div><dt>Contrôles</dt><dd>${flags(l)}</dd></div></dl>`;
  const ok = v === "ok"
    ? await confirmAction({
      title: "Signer la réception conforme ?",
      body: `${facts}${hasProblem(l) ? `<p class="callout bad">${icon("alert")}<span>Ce lot porte une anomalie. En signant, vous acceptez la livraison malgré elle.</span></p>` : ""}
        ${unmonitored(l) ? `${unmonitored(l)}<label class="confirm-ack"><input type="checkbox" required> J'ai vérifié le colis moi-même et j'accepte la livraison sans ces contrôles.</label>` : ""}
        <p><b>Action définitive.</b> Votre signature clôture le lot : il ne pourra plus être modifié ni contesté.</p>`,
      ok: "Signer la réception",
    })
    : await confirmAction({
      title: "Refuser la livraison et ouvrir un litige ?",
      body: `${facts}<p>Motif, <b>visible par toute personne qui scanne le QR Code du colis</b> : « ${esc(reason)} »</p>
        <p><b>Action définitive.</b> Le lot est clôturé en litige. La blockchain ne prévoit pas de résolution : réglez le litige directement avec ${esc(nameOf(l.supplier))} (retour, remplacement, avoir). Le Gestionnaire le voit dans sa liste « À traiter ».</p>`,
      ok: "Ouvrir le litige", danger: true,
    });
  if (!ok) return;
  const r = await act($("btn-receive"),
    () => (v === "ok" ? api(`/lots/${l.id}/deliver`, {}) : api(`/lots/${l.id}/dispute`, { reason })),
    { lot: l.id, slot: $("lot-outcome"), describe: () => (v === "ok" ? `Réception de ${lotTitle(l)} signée. Le lot est clôturé : livré.` : `Litige ouvert sur ${lotTitle(l)}. Le lot est clôturé en litige ; à régler directement avec ${nameOf(l.supplier)}.`) });
  if (r) { form.reset(); updateReceiveButton(); }
};

// ───────────── Dossier d'un lot (#lots/0x…) ─────────────
// L'état du lot, ses preuves et l'action du rôle connecté, au même endroit. Les données détaillées
// (/api/lots/:id) sont relues quand le résumé du lot change, et toutes les 20 s tant qu'il est en cours.
const curLot = () => { const id = lotOf(route); return id ? lotById(id) : null; };
let lotView = { id: null, data: null, sig: null, at: 0, error: null };
let lotTab = "summary";
const LOT_TABS = ["summary", "temperature", "journey", "proof"];
// Repère d'état d'un chiffre clé, en plus de la couleur de la valeur.
const toneIcon = (tone) => ({ bad: icon("error"), warn: icon("warn"), ok: icon("checkFilled") }[tone] || "");
const PRIVATE_LABELS = { numeroLot: "N° de lot interne", prixUnitaireMAD: "Prix unitaire (MAD)" };
const fmtShort = (ts) => new Date(ts * 1000).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const ROLE_OF_STEP = (s) => (s === 0 ? "Fournisseur" : s >= 5 ? "Destinataire" : "Transporteur");

function selectTab(name, focus = false) {
  lotTab = name;
  for (const t of LOT_TABS) {
    const b = $(`tab-${t}`), on = t === name;
    b.setAttribute("aria-selected", String(on));
    b.tabIndex = on ? 0 : -1;
    $(`tp-${t}`).hidden = !on;
  }
  if (focus) $(`tab-${name}`).focus();
  if (lotView.data && curLot()) drawLot(); // la courbe se mesure sur la carte visible
}
$("lot-tabs").addEventListener("click", (e) => { const b = e.target.closest("[data-tab]"); if (b) selectTab(b.dataset.tab); });
$("lot-tabs").addEventListener("keydown", (e) => {
  const i = LOT_TABS.indexOf(lotTab);
  const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: LOT_TABS.length - 1 }[e.key];
  if (next === undefined) return;
  e.preventDefault();
  selectTab(LOT_TABS[(next + LOT_TABS.length) % LOT_TABS.length], true);
});
$("panel-lot").addEventListener("click", (e) => {
  const g = e.target.closest("[data-tab-go]");
  if (g) { selectTab(g.dataset.tabGo); $("lot-tabs").scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "start" }); return; }
  const a = e.target.closest("[data-lot-act]");
  if (a) focusAction(a.dataset.lotAct);
});
// Bouton principal de l'en-tête : mène au formulaire du rôle, dans « Votre action ».
function focusAction(kind) {
  if (lotTab !== "summary") selectTab("summary");
  if (kind === "rules") $("rules-details").open = true;
  const tile = $("lot-action");
  tile.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "start" });
  const first = kind === "rules" ? $("rules-min")
    : tile.querySelector("form:not([hidden]) input:checked") || tile.querySelector("form:not([hidden]) input, form:not([hidden]) textarea");
  (first || tile).focus({ preventScroll: true });
}
$("rules-details").querySelector("summary").insertAdjacentHTML("afterbegin", icon("edit"));

// Autre lot ouvert : formulaires remis à zéro, pour ne rien signer sur le mauvais lot.
function resetLotForms() {
  for (const f of ["status-form", "iot-form", "receive-form"]) $(f).reset();
  $("rules-form").dataset.lot = "";
  $("rules-reason").value = "";
  $("rules-details").open = false;
  $("step-choices").dataset.lot = "";
  $("geo-msg").textContent = "";
  patch($("iot-temp-read"), "");
  updateReceiveButton();
}

async function renderLot() {
  const id = lotOf(route);
  if (lotView.id !== id) {
    lotView = { id, data: null, sig: null, at: 0, error: null };
    resetLotForms();
    selectTab("summary");
  }
  const l = lotById(id);
  if (!l) {
    $("lot-body").hidden = true;
    patch($("lot-back"), `${icon("back")}Lots`);
    if ($("h-lot").textContent !== "Lot introuvable") $("h-lot").textContent = lotsLoaded ? "Lot introuvable" : "Lot";
    for (const x of ["lot-pills", "lot-sub", "lot-actions"]) patch($(x), "");
    patch($("lot-state"), lotsLoaded ? `<div class="card empty-page"><p>Aucun lot de ce réseau ne porte cet identifiant. Il provient peut-être d'un autre réseau, ou cette machine n'a pas encore reçu les derniers blocs.</p>
      <p><a href="#lots">Revenir à la liste des lots</a></p></div>` : `<p class="hint"><span class="spin" aria-hidden="true"></span>Chargement des lots du réseau…</p>`);
    return;
  }
  const sig = JSON.stringify([l.status, l.readingCount, l.coldChainBreach, l.late, l.minTemp, l.maxTemp, l.deadline, l.ack]);
  const view = lotView;
  if (!view.data || sig !== view.sig || (l.status < 5 && Date.now() - view.at > 20000)) {
    try {
      const data = await api(`/lots/${l.id}`);
      Object.assign(view, { data, sig, at: Date.now(), error: null });
    } catch (e) { view.error = e; }
  }
  if (view === lotView) drawLot();
}

function drawLot() {
  const l = curLot(), t = lotView.data;
  if (!l) return;
  const title = `${lotTitle(l)} · Traçabilité logistique`;
  if (document.title !== title) document.title = title;
  patch($("lot-back"), `${icon("back")}Lots`);
  if ($("h-lot").textContent !== lotTitle(l)) $("h-lot").textContent = lotTitle(l);
  patch($("lot-pills"), `${statusBadge(l)} ${flags(l)}`);
  patch($("lot-sub"), `${l.ref ? `${esc(l.ref)} · ` : ""}${esc(nameOf(l.supplier))} <span aria-label="vers">→</span> ${esc(nameOf(l.recipient))}<span class="tech"> · ${hashChip(l.id)}</span>`);
  patch($("lot-actions"), lotActions(l));
  if (!t) {
    $("lot-body").hidden = true;
    patch($("lot-state"), lotView.error
      ? `<p class="callout bad">${icon("alert")}<span><b>Lecture impossible.</b> ${esc(humanError(lotView.error.message))} Nouvel essai automatique dans quelques secondes.</span></p>`
      : `<p class="hint"><span class="spin" aria-hidden="true"></span>Lecture du dossier sur la blockchain…</p>`);
    return;
  }
  patch($("lot-state"), lotView.error ? `<p class="callout warn">${icon("alert")}<span>Dernière lecture impossible : les informations ci-dessous datent de ${fmtClock(lotView.at / 1000)}. Nouvel essai automatique.</span></p>` : "");
  $("lot-body").hidden = false;
  const closedAt = t.history.find((h) => h.status >= 5)?.timestamp ?? null;
  const st = readingStats(t.readings, closedAt);
  const events = journeyEvents(t);
  drawKpis(l, t, st);
  drawStepper(l, t);
  patch($("tab-journey"), `Parcours <span class="tab-count num">${events.length}</span>`);
  patch($("tab-temperature"), `Température <span class="tab-count num">${st.n}</span>`);
  drawStory(l, t);
  drawAction(l);
  drawActors(l, t, st);
  drawCharts(l, t, st, closedAt);
  drawJourney(events);
  drawProof(l, t);
}

function lotActions(l) {
  const role = user?.role, open = l.status < 5;
  let main = "";
  if (role === "supplier" && ownAsSupplier(l)) main = `<button type="button" data-print="${l.id}">${icon("print")}Imprimer l'étiquette</button>`;
  else if (role === "carrier" && open) main = `<button type="button" data-lot-act="carrier">${icon("transit")}Enregistrer une étape</button>`;
  else if (role === "recipient" && mineAsRecipient(l) && open) main = `<button type="button" data-lot-act="recipient">${icon("delivered")}Réceptionner la livraison</button>`;
  else if (role === "manager" && open) main = `<button type="button" data-lot-act="rules">${icon("edit")}Modifier les règles…</button>`;
  else if (role === "manager" && l.status === 6 && !l.ack) main = `<button type="button" data-ack="${l.id}">Marquer comme traité…</button>`;
  return `<a class="button secondary" href="lot.html?id=${l.id}" target="_blank" rel="noopener">${icon("launch")}Page publique</a>${main}`;
}

// Chiffres clés : dernière mesure, temps hors plage, échéance (ou date de clôture), intégrité.
function drawKpis(l, t, st) {
  const now = t.rules[t.rules.length - 1];
  const cell = (tone, label, value, note, extra = "") => `<div class="kpi ${tone}"><span class="kpi-label">${toneIcon(tone)}${label}</span><span class="kpi-value num">${value}</span>${extra}<span class="kpi-note">${note}</span></div>`;
  const last = st.lastReading;
  const gauge = `<span class="kpi-extra">${rangeText(now.min, now.max, l.coldChainBreach)}</span>`;
  const c1 = st.n
    ? cell(last.out ? "bad" : "", "Dernière mesure", fmtTemp(last.temperature), `${relTime(last.timestamp)}${last.out ? " · hors plage" : ""}`, gauge)
    : cell("", "Dernière mesure", "—", l.status >= 5 ? "aucune mesure pendant le transport" : "aucune mesure reçue", gauge);
  const stillOut = st.excursions.some((e) => e.open);
  const c2 = !st.n ? cell("", "Temps hors plage", "—", "non vérifiable sans mesure")
    : st.outCount ? cell("bad", "Temps hors plage", fmtDuration(st.outSeconds), `${st.outCount} sur ${plural(st.n, "mesure", "mesures")}${stillOut ? " · pas de retour dans la plage" : ""}`)
    : cell("ok", "Temps hors plage", "0 min", `${plural(st.n, "mesure", "mesures")}, toutes dans la plage`);
  const end = t.history.find((h) => h.status >= 5);
  const c3 = end
    ? cell(end.status === 5 ? "ok" : "bad", end.status === 5 ? "Livré le" : "Refusé le", fmtShort(end.timestamp), `${end.timestamp > l.deadline ? "après" : "avant"} l'échéance du ${fmtShort(l.deadline)}`)
    : cell(isOverdue(l) || l.late ? "warn" : "", "Échéance", fmtShort(l.deadline), isOverdue(l) ? `dépassée depuis ${fmtDuration(Date.now() / 1000 - l.deadline)}` : relTime(l.deadline));
  const integrity = { ok: ["ok", "Intactes", "empreinte identique à la blockchain"], tampered: ["bad", "Modifiées", "l'empreinte ne correspond plus"], missing: ["warn", "Absentes", "restées chez le fournisseur"] }[t.integrity];
  const c4 = cell(integrity[0], term("prives", "Données privées"), integrity[1], integrity[2]);
  patch($("lot-kpis"), c1 + c2 + c3 + c4);
}

// Étapes du lot : la première fois que chacune a été signée ; une étape sautée le dit.
function drawStepper(l, t) {
  const created = t.history[0].timestamp;
  const day = (ts) => new Date(ts * 1000).toDateString();
  const when = (ts) => (day(ts) === day(created) ? fmtClock(ts) : fmtShort(ts));
  const first = (k) => t.history.find((h) => h.status === k);
  const steps = [0, 1, 2, 3, 4].map((k) => {
    const h = first(k);
    const later = t.history.some((x) => x.status > k);
    return { k, h, state: h ? (l.status === k ? "current" : "done") : later ? "skipped" : "todo" };
  });
  steps.push(l.status === 6 ? { k: 6, h: first(6), state: "bad" } : { k: 5, h: first(5), state: l.status === 5 ? "done ok" : "todo" });
  const SR = { current: "étape actuelle", done: "terminée", "done ok": "terminée", skipped: "non utilisée", todo: "à venir", bad: "clôturé en litige" };
  patch($("lot-stepper"), steps.map((s) => `<li class="step ${s.state}"${s.state === "current" ? ' aria-current="step"' : ""}>
      <span class="step-node">${icon(s.state === "skipped" ? "skipped" : STATUS_ICON[s.k])}</span>
      <span class="step-label">${STATUS_LABELS[s.k]}<span class="sr-only"> (${SR[s.state]})</span></span>
      <span class="step-time num">${s.h ? when(s.h.timestamp) : s.state === "skipped" ? "non utilisée" : ""}</span></li>`).join(""));
  // Sur téléphone, les nœuds seuls : une ligne nomme l'étape où en est le lot.
  const at = steps.findIndex((s) => s.state === "current" || s.state === "bad" || s.state === "done ok");
  const cur = steps[at];
  patch($("lot-step-now"), cur ? `Étape ${at + 1} sur ${steps.length} · <b>${STATUS_LABELS[cur.k]}</b>${cur.h ? ` · ${when(cur.h.timestamp)}` : ""}` : "");
}

// Ce que la personne connectée doit faire de ce lot ; à défaut, le conseil de la page publique.
function roleNext(l) {
  const role = user?.role, open = l.status < 5;
  if (role === "manager") {
    if (l.status === 6) return l.ack ? `Litige marqué comme traité : « ${l.ack.comment} ».` : `Voyez avec ${nameOf(l.supplier)} et ${nameOf(l.recipient)} ce qui a été convenu (retour, remplacement, avoir), puis marquez le litige comme traité.`;
    if (open && l.coldChainBreach) return `Prévenez ${nameOf(l.recipient)} avant la livraison. Ne modifiez la plage que si elle avait été mal saisie : la rupture reste inscrite.`;
    if (open && (l.late || isOverdue(l))) return "Contactez le transporteur, puis repoussez l'échéance si un nouveau délai est convenu.";
  }
  if (role === "recipient" && mineAsRecipient(l) && open) return hasProblem(l)
    ? "Vérifiez le colis à son arrivée : vous pouvez refuser la livraison et ouvrir un litige, dans « Votre action »."
    : "À l'arrivée du colis, signez votre constat dans « Votre action » : conforme ou non conforme.";
  if (role === "carrier" && open) return "Signez chaque étape du transport et les mesures de température dans « Votre action ».";
  if (role === "supplier" && ownAsSupplier(l)) return l.status === 6 ? `Le destinataire a refusé ce lot : convenez avec ${nameOf(l.recipient)} d'un retour, d'un remplacement ou d'un avoir.`
    : l.coldChainBreach ? `Le produit a pu être altéré : prévenez ${nameOf(l.recipient)} et préparez un remplacement.`
    : open ? "Rien à faire : le lot est suivi pendant le transport." : "Rien à faire : le lot est clôturé.";
  return null;
}

function drawStory(l, t) {
  let [cls, ico, title, sub, next] = verdict(t);
  if (t.integrity === "tampered") {
    sub = `Les données privées de ce lot ne correspondent plus à l'empreinte inscrite sur la blockchain à sa création : elles ont été modifiées sur cette machine. Sans tenir compte de cette modification : ${title.toLowerCase()}.`;
    [cls, ico, title] = ["bad", "alert", "Données du fournisseur modifiées après coup"];
    next = "Faites vérifier le lot par un autre membre du réseau.";
  }
  const changes = t.rules.length - 1, lastRule = t.rules[t.rules.length - 1];
  patch($("lot-story"), `<h2 id="h-story">Ce qui s'est passé</h2>
    <div class="verdict-line ${cls}">${icon(ico, "big")}<div><p class="verdict-title">${esc(title)}</p><p>${esc(sub)}</p></div></div>
    <p class="next"><b>Que faire ?</b> ${esc(roleNext(l) || next)}</p>
    ${changes ? `<p class="hint rules-note">${icon("edit")}<span>Règles modifiées ${changes > 1 ? `${changes} fois` : "une fois"} par le Gestionnaire${lastRule.reason ? `, motif : « ${esc(lastRule.reason)} »` : ""}. Chaque mesure reste jugée contre la plage en vigueur à son instant. <button type="button" class="link" data-tab-go="journey">Voir le parcours</button></span></p>` : ""}`);
}

// « Votre action » : le formulaire du rôle, ou ce qui reste possible sur un lot clôturé.
function drawAction(l) {
  const role = user?.role, open = l.status < 5;
  const show = { carrier: role === "carrier", recipient: role === "recipient" && mineAsRecipient(l), manager: role === "manager", supplier: role === "supplier" && ownAsSupplier(l) };
  const any = Object.values(show).some(Boolean);
  $("lot-action").hidden = !any;
  if (!any) return;
  staleOutcomes($("lot-action"), l.id);
  $("status-form").hidden = $("iot-form").hidden = !(show.carrier && open);
  $("receive-form").hidden = !(show.recipient && open);
  $("rules-details").hidden = !(show.manager && open);
  const closed = `<p class="calm">${icon(l.status === 5 ? "checkFilled" : "dispute")}Lot clôturé (${esc(l.statusLabel.toLowerCase())}) : plus aucune signature n'est possible.</p>`;
  let ctx = "";
  if (show.carrier) ctx = open ? `<p class="hint">Étape actuelle : <b>${esc(l.statusLabel)}</b>. Chaque signature est inscrite sur la blockchain et visible sur la page publique du lot.</p>` : closed;
  if (show.recipient) ctx = open ? (hasProblem(l) ? `<p class="callout bad">${icon("alert")}<span>Le contrôle automatique a signalé ${[l.coldChainBreach && "une rupture de la chaîne du froid", (l.late || isOverdue(l)) && "un retard de livraison"].filter(Boolean).join(" et ")}. Vérifiez le colis avant de signer : vous pouvez refuser la livraison.</span></p>` : "")
    + unmonitored(l) + `<p class="hint">Avant de signer, regardez la courbe de température plus bas et le parcours du lot.</p>` : closed;
  if (show.manager) ctx = l.status === 6
    ? (l.ack ? `<p class="calm">${icon("checkFilled")}Litige traité : « ${esc(l.ack.comment)} »</p>`
      : `<p>Le destinataire a refusé ce lot. Le contrat ne prévoit pas de résolution : notez ce qui a été convenu, le litige sortira de « À traiter ».</p><div class="actions"><button type="button" class="secondary" data-ack="${l.id}">Marquer comme traité…</button></div>`)
    : open ? `<p class="hint">Vous pouvez modifier la plage tolérée ou l'échéance de ce lot. Le changement, son auteur et son motif restent visibles de tous.</p>` : closed;
  if (show.supplier) ctx = `<p>Votre lot. Imprimez son étiquette et collez-la sur le colis : le QR Code mène à sa page de suivi.</p><div class="actions"><button type="button" class="secondary" data-print="${l.id}">${icon("print")}Imprimer l'étiquette</button></div>`;
  patch($("lot-action-ctx"), ctx);
  if (show.carrier && open) { drawStepChoices(l); readTemp(); }
  if (show.recipient && open) updateReceiveButton();
  if (show.manager && open) renderRules(l);
}

// Chaîne de responsabilité : qui a eu le lot, et quand. Une période hors plage est rattachée à
// l'acteur qui détenait le lot à ce moment-là.
function drawActors(l, t, st) {
  const carriers = [];
  for (const h of t.history) {
    if (h.status < 1 || h.status > 4) continue;
    const lastC = carriers[carriers.length - 1];
    if (!lastC || !same(lastC.addr, h.actor)) carriers.push({ addr: h.actor, name: h.actorName || nameOf(h.actor), from: h.timestamp, last: h.timestamp, steps: 1 });
    else { lastC.steps++; lastC.last = h.timestamp; }
  }
  const end = t.history.find((h) => h.status >= 5);
  const stop = end?.timestamp ?? Infinity;
  const breachAt = st.excursions[0]?.from;
  const held = (a, b) => breachAt !== undefined && breachAt >= a && breachAt < b;
  const mark = '<span class="badge bad">' + icon("thermo") + "Rupture pendant sa prise en charge</span>";
  const created = t.history[0].timestamp;
  const rows = [
    { role: "Fournisseur", name: nameOf(l.supplier), detail: `a enregistré le lot le ${fmtShort(created)}`, breach: held(created, carriers[0]?.from ?? stop) },
    ...(carriers.length ? carriers.map((c, i) => ({ role: "Transporteur", name: c.name,
      detail: `${plural(c.steps, "étape signée", "étapes signées")} · ${c.last > c.from ? `du ${fmtShort(c.from)} au ${fmtShort(c.last)}` : `le ${fmtShort(c.from)}`}`,
      breach: held(c.from, carriers[i + 1]?.from ?? stop) }))
      : [{ role: "Transporteur", name: "", detail: "Aucune prise en charge enregistrée", breach: false }]),
    { role: "Destinataire", name: nameOf(l.recipient), detail: end ? `${end.status === 5 ? "a signé la réception" : "a refusé la livraison"} le ${fmtShort(end.timestamp)}` : "attend la livraison", breach: false, cls: end ? (end.status === 5 ? "ok" : "bad") : "" },
  ];
  patch($("lot-actors"), `<h2 id="h-actors">Chaîne de responsabilité</h2>
    <ol class="custody">${rows.map((r) => `<li class="${r.breach ? "breach" : r.cls || ""}"><span class="badge role">${r.role}</span>
      <div>${r.name ? `<p class="custody-name">${esc(r.name)}</p>` : ""}<p class="muted">${r.detail}</p>${r.breach ? mark : ""}</div></li>`).join("")}</ol>`);
}

function drawCharts(l, t, st, closedAt) {
  const inner = (el) => Math.max(280, (el.clientWidth || $("main").clientWidth - 64) - 50);
  const closed = l.status >= 5;
  if (lotTab === "summary") {
    patch($("lot-chart"), `<div class="card-head"><h2 id="h-chart">Température pendant le transport</h2>
      ${st.n ? `<button type="button" class="ghost small" data-tab-go="temperature">${icon("chart")}Analyse détaillée</button>` : ""}</div>
      ${chartBlock(t.readings, t.rules, closed, inner($("lot-chart")), { closedAt, height: 220, table: false })}`);
  }
  if (lotTab === "temperature") {
    const now = t.rules[t.rules.length - 1];
    const cell = (tone, label, value, note) => `<div class="kpi ${tone}"><span class="kpi-label">${toneIcon(tone)}${label}</span><span class="kpi-value num">${value}</span><span class="kpi-note">${note}</span></div>`;
    patch($("lot-stats"), st.n ? cell("", "Mesures", st.n, `du ${fmtShort(st.first)} au ${fmtShort(st.last)}`)
      + cell(st.min < now.min ? "bad" : "", "Minimum", fmtTemp(st.min), `plage tolérée dès ${fmtTemp(now.min)}`)
      + cell(st.max > now.max ? "bad" : "", "Maximum", fmtTemp(st.max), `plage tolérée jusqu'à ${fmtTemp(now.max)}`)
      + cell("", "Moyenne", fmtTemp(Math.round(st.avg * 10) / 10), "de toutes les mesures")
      + cell(st.outCount ? "bad" : "ok", "Hors plage", st.outCount ? fmtDuration(st.outSeconds) : "0 min", st.outCount ? `${plural(st.excursions.length, "période", "périodes")} · ${plural(st.outCount, "mesure", "mesures")}` : "aucune mesure hors plage")
      : cell("", "Mesures", "0", closed ? "aucune mesure pendant le transport" : "aucune mesure reçue pour l'instant"));
    patch($("lot-chart-full"), chartBlock(t.readings, t.rules, closed, inner($("lot-chart-full")), { closedAt, height: 300 }));
  }
}

// Parcours signé : étapes, alertes automatiques et changements de règles, dans l'ordre, avec la durée
// écoulée depuis l'événement précédent et l'auteur de chaque signature.
function journeyEvents(t) {
  const rows = [
    ...t.history.map((h) => ({ ts: h.timestamp, icon: STATUS_ICON[h.status], cls: h.status === 5 ? "ok" : h.status === 6 ? "bad" : "",
      title: esc(h.statusLabel), detail: h.note ? `<p>${h.status === 6 ? "Motif : " : ""}« ${esc(h.note)} »</p>` : "",
      who: `<span class="badge role">${ROLE_OF_STEP(h.status)}</span> signé par ${esc(h.actorName || short(h.actor))}` })),
    ...t.anomalies.map((a) => ({ ts: a.timestamp, icon: /froid/i.test(anomalyLabel(a.reason)) ? "thermo" : "clock", cls: "bad",
      title: esc(anomalyLabel(a.reason)), detail: `<p class="muted">Plage en vigueur : ${range(a)}${/froid/i.test(anomalyLabel(a.reason)) ? "" : ` · échéance ${fmtTime(a.deadline)}`}</p>`,
      who: `Alerte levée automatiquement<span class="tech"> par le Smart Contract</span>, sans intervention humaine` })),
    ...t.rules.slice(1).map((r, i) => {
      const before = t.rules[i];
      return { ts: r.at, icon: "edit", cls: "warn", title: "Règles modifiées",
        detail: (sameRange(before, r) ? "" : `<p>Plage tolérée : <span class="num nowrap">${range(before)}</span> → <span class="num nowrap">${range(r)}</span></p>`)
          + (before.deadline === r.deadline ? "" : `<p>Échéance : <span class="num nowrap">${fmtTime(before.deadline)}</span> → <span class="num nowrap">${fmtTime(r.deadline)}</span></p>`)
          + (r.reason ? `<p>Motif : « ${esc(r.reason)} »</p>` : '<p class="muted">Aucun motif joint.</p>'),
        who: `<span class="badge role">Gestionnaire</span> signé par ${esc(r.byName || short(r.by))}` };
    }),
  ].sort((a, b) => a.ts - b.ts);
  return rows.map((r, i) => ({ ...r, gap: i ? r.ts - rows[i - 1].ts : 0 }));
}
function drawJourney(events) {
  patch($("lot-journey"), `<h2>Parcours signé</h2>
    <p class="hint">Chaque étape est signée par l'acteur qui l'a enregistrée et inscrite sur la blockchain. Les mesures de température sont dans l'onglet Température.</p>
    <ol class="journey">${events.map((e) => `<li class="${e.cls}"><span class="j-node">${icon(e.icon)}</span>
      <div class="j-body"><p class="j-head"><b>${e.title}</b> <span class="muted num">${fmtTime(e.ts)}</span>${e.gap >= 60 ? `<span class="j-gap num">+${fmtDuration(e.gap)}</span>` : ""}</p>
        ${e.detail}<p class="j-who">${e.who}</p></div></li>`).join("")}</ol>`);
}

function drawProof(l, t) {
  const [icls, iico, imsg] = INTEGRITY[t.integrity];
  const word = { ok: "Intactes", tampered: "Modifiées", missing: "Absentes de cette machine" }[t.integrity];
  patch($("lot-proof"), `<h2>Preuve</h2>
    <p class="hint">Lu sur la copie de la ${term("blockchain")} de cette machine${state.node ? `, « ${esc(state.node)} »` : ""}. Pour une vérification indépendante, ouvrez ce lot depuis une autre machine.</p>
    <div class="qr"><img src="/api/lots/${l.id}/qrcode" alt="QR Code de ce lot" width="144" height="144">
      <dl class="keys">
        <dt>Identifiant du lot</dt><dd>${hashChip(l.id)}</dd>
        <dt>${term("prives", "Données privées")}</dt><dd><span class="badge ${icls}">${icon(iico)}${word}</span><div class="muted">${esc(imsg)}</div></dd>
        <dt>Fournisseur</dt><dd>${esc(nameOf(l.supplier))} ${hashChip(l.supplier)}</dd>
        <dt>Destinataire</dt><dd>${esc(nameOf(l.recipient))} ${hashChip(l.recipient)}</dd>
        <dt class="tech">Empreinte inscrite</dt><dd class="tech mono">${esc(l.dataHash || "")}</dd>
      </dl></div>
    <div class="actions"><button type="button" class="secondary" data-print="${l.id}">${icon("print")}Imprimer l'étiquette</button>
      <a class="button ghost" href="lot.html?id=${l.id}" target="_blank" rel="noopener">${icon("launch")}Ouvrir la page publique</a></div>
    ${t.privateData ? `<h3>Données privées</h3><p class="hint">Visibles parce que vous êtes connecté sur la machine qui les détient. Elles ne sont jamais montrées à qui scanne le colis.</p>
      <dl class="keys">${Object.entries(t.privateData).map(([k, v]) => `<dt>${esc(PRIVATE_LABELS[k] || k)}</dt><dd>${v === null || v === "" ? '<span class="muted">non renseigné</span>' : esc(v)}</dd>`).join("")}</dl>` : ""}`);
}

let lotResize;
addEventListener("resize", () => {
  clearTimeout(lotResize);
  lotResize = setTimeout(() => { if (tabOf() === "lot" && lotView.data && curLot()) drawLot(); }, 150);
});

// ───────────── Notifications ─────────────
// Les événements récents utiles au rôle (lus sur la chaîne par le serveur), sans ses propres actions.
let notes = { items: [], seen: 0, at: 0, for: null };
async function loadNotes(force = false) {
  const on = Boolean(user?.role && state.synced);
  $("bell-btn").hidden = !on;
  if (!on) {
    if (notes.for) { notes = { items: [], seen: 0, at: 0, for: null }; drawBell(); }
    return;
  }
  if (!force && notes.for === user.address && Date.now() - notes.at < 10000) return drawBell();
  try {
    const r = await api("/notifications");
    notes = { ...r, at: Date.now(), for: user.address };
  } catch { return; }
  drawBell();
}
function noteView(n) {
  const l = n.lotId ? lotById(n.lotId) : null;
  const lot = l ? `« ${esc(lotTitle(l))} »` : "un lot";
  const who = n.actor ? `<b>${esc(nameOf(n.actor))}</b>` : "";
  switch (n.kind) {
    case "created": return ["created", "", user.role === "carrier" ? `Nouvelle mission : ${lot}, de ${esc(nameOf(n.actor))} pour ${esc(l ? nameOf(l.recipient) : "")}`
      : user.role === "recipient" ? `${who} vous envoie ${lot}` : `${who} a enregistré ${lot}`];
    case "status": return [STATUS_ICON[n.status], "", `${who} : étape « ${STATUS_LABELS[n.status]} » pour ${lot}`];
    case "anomaly": return [/froid/i.test(n.reason) ? "thermo" : "clock", "bad", `${esc(anomalyLabel(n.reason))} : ${lot}`];
    case "rules": return ["edit", "warn", `${who} a modifié les règles de ${lot} : ${fmtTemp(n.minTemp)} à ${fmtTemp(n.maxTemp)}`];
    case "delivered": return ["delivered", "ok", `${who} a signé la réception de ${lot}`];
    case "dispute": return ["dispute", "bad", `${who} a refusé ${lot} et ouvert un litige`];
    case "request": return ["user", "", `<b>${esc(n.name)}</b> demande le rôle « ${ROLE_LABELS[ROLE_KEYS[n.role]] || "inconnu"} »`];
    default: return ["info", "", esc(n.kind)];
  }
}
function drawBell() {
  const fresh = (n) => n.block > notes.seen;
  const unseen = notes.items.filter(fresh).length;
  patch($("bell-btn"), `${icon("bell")}${unseen ? `<span class="count" aria-hidden="true">${unseen > 9 ? "9+" : unseen}</span>` : ""}<span class="sr-only">Notifications${unseen ? `, ${plural(unseen, "nouvelle", "nouvelles")}` : ""}</span>`);
  patch($("bell-menu"), `<div class="bell-head"><p class="menu-name" id="h-bell">Notifications</p>${unseen ? '<button type="button" class="ghost small" id="btn-seen">Tout marquer comme lu</button>' : ""}</div>
    ${notes.items.length ? `<ul class="notes">${notes.items.map((n) => {
      const [ico, cls, text] = noteView(n);
      const href = n.lotId ? `#lots/${lotById(n.lotId)?.id || n.lotId}` : "#accueil";
      return `<li><a class="note ${cls}${fresh(n) ? " new" : ""}" href="${href}" data-note="${n.id}">${icon(ico)}<span class="note-text">${text}<span class="note-time">${relTime(n.at)}</span></span>${fresh(n) ? '<span class="sr-only"> (nouvelle)</span>' : ""}</a></li>`;
    }).join("")}</ul>` : '<p class="note-empty">Aucune notification pour l\'instant. Les événements qui concernent votre rôle s\'afficheront ici.</p>'}`);
}
async function markSeen() {
  const top = Math.max(0, ...notes.items.map((n) => n.block));
  if (top <= notes.seen) return;
  notes.seen = top;
  drawBell();
  await api("/notifications/seen", { block: top }).catch(() => {});
}
$("bell-menu").addEventListener("click", (e) => {
  if (e.target.closest("#btn-seen")) { markSeen(); return; }
  if (e.target.closest("[data-note]")) $("bell-menu").hidePopover();
});
// Fermer le panneau vaut lecture : les nouvelles restent signalées tant qu'il est ouvert.
$("bell-menu").addEventListener("toggle", (e) => { if (e.newState === "closed") markSeen(); else loadNotes(true); });

// ───────────── Réseau : nœuds, validateurs, diagnostic ─────────────
// Carte du réseau vue depuis cette machine : elle au centre, les autres autour, reliées si la
// connexion pair-à-pair est ouverte. Un anneau marque le validateur qui a proposé le dernier bloc.
function topology(n) {
  const self = n.nodes.find((x) => x.self), others = n.nodes.filter((x) => !x.self);
  // Dessinée à la largeur de sa colonne : le texte garde sa taille réelle.
  const W = Math.round(Math.min(640, Math.max(300, $("net-topology").clientWidth || 560)));
  const H = others.length ? 288 : 132, cx = W / 2, cy = others.length ? 120 : 40;
  const R = Math.min(104, (W - 140) / 3.8);
  const pos = new Map([[self.id, [cx, cy]]]);
  if (others.length === 1) { pos.set(self.id, [cx - Math.min(130, W / 3), cy]); pos.set(others[0].id, [cx + Math.min(130, W / 3), cy]); }
  else others.forEach((o, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / others.length;
    pos.set(o.id, [cx + Math.cos(a) * R * 1.9, cy + Math.sin(a) * R]);
  });
  const last = n.recent?.[0];
  const proposer = last && n.nodes.find((x) => x.validator.toLowerCase() === String(last.validator).toLowerCase());
  const edges = others.map((o) => {
    const [x1, y1] = pos.get(self.id), [x2, y2] = pos.get(o.id);
    return `<line class="edge${o.connected ? "" : " down"}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
  });
  // Le dernier bloc part du validateur qui l'a proposé vers les machines connectées.
  const travel = proposer && !reduceMotion.matches ? n.nodes.filter((o) => o.id !== proposer.id && (o.self || o.connected) && (proposer.self || o.self)).map((o) => {
    const [x1, y1] = pos.get(proposer.id), [x2, y2] = pos.get(o.id);
    return `<circle class="packet" r="4"><animateMotion dur="0.9s" fill="freeze" path="M${x1},${y1} L${x2},${y2}"/></circle>`;
  }) : [];
  const nodeSvg = n.nodes.map((o) => {
    const [x, y] = pos.get(o.id);
    const down = !o.self && !o.connected;
    const sub = `${o.isValidator ? "validateur" : "nœud"} · ${o.self ? "cette machine" : o.connected ? "connectée" : "ne répond pas"}`;
    return `<g class="node${o.isValidator ? " validator" : ""}${o.self ? " self" : ""}${down ? " down" : ""}${proposer?.id === o.id ? " proposer" : ""}" transform="translate(${x} ${y})">
      ${proposer?.id === o.id ? `<circle class="ring" r="31"/>` : ""}${o.self ? '<circle class="self-ring" r="27"/>' : ""}<circle class="disc" r="22"/>
      <svg class="node-icon" x="-9" y="-9" width="18" height="18" viewBox="0 0 32 32" aria-hidden="true">${ICONS[o.isValidator ? "block" : "ledger"]}</svg>
      <text class="node-name" y="46">${esc(o.name)}</text><text class="node-sub" y="62">${sub}</text></g>`;
  });
  const lastLine = last ? `Dernier bloc : #${fmtN(last.number)}, proposé par ${esc(last.proposer || short(last.validator))}` : "";
  return `<svg class="topo-svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(`${n.nodes.length} machines connues. ${n.nodes.map((o) => `${o.name} : ${o.isValidator ? "validateur" : "nœud"}, ${o.self ? "cette machine" : o.connected ? "connectée" : "ne répond pas"}`).join(". ")}. ${lastLine}`)}">
    ${edges.join("")}${travel.join("")}${nodeSvg.join("")}</svg>
    <p class="topo-caption">${[
      n.nodes.some((o) => o.isValidator) ? '<span class="legend-item"><i class="lk lk-v"></i>Validateur : vote sur chaque bloc</span>' : "",
      n.nodes.some((o) => !o.isValidator) ? '<span class="legend-item"><i class="lk lk-n"></i>Nœud : garde une copie, ne vote pas</span>' : "",
      proposer ? `<span class="legend-item"><i class="lk lk-ring"></i>${lastLine}</span>` : "",
      others.some((o) => !o.connected) ? '<span class="legend-item"><i class="lk lk-down"></i>Connexion coupée</span>' : ""].join("")}</p>
    <p class="hint">${others.length ? "Connexions vues depuis cette machine." : "Une seule machine pour l'instant : invitez-en d'autres avec l'adresse et le code ci-dessous."}</p>`;
}

let topoW = 0;
new ResizeObserver(([e]) => {
  const w = Math.round(e.contentRect.width);
  if (w && w !== topoW && netStatus && !$("panel-network").hidden) { topoW = w; patch($("net-topology"), topology(netStatus)); }
}).observe($("net-topology"));

// Jauge du quorum : une case par validateur, pleine s'il est en ligne ; le trait marque le seuil.
function quorumGauge(n, margin, room) {
  const cells = Array.from({ length: n.validators }, (_, i) => `<span class="q-cell${i < n.validatorsOnline ? " on" : ""}"></span>`).join("");
  const tone = margin < 0 ? "bad" : margin === 0 && n.validators > 1 ? "warn" : "ok";
  const tolerated = Math.floor((n.validators - 1) / 3);
  return `<h2>Accord des validateurs</h2>
    <p class="q-figure num"><b>${n.validatorsOnline}</b> en ligne sur ${n.validators} <span class="muted">· il en faut ${n.quorum}</span></p>
    <div class="q-gauge ${tone}" role="img" aria-label="${n.validatorsOnline} validateurs en ligne sur ${n.validators}, il en faut ${n.quorum}" style="--q: ${n.quorum}; --n: ${n.validators}">
      ${cells}<span class="q-mark${n.quorum === n.validators ? " end" : ""}" aria-hidden="true"><span>seuil</span></span></div>
    <p class="q-room">${room}</p>
    <dl class="keys compact">
      <dt>Pannes tolérées</dt><dd>${tolerated ? `${plural(tolerated, "validateur", "validateurs")} sur ${n.validators}` : "aucune"} <span class="muted">(règle QBFT : un tiers moins un)</span></dd>
      <dt>Votes pour changer</dt><dd>${n.votesNeeded} validateur${n.votesNeeded > 1 ? "s" : ""} sur ${n.validators}</dd>
    </dl>`;
}

function netFeed(events) {
  return events?.length ? events.slice(0, 10).map((e) => `<li class="${e.tone || "info"}">${{ ok: icon("checkFilled"), warn: icon("warn"), bad: icon("error") }[e.tone] || icon("info")}
      <span class="feed-text">${esc(e.text)}</span><time class="num">${clockSec(e.at)}</time></li>`).join("")
    : '<li class="info">Rien pour l\'instant : connexions, validateurs et pauses s\'afficheront ici.</li>';
}

async function renderNetwork() {
  const n = netStatus || await api("/network/status");
  // Marge réelle : combien de validateurs peuvent encore s'arrêter avant la pause, pas la tolérance théorique.
  const margin = n.validatorsOnline - n.quorum;
  const health = margin < 0
    ? `<span class="badge bad">${icon("alert")}En pause : ${n.validatorsOnline} validateur${n.validatorsOnline > 1 ? "s" : ""} en ligne sur ${n.validators}, il en faut ${n.quorum}</span>`
    : margin === 0 && n.validators > 1 ? `<span class="badge warn">${icon("alert")}Opérationnel, sans marge</span>`
    : `<span class="badge ok">${icon("check")}Réseau opérationnel</span>`;
  const room = n.validators === 1 ? "Un seul validateur : s'il s'arrête, plus aucune inscription n'est possible."
    : margin < 0 ? "Plus aucune inscription n'est possible jusqu'à leur retour."
    : margin === 0 ? "<b>Aucune marge</b> : si un validateur de plus s'arrête, le réseau se met en pause."
    : `Encore ${plural(margin, "validateur peut", "validateurs peuvent")} s'arrêter sans bloquer le réseau.`;
  const self = n.nodes.find((x) => x.self);
  const knownIps = new Set([...(n.invite?.ips || []).map((i) => i.ip), "127.0.0.1"]);
  const stale = n.local && n.invite && !knownIps.has(self.host)
    ? `<p class="callout warn">${icon("alert")}<span>L'adresse réseau annoncée par ce nœud (${esc(self.host)}) n'est plus une adresse de cette machine : les autres machines ne peuvent pas s'y connecter. Choisissez l'adresse actuelle dans « Réglages avancés ».</span></p>` : "";
  patch($("h-net-name"), esc(n.name));
  patch($("net-health"), health);
  patch($("net-topology"), topology(n));
  patch($("net-quorum"), quorumGauge(n, margin, room));
  patch($("net-feed"), netFeed(n.events));
  freshness($("net-fresh"));
  patch($("net-summary"), `<h2 id="h-net-machine">Cette machine</h2>${stale}
    <dl class="facts">
      <div><dt>Nom</dt><dd>${esc(self.name)} · ${self.isValidator ? "validateur" : "nœud (ne vote pas)"}</dd></div>
      <div><dt>Machines connectées</dt><dd>${n.nodes.length > 1 ? `${n.peers} sur ${plural(n.nodes.length - 1, "autre machine connue", "autres machines connues")}` : "Aucune autre machine connue pour l'instant"}${n.syncing ? " · copie de la blockchain en cours" : ""}</dd></div>
      <div class="tech"><dt>Adresse P2P</dt><dd><span class="mono">${self.host}:${self.p2pPort}</span> <span class="muted">(échange des blocs entre nœuds)</span></dd></div>
      <div class="tech"><dt>Dernier bloc</dt><dd class="num">#${fmtN(tip()?.number ?? n.block)}${n.syncing ? " (synchronisation en cours)" : ""}</dd></div>
      <div class="span-all"><dt>Lien des QR Codes</dt><dd><span class="mono">${esc(n.publicBase.url)}</span> ${{
        public: `<span class="badge ok">${icon("check")}Accessible au public</span>`,
        lan: '<span class="badge neutral">Réseau local seulement</span>',
        local: `<span class="badge warn">${icon("alert")}Cette machine seulement</span>`,
      }[n.publicBase.scope]}${n.publicBase.scope !== "public" && n.local ? '<div class="muted">Pour qu\'un téléphone du public ouvre la page de suivi, indiquez une adresse publique dans « Réglages avancés ».</div>' : ""}</dd></div>
    </dl>`);

  $("net-invite").hidden = $("net-admin").hidden = !n.local;
  if (n.local) {
    patch($("net-invite"), `<h2>Inviter une machine</h2>
      <p class="hint">Sur l'autre machine : lancer l'application, choisir « Rejoindre un réseau », puis saisir :</p>
      <div class="invite"><div><span class="muted">Adresse de l'application</span>${n.invite.addresses.map((a) => `<b>${a}</b>`).join("") || "<b>aucune interface réseau</b>"}</div>
      <div><span class="muted">Code d'invitation</span>${n.invite.code ? `<b>${n.invite.code}</b>` : '<span class="hint">Connectez-vous pour l\'afficher : c\'est la clé d\'entrée du réseau.</span>'}</div></div>`);
    const pu = $("public-url");
    if (document.activeElement !== pu && !pu.dataset.dirty) pu.value = n.publicBase.configured ? n.publicBase.url : "";
    const sel = $("host-choice");
    if (document.activeElement !== sel) {
      patch(sel, [...new Set([n.invite.host, ...n.invite.ips.map((i) => i.ip), "127.0.0.1"])]
        .map((ip) => `<option ${ip === n.invite.host ? "selected" : ""}>${ip}</option>`).join(""));
    }
  }

  // Voter engage le réseau : il faut un compte de cette machine dont le rôle a été validé.
  const canVote = n.local && n.iAmValidator && Boolean(user?.role);
  $("net-vote-hint").textContent = n.local && n.iAmValidator && !user?.role
    ? "Pour voter ou retirer un nœud de l'annuaire, connectez-vous avec un compte de cette machine dont le rôle a été validé." : "";
  patch($("net-nodes"), `<thead><tr><th scope="col">Machine</th><th scope="col" class="tech">Adresse P2P</th><th scope="col">Connexion</th><th scope="col">Rôle dans la validation</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead><tbody>` +
    n.nodes.map((x) => {
      const votes = x.votes ? `<div class="muted">${x.votes} vote${x.votes > 1 ? "s" : ""} sur ${n.votesNeeded} pour ${x.isValidator ? "le retirer" : "l'ajouter"}</div>` : "";
      const vote = x.self || !n.local ? "" : x.votedByMe ? `<span class="muted">Vote de cette machine${x.votedBy ? `, par ${esc(x.votedBy)}` : ""}</span>`
        : !canVote ? "" : `<button type="button" class="small ${x.isValidator ? "secondary" : ""}" data-vote="${x.validator}" data-add="${!x.isValidator}">${x.isValidator ? "Voter son retrait" : "Voter son ajout aux validateurs"}</button>`;
      const forget = canVote && !x.self && !x.connected ? `<button type="button" class="small secondary" data-forget="${x.id}">Oublier</button>` : "";
      return `<tr><td data-label="Machine">${esc(x.name)}${x.self ? ' <span class="muted">(cette machine)</span>' : ""}</td>
        <td data-label="Adresse P2P" class="mono nowrap tech">${x.host}:${x.p2pPort}</td>
        <td data-label="Connexion">${x.self ? "" : x.connected ? `<span class="badge ok">${icon("check")}Connectée</span>` : `<span class="badge warn">${icon("alert")}Ne répond pas</span>`}</td>
        <td data-label="Validation">${x.isValidator ? '<span class="badge ok">Validateur</span>' : '<span class="badge info">Nœud</span>'}${votes}</td>
        <td class="row-actions"><div class="actions tight">${vote}${forget}</div></td></tr>`;
    }).join("") + "</tbody>");
}

$("net-nodes").addEventListener("click", async (e) => {
  const n = netStatus;
  const v = e.target.closest("[data-vote]");
  if (v && n) {
    const x = n.nodes.find((y) => y.validator === v.dataset.vote);
    if (x && await confirmVote(x, n)) netAction(v, "/network/vote", { validator: x.validator, add: !x.isValidator }, "Vote enregistré : il sera inscrit dans le prochain bloc proposé par cette machine.");
  }
  const f = e.target.closest("[data-forget]");
  if (f && n) {
    const x = n.nodes.find((y) => y.id === f.dataset.forget);
    if (x && await confirmAction({
      title: `Oublier ${x.name} ?`,
      body: `<p>${esc(x.name)} sera retirée de l'annuaire de cette machine et des autres machines du réseau : plus personne n'essaiera de s'y connecter. À réserver à une machine arrêtée pour de bon.</p>
        ${x.isValidator ? `<p class="callout warn">${icon("alert")}<span>${esc(x.name)} reste <b>validateur</b> : oublier ne la retire pas de la validation. Tant qu'elle est arrêtée, elle compte dans l'accord nécessaire sans voter. Pour la retirer, votez plutôt son retrait.</span></p>` : ""}`,
      ok: "Oublier cette machine",
    })) netAction(f, "/network/forget", { id: x.id }, `${x.name} retirée de l'annuaire.`);
  }
});

// Ajouter ou retirer un validateur change l'accord nécessaire et la marge du réseau : on les montre.
function confirmVote(x, n) {
  const add = !x.isValidator;
  const v2 = n.validators + (add ? 1 : -1);
  const q2 = Math.ceil((2 * v2) / 3);
  const tol = (v) => Math.floor((v - 1) / 3);
  const online2 = n.validatorsOnline + (x.connected ? (add ? 1 : -1) : 0);
  const warnings = [
    add && !x.connected && `${esc(x.name)} n'est pas connectée : une fois ajoutée, elle comptera dans l'accord nécessaire sans pouvoir voter.`,
    online2 < q2 && `Avec les validateurs en ligne aujourd'hui (${online2} sur ${v2}), le réseau se mettrait en pause : il en faudrait ${q2}.`,
  ].filter(Boolean);
  return confirmAction({
    title: add ? `Ajouter ${x.name} aux validateurs\u00a0?` : `Retirer ${x.name} des validateurs\u00a0?`,
    body: `<p>${add ? `${esc(x.name)} votera sur chaque inscription, comme les autres validateurs.` : `${esc(x.name)} gardera sa copie de la blockchain mais ne votera plus sur les inscriptions.`}
        Le changement s'applique quand ${n.votesNeeded} validateurs sur ${n.validators} ont voté dans ce sens${x.votes ? ` (${x.votes} vote${x.votes > 1 ? "s" : ""} déjà)` : ""}.</p>
      <dl class="facts compact">
        <div><dt>Validateurs</dt><dd class="num">${n.validators} → <b>${v2}</b></dd></div>
        <div><dt>Accord nécessaire</dt><dd class="num">${n.quorum} → <b>${q2}</b></dd></div>
        <div><dt>Pannes tolérées</dt><dd class="num">${tol(n.validators)} → <b>${tol(v2)}</b></dd></div>
      </dl>
      ${warnings.map((w) => `<p class="callout warn">${icon("alert")}<span>${w}</span></p>`).join("")}
      <p class="hint">Vote de cette machine, au nom de ${esc(user?.name || "votre compte")}.</p>`,
    ok: add ? "Voter l'ajout" : "Voter le retrait", danger: !add,
  });
}

async function netAction(button, path, body, done) {
  button.disabled = true;
  try {
    await api(path, body);
    toast(done);
  } catch (e) {
    toast(e.message, { alert: true });
  }
  button.disabled = false;
  refresh();
}

$("btn-diagnose").onclick = async (e) => {
  e.target.disabled = true;
  $("net-diagnosis").innerHTML = '<p class="hint"><span class="spin" aria-hidden="true"></span>Test des connexions avec chaque machine…</p>';
  try {
    const d = await api("/network/diagnose");
    const yes = (v) => (v === null ? '<span class="muted">?</span>' : v ? `<span class="ok-text">${icon("check")}<span class="sr-only">oui</span></span>` : `<span class="bad-text">${icon("x")}<span class="sr-only">non</span></span>`);
    $("net-diagnosis").innerHTML = d.general.map((g) => `<div class="result bad">${esc(g)}</div>`).join("") + (d.results.length ? `
      <div class="table-wrap"><table><thead><tr><th scope="col">Machine</th><th scope="col">Application</th><th scope="col" class="tech">P2P sortant</th><th scope="col" class="tech">P2P entrant</th><th scope="col">Constat</th></tr></thead><tbody>
      ${d.results.map((r) => `<tr><td>${esc(r.name)}<div class="mono muted tech">${r.host}</div></td><td>${yes(r.appReachable)}</td><td class="tech">${yes(r.p2pOut)}</td><td class="tech">${yes(r.p2pIn)}</td>
        <td>${esc(r.advice)}</td></tr>`).join("")}</tbody></table></div>` : '<p class="hint">Aucune autre machine connue pour l\'instant.</p>') +
      `<details class="tech"><summary>Dernières lignes du journal du nœud</summary><pre>${esc(d.log.join("\n"))}</pre></details>`;
  } catch (err) {
    $("net-diagnosis").innerHTML = `<div class="result bad">${esc(err.message)}</div>`;
  }
  e.target.disabled = false;
};

$("btn-host").onclick = async (e) => {
  const host = $("host-choice").value;
  const ok = await confirmAction({
    title: "Redémarrer le nœud ?",
    body: `<p>Le nœud redémarrera en s'annonçant à l'adresse <b class="mono">${esc(host)}</b>. Pendant environ 20 secondes, cette machine ne pourra ni lire ni signer de transaction.</p>`,
    ok: "Changer et redémarrer",
  });
  if (ok) netAction(e.target, "/network/host", { host }, "Redémarrage du nœud avec la nouvelle adresse…");
};
$("public-url").addEventListener("input", (e) => { e.target.dataset.dirty = "1"; });
$("btn-public-url").onclick = async (e) => {
  const url = $("public-url").value.trim();
  delete $("public-url").dataset.dirty;
  await netAction(e.target, "/network/public-url", { url }, url ? "Adresse des QR Codes enregistrée : les prochains QR Codes y mèneront." : "Adresse publique effacée : les QR Codes mènent à l'adresse utilisée par ce navigateur.");
};
$("btn-reconnect").onclick = (e) => netAction(e.target, "/network/reconnect", { address: $("reconnect-address").value }, "Annuaire mis à jour : connexion aux nœuds en cours.");
$("btn-leave").onclick = async (e) => {
  const ok = await confirmAction({
    title: "Quitter le réseau ?",
    body: `<p>Le nœud de cette machine et sa copie de la blockchain seront <b>effacés</b>. Les comptes utilisateurs sont conservés ; les données privées des lots créés ici aussi.</p>
      <p class="hint">Pour revenir, il faudra rejoindre le réseau à nouveau avec un code d'invitation.</p>`,
    ok: "Effacer et quitter le réseau", danger: true,
  });
  if (!ok) return;
  e.target.disabled = true;
  await api("/setup/leave", {}).catch((err) => toast(err.message, { alert: true }));
  e.target.disabled = false;
  setupDrawn = false;
  refresh();
};

// ───────────── Registre : battement de la chaîne, inscriptions, un bloc et ses liens ─────────────
// La période du battement : choisie par la personne (gardée), sinon la plus courte qui montre les
// trois dernières inscriptions.
const RANGES = [1800, 10800, 86400, 0];
let beatPick = store("beat-range") === null ? null : Number(store("beat-range"));
let chainSel = null;       // numéro du bloc choisi
let beatData = null, chainList = null;
const blockDetails = new Map();
let tamper = null;         // simulation de falsification : { n, step, text, orig }
let ledgerTop = 0;         // dernier bloc à inscription déjà affiché : les suivants arrivent avec un éclair
const blockRoute = (r) => { const m = /^registre\/(\d+)$/.exec(r); return m ? Number(m[1]) : null; };
const beatRange = () => {
  if (beatPick !== null || !beatData) return beatPick ?? 0;
  // Les trois dernières inscriptions, et la dernière alerte : l'histoire récente reste visible.
  const alert = beatData.tx.filter((t) => t.alert).pop();
  const want = [...(alert ? [alert] : []), ...beatData.tx.slice(-3)];
  const from = Math.min(...want.map((t) => t.timestamp));
  const end = Math.max(Date.now() / 1000, beatData.latest.timestamp);
  return want.length ? RANGES.find((r) => !r || from >= end - r) : 1800;
};
async function renderChain() {
  const fromRoute = blockRoute(route);
  if (fromRoute !== null && fromRoute !== chainSel) { chainSel = fromRoute; tamper = null; }
  const showEmpty = $("show-empty").checked;
  const [b, list] = await Promise.all([api("/explorer/beat"),
    showEmpty ? api("/explorer?count=16").then((blocks) => ({ blocks, empty: true })) : api(`/explorer?tx=1&count=${txCount}`)]);
  beatData = b;
  chainList = list;
  if (chainSel === null && b.tx.length) chainSel = b.tx[b.tx.length - 1].number;
  drawChainKpis();
  drawChainTech();
  drawBeat();
  drawLedger();
  freshness($("chain-fresh"));
  await drawBlock();
}

// Fraîcheur : le dernier bloc reçu et son âge ; « hors ligne » si le service ne répond plus.
let lastOk = 0;
function freshness(el) {
  const last = tip();
  if (!el || !last?.timestamp) return;
  const ago = Math.max(0, Math.round(Date.now() / 1000 - last.timestamp));
  const off = Date.now() - lastOk > 10000;
  const tone = off ? "bad" : ago > 12 ? "warn" : "ok";
  patch(el, `<span class="fresh-dot ${tone}" aria-hidden="true"></span><span>${off ? `Hors ligne depuis ${fmtClock(lastOk / 1000)}`
    : `${ago > 12 ? "Aucun nouveau bloc" : "À jour"} · bloc #${fmtN(last.number)} ${ago <= 1 ? "à l'instant" : ago < 90 ? `il y a ${ago} s` : `il y a ${fmtDuration(ago)}`}`}</span>`);
}

function drawChainKpis() {
  const b = beatData, n = netStatus, last = tip();
  const cell = (tone, label, value, note) => `<div class="kpi ${tone}"><span class="kpi-label">${toneIcon(tone)}${label}</span><span class="kpi-value num">${value}</span><span class="kpi-note">${note}</span></div>`;
  const ago = Date.now() / 1000 - last.timestamp;
  const total = b.tx.reduce((s, t) => s + t.count, 0);
  const checked = Math.min(b.links.checked, last.number); // vérifiés jusqu'au bloc affiché, pas au-delà
  const done = checked >= last.number - 2;
  const c1 = cell(ago > 12 ? "warn" : "", "Dernier bloc", `#${fmtN(last.number)}`, ago > 12 ? `aucun nouveau bloc depuis ${fmtDuration(ago)}` : "un toutes les 2 s, même vide");
  const c2 = cell("", "Inscriptions", fmtN(total), `dans ${plural(b.tx.length, "bloc", "blocs")} depuis la création`);
  const c3 = n ? cell(paused() ? "bad" : "", "Validateurs en ligne", `${n.validatorsOnline} sur ${n.validators}`, `accord nécessaire : ${n.quorum}`) : "";
  const c4 = b.links.broken.length ? cell("bad", "Chaîne vérifiée", "Lien cassé", `au bloc #${fmtN(b.links.broken[0])}`)
    : done ? cell("ok", "Chaîne vérifiée", "Intacte", `${fmtN(checked)} liens vérifiés par ce nœud`)
    : cell("", "Chaîne vérifiée", "En cours…", `${fmtN(checked)} liens sur ${fmtN(last.number)}`);
  patch($("chain-kpis"), c1 + c2 + c3 + c4);
}

function drawChainTech() {
  if (!net) return;
  const c = net.consensus;
  patch($("network-card"), `<summary><h2>Détails techniques de la chaîne</h2></summary>
    <dl class="keys">
      <dt>Logiciel du nœud</dt><dd class="mono">${esc(net.client)}</dd>
      <dt>Identifiant de chaîne</dt><dd class="num">${net.chainId}</dd>
      <dt>Consensus</dt><dd>${esc(c.name)} · un bloc est accepté avec l'accord de ${c.quorum} ${c.quorum > 1 ? "validateurs" : "validateur"} sur ${c.validators.length}</dd>
      <dt>Contrat</dt><dd>${hashChip(net.contract)}</dd>
      <dt>Frais (gaz)</dt><dd>gratuit (réseau privé)</dd>
    </dl>`);
}

// Cause d'une alerte, en quelques mots : « rupture 9,4 °C » ou « délai dépassé ».
const alertCause = (t) => [t.causes?.includes("cold") ? `rupture ${t.temp !== null ? fmtTemp(t.temp / 10) : "du froid"}` : "",
  t.causes?.includes("late") ? "délai dépassé" : ""].filter(Boolean).join(" · ") || "alerte";
const shortSpan = (s) => (s < 3600 ? `${Math.max(1, Math.round(s / 60))} min` : s < 172800 ? `${Math.round(s / 3600)} h` : `${Math.round(s / 86400)} j`);

// Échelle du battement par morceaux : le temps où la chaîne a produit des blocs occupe la largeur ;
// une pause de plus de 10 min (machines éteintes, réseau en pause) devient une coupure étroite.
const BREAK = 48, LONG_PAUSE = 600;
function beatScale(b, start, end, W) {
  // Points connus (numéro, heure) : relevés tous les 30 blocs, blocs à inscription, dernier bloc.
  const pts = [...b.samples, ...b.tx.map((t) => [t.number, t.timestamp])].sort((p, q) => p[0] - q[0])
    .filter((p, i, a) => !i || p[0] !== a[i - 1][0]);
  const segs = [];
  const add = (t0, t1, kind) => {
    if (t1 <= t0) return;
    const l = segs[segs.length - 1];
    if (l && l.kind === kind) l.t1 = t1; else segs.push({ t0, t1, kind });
  };
  for (let i = 1; i < pts.length; i++) {
    const [n1, t1] = pts[i - 1], [n2, t2] = pts[i];
    if (t2 <= start) continue;
    const a = Math.max(t1, start);
    const idle = t2 - t1 > (n2 - n1) * 2 * 2.5 + 6;
    add(a, t2, !idle ? "run" : t2 - a > LONG_PAUSE ? "gap" : "idle");
  }
  const lastT = pts[pts.length - 1][1];
  add(Math.max(lastT, start), end, end - lastT > LONG_PAUSE ? "gap" : end - lastT > 12 ? "idle" : "run");
  const gaps = segs.filter((s) => s.kind === "gap").length;
  const time = segs.reduce((s, g) => s + (g.kind === "gap" ? 0 : g.t1 - g.t0), 0);
  const per = time ? (W - gaps * BREAK) / time : 0;
  let at = 0;
  for (const s of segs) { s.x0 = at; at += s.kind === "gap" ? (time ? BREAK : W / gaps) : (s.t1 - s.t0) * per; s.x1 = at; }
  const x = (t) => {
    const s = segs.find((g) => t <= g.t1) || segs[segs.length - 1];
    if (!s) return 0;
    if (s.kind === "gap") return (s.x0 + s.x1) / 2;
    return Math.round((s.x0 + (Math.max(t, s.t0) - s.t0) * per) * 10) / 10;
  };
  return { segs, x, gaps };
}

// Étiquettes sans chevauchement : chaque candidat prend la première place libre, par ordre de priorité.
function placeLabels(cands, W, rows) {
  const taken = rows.map(() => []);
  const out = [];
  for (const c of cands) {
    const w = c.text.length * 6.6 + 8;
    const cx = Math.min(W - w / 2, Math.max(w / 2, c.x));
    const r = rows.findIndex((_, i) => taken[i].every(([a, z]) => cx + w / 2 < a || cx - w / 2 > z));
    if (r < 0) continue;
    taken[r].push([cx - w / 2, cx + w / 2]);
    out.push({ ...c, cx, y: rows[r] });
  }
  return out;
}

// Le battement : une trame fine là où les validateurs ont produit des blocs (un toutes les 2 s), un
// trait bleu par bloc qui contient une inscription, rouge s'il a levé une alerte, une coupure là où
// la chaîne s'est arrêtée. Bord droit : maintenant.
function drawBeat() {
  const b = beatData;
  if (!b) return;
  const range = beatRange();
  document.querySelectorAll("#beat-range [data-range]").forEach((el) => el.setAttribute("aria-pressed", String(Number(el.dataset.range) === range)));
  const el = $("beat-strip");
  const W = Math.max(280, Math.round(el.clientWidth || 800)), H = 124, base = 90;
  const end = Math.max(Date.now() / 1000, b.latest.timestamp);
  const start = Math.max(range ? end - range : 0, b.samples[0][1]);
  const { segs, x, gaps } = beatScale(b, start, end, W);
  const out = [];
  for (const s of segs) {
    if (s.kind === "run") out.push(`<rect class="beat-cover" x="${s.x0}" y="${base - 12}" width="${Math.max(1, s.x1 - s.x0)}" height="12" fill="url(#beat-ticks)"/>`);
    if (s.kind !== "gap") out.push(`<line class="beat-base" x1="${s.x0}" x2="${s.x1}" y1="${base}" y2="${base}"/>`);
    else {
      const c = (s.x0 + s.x1) / 2;
      out.push(`<g class="beat-break"><title>Aucun bloc pendant ${fmtDuration(s.t1 - s.t0)}</title><path d="M${c - 7} ${base + 6}L${c - 2} ${base - 6}M${c + 2} ${base + 6}L${c + 7} ${base - 6}"/>
        <text class="beat-gap" x="${c}" y="${base - 12}">${shortSpan(s.t1 - s.t0)}</text></g>`);
    }
  }
  // Positions des traits, écartés d'au moins 5 px pour que deux blocs voisins ne se touchent pas.
  const txs = b.tx.filter((t) => t.timestamp >= start);
  // Chaque trait reste dans son morceau de temps : une rafale serrée ne déborde pas sur une coupure.
  const xs = txs.map((t) => x(t.timestamp));
  const bw = txs.map(() => 3); // largeur des traits : plus fins dans une rafale serrée
  const segOf = (t) => segs.findIndex((g) => t <= g.t1);
  for (let k = 0; k < txs.length;) {
    let j = k;
    while (j + 1 < txs.length && segOf(txs[j + 1].timestamp) === segOf(txs[k].timestamp)) j++;
    const g = segs[segOf(txs[k].timestamp)] || { x0: 0, x1: W };
    const lo = Math.max(2, g.x0 + 2), hi = Math.min(W - 6, g.x1 - 2);
    const gap = Math.min(5, (hi - lo) / Math.max(1, j - k));
    for (let i = k; i <= j; i++) bw[i] = j > k ? Math.max(1, Math.min(3, gap - 1)) : 3;
    for (let i = k + 1; i <= j; i++) xs[i] = Math.max(xs[i], xs[i - 1] + gap);
    for (let i = j; i >= k; i--) xs[i] = Math.max(lo, Math.min(xs[i], i < j ? xs[i + 1] - gap : hi));
    k = j + 1;
  }
  const mine = myBlock();
  const bars = txs.map((t, i) => {
    const h = t.alert ? 52 : 36 + Math.min(3, t.count - 1) * 4;
    const cls = `${t.alert ? " alert" : ""}${t.number === chainSel ? " sel" : ""}${t.number === mine ? " mine" : ""}`;
    return `<g class="beat-tx${cls}" data-block="${t.number}"><title>Bloc #${fmtN(t.number)} · ${fmtShort(t.timestamp)} · ${plural(t.count, "inscription", "inscriptions")}${t.alert ? ` · alerte : ${alertCause(t)}` : ""}${t.number === mine ? " · votre inscription" : ""}</title>
      <rect class="hit" x="${xs[i] - 5}" y="${base - 64}" width="11" height="68"/><rect class="bar" x="${xs[i] - bw[i] / 2}" y="${base - h}" width="${bw[i]}" height="${h}"/>${t.number === mine ? `<circle class="mine-dot" cx="${xs[i]}" cy="${base - h - 6}" r="3.5"/>` : ""}</g>`;
  });
  // Étiquettes du haut : le bloc choisi, votre inscription, puis la cause des alertes (les plus récentes d'abord).
  const at = new Map(txs.map((t, i) => [t.number, xs[i]]));
  const cands = [];
  const sel = txs.find((t) => t.number === chainSel);
  if (sel) cands.push({ x: at.get(sel.number), cls: `sel${sel.alert ? " alert" : ""}`, text: `#${fmtN(sel.number)}${sel.alert ? ` · ${alertCause(sel)}` : ""}` });
  if (mine !== null && mine !== chainSel && at.has(mine)) cands.push({ x: at.get(mine), cls: "mine", text: "votre inscription" });
  txs.filter((t) => t.alert && t.number !== chainSel).reverse().forEach((t) => cands.push({ x: at.get(t.number), cls: "alert", text: alertCause(t) }));
  const labels = placeLabels(cands, W, [12, 27]).map((l) => `<text class="beat-label ${l.cls}" x="${l.cx}" y="${l.y}">${esc(l.text)}</text>`);
  // Axe du temps : le début, la reprise après chaque coupure, des repères ronds, et « maintenant ».
  const day = (t) => new Date(t * 1000).toDateString();
  const fmtAt = (t, prev) => (prev === null || day(t) !== day(prev) ? new Date(t * 1000).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : fmtClock(t));
  const axis = [{ x: 0, text: fmtAt(start, range && range < 86400 ? start : null), anchor: "start" }, { x: W, text: "maintenant", anchor: "end" }];
  let prevT = start;
  segs.forEach((s, i) => { if (i && segs[i - 1].kind === "gap" && s.x1 - s.x0 > 1) { axis.push({ x: s.x0, text: fmtAt(s.t0, prevT), anchor: "start", grid: true }); } prevT = s.t1; });
  for (const s of segs) {
    if (s.kind === "gap") continue;
    for (const t of timeTicks(s.t0, s.t1, s.x1 - s.x0)) axis.push({ x: x(t), text: fmtClock(t), anchor: "middle", grid: true });
  }
  const kept = [];
  for (const a of axis) {
    const w = a.text.length * 6.6 + 12;
    const span = a.anchor === "start" ? [a.x, a.x + w] : a.anchor === "end" ? [a.x - w, a.x] : [a.x - w / 2, a.x + w / 2];
    if (span[0] < -1 || span[1] > W + 1 || kept.some((k) => span[1] > k.span[0] && span[0] < k.span[1])) continue;
    kept.push({ ...a, span });
  }
  const ticks = kept.map((a) => `<text class="tick ${a.anchor}" x="${a.x}" y="${H - 4}">${a.text}</text>${a.grid ? `<line class="grid" x1="${a.x}" x2="${a.x}" y1="${base}" y2="${base + 5}"/>` : ""}`);
  const alerts = txs.filter((t) => t.alert).length;
  patch(el, `<svg class="beat-svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${plural(txs.length, "bloc avec inscription", "blocs avec inscriptions")} sur la période${alerts ? `, dont ${plural(alerts, "alerte", "alertes")}` : ""}${gaps ? `, ${plural(gaps, "pause", "pauses")} de la chaîne` : ""}. Le tableau des inscriptions ci-dessous donne le détail.">
    <defs><pattern id="beat-ticks" class="beat-ticks" width="4" height="12" patternUnits="userSpaceOnUse"><rect width="1" height="12"/></pattern></defs>
    ${out.join("")}${bars.join("")}${labels.join("")}
    <line class="now-edge" x1="${W - 1}" x2="${W - 1}" y1="4" y2="${base + 6}"/><rect class="beat-now" data-n="${b.latest.number}" x="${W - 5}" y="${base - 18}" width="3" height="18"/>
    ${ticks.join("")}</svg>`);
  const item = (cls, text) => `<span class="legend-item"><i class="lk ${cls}"></i>${text}</span>`;
  patch($("beat-legend"), [item("lk-tx", "Bloc avec inscription"), alerts ? item("lk-alert", "Alerte levée par le contrat") : "",
    mine !== null && at.has(mine) ? item("lk-mine", "Votre dernière inscription") : "", segs.some((s) => s.kind === "run") ? item("lk-cover", "Blocs vides, un toutes les 2 s") : "",
    gaps ? item("lk-break", "Pause de la chaîne (aucun bloc)") : "", item("lk-now", "Maintenant")].join(""));
}
$("beat-range").addEventListener("click", (e) => {
  const r = e.target.closest("[data-range]");
  if (!r) return;
  beatPick = Number(r.dataset.range);
  store("beat-range", String(beatPick));
  drawBeat();
});
$("beat-strip").addEventListener("click", (e) => {
  const g = e.target.closest("[data-block]");
  if (g) selectBlock(Number(g.dataset.block));
});
new ResizeObserver(() => { if (!$("panel-chain").hidden) { drawBeat(); drawWires(); } }).observe($("beat-strip"));

// Les valeurs brutes d'un appel, traduites : le contrat garde les températures en dixièmes de degré,
// les dates en secondes depuis 1970, les positions en millionièmes de degré.
function rawGloss(t, cls = "tech tx-gloss") {
  const a = t.args || {};
  const out = [];
  const deg = (k) => { if (a[k] !== undefined) out.push(`${k} ${a[k]} = ${fmtTemp(a[k] / 10)}, en dixièmes de degré`); };
  ["temperature", "minTemp", "maxTemp"].forEach(deg);
  for (const k of ["lat", "lon"]) {
    if (a[k] === undefined) continue;
    out.push(a[k] === -2147483648 ? `${k} ${a[k]} = sans position` : `${k} ${a[k]} = ${(a[k] / 1e6).toLocaleString("fr-FR", { maximumFractionDigits: 6 })}°, en millionièmes de degré`);
  }
  if (a.deadline !== undefined) out.push(`deadline ${a.deadline} = ${fmtTime(a.deadline)}`);
  if (a.status !== undefined && t.method === "updateStatus") out.push(`status ${a.status} = « ${STATUS_LABELS[a.status] || "?"} »`);
  if (a.role !== undefined) out.push(`role ${a.role} = « ${ROLE_LABELS[ROLE_KEYS[a.role]] || "aucun"} »`);
  return out.length ? `<p class="${cls}">${out.map(esc).join(" · ")}</p>` : "";
}

// Même traduction pour l'appel affiché dans les coulisses (« méthode(nom = valeur, …) »).
function glossCall(text) {
  const m = /^(\w+)\(/.exec(text || "");
  const args = {};
  for (const [, k, v] of String(text).matchAll(/\b(temperature|minTemp|maxTemp|lat|lon|deadline|status|role) = (-?\d+)/g)) args[k] = Number(v);
  return rawGloss({ method: m?.[1], args }, "tx-gloss");
}

// Badge d'alerte sur l'inscription qui l'a provoquée.
const alertBadges = (bt, t) => [
  bt?.causes?.includes("cold") && t.method === "recordSensorData" ? `<span class="badge bad">${icon("thermo")}hors plage : alerte levée</span>` : "",
  bt?.causes?.includes("late") && t.method === "checkDeadline" ? `<span class="badge bad">${icon("clock")}délai dépassé : alerte levée</span>` : "",
].join("");

// Inscriptions : une ligne par transaction, la plus récente en premier ; la vue blockchain ajoute
// l'appel brut et le signataire.
function drawLedger() {
  const r = chainList;
  $("blocks-title").textContent = r.empty ? "Derniers blocs" : "Inscriptions";
  const rows = [];
  const blocks = r.blocks;
  const beatOf = new Map((beatData?.tx || []).map((t) => [t.number, t]));
  const mine = myBlock();
  blocks.forEach((b, i) => {
    if (!r.empty) {
      const gap = (i ? blocks[i - 1].number : (tip()?.number ?? r.latest) + 1) - b.number - 1;
      if (gap > 0) rows.push(`<tr class="gap-row"><td colspan="3"><span>${fmtN(gap)} ${gap > 1 ? "blocs vides" : "bloc vide"}${i ? "" : " depuis la dernière inscription"}</span></td></tr>`);
    }
    const sel = (b.number === chainSel ? " sel" : "") + (ledgerTop && b.number > ledgerTop ? " new" : "");
    const when = fmtShort(b.timestamp);
    const head = `<td class="ledger-n"><button type="button" class="link num" data-block="${b.number}" aria-pressed="${b.number === chainSel}">#${fmtN(b.number)}</button><span class="muted num when-inline">${when}</span></td><td class="ledger-when num">${when}</td>`;
    const bt = beatOf.get(b.number);
    if (!b.txs.length) rows.push(`<tr class="ledger-row empty-row${sel}" data-block="${b.number}">${head}<td class="muted">Aucune inscription : les validateurs produisent un bloc toutes les 2 s, même vide.<span class="tech"> Proposé par ${esc(b.proposer)}.</span></td></tr>`);
    b.txs.forEach((t) => {
      const badges = alertBadges(bt, t) + (b.number === mine ? '<span class="badge info">votre inscription</span>' : "");
      rows.push(`<tr class="ledger-row${sel}" data-block="${b.number}">${head}<td><p class="tx-what">${txSentence(t)}</p>${badges ? `<p class="tx-badges">${badges}</p>` : ""}
      <p class="tech tx-raw mono">${esc(t.call)}</p>${rawGloss(t)}<p class="tech tx-signer">Signée par ${esc(t.signer)} · clé publique <span class="mono" title="${esc(t.publicKey || "")}">${short(t.publicKey || "")}</span></p></td></tr>`);
    });
  });
  if (!r.empty && blocks.length) ledgerTop = Math.max(ledgerTop, blocks[0].number);
  const more = !r.empty && r.blocks.length < r.total;
  patch($("blocks"), rows.length ? `<div class="table-wrap"><table class="ledger-table"><thead><tr><th scope="col">Bloc</th><th scope="col" class="ledger-when">Quand</th><th scope="col">Inscription</th></tr></thead><tbody>${rows.join("")}</tbody></table></div>
    <div class="ledger-foot">${r.empty ? '<p class="hint">Les 16 derniers blocs produits par les validateurs.</p>'
      : `<p class="hint">${r.blocks.length} sur ${plural(r.total, "bloc avec inscriptions", "blocs avec inscriptions")} depuis la création du réseau.</p>
      ${more ? '<button type="button" class="secondary small" id="btn-older">Afficher des inscriptions plus anciennes</button>' : '<p class="hint">Début de la chaîne atteint.</p>'}`}</div>`
    : '<p class="empty padded-x">Aucune inscription depuis la création du réseau.</p>');
}
$("show-empty").addEventListener("change", () => { if (net) guarded("chain", renderChain); });
$("blocks").addEventListener("click", (e) => {
  const older = e.target.closest("#btn-older");
  if (older) {
    txCount = Math.min(txCount + 8, 64);
    older.disabled = true;
    return guarded("chain", renderChain);
  }
  if (e.target.closest("a, .copy")) return;
  const row = e.target.closest("[data-block]");
  if (row) selectBlock(Number(row.dataset.block), e.target.closest("button") !== null);
});

function selectBlock(n, fromKeyboard = false) {
  if (n !== chainSel) tamper = null;
  chainSel = n;
  route = `registre/${n}`;
  history.replaceState(null, "", `#${route}`);
  drawBeat();
  drawLedger();
  guarded("chain", drawBlock).then(() => {
    const p = $("chain-block");
    if (p.getBoundingClientRect().top > innerHeight - 120) p.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "start" });
    if (fromKeyboard) p.focus({ preventScroll: true });
  });
}

// Un bloc : ses voisins reliés par l'empreinte, qui l'a proposé et scellé, ses inscriptions.
async function drawBlock() {
  const n = chainSel;
  const box = $("chain-block");
  if (n === null) return patch(box, `<h2 id="h-block">Bloc</h2><p class="empty">Choisissez une inscription ou un trait du battement : son bloc et ses liens s'affichent ici.</p>`);
  let d = blockDetails.get(n);
  if (!d || d.around.length < 6) {
    d = await api(`/explorer/block/${n}`);
    blockDetails.set(n, d);
    if (blockDetails.size > 40) blockDetails.delete(blockDetails.keys().next().value);
  }
  if (tamper?.n === n) {
    if (!$("tamper-text")) patch(box, tamperHtml(d));
    return drawSim(d);
  }
  const get = (k) => d.around.find((a) => a.number === k);
  const prev = n > 0 ? get(n - 1) : null, next = get(n + 1);
  // Chaque tuile : l'empreinte du bloc précédent qu'il porte, puis sa propre empreinte. Les deux
  // moitiés d'un même lien ont la même couleur ; un trait les relie (dessiné par drawWires).
  const hashRow = (label, h, attr, linked) => `<span class="blk-row"><span class="blk-lbl">${label}</span><span class="mono blk-hash${linked ? " linked" : ""}" ${attr} title="${h}">${short(h)}</span></span>`;
  const tile = (a, cls, inLinked, outLinked) => `<li class="blk ${cls}"><span class="blk-n num">#${fmtN(a.number)}</span>
      ${hashRow("précédent", a.parentHash, "data-p", inLinked)}${hashRow("empreinte", a.hash, "data-h", outLinked)}</li>`;
  const future = `<li class="blk future"><span class="blk-n num">#${fmtN(n + 1)}</span><span class="blk-row"><span class="blk-lbl">précédent</span><span class="blk-hash" data-p>pas encore produit</span></span></li>`;
  const tiles = [prev ? tile(prev, "", false, true) : "", tile(get(n), "cur", Boolean(prev), true), next ? tile(next, "", true, false) : future].filter(Boolean);
  const seals = d.seals?.length ?? null;
  const v = net?.consensus.validators.length;
  const proof = (t) => `<ol class="proof tech" aria-label="Preuve de l'auteur">
      <li><b>Clé publique</b><span>retrouvée depuis la signature</span><span class="mono" title="${esc(t.publicKey || "")}">${short(t.publicKey || "")}</span></li>
      <li><b>Adresse</b><span>dérivée de la clé</span><span class="mono" title="${esc(t.from)}">${short(t.from)}</span></li>
      <li><b>Compte</b><span>${esc(t.signerName || "inconnu")}</span><span class="${t.signerName ? "ok-text" : "muted"}">${t.signerName ? "auteur prouvé" : "adresse hors annuaire"}</span></li></ol>`;
  const head = `<div class="card-head"><h2 id="h-block">Bloc #${fmtN(n)}</h2>${n === tip()?.number ? '<span class="badge info">dernier bloc</span>' : ""}${n === myBlock() ? '<span class="badge info">votre inscription</span>' : ""}</div>`;
  patch(box, `${head}
    <p class="block-meta">Proposé par ${esc(d.proposer)} · ${fmtTime(d.timestamp)} · ${d.txs.length ? plural(d.txs.length, "inscription", "inscriptions") : "vide"}</p>
    <div class="blk-wrap"><ol class="blk-chain" aria-label="Le bloc et ses voisins">${tiles.join('<li class="blk-link" aria-hidden="true"></li>')}</ol><svg class="blk-wires" aria-hidden="true"></svg></div>
    <p class="blk-why">Chaque bloc porte l'empreinte du précédent : modifier celui-ci changerait son empreinte et casserait le lien avec tous les blocs suivants.</p>
    <div class="actions"><button type="button" class="secondary" data-tamper="${n}">${icon("edit")}Simuler une falsification</button><span class="hint">Dans votre navigateur seulement : rien n'est écrit.</span></div>
    <dl class="keys compact">
      <dt>Scellé par</dt><dd>${seals === null ? "inconnu" : `${plural(seals, "validateur", "validateurs")}${v ? ` sur ${v}` : ""}`} <span class="muted">: leur signature porte sur l'empreinte du bloc</span></dd>
      <dt class="tech">Empreinte</dt><dd class="tech mono wrap">${d.hash}</dd>
      <dt class="tech">Bloc précédent</dt><dd class="tech mono wrap">${d.parentHash}</dd>
      ${seals ? `<dt class="tech">Sceaux</dt><dd class="tech mono wrap">${d.seals.map((s) => short(s)).join("<br>")}</dd>` : ""}
    </dl>
    ${d.txs.map((t) => { const bd = alertBadges(beatData?.tx.find((x) => x.number === n), t); return `<div class="blk-tx"><p class="tx-what">${txSentence(t)}</p>${bd ? `<p class="tx-badges">${bd}</p>` : ""}${proof(t)}</div>`; }).join("") || '<p class="hint">Aucune inscription : les validateurs produisent un bloc toutes les 2 s, même vide, pour que la chaîne avance.</p>'}`);
  drawWires();
}

// Les liens entre tuiles : du « précédent » d'un bloc vers l'empreinte du bloc d'avant, flèche vers
// le parent. Côte à côte : un coude dans l'espace entre les tuiles ; empilées (téléphone) : un coude
// sur la droite.
function drawWires() {
  const wrap = document.querySelector("#chain-block .blk-wrap");
  if (!wrap || !wrap.offsetParent) return;
  const svg = wrap.querySelector(".blk-wires");
  const o = wrap.getBoundingClientRect();
  const tiles = [...wrap.querySelectorAll(".blk")];
  const paths = [];
  for (let i = 1; i < tiles.length; i++) {
    const from = tiles[i].querySelector("[data-p]"), to = tiles[i - 1].querySelector("[data-h]");
    if (!from || !to) continue;
    const f = from.getBoundingClientRect(), t = to.getBoundingClientRect();
    const A = tiles[i - 1].getBoundingClientRect(), B = tiles[i].getBoundingClientRect();
    const fy = f.top + f.height / 2 - o.top, ty = t.top + t.height / 2 - o.top;
    const wait = tiles[i].classList.contains("future");
    let d;
    if (B.left - A.right > 4) {
      const mx = (A.right + B.left) / 2 - o.left;
      d = `M${f.left - o.left - 4} ${fy}H${mx}V${ty}H${t.right - o.left + 8}`;
    } else {
      const rx = Math.max(f.right, t.right) - o.left + 16;
      d = `M${f.right - o.left + 4} ${fy}H${rx}V${ty}H${t.right - o.left + 8}`;
    }
    paths.push(`<path class="${wait ? "wait" : "on"}" d="${d}"${wait ? "" : ' marker-end="url(#wire-arrow)"'}/>`);
  }
  svg.setAttribute("viewBox", `0 0 ${o.width} ${o.height}`);
  svg.innerHTML = `<defs><marker id="wire-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L8 4L0 8z"/></marker></defs>${paths.join("")}`;
}
new ResizeObserver(() => drawWires()).observe($("chain-block"));

// ───────────── Simulation de falsification (dans le navigateur seulement) ─────────────
// L'empreinte réelle d'un bloc (Keccak-256 de son en-tête) n'est pas recalculée ici : la simulation
// utilise SHA-256 sur le contenu et l'empreinte du précédent, ce qui suffit à montrer le principe.
const plainText = (html) => { const d = document.createElement("div"); d.innerHTML = html; return d.textContent.trim(); };
function tamperHtml(d) {
  return `<div class="card-head"><h2 id="h-block">Simulation : falsifier le bloc #${fmtN(d.number)}</h2></div>
    <p class="callout info sim-note">${icon("info")}<span>Simulation dans votre navigateur : rien n'est envoyé, rien n'est écrit sur la blockchain.</span></p>
    <label for="tamper-text">Contenu du bloc #${fmtN(d.number)}, modifiable</label>
    <textarea id="tamper-text" rows="3" spellcheck="false">${esc(tamper.text)}</textarea>
    <p class="hint">Changez un chiffre, un nom ou une température : l'empreinte du bloc est recalculée à chaque frappe.</p>
    <ol class="sim-chain" id="sim-chain" aria-live="polite"></ol>
    <p class="sim-verdict" id="sim-verdict"></p>
    <div class="actions" id="sim-actions"></div>`;
}
async function drawSim(d) {
  const blocks = d.around.filter((a) => a.number >= d.number).slice(0, 5);
  const changed = tamper.text !== tamper.orig;
  const fp = [];
  let parent = d.parentHash;
  for (const [i, a] of blocks.entries()) {
    const content = i === 0 ? tamper.text : a.hash; // les blocs suivants : leur propre contenu, inchangé
    const own = i === 0 ? changed : tamper.step === 2 && changed;
    const sim = own ? `0x${sha256(`${a.number}|${i === 0 ? d.parentHash : parent}|${content}`)}` : a.hash;
    fp.push({ a, hash: sim, changed: own });
    parent = sim;
  }
  const v = net?.consensus.validators.length || 1, q = net?.consensus.quorum || 1;
  const items = fp.map((f, i) => {
    const prev = fp[i - 1];
    const expected = f.changed && tamper.step === 2 ? prev?.hash : f.a.parentHash;
    const broken = i > 0 && prev.hash !== expected;
    const sealOk = !f.changed;
    const link = i ? `<li class="sim-link ${broken ? "broken" : f.changed ? "redone" : "ok"}">${icon(broken ? "unlink" : "link")}<span>${broken
      ? `Lien cassé : le bloc #${fmtN(f.a.number)} attend <span class="mono">${short(f.a.parentHash)}</span>, l'empreinte est devenue <span class="mono">${short(prev.hash)}</span>`
      : f.changed ? "Lien refait par le falsificateur" : "Lien intact"}</span></li>` : "";
    // Seul le bloc falsifié garde le cadre rouge ; les suivants, recalculés par le falsificateur,
    // n'ont de rouge que leur sceau invalide.
    return `${link}<li class="sim-blk${f.changed ? (i ? " relinked" : " changed") : ""}${!sealOk ? " unsealed" : ""}"><span class="blk-n num">#${fmtN(f.a.number)}</span>
      <span class="sim-h"><span class="muted">empreinte</span> <span class="mono">${short(f.hash)}</span>${f.changed ? ` <span class="badge ${i ? "neutral" : "bad"}">${i ? "recalculée" : "modifiée"}</span>` : ""}</span>
      <span class="sim-seal ${sealOk ? "ok" : "bad"}">${icon(sealOk ? "checkFilled" : "error")}${sealOk ? `Sceaux valides (${plural(f.a.seals?.length ?? q, "validateur", "validateurs")})` : "Sceaux invalides : signés pour l'ancienne empreinte"}</span></li>`;
  });
  const rest = Math.max(0, (beatData?.latest.number || d.number) - d.number);
  patch($("sim-chain"), items.join(""));
  patch($("sim-verdict"), !changed ? "Modifiez le contenu pour voir ce que deviennent l'empreinte, les liens et les sceaux."
    : tamper.step === 1 ? `<b>Falsification visible.</b> Le contenu a changé, donc son empreinte aussi : le bloc #${fmtN(d.number + 1)} pointe toujours vers l'ancienne, et le sceau des validateurs ne correspond plus. Chaque nœud du réseau le constate en relisant sa copie.`
    : v > 1 ? `<b>Falsification toujours rejetée.</b> Les liens sont refaits, mais aucun de ces blocs n'a plus de sceau valide. Il faudrait les clés de ${q} validateurs sur ${v} pour sceller à nouveau chacun des ${fmtN(rest)} blocs suivants, et les autres nœuds gardent leur copie intacte.`
    : `<b>Les liens sont refaits, mais les sceaux ne valent plus.</b> Ce réseau n'a qu'un validateur : sa clé suffirait à sceller à nouveau les ${fmtN(rest)} blocs suivants. C'est pourquoi un vrai réseau répartit la validation entre plusieurs machines (page Réseau) : il faudrait alors les clés de la majorité d'entre elles.`);
  patch($("sim-actions"), `${changed && tamper.step === 1 ? `<button type="button" data-sim="relink">${icon("renew")}Recalculer les blocs suivants</button>` : ""}
    <button type="button" class="secondary" data-sim="stop">Arrêter la simulation</button>`);
}
$("chain-block").addEventListener("click", (e) => {
  const t = e.target.closest("[data-tamper]");
  if (t) {
    const d = blockDetails.get(Number(t.dataset.tamper));
    const text = d.txs.length ? d.txs.map((x) => plainText(txSentence(x))).join("\n") : "Aucune inscription.";
    tamper = { n: d.number, step: 1, text, orig: text };
    patch($("chain-block"), tamperHtml(d));
    drawSim(d);
    $("tamper-text").focus();
    return;
  }
  const s = e.target.closest("[data-sim]");
  if (!s) return;
  if (s.dataset.sim === "relink") { tamper.step = 2; drawSim(blockDetails.get(tamper.n)); $("sim-actions").querySelector("button")?.focus(); }
  else { tamper = null; guarded("chain", drawBlock).then(() => $("chain-block").querySelector("[data-tamper]")?.focus()); }
});
$("chain-block").addEventListener("input", (e) => {
  if (e.target.id !== "tamper-text" || !tamper) return;
  tamper.text = e.target.value;
  if (tamper.text === tamper.orig) tamper.step = 1;
  drawSim(blockDetails.get(tamper.n));
});

// SHA-256 (FIPS 180-4) en JavaScript simple : crypto.subtle n'existe pas sur une page servie en http
// depuis une autre machine du réseau local.
function sha256(str) {
  const K = [], H = [];
  let p = 2;
  for (let found = 0; found < 64; p++) {
    if ([...Array(Math.floor(Math.sqrt(p)) - 1)].some((_, i) => p % (i + 2) === 0)) continue;
    if (found < 8) H[found] = (Math.pow(p, 1 / 2) * 2 ** 32) | 0;
    K[found++] = (Math.pow(p, 1 / 3) * 2 ** 32) | 0;
  }
  const bytes = [...new TextEncoder().encode(str)];
  const bits = bytes.length * 8;
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  for (let i = 7; i >= 0; i--) bytes.push(i > 3 ? 0 : (bits >>> (i * 8)) & 0xff);
  const r = (x, n) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < bytes.length; o += 64) {
    const w = [];
    for (let i = 0; i < 64; i++) {
      w[i] = i < 16 ? (bytes[o + 4 * i] << 24) | (bytes[o + 4 * i + 1] << 16) | (bytes[o + 4 * i + 2] << 8) | bytes[o + 4 * i + 3]
        : (w[i - 16] + (r(w[i - 15], 7) ^ r(w[i - 15], 18) ^ (w[i - 15] >>> 3)) + w[i - 7] + (r(w[i - 2], 17) ^ r(w[i - 2], 19) ^ (w[i - 2] >>> 10))) | 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
      const t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      [h, g, f, e, d, c, b, a] = [g, f, e, (d + t1) | 0, c, b, a, (t1 + t2) | 0];
    }
    [a, b, c, d, e, f, g, h].forEach((v, i) => { H[i] = (H[i] + v) | 0; });
  }
  return H.map((v) => (v >>> 0).toString(16).padStart(8, "0")).join("");
}

// Une transaction en une phrase (vue métier) ; l'appel brut reste visible en vue blockchain.
function txSentence(t) {
  const a = t.args || {};
  const who = `<b>${esc(t.signerName || short(t.from))}</b>`;
  const lot = (id) => { const l = lotById(id); return l ? `« ${esc(lotTitle(l))} »` : `un lot (${short(id)})`; };
  const role = (r) => ROLE_LABELS[ROLE_KEYS[r]] || "inconnu";
  const rules = () => `plage ${fmtTemp(a.minTemp / 10)} à ${fmtTemp(a.maxTemp / 10)}, livraison avant le ${fmtTime(a.deadline)}`;
  switch (t.method) {
    case "deploy": return `${who} installe les règles communes du réseau (le Smart Contract) et en devient le Gestionnaire.`;
    case "requestAccess": return `${who} demande le rôle « ${role(a.role)} ».`;
    case "grantRole": return a.role ? `${who} attribue le rôle « ${role(a.role)} » à ${esc(nameOf(a.account))}.` : `${who} retire son rôle à ${esc(nameOf(a.account))}, ou refuse sa demande.`;
    case "createLot": return `${who} enregistre le lot « ${esc(a.nature)} × ${a.quantity} » pour ${esc(nameOf(a.recipient))} : ${rules()}.`;
    case "updateStatus": return `${who} enregistre l'étape « ${STATUS_LABELS[a.status] || a.status} » pour ${lot(a.id)}.`;
    case "recordSensorData": return `${who} enregistre une mesure de ${fmtTemp(a.temperature / 10)} pour ${lot(a.id)}.`;
    case "setRules": return `${who} modifie les règles de ${lot(a.id)} : ${rules()}.`;
    case "checkDeadline": return `${who} constate que l'échéance de ${lot(a.id)} est dépassée.`;
    case "confirmDelivery": return `${who} signe la réception de ${lot(a.id)} : lot livré.`;
    case "raiseDispute": return `${who} refuse la livraison de ${lot(a.id)} et ouvre un litige.`;
    default: return esc(t.call);
  }
}

// ───────────── Démarrage ─────────────
applyMode();
refresh();
setInterval(refresh, 3000);

// ───────────── Glossaire (#glossaire, #glossaire/<mot>) ─────────────
// Les définitions viennent de common.js, les mêmes que les bulles « ? ». Ici, la ligne « En coulisses »
// est toujours visible : c'est la page où l'on vient comprendre.
function drawGlossary() {
  const q = $("glossary-q").value.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const plain = (t) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const groups = GLOSSARY_GROUPS.map(([g, title]) => {
    const items = Object.entries(GLOSSARY).filter(([, v]) => v.group === g && (!q || plain(`${v.term} ${v.def} ${v.tech || ""}`).includes(q)))
      .sort((a, b) => a[1].term.localeCompare(b[1].term, "fr"));
    if (!items.length) return "";
    return `<section class="card glossary-group" aria-labelledby="gl-${g}"><h2 id="gl-${g}">${title}</h2><dl class="glossary-list">
      ${items.map(([k, v]) => `<div id="gl-term-${k}" class="glossary-item"><dt>${esc(v.term)}</dt><dd><p>${esc(v.def)}</p>${v.tech ? `<p class="glossary-tech"><span class="muted">En coulisses :</span> ${esc(v.tech)}</p>` : ""}</dd></div>`).join("")}
    </dl></section>`;
  }).join("");
  patch($("glossary"), groups || `<p class="card empty-page muted">Aucun mot ne correspond à « ${esc($("glossary-q").value.trim())} ». Essayez un mot plus court, ou effacez la recherche pour tout revoir.</p>`);
}
function showGlossary() {
  drawGlossary();
  const key = route.split("/")[1];
  document.querySelectorAll(".glossary-item.hit").forEach((el) => el.classList.remove("hit"));
  const el = key && $(`gl-term-${key}`);
  if (el) {
    el.classList.add("hit");
    requestAnimationFrame(() => el.scrollIntoView({ block: "center", behavior: reduceMotion.matches ? "auto" : "smooth" }));
  }
}
$("glossary-q").addEventListener("input", drawGlossary);
document.querySelectorAll(".term-q.demo").forEach((e) => { e.innerHTML = icon("help"); });
