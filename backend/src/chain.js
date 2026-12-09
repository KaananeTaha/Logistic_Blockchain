// Pont entre l'API et la blockchain : lecture du contrat, signature des transactions avec le compte
// connecté, et explication pas à pas de ce qui se passe (« coulisses »).
const { AsyncLocalStorage } = require("async_hooks");
const { ethers } = require("ethers");
const { abi, bytecode } = require("../contract.json");
const besu = require("./besu");
const config = require("./config");
const store = require("./store");
const { getValidators } = require("./peers");

const STATUS = ["Créé", "Pris en charge", "En douane", "En stockage", "En transit", "Livré", "Litige"];
const ROLE_KEYS = [null, "supplier", "carrier", "manager", "recipient"]; // index = enum Role du contrat
const ROLE_IDS = { supplier: 1, carrier: 2, manager: 3, recipient: 4 };
const ROLE_LABELS = {
  manager: "Gestionnaire (MOA)", supplier: "Fournisseur / Producteur",
  carrier: "Transporteur / Logisticien", recipient: "Destinataire / Client final",
};
const GAS = { gasPrice: 0 }; // réseau privé à gaz gratuit

// Renseignés par connect(), une fois le nœud local démarré.
const chain = { provider: null, contract: null, address: null, ready: false };

function connect() {
  // cacheTimeout -1 : sinon ethers met le nonce en cache 250 ms et deux transactions rapprochées
  // du même compte réutilisent le même nonce.
  chain.provider = new ethers.JsonRpcProvider(besu.rpcUrl(), besu.CHAIN_ID, { cacheTimeout: -1, staticNetwork: true, pollingInterval: 500 });
  chain.ready = false;
  chain.address = chain.contract = null;
  Object.assign(txIndex, { upTo: -1, blocks: [], alerts: new Map() });
  Object.assign(links, { upTo: 0, broken: [], running: false });
  headers.clear();
  summaries.clear();
  proofs.clear();
}

// Tous les événements du contrat correspondant au filtre, depuis le bloc 0. Un nœud lancé avec l'ancien
// réglage de Besu refuse les plages de plus de 5 000 blocs : on relit alors la chaîne par tranches.
const LOGS_RANGE = 5000;
async function events(filter, fromBlock = 0, toBlock = "latest") {
  try {
    return await chain.contract.queryFilter(filter, fromBlock, toBlock);
  } catch (e) {
    if (!/range limit/i.test(reason(e))) throw e;
    const last = toBlock === "latest" ? await chain.provider.getBlockNumber() : toBlock;
    const all = [];
    for (let from = fromBlock; from <= last; from += LOGS_RANGE) {
      all.push(...await chain.contract.queryFilter(filter, from, Math.min(from + LOGS_RANGE - 1, last)));
    }
    return all;
  }
}

// Blocs qui contiennent une transaction du contrat. Chaque fonction du contrat émet un événement (le
// déploiement aussi) : l'explorateur remonte ainsi toute l'histoire sans parcourir les milliers de blocs
// vides. Index tenu à jour par incréments ; QBFT ne revient jamais sur un bloc validé.
const txIndex = { upTo: -1, blocks: [], alerts: new Map() }; // alerts : bloc -> causes ("cold", "late")
async function txBlocks() {
  const latest = await chain.provider.getBlockNumber();
  if (latest > txIndex.upTo) {
    const from = txIndex.upTo + 1;
    const found = new Set(txIndex.blocks);
    const alerts = new Map(txIndex.alerts);
    for (const e of await events("*", from, latest)) {
      found.add(e.blockNumber);
      if (e.eventName === "AnomalyRaised" || e.fragment?.name === "AnomalyRaised") {
        const kind = /froid/i.test(String(e.args?.reason || "")) ? "cold" : "late";
        alerts.set(e.blockNumber, [...new Set([...(alerts.get(e.blockNumber) || []), kind])]);
      }
    }
    if (txIndex.upTo === from - 1) Object.assign(txIndex, { upTo: latest, blocks: [...found].sort((a, b) => a - b), alerts });
  }
  return txIndex.blocks;
}

// Le contrat n'est visible qu'une fois ce nœud synchronisé avec le réseau : à rappeler tant que
// `ready` est faux (nœud qui vient de rejoindre, ou qui n'a encore aucun pair).
async function attach() {
  const address = config.get().contract;
  if (chain.ready || !address) return chain.ready;
  if ((await chain.provider.getCode(address)) === "0x") return false;
  chain.address = address;
  chain.contract = new ethers.Contract(address, abi, chain.provider);
  store.init(besu.CHAIN_ID, address);
  return (chain.ready = true);
}

// Création du réseau : le fondateur déploie le contrat et en devient le Gestionnaire.
async function deploy(wallet, managerName) {
  const factory = new ethers.ContractFactory(abi, bytecode, wallet.connect(chain.provider));
  const c = await factory.deploy(managerName, GAS);
  await c.waitForDeployment();
  return c.getAddress();
}

// ───────────── Annuaire (lu sur la blockchain) ─────────────
// Noms, rôles et demandes d'accès sont dans le contrat : chaque machine voit le même annuaire,
// sans serveur central.
let cache = { at: 0, list: [] };
async function members() {
  if (Date.now() - cache.at > 1500) {
    const list = (await chain.contract.getMembers()).map((m) => ({
      address: m.account, name: m.name, role: ROLE_KEYS[Number(m.role)], requested: ROLE_KEYS[Number(m.requested)],
    }));
    cache = { at: Date.now(), list };
  }
  return cache.list;
}

async function describe(addr) {
  const key = String(addr).toLowerCase();
  const m = (await members()).find((x) => x.address.toLowerCase() === key);
  if (m) return m;
  // Les nœuds signent aussi (vérification automatique des délais) : on les reconnaît par leur adresse.
  const me = besu.identity();
  const node = [{ validator: me.validator, name: config.get().nodeName }, ...(config.get().peers || [])]
    .find((n) => n.validator.toLowerCase() === key);
  return node ? { address: addr, name: `Nœud ${node.name}`, node: true } : undefined;
}

async function who(addr) {
  const a = await describe(addr);
  if (!a) return addr;
  return a.role ? `${a.name} (${ROLE_LABELS[a.role]})` : a.name;
}

// ───────────── Réseau et consensus ─────────────
async function networkInfo() {
  const [block, peers, client, validators] = await Promise.all([
    chain.provider.getBlockNumber(),
    chain.provider.send("net_peerCount", []).then(Number),
    chain.provider.send("web3_clientVersion", []),
    getValidators(),
  ]);
  return {
    name: config.get().networkName, chainId: besu.CHAIN_ID, client, block, peers, contract: chain.address,
    consensus: { name: "QBFT", quorum: Math.ceil((2 * validators.length) / 3), validators },
  };
}

// ───────────── Transactions ─────────────
// Une file par compte : les transactions d'un même compte partent l'une après l'autre,
// ce qui évite les conflits de nonce quand l'interface et le simulateur IoT écrivent en même temps.
const queues = {};
function enqueue(addr, run) {
  const key = addr.toLowerCase();
  const p = (queues[key] || Promise.resolve()).then(run, run);
  queues[key] = p.catch(() => {});
  return p;
}

// Contrôles effectués par le contrat pour chaque fonction (affichés dans les coulisses).
const CHECKS = {
  createLot: ["l'appelant a le rôle Fournisseur", "le destinataire a le rôle Destinataire", "seuils cohérents (min ≤ max)", "date limite dans le futur"],
  updateStatus: ["l'appelant a le rôle Transporteur", "le lot existe et n'est pas clôturé", "statut autorisé (un transporteur ne peut pas déclarer « Livré »)", "règle des délais"],
  recordSensorData: ["l'appelant a le rôle Transporteur", "le lot n'est pas clôturé", "température comparée à la plage tolérée", "règle des délais"],
  confirmDelivery: ["l'appelant a le rôle Destinataire", "c'est bien le destinataire de ce lot", "le lot n'est pas clôturé", "règle des délais"],
  raiseDispute: ["l'appelant a le rôle Destinataire", "c'est bien le destinataire de ce lot", "le lot n'est pas clôturé"],
  setRules: ["l'appelant a le rôle Gestionnaire", "seuils cohérents (min ≤ max)"],
  grantRole: ["l'appelant a le rôle Gestionnaire"],
  requestAccess: ["rôle demandé valide", "nom renseigné (64 caractères au plus)"],
  checkDeadline: ["le lot n'est pas clôturé", "date limite comparée à l'heure du bloc"],
};

// Une étape des coulisses. `phase` situe l'étape dans le parcours d'une transaction (préparation,
// construction, signature, diffusion, exécution, bloc, événements) ; `at` : l'heure où elle a eu lieu.
const step = (title, detail, kind = "", phase = "prepare") => ({ title, detail, kind, phase, at: Date.now() });

function fmtValue(v) {
  if (typeof v === "bigint") return v.toString();
  if (Array.isArray(v)) return `[${v.map(fmtValue).join(", ")}]`;
  return String(v);
}

// La clé publique n'est pas transmise : on la retrouve mathématiquement à partir de la signature.
function recoverPublicKey(tx) {
  try {
    const t = { type: tx.type, to: tx.to, nonce: tx.nonce, gasLimit: tx.gasLimit, data: tx.data, value: tx.value, chainId: tx.chainId, signature: tx.signature };
    if (tx.type === 2) Object.assign(t, { maxFeePerGas: tx.maxFeePerGas, maxPriorityFeePerGas: tx.maxPriorityFeePerGas, accessList: tx.accessList });
    else Object.assign(t, { gasPrice: tx.gasPrice }, tx.type === 1 ? { accessList: tx.accessList } : {});
    return ethers.Transaction.from(t).fromPublicKey;
  } catch {
    return null;
  }
}

async function blockStep(receipt) {
  const b = await chain.provider.getBlock(receipt.blockNumber);
  const { quorum, validators } = (await networkInfo()).consensus;
  const consensus = `Proposé par le validateur ${await who(b.miner)}, puis approuvé par au moins ${quorum} des ${validators.length} validateurs (QBFT). Le bloc est final immédiatement.`;
  return Object.assign(step(`Inscrite dans le bloc #${b.number}`,
    `Hash du bloc ${b.hash}\nHash du bloc précédent ${b.parentHash} (c'est ce lien qui forme la chaîne : modifier un ancien bloc casserait tous les suivants)\n${consensus}`, "", "block"),
  { block: b.number, proposer: (await describe(b.miner))?.name || null, quorum, validators: validators.length });
}

// Actions en cours, repérées par l'identifiant que l'interface joint à sa requête (en-tête
// X-Action-Id). Si la page est fermée ou rechargée pendant l'attente (réseau en pause), elle
// retrouve ici le résultat et l'annonce. Gardées une heure, en mémoire.
const context = new AsyncLocalStorage();
const actions = new Map();
function track(patch) {
  const id = context.getStore()?.action;
  if (!id) return;
  for (const [k, a] of actions) if (Date.now() - a.at > 3600e3) actions.delete(k);
  actions.set(id, { ...(actions.get(id) || { at: Date.now() }), ...patch });
}

// Envoie une transaction signée par `wallet` et renvoie le détail de chaque étape.
// `before` : étapes déjà faites (hash...).
// `extraData` : 32 octets ajoutés après les arguments (ex. hash d'un motif). Le contrat les ignore,
// mais ils sont signés et inscrits avec la transaction : tout nœud peut les relire.
function send(wallet, method, args, { before = [], extraData = null } = {}) {
  const { contract, address } = chain;
  const steps = [...before];
  const fragment = contract.interface.getFunction(method);
  const shown = fragment.inputs.map((p, i) => `${p.name} = ${fmtValue(args[i])}`).join(", ");
  steps.push(step("Construction de la transaction", `${method}(${shown})${extraData ? `\nDonnée jointe (ignorée par le contrat, signée avec la transaction) : ${extraData}` : ""}\nDestination : le contrat ${address}`, "", "build"));
  // Chaque étape est publiée dès qu'elle a lieu : les coulisses de l'interface se remplissent en direct.
  const progress = () => track({ steps: steps.slice() });
  track({ state: "pending", method, steps: steps.slice() });

  return enqueue(wallet.address, async () => {
    let tx;
    try {
      const c = contract.connect(wallet.connect(chain.provider));
      if (extraData) {
        await c[method].staticCall(...args, GAS); // fait remonter le motif d'un refus du contrat
        const req = await c[method].populateTransaction(...args, GAS);
        tx = await wallet.connect(chain.provider).sendTransaction({ ...req, data: req.data + extraData.slice(2) });
      } else {
        tx = await c[method](...args, GAS);
      }
    } catch (e) {
      steps.push(step("Refusée par le Smart Contract",
        `Le nœud a simulé la transaction et le contrat l'a rejetée : « ${reason(e)} ».\nRien n'a été inscrit sur la blockchain.`, "bad", "refused"));
      track({ state: "failed", error: reason(e), steps: steps.slice() });
      throw Object.assign(new Error(reason(e)), { steps });
    }
    // La signature a lieu avant la diffusion : on l'affiche donc en premier.
    const sig = tx.signature;
    const pub = recoverPublicKey(tx);
    steps.push(step(`Signée par ${await who(wallet.address)}`,
      `Signature ECDSA avec sa clé privée (qui ne quitte jamais cette machine).\nr = ${sig.r}\ns = ${sig.s}\n` +
      `Les nœuds retrouvent la clé publique à partir de la signature : ${pub}\n` +
      (pub && ethers.computeAddress(pub) === wallet.address ? `✓ L'adresse dérivée de cette clé publique est bien ${wallet.address} : l'auteur est prouvé.` : ""), "", "sign"));
    steps.push(step("Diffusée au réseau", `Hash de la transaction : ${tx.hash}\nLe nœud de cette machine la transmet à ses pairs ; le prochain validateur désigné l'inclut dans son bloc.`, "", "broadcast"));
    progress();
    const receipt = await tx.wait().catch((e) => { track({ state: "failed", error: reason(e), steps: steps.slice() }); throw Object.assign(e, { steps }); });
    cache.at = 0; // l'annuaire a pu changer
    steps.push(step("Exécutée par le Smart Contract sur chaque nœud",
      `Contrôles passés : ${(CHECKS[method] || []).join(" ; ")}.\nGaz consommé : ${receipt.gasUsed} (gratuit sur ce réseau).`, "ok", "execute"));
    steps.push(await blockStep(receipt));
    progress();

    const events = receipt.logs
      .map((l) => { try { return contract.interface.parseLog(l); } catch { return null; } })
      .filter(Boolean);
    if (events.length) {
      steps.push(step("Événements émis par le contrat",
        events.map((e) => `${e.name}(${e.fragment.inputs.map((p, i) => `${p.name}: ${fmtValue(e.args[i])}`).join(", ")})`).join("\n"),
        events.some((e) => e.name === "AnomalyRaised") ? "bad" : "", "events"));
    }
    track({ state: "done", block: receipt.blockNumber, steps: steps.slice() });
    return { txHash: receipt.hash, block: receipt.blockNumber, events, steps };
  });
}

// Message lisible à partir d'un revert Solidity (ex: "Role non autorise").
function reason(e) {
  // e.error : réponse JSON-RPC qu'ethers n'a pas su classer (« could not coalesce error »).
  return e.reason || e.info?.error?.message || e.error?.message || e.shortMessage || e.message;
}

// Convertit les résultats ethers (bigint, Result) en JSON simple.
function plain(v) {
  if (typeof v === "bigint") return Number(v);
  if (Array.isArray(v)) return v.map(plain);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plain(x)]));
  return v;
}

async function readLot(id) {
  const lot = plain((await chain.contract.getLot(id)).toObject());
  return { ...lot, statusLabel: STATUS[lot.status] };
}

// ───────────── Explorateur de blocs ─────────────
async function blockInfo(n) {
  const { provider, contract } = chain;
  const b = await provider.getBlock(n, true);
  return {
    number: b.number, hash: b.hash, parentHash: b.parentHash, timestamp: b.timestamp, miner: b.miner, proposer: await who(b.miner),
    txs: await Promise.all(b.prefetchedTransactions.map(async (tx) => {
      let call = null, method = null, args = null;
      try {
        const p = contract.interface.parseTransaction({ data: tx.data, value: tx.value });
        if (p) {
          call = `${p.name}(${p.fragment.inputs.map((x, i) => `${x.name}: ${fmtValue(p.args[i])}`).join(", ")})`;
          // Arguments nommés : l'interface en fait une phrase en mode Opérateur.
          method = p.name;
          args = plain(Object.fromEntries(p.fragment.inputs.map((x, i) => [x.name, p.args[i]])));
        }
      } catch {}
      if (!call) call = tx.to ? "Transaction vers un autre contrat" : "Déploiement du contrat";
      if (!tx.to) method = "deploy";
      return { hash: tx.hash, from: tx.from, signer: await who(tx.from), signerName: (await describe(tx.from))?.name || null, publicKey: recoverPublicKey(tx), call, method, args };
    })),
  };
}

// Les `count` derniers blocs, vides compris.
async function explore(count = 10) {
  const latest = await chain.provider.getBlockNumber();
  const blocks = [];
  for (let n = latest; n >= Math.max(0, latest - count + 1); n--) blocks.push(await blockInfo(n));
  return blocks;
}

// Les `count` derniers blocs qui contiennent une transaction, depuis l'origine de la chaîne.
async function exploreTx(count = 8) {
  const all = await txBlocks();
  const page = all.slice(-count).reverse();
  return { blocks: await Promise.all(page.map(blockInfo)), total: all.length, latest: txIndex.upTo };
}

// ───────────── Battement de la chaîne (page Registre) ─────────────
// Les blocs sont immuables : leur heure et leur résumé sont gardés en mémoire une fois lus.
const headers = new Map(); // numéro -> { number, timestamp, hash, parentHash, miner }
async function header(n) {
  if (!headers.has(n)) {
    const b = await chain.provider.getBlock(n);
    if (!b) return null;
    headers.set(n, { number: b.number, timestamp: b.timestamp, hash: b.hash, parentHash: b.parentHash, miner: b.miner });
  }
  return headers.get(n);
}
const summaries = new Map(); // numéro -> blockInfo (blocs à transactions)
async function summary(n) {
  if (!summaries.has(n)) summaries.set(n, await blockInfo(n));
  return summaries.get(n);
}

// Un relevé de l'heure tous les SAMPLE blocs suffit à dessiner où la chaîne a produit des blocs (un
// toutes les 2 s) et où elle s'est arrêtée (machines éteintes, réseau en pause).
const SAMPLE = 30;
async function beat() {
  const all = await txBlocks();
  const latest = await chain.provider.getBlockNumber();
  const nums = [];
  for (let n = 0; n <= latest; n += SAMPLE) nums.push(n);
  if (nums[nums.length - 1] !== latest) nums.push(latest);
  const samples = [];
  for (let i = 0; i < nums.length; i += 100) samples.push(...await Promise.all(nums.slice(i, i + 100).map(header)));
  const tx = await Promise.all(all.map(async (n) => {
    const b = await summary(n);
    const causes = txIndex.alerts.get(n) || [];
    // La mesure la plus éloignée de zéro parmi celles du bloc : c'est elle qui a provoqué la rupture.
    const temps = b.txs.filter((t) => t.method === "recordSensorData").map((t) => t.args.temperature);
    const temp = temps.length ? temps.reduce((a, c) => (Math.abs(c) > Math.abs(a) ? c : a)) : null;
    return { number: n, timestamp: b.timestamp, count: b.txs.length, alert: causes.length > 0, causes, temp: causes.includes("cold") ? temp : null,
      methods: b.txs.map((t) => t.method), signers: [...new Set(b.txs.map((t) => t.from.toLowerCase()))] };
  }));
  // Le dernier bloc n'est pas mis en cache : il vient d'arriver, son relevé sert de bord « maintenant ».
  return { latest: samples[samples.length - 1], samples: samples.filter(Boolean).map((h) => [h.number, h.timestamp]), tx, links: linkCheck() };
}

// Un bloc et ses voisins : ce que montre la page Registre quand on le choisit, et ce que modifie
// la simulation de falsification (dans le navigateur seulement).
async function blockDetail(n) {
  const latest = await chain.provider.getBlockNumber();
  if (!(n >= 0 && n <= latest)) throw new Error(`Le bloc #${n} n'existe pas encore (dernier bloc : #${latest}).`);
  const raw = await chain.provider.getBlock(n);
  const info = await blockInfo(n);
  const around = [];
  for (let k = Math.max(0, n - 1); k <= Math.min(latest, n + 4); k++) {
    const h = await header(k);
    const s = await chain.provider.send("eth_getBlockByNumber", [ethers.toQuantity(k), false]);
    around.push({ ...h, txCount: s.transactions.length, seals: seals(s.extraData), proposer: (await describe(h.miner))?.name || null });
  }
  return { ...info, seals: seals(raw.extraData), around, latest };
}

// Données QBFT du bloc (champ extraData, encodé en RLP) : [32 octets libres, validateurs, vote, tour,
// sceaux]. Les sceaux sont les signatures des validateurs qui ont approuvé le bloc ; chacune porte sur
// l'empreinte du bloc. Un bloc modifié aurait une autre empreinte, et ses sceaux ne vaudraient plus.
function seals(extra) {
  try {
    const d = ethers.decodeRlp(extra);
    return Array.isArray(d[4]) ? d[4] : [];
  } catch {
    return null;
  }
}

// Preuve d'un bloc pour la page publique : son empreinte et combien de validateurs l'ont scellé, sur
// combien que comptait le réseau à ce bloc. Un bloc validé ne change plus : le résultat est gardé.
const proofs = new Map();
async function blockProof(n) {
  if (!proofs.has(n)) {
    const s = await chain.provider.send("eth_getBlockByNumber", [ethers.toQuantity(n), false]);
    if (!s) return null;
    let validators = null;
    try { const d = ethers.decodeRlp(s.extraData); validators = Array.isArray(d[1]) ? d[1].length : null; } catch { /* bloc non QBFT */ }
    proofs.set(n, { number: n, hash: s.hash, sealed: seals(s.extraData)?.length ?? null, validators });
  }
  return proofs.get(n);
}

// Vérification des liens : chaque bloc doit porter l'empreinte exacte du bloc précédent. Faite une
// fois depuis l'origine, puis à chaque nouveau bloc.
const links = { upTo: 0, broken: [], running: false };
async function verifyLinks() {
  if (links.running) return;
  links.running = true;
  try {
    const latest = await chain.provider.getBlockNumber();
    while (links.upTo < latest) {
      const to = Math.min(latest, links.upTo + 100);
      const list = await Promise.all(Array.from({ length: to - links.upTo + 1 }, (_, i) => header(links.upTo + i)));
      for (let i = 1; i < list.length; i++) if (list[i].parentHash !== list[i - 1].hash) links.broken.push(list[i].number);
      // Les en-têtes vérifiés n'ont plus besoin d'être gardés, sauf les relevés du battement.
      for (const h of list.slice(0, -1)) if (h.number % SAMPLE) headers.delete(h.number);
      links.upTo = to;
    }
  } finally {
    links.running = false;
  }
}
const linkCheck = () => ({ checked: links.upTo, broken: links.broken.slice(0, 20) });

module.exports = Object.assign(chain, {
  STATUS, ROLE_IDS, ROLE_LABELS, context, actions,
  connect, attach, events, deploy, members, describe, who, networkInfo, send, step, reason, plain, readLot, explore, exploreTx,
  beat, blockDetail, blockProof, verifyLinks, linkCheck,
});
