// Journal du réseau vu de cette machine : connexions et déconnexions, validateurs ajoutés ou retirés,
// pauses du consensus, et les derniers blocs avec le validateur qui les a proposés. Relevé toutes les
// 3 s en mémoire (rien n'est écrit sur disque) ; la page Réseau et les coulisses l'affichent.
const besu = require("./besu");
const peers = require("./peers");
const config = require("./config");

const MAX_EVENTS = 40, MAX_BLOCKS = 12;
const events = [];   // du plus ancien au plus récent : { at, kind, text, tone }
const recent = [];   // derniers blocs : { number, timestamp, txCount, proposer, validator }
let prev = null, lastBlockAt = Date.now(), stalled = false;

function push(kind, text, tone = "") {
  events.push({ at: Date.now(), kind, text, tone });
  if (events.length > MAX_EVENTS) events.shift();
}

const nameOfValidator = (addr) => {
  const a = String(addr).toLowerCase();
  const me = besu.identity();
  if (me.validator.toLowerCase() === a) return config.get().nodeName;
  return (config.get().peers || []).find((p) => p.validator.toLowerCase() === a)?.name || null;
};

async function readBlocks(latest) {
  if (recent.length && latest < recent[recent.length - 1].number) recent.length = 0; // autre réseau : chaîne repartie de zéro
  const from = recent.length ? recent[recent.length - 1].number + 1 : Math.max(0, latest - MAX_BLOCKS + 1);
  for (let n = Math.max(from, latest - MAX_BLOCKS + 1); n <= latest; n++) {
    const b = await besu.rpc("eth_getBlockByNumber", [`0x${n.toString(16)}`, false]);
    if (!b) break;
    recent.push({ number: n, timestamp: Number(b.timestamp), txCount: b.transactions.length, validator: b.miner, proposer: nameOfValidator(b.miner) });
    if (recent.length > MAX_BLOCKS) recent.shift();
  }
}

async function watch() {
  const st = await peers.status();
  await readBlocks(st.block);
  const now = Date.now();
  const byId = new Map(st.nodes.map((n) => [n.id, n]));
  const paused = st.validators > 1 && st.validatorsOnline < st.quorum;
  if (!prev) {
    push("start", `Nœud de cette machine en ligne · bloc #${st.block.toLocaleString("fr-FR")}`, "ok");
  } else {
    for (const n of st.nodes) {
      const was = prev.nodes.get(n.id);
      if (!n.self && !was) push("directory", `${n.name} entre dans l'annuaire du réseau`, "");
      if (!n.self && was && was.connected !== n.connected) {
        push("peer", n.connected ? `${n.name} est connectée` : `${n.name} ne répond plus`, n.connected ? "ok" : "warn");
      }
      if (was && was.isValidator !== n.isValidator) {
        push("validators", n.isValidator ? `${n.name} rejoint les validateurs` : `${n.name} quitte les validateurs`, "");
      }
      if (was && n.votes > was.votes) {
        push("vote", `Vote pour ${n.isValidator ? "retirer" : "ajouter"} ${n.name} : ${n.votes} sur ${st.votesNeeded}`, "");
      }
    }
    for (const [id, was] of prev.nodes) if (!byId.has(id)) push("directory", `${was.name} retirée de l'annuaire`, "");
    if (paused !== prev.paused) {
      push("quorum", paused
        ? `Réseau en pause : ${st.validatorsOnline} validateur${st.validatorsOnline > 1 ? "s" : ""} en ligne sur ${st.validators}, il en faut ${st.quorum}`
        : "Quorum revenu : les validateurs produisent de nouveau des blocs", paused ? "bad" : "ok");
    }
    if (st.syncing !== prev.syncing) push("sync", st.syncing ? "Copie de la blockchain en cours depuis les autres nœuds" : "Copie de la blockchain terminée", st.syncing ? "" : "ok");
  }
  if (st.block !== prev?.block) {
    lastBlockAt = now;
    if (stalled) { stalled = false; push("blocks", `Les blocs reprennent · bloc #${st.block.toLocaleString("fr-FR")}`, "ok"); }
  } else if (!stalled && !paused && now - lastBlockAt > 15_000) {
    stalled = true;
    push("blocks", "Aucun nouveau bloc depuis 15 s", "warn");
  }
  prev = { nodes: new Map(st.nodes.map((n) => [n.id, { name: n.name, connected: n.connected, isValidator: n.isValidator, votes: n.votes }])), paused, syncing: st.syncing, block: st.block };
}

let timer = null, busy = false;
function start(isReady) {
  clearInterval(timer);
  timer = setInterval(async () => {
    if (busy || !isReady()) return;
    busy = true;
    try { await watch(); } catch {} finally { busy = false; }
  }, 3000);
}

const snapshot = () => ({ events: events.slice().reverse(), recent: recent.slice().reverse() });

// Avant de répondre, rattrape les blocs arrivés depuis le dernier relevé : la page et les coulisses
// montrent alors le bloc qui vient d'inscrire une action, sans attendre le prochain relevé.
async function catchUp(latest) {
  if (busy || !(latest > (recent[recent.length - 1]?.number ?? -1))) return;
  busy = true;
  try { await readBlocks(latest); } catch {} finally { busy = false; }
}

module.exports = { start, snapshot, catchUp };
