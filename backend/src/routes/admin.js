const router = require("express").Router();
const chain = require("../chain");
const { requireUser } = require("../auth");

const wrap = (fn) => (req, res) => fn(req, res).catch((e) => res.status(400).json({ error: chain.reason(e), steps: e.steps }));

// Chaîne, consensus et validateurs (affichés dans l'en-tête et l'onglet Blockchain).
router.get("/network", wrap(async (req, res) => res.json(await chain.networkInfo())));

// Explorateur : derniers blocs et transactions décodées, avec la clé publique de chaque signataire.
// Par défaut les derniers blocs, vides compris ; avec ?tx=1, les derniers blocs qui contiennent une
// transaction, depuis l'origine de la chaîne (l'interface en charge davantage à la demande).
router.get("/explorer", wrap(async (req, res) => res.json(req.query.tx
  ? await chain.exploreTx(Math.min(Number(req.query.count) || 8, 64))
  : await chain.explore(Math.min(Number(req.query.count) || 10, 50)))));

// Battement de la chaîne : blocs à transactions avec leur heure, relevés de l'heure des blocs (pour
// dessiner les périodes sans bloc) et vérification des liens entre blocs.
router.get("/explorer/beat", wrap(async (req, res) => {
  chain.verifyLinks().catch(() => {});
  res.json(await chain.beat());
}));

// Un bloc, ses transactions décodées, ses sceaux et ses voisins (page Registre).
router.get("/explorer/block/:n", wrap(async (req, res) => res.json(await chain.blockDetail(Number(req.params.n)))));

// Annuaire on-chain : comptes, rôles attribués et demandes d'accès en attente.
router.get("/members", wrap(async (req, res) => res.json(await chain.members())));

// Fct4 / Fct7 : toutes les alertes émises par le contrat, les plus récentes d'abord.
router.get("/alerts", wrap(async (req, res) => {
  const events = await chain.events(chain.contract.filters.AnomalyRaised());
  res.json(events.map((e) => ({
    lotId: e.args.lotId, reason: e.args.reason, timestamp: Number(e.args.timestamp), block: e.blockNumber,
  })).reverse());
}));

// Résultat d'une action envoyée depuis l'interface (voir chain.actions).
router.get("/actions/:id", (req, res) => res.json(chain.actions.get(req.params.id) || { state: "unknown" }));

// Fct8 : le Gestionnaire attribue un rôle (valide une demande d'accès) ou le retire (rôle 0).
router.post("/roles", requireUser, wrap(async (req, res) => {
  const r = await chain.send(req.user.wallet, "grantRole", [req.body.address, Number(req.body.role)]);
  res.json({ txHash: r.txHash, block: r.block, steps: r.steps });
}));

module.exports = router;
