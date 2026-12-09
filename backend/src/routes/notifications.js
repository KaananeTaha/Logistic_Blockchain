// Notifications du compte connecté : les derniers événements du contrat qui concernent son rôle, sans
// ses propres actions. Tout vient de la blockchain ; seul le repère « déjà vu » (numéro de bloc) est
// gardé sur cette machine, dans le stockage hors chaîne, par compte.
const router = require("express").Router();
const chain = require("../chain");
const store = require("../store");
const { requireUser } = require("../auth");

const wrap = (fn) => (req, res) => fn(req, res).catch((e) => res.status(400).json({ error: chain.reason(e) }));

const LIMIT = 30;
// Par hash, pas par numéro : après un changement de réseau, le bloc n n'est plus le même.
const blockTimes = new Map(); // hash de bloc -> horodatage (immuable)
const senders = new Map();    // hash de transaction -> signataire (immuable)
async function timeOf(hash) {
  if (!blockTimes.has(hash)) blockTimes.set(hash, (await chain.provider.getBlock(hash)).timestamp);
  return blockTimes.get(hash);
}
async function senderOf(hash) {
  if (!senders.has(hash)) senders.set(hash, (await chain.provider.getTransaction(hash)).from);
  return senders.get(hash);
}

// Ce que chaque rôle doit apprendre (enum Role du contrat : 1 fournisseur, 2 transporteur, 3 gestionnaire, 4 destinataire).
const RELEVANT = {
  1: (n, own) => own.supplier && ["status", "anomaly", "rules", "delivered", "dispute"].includes(n.kind),
  2: (n) => ["created", "anomaly", "rules", "delivered", "dispute"].includes(n.kind),
  3: (n) => ["request", "created", "anomaly", "delivered", "dispute"].includes(n.kind),
  4: (n, own) => own.recipient && ["created", "status", "anomaly", "rules"].includes(n.kind),
};

router.get("/", requireUser, wrap(async (req, res) => {
  const me = req.user.wallet.address.toLowerCase();
  const role = Number(await chain.contract.roles(me));
  const seen = store.getSeen(me) || 0;
  if (!RELEVANT[role]) return res.json({ items: [], seen });

  const f = chain.contract.filters;
  const [created, status, anomalies, rules, delivered, disputes, requests] = await Promise.all([
    chain.events(f.LotCreated()), chain.events(f.StatusUpdated()), chain.events(f.AnomalyRaised()), chain.events(f.RulesUpdated()),
    chain.events(f.DeliveryConfirmed()), chain.events(f.DisputeRaised()), chain.events(f.AccessRequested()),
  ]);
  const parties = Object.fromEntries(created.map((e) => [e.args.lotId, { supplier: e.args.supplier.toLowerCase(), recipient: e.args.recipient.toLowerCase() }]));
  const all = [
    ...created.map((e) => ({ e, kind: "created", lotId: e.args.lotId, actor: e.args.supplier })),
    ...status.map((e) => ({ e, kind: "status", lotId: e.args.lotId, status: Number(e.args.status), actor: e.args.actor })),
    ...anomalies.map((e) => ({ e, kind: "anomaly", lotId: e.args.lotId, reason: e.args.reason, at: Number(e.args.timestamp) })),
    ...rules.map((e) => ({ e, kind: "rules", lotId: e.args.lotId, minTemp: Number(e.args.minTemp) / 10, maxTemp: Number(e.args.maxTemp) / 10, deadline: Number(e.args.deadline) })),
    ...delivered.map((e) => ({ e, kind: "delivered", lotId: e.args.lotId, actor: e.args.recipient, at: Number(e.args.timestamp) })),
    ...disputes.map((e) => ({ e, kind: "dispute", lotId: e.args.lotId, actor: e.args.by })),
    ...requests.map((e) => ({ e, kind: "request", actor: e.args.account, role: Number(e.args.role), name: e.args.name })),
  ].sort((a, b) => b.e.blockNumber - a.e.blockNumber || b.e.index - a.e.index);

  const picked = [];
  for (const n of all) {
    if (picked.length >= LIMIT) break;
    const p = parties[n.lotId] || {};
    const own = { supplier: p.supplier === me, recipient: p.recipient === me };
    if (!RELEVANT[role](n, own)) continue;
    if (n.kind === "rules") n.actor = await senderOf(n.e.transactionHash);
    if (n.actor && n.actor.toLowerCase() === me) continue; // ses propres actions : déjà sous ses yeux
    picked.push(n);
  }
  const items = await Promise.all(picked.map(async ({ e, ...n }) => ({
    ...n, id: `${e.transactionHash}:${e.index}`, block: e.blockNumber, at: n.at ?? await timeOf(e.blockHash),
  })));
  res.json({ items, seen });
}));

// « Tout marquer comme vu » : jusqu'au bloc indiqué.
router.post("/seen", requireUser, (req, res) => {
  const block = Math.max(0, Math.floor(Number(req.body.block) || 0));
  store.setSeen(req.user.wallet.address.toLowerCase(), block);
  res.json({ seen: block });
});

module.exports = router;
