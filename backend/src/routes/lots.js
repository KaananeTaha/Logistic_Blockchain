const router = require("express").Router();
const QRCode = require("qrcode");
const { ethers } = require("ethers");
const chain = require("../chain");
const { send, step, reason, plain, readLot, describe, STATUS } = chain;
const store = require("../store");
const { requireUser, current } = require("../auth");
const peers = require("../peers");
const config = require("../config");

const wrap = (fn) => (req, res) =>
  fn(req, res).catch((e) => res.status(400).json({ error: reason(e), steps: e.steps }));

// Compte qui signe : toujours celui de l'utilisateur connecté. S'il n'a pas le bon rôle, c'est le
// contrat qui refuse (et non l'interface).
const signer = (req) => req.user.wallet;

const reply = (res, r, extra = {}) =>
  res.json({ txHash: r.txHash, block: r.block, events: r.events.map((e) => e.name), steps: r.steps, ...extra });

// Adresse encodée dans les QR Codes. Par défaut, celle par laquelle le navigateur joint cette
// machine : souvent localhost ou une adresse du réseau local, qu'un téléphone du public ne peut pas
// ouvrir. D'où le réglage « adresse publique » (onglet Réseau) et la portée renvoyée ici.
function scopeOf(url) {
  let h;
  try { h = new URL(url).hostname.replace(/^\[|\]$/g, ""); } catch { return "local"; }
  if (h === "localhost" || /^127\./.test(h) || h === "::1" || h === "0.0.0.0") return "local";
  if (/^10\./.test(h) || /^192\.168\./.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h) || /^169\.254\./.test(h)
    || (h.includes(":") && /^(f[cd]|fe80)/i.test(h)) || h.endsWith(".local") || (!h.includes(".") && !h.includes(":"))) return "lan";
  return "public";
}
function publicBase(req) {
  const set = config.get()?.publicUrl || process.env.PUBLIC_URL;
  const url = (set || `${req.protocol}://${req.get("host")}`).replace(/\/+$/, "");
  return { url, scope: scopeOf(url), configured: Boolean(set) };
}

// Liste de tous les lots (dashboard, listes déroulantes).
router.get("/", wrap(async (req, res) => {
  const ids = await chain.contract.getLotIds();
  const lots = await Promise.all(ids.map(readLot));
  // Nombre de mesures par lot : un lot sans aucune mesure n'est pas « conforme », il est non surveillé.
  const counts = {};
  for (const e of await chain.events(chain.contract.filters.SensorReading())) {
    counts[e.args.lotId] = (counts[e.args.lotId] || 0) + 1;
  }
  // Le n° de lot interne (donnée privée) n'est donné qu'aux utilisateurs connectés de cette machine :
  // c'est l'identifiant que les opérateurs connaissent, plus parlant que le hash.
  const session = current(req);
  res.json(lots.map((l) => ({
    ...l, readingCount: counts[l.id] || 0,
    ...(session ? { ref: store.getPrivate(l.id)?.numeroLot || null, ack: store.getAck(l.id) || null } : {}),
  })));
}));

// Fct1 : le fournisseur crée un lot. Les données privées restent off-chain, seul leur hash est publié.
router.post("/", requireUser, wrap(async (req, res) => {
  const b = req.body;
  const privateData = b.privateData || {};
  const dataHash = store.hashOf(privateData);
  const now = Math.floor(Date.now() / 1000);
  const before = [step("Données privées hachées",
    `${JSON.stringify(privateData)}\nkeccak256(JSON trié) = ${dataHash}\nSeul ce hash part sur la blockchain ; les données restent sur cette machine.`)];

  const r = await send(signer(req), "createLot", [
    b.nature, Number(b.quantity), now,
    Math.round(b.minTemp * 10), Math.round(b.maxTemp * 10),
    now + Math.round(b.deadlineMinutes * 60),
    b.recipient, dataHash,
  ], { before });

  const lotId = r.events.find((e) => e.name === "LotCreated").args.lotId;
  store.savePrivate(lotId, privateData);
  const trackingUrl = `${publicBase(req).url}/lot.html?id=${lotId}`;
  r.steps.push(step("Données privées enregistrées hors chaîne",
    `Fichier ${store.file()}, indexées par l'identifiant du lot.\nLe QR Code imprimé sur le colis contient ce lien : ${trackingUrl}`));
  reply(res, r, { lotId, trackingUrl });
}));

// ───────────── Règles dans le temps ─────────────
// Le Gestionnaire peut modifier la plage et l'échéance d'un lot. Une mesure se juge contre les règles
// en vigueur au moment où elle a été inscrite, jamais contre les règles actuelles : sinon élargir la
// plage après coup effacerait une rupture. Les règles d'origine sont relues dans la transaction
// createLot ; chaque modification, dans les événements RulesUpdated (et son motif, joint à la transaction).
const txCache = new Map(); // hash de transaction -> informations immuables
async function txInfo(hash) {
  if (!txCache.has(hash)) {
    const tx = await chain.provider.getTransaction(hash);
    const parsed = chain.contract.interface.parseTransaction({ data: tx.data });
    const base = chain.contract.interface.encodeFunctionData(parsed.fragment, parsed.args);
    const block = await chain.provider.getBlock(tx.blockNumber);
    txCache.set(hash, { from: tx.from, args: parsed.args, at: block.timestamp, extra: tx.data.length === base.length + 64 ? `0x${tx.data.slice(-64)}` : null });
  }
  return txCache.get(hash);
}
const order = (e) => e.blockNumber * 1e5 + e.index; // ordre exact des événements : bloc, puis position
// Règles en vigueur au moment de l'événement `e` (périodes triées par ordre de la chaîne).
const inForce = (periods, e) => periods.filter((p) => p.key <= order(e)).pop() || periods[0];

// createLot et setRules nomment pareil minTemp, maxTemp et deadline : une période par transaction.
async function rulesOf(id) {
  const f = chain.contract.filters;
  const [created] = await chain.events(f.LotCreated(id));
  return Promise.all([created, ...await chain.events(f.RulesUpdated(id))].map(async (e) => {
    const t = await txInfo(e.transactionHash);
    return { key: order(e), block: e.blockNumber, tx: e.transactionHash, minT: Number(t.args.minTemp), maxT: Number(t.args.maxTemp), deadline: Number(t.args.deadline), at: t.at, by: t.from, reasonHash: t.extra };
  }));
}

// Fct5 : traçabilité complète d'un lot (ce qu'affiche la page ouverte par le QR Code).
router.get("/:id", wrap(async (req, res) => {
  const id = req.params.id;
  const lot = await readLot(id);
  const periods = await rulesOf(id);
  // Chaque entrée de l'historique vient d'une transaction : création, étape, réception ou litige. Leurs
  // événements, dans l'ordre de la chaîne, suivent le même ordre que l'historique du contrat.
  const f = chain.contract.filters;
  const signed = (await Promise.all([f.LotCreated(id), f.StatusUpdated(id), f.DeliveryConfirmed(id), f.DisputeRaised(id)].map((x) => chain.events(x))))
    .flat().sort((a, b) => order(a) - order(b));
  const where = (e) => (e ? { block: e.blockNumber, tx: e.transactionHash } : {});
  const history = await Promise.all(plain(await chain.contract.getHistory(id)).map(async ([status, actor, timestamp, noteHash], i) => ({
    status, statusLabel: STATUS[status], actor, actorName: (await describe(actor))?.name, timestamp,
    note: noteHash === ethers.ZeroHash ? null : await checkedNote(noteHash), ...where(signed[i]),
  })));
  const readings = (await chain.events(f.SensorReading(id))).map((e) => {
    const p = inForce(periods, e), t = Number(e.args.temperature);
    return {
      temperature: t / 10,
      ...position(e.args.lat, e.args.lon),
      timestamp: Number(e.args.timestamp),
      min: p.minT / 10, max: p.maxT / 10, out: t < p.minT || t > p.maxT, // plage en vigueur à cet instant
      ...where(e),
    };
  });
  const anomalies = (await chain.events(f.AnomalyRaised(id))).map((e) => {
    const p = inForce(periods, e);
    return { reason: e.args.reason, timestamp: Number(e.args.timestamp), min: p.minT / 10, max: p.maxT / 10, deadline: p.deadline, ...where(e) };
  });
  const rules = await Promise.all(periods.map(async (p) => ({
    min: p.minT / 10, max: p.maxT / 10, deadline: p.deadline, at: p.at, by: p.by, byName: (await describe(p.by))?.name || null,
    block: p.block, tx: p.tx,
    ...(p.reasonHash ? { reason: await checkedNote(p.reasonHash) } : {}),
  })));
  // Preuve de chaque bloc cité : son empreinte et ses sceaux, plus l'état des liens de la chaîne.
  const nums = [...new Set([...history, ...readings, ...anomalies, ...rules].map((x) => x.block).filter((n) => n !== undefined))];
  const blocks = Object.fromEntries((await Promise.all(nums.map((n) => chain.blockProof(n)))).filter(Boolean).map((b) => [b.number, b]));
  chain.verifyLinks().catch(() => {}); // relit les liens jusqu'au dernier bloc, sans faire attendre la page
  const links = chain.linkCheck();

  // Intégrité : on recalcule le hash des données off-chain et on le compare à celui de la blockchain.
  const privateData = store.getPrivate(id);
  const integrity = privateData === undefined ? "missing"
    : store.hashOf(privateData) === lot.dataHash ? "ok" : "tampered";

  // La page publique (QR Code) ne montre que le verdict d'intégrité ; le contenu des données privées
  // n'est envoyé qu'à un utilisateur connecté sur cette machine.
  res.json({
    lot: { ...lot, supplierName: (await describe(lot.supplier))?.name, recipientName: (await describe(lot.recipient))?.name },
    history, readings, anomalies, rules, integrity, proof: { blocks, links },
    ...(current(req) ? { privateData } : {}),
  });
}));

// Fct1 : QR Code pointant vers la page publique de traçabilité.
router.get("/:id/qrcode", wrap(async (req, res) => {
  res.type("png").send(await QRCode.toBuffer(`${publicBase(req).url}/lot.html?id=${req.params.id}`, { width: 260, margin: 1 }));
}));

// Fct2 : le transporteur scanne le lot et met à jour son statut.
router.post("/:id/status", requireUser, wrap(async (req, res) => {
  const before = [];
  let noteHash = ethers.ZeroHash;
  if (req.body.note) {
    noteHash = store.saveNote(req.body.note);
    before.push(step("Note hachée et stockée hors chaîne", `« ${req.body.note} »\nkeccak256 = ${noteHash} (seul ce hash est inscrit)`));
  }
  reply(res, await send(signer(req), "updateStatus", [req.params.id, Number(req.body.status), noteHash], { before }));
}));

// Fct6 : le destinataire signe la réception conforme...
router.post("/:id/deliver", requireUser, wrap(async (req, res) => {
  reply(res, await send(signer(req), "confirmDelivery", [req.params.id]));
}));

// ...ou refuse la livraison et ouvre un litige.
router.post("/:id/dispute", requireUser, wrap(async (req, res) => {
  const text = req.body.reason || "Litige sans motif";
  const reasonHash = store.saveNote(text);
  const before = [step("Motif haché et stocké hors chaîne", `« ${text} »\nkeccak256 = ${reasonHash}`)];
  reply(res, await send(signer(req), "raiseDispute", [req.params.id, reasonHash], { before }));
}));

// Fct8 : le gestionnaire ajuste les règles du Smart Contract pour ce lot. Le motif est obligatoire :
// son hash est joint à la transaction signée (le contrat l'ignore), son texte reste hors chaîne et
// les autres nœuds le récupèrent comme une note, en vérifiant le hash.
router.post("/:id/rules", requireUser, wrap(async (req, res) => {
  const b = req.body;
  const text = String(b.reason || "").trim();
  if (!text) throw new Error("Indiquez le motif de la modification : il est joint à la transaction et affiché sur la page publique du lot.");
  const reasonHash = store.saveNote(text);
  const before = [step("Motif haché et stocké hors chaîne", `« ${text} »\nkeccak256 = ${reasonHash} (joint à la transaction)`)];
  const deadline = Math.floor(Date.now() / 1000) + Math.round(b.deadlineMinutes * 60);
  reply(res, await send(signer(req), "setRules",
    [req.params.id, Math.round(b.minTemp * 10), Math.round(b.maxTemp * 10), deadline], { before, extraData: reasonHash }));
}));

// Le contrat ne sait pas résoudre un litige : le Gestionnaire note ici ce qui a été convenu, sur sa
// machine. La note ne part pas sur la blockchain ; elle retire le litige de sa liste « À traiter ».
router.post("/:id/ack", requireUser, wrap(async (req, res) => {
  const me = await describe(req.user.wallet.address);
  if (me?.role !== "manager") throw new Error("Role non autorise");
  const lot = await readLot(req.params.id);
  if (lot.status !== 6) throw new Error("Seul un lot en litige peut être marqué comme pris en compte.");
  const comment = String(req.body.comment || "").trim();
  if (!comment) throw new Error("Indiquez ce qui a été convenu avec le fournisseur et le destinataire.");
  const ack = { comment, by: me.name, at: Math.floor(Date.now() / 1000) };
  store.saveAck(lot.id, ack);
  res.json({ ack });
}));

// Une note est stockée hors chaîne, sur la machine de son auteur ; la blockchain garde son hash.
// Si elle n'est pas ici, on la demande aux autres nœuds et on ne l'accepte que si son hash correspond.
// Si le texte local a été modifié, son hash ne correspond plus : on le signale.
async function checkedNote(noteHash) {
  const text = store.getNote(noteHash) ?? await peers.fetchNote(noteHash, (t) => ethers.id(t) === noteHash && store.saveNote(t));
  if (text === undefined) return "(note introuvable : la machine de son auteur est hors ligne)";
  if (ethers.id(text) !== noteHash) return `⚠ NOTE MODIFIÉE HORS CHAÎNE (son hash ne correspond plus à la blockchain) : « ${text} »`;
  return text;
}

// Position d'une mesure. Saisie manuelle sans position (pas de GPS sur une page non sécurisée) :
// le contrat exige deux entiers, on y inscrit une valeur hors de toute coordonnée réelle.
const NO_POSITION = -2147483648; // int32 minimal : -2147,48°, impossible pour une latitude ou une longitude
function position(lat, lon) {
  lat = Number(lat); lon = Number(lon);
  return lat === NO_POSITION || lon === NO_POSITION ? { lat: null, lon: null } : { lat: lat / 1e6, lon: lon / 1e6 };
}

module.exports = Object.assign(router, { publicBase, NO_POSITION, inForce });
