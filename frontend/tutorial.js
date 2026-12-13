// Tutoriel : l'application réelle, jouée sur un réseau fictif tenu dans ce navigateur.
// Actif tant que sessionStorage « tuto » existe (un onglet). api() de common.js est alors remplacé par
// une blockchain simulée ici : 4 machines validatrices, un bloc toutes les 2 s, les contrôles du Smart
// Contract rejoués. Rien ne part vers le nœud de cette machine. La personne joue un rôle ; les trois
// autres sont joués par le script de l'histoire. Un panneau guide chaque étape. À la sortie, les réglages
// que l'application garde dans le navigateur (vue, coulisses, dernier compte…) sont remis en l'état.
const Tuto = (() => {
  const KEY = "tuto";
  const PAGE = document.body.classList.contains("public") ? "lot" : "app";
  const el = (id) => document.getElementById(id);
  const motion = () => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");
  const routeNow = () => decodeURIComponent(location.hash.slice(1)) || "accueil";
  let S = (() => { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; } })();
  const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(S)); } catch { /* stockage interdit : le tutoriel vit le temps de la page */ } };

  // ───────────── Entrée et sortie ─────────────
  const KEEP = { local: ["mode", "rail", "last-account", "pending-actions", "beat-range"], session: ["rail-action"] };
  function snapshot() {
    const pick = (st, keys) => Object.fromEntries(keys.map((k) => [k, st.getItem(k)]));
    try { return { local: pick(localStorage, KEEP.local), session: pick(sessionStorage, KEEP.session) }; } catch { return null; }
  }
  function restore(snap) {
    const put = (st, o) => Object.entries(o || {}).forEach(([k, v]) => (v === null ? st.removeItem(k) : st.setItem(k, v)));
    try { put(localStorage, snap?.local); put(sessionStorage, snap?.session); } catch { /* rien à rendre */ }
  }
  // Rechargement complet : l'application relit tout depuis l'api() en place (réelle ou simulée).
  function reloadAt(hash) {
    if (PAGE === "app") { history.replaceState(null, "", hash ? `/#${hash}` : "/"); location.reload(); }
    else location.href = hash ? `/#${hash}` : "/";
  }
  // Depuis « Bienvenue » (sans rôle : la page Tutoriel s'ouvre pour le choisir) ou depuis l'application.
  function enter(role, origin) {
    S = fresh(role, S?.origin || origin, S ? S.snap : snapshot());
    save();
    reloadAt(role ? "accueil" : "tutoriel");
  }
  function exit() {
    const origin = S?.origin;
    restore(S?.snap);
    try { sessionStorage.removeItem(KEY); } catch { /* déjà parti */ }
    reloadAt(origin === "setup" ? "" : "accueil");
  }

  // ───────────── Le réseau fictif ─────────────
  // Noms inventés pour le tutoriel ; aucun ne désigne une organisation réelle.
  const PEOPLE = {
    manager: { name: "Coordination MOA", role: "manager", node: "Poste MOA" },
    supplier: { name: "Laboratoire Atlas Santé", role: "supplier", node: "Poste Atlas" },
    carrier: { name: "Frigo Sud Transport", role: "carrier", node: "Poste Frigo Sud" },
    recipient: { name: "Clinique des Orangers", role: "recipient", node: "Poste Clinique" },
    pharmacy: { name: "Pharmacie du Port", role: "recipient" },
    newcomer: { name: "Transports du Rif", role: "carrier" },
  };
  const NODES = ["manager", "supplier", "carrier", "recipient"]; // une machine validatrice par organisation
  const NET = "Réseau du tutoriel";

  // Empreintes : fabriquées de façon déterministe, à la forme exacte des vraies (pas de calcul Keccak).
  function fnv(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return h >>> 0; }
  const hex = (seed, len) => { let o = ""; for (let i = 0; o.length < len; i++) o += fnv(`${seed}|${i}`).toString(16).padStart(8, "0"); return o.slice(0, len); };
  const h32 = (seed) => `0x${hex(`${S.T0}:${seed}`, 64)}`;
  const addr = (k) => `0x${hex(`acct:${k}`, 40)}`;
  const vaddr = (k) => `0x${hex(`node:${k}`, 40)}`;
  const pub = (k) => `0x04${hex(`pub:${k}`, 128)}`;
  const keyOf = (a) => Object.keys(PEOPLE).find((k) => addr(k) === String(a).toLowerCase()) || null;
  const CONTRACT = `0x${hex("contract", 40)}`;
  const ZERO = `0x${"0".repeat(64)}`;
  const NO_POS = -2147483648; // comme le serveur : mesure saisie sans position

  // Le temps : le bloc B0 est produit à l'entrée dans le tutoriel, puis un bloc toutes les 2 s.
  const B0 = 130000;
  const now = () => Date.now() / 1000;
  const nOf = (at) => B0 + Math.ceil((at - S.T0) / 2); // premier bloc produit après l'instant `at`
  const tsOf = (n) => S.T0 + (n - B0) * 2;
  const head = () => B0 + Math.floor((now() - S.T0) / 2);
  const shown = (e) => nOf(e.at) <= head();
  const proposer = (n) => NODES[n % NODES.length];
  const bh = (n) => h32(`block:${n}`);
  const txHash = (e) => h32(`tx:${e.id}`);
  const who = (k) => `${PEOPLE[k].name} (${ROLE_LABELS[PEOPLE[k].role]})`;

  function push(s, at, by, method, args = null, extra = {}) {
    const e = { id: `e${++s.seq}`, seq: s.seq, at, by, method, args, ...extra };
    s.events.push(e);
    return e;
  }

  // ───────────── L'histoire déjà écrite à l'entrée ─────────────
  const H = 3600, D = 86400;
  const ROUTE = [[33573100, -7589800], [33683500, -7384900], [33812000, -7163000], [33926500, -6906300], [34020900, -6841600]]; // Casablanca → Rabat
  const noteHash = (s, text) => (text ? `0x${hex(`note:${s.T0}:${text}`, 64)}` : ZERO);
  function lotOf(s, at, id, o) {
    const T = Math.floor(s.T0 + at);
    return push(s, at + s.T0, "supplier", "createLot", {
      nature: o.nature, quantity: o.quantity, manufactureDate: T, minTemp: o.min * 10, maxTemp: o.max * 10,
      deadline: T + o.deadlineIn, recipient: addr(o.to), dataHash: `0x${hex(`data:${s.T0}:${id}`, 64)}`,
    }, { lot: id, priv: { numeroLot: o.ref, prixUnitaireMAD: o.prix } });
  }
  const stepOf = (s, at, by, id, status, note) => push(s, s.T0 + at, by, "updateStatus", { id, status, noteHash: noteHash(s, note) }, { note: note || null });
  const readingOf = (s, at, id, c, i) => push(s, s.T0 + at, "carrier", "recordSensorData", { id, temperature: Math.round(c * 10), lat: ROUTE[i][0], lon: ROUTE[i][1] });

  function fresh(role, origin, snap) {
    const s = { v: 1, role, origin, snap, T0: Math.floor(now()), seq: 0, step: 0, events: [], actions: {}, seen: B0, ack: {}, out: false, fold: false, lot: null, story: null, publicSeen: false };
    const P = (at, by, m, a) => push(s, s.T0 + at, by, m, a);
    const lid = (k) => `0x${hex(`lot:${s.T0}:${k}`, 64)}`;
    P(-3 * D, "manager", "deploy");
    ["supplier", "carrier", "recipient", "pharmacy"].forEach((k, i) => {
      P(-3 * D + 600 + i * 120, k, "requestAccess", { role: ROLE_IDS[PEOPLE[k].role], name: PEOPLE[k].name });
      P(-3 * D + 1800 + i * 60, "manager", "grantRole", { account: addr(k), role: ROLE_IDS[PEOPLE[k].role] });
    });
    // Un lot livré avant-hier, et un lot en route vers une pharmacie : les listes ne sont pas vides.
    const A = lid("A");
    lotOf(s, -2 * D, A, { nature: "Insuline", quantity: 200, min: 2, max: 8, deadlineIn: 30 * H, to: "recipient", ref: "INS-2026-0388", prix: 140 });
    stepOf(s, -2 * D + 1500, "carrier", A, 1, "Quai de chargement, Casablanca");
    readingOf(s, -2 * D + 3600, A, 4.1, 0);
    stepOf(s, -2 * D + 7200, "carrier", A, 4, "Autoroute A1, vers Rabat");
    readingOf(s, -2 * D + 14400, A, 5, 2);
    readingOf(s, -2 * D + 30000, A, 4.4, 4);
    push(s, s.T0 - 2 * D + 36000, "recipient", "confirmDelivery", { id: A });
    const B = lid("B");
    lotOf(s, -6 * H, B, { nature: "Sérum physiologique", quantity: 1000, min: 15, max: 25, deadlineIn: 26 * H, to: "pharmacy", ref: "SER-2026-1140", prix: 12 });
    stepOf(s, -5.5 * H, "carrier", B, 1, "Entrepôt Atlas, Casablanca");
    readingOf(s, -5 * H, B, 18.4, 0);
    stepOf(s, -4.8 * H, "carrier", B, 4, null);
    readingOf(s, -2 * H, B, 19.1, 2);
    readingOf(s, -20 * 60, B, 18.7, 3);
    // Le lot de l'histoire : il attend le rôle choisi. Le fournisseur, lui, le crée.
    const L = lid("S");
    const vaccins = { nature: "Vaccins antigrippaux", quantity: 500, min: 2, max: 8, to: "recipient", ref: "VAX-2026-0412", prix: 85 };
    if (role === "carrier") lotOf(s, -20 * 60, L, { ...vaccins, deadlineIn: 6 * H });
    if (role === "manager" || role === "recipient") {
      lotOf(s, -3 * H, L, { ...vaccins, deadlineIn: 6 * H });
      stepOf(s, -2.85 * H, "carrier", L, 1, "Entrepôt Atlas, Casablanca");
      readingOf(s, -2.7 * H, L, 4.4, 0);
      readingOf(s, -2 * H, L, 5.1, 1);
      readingOf(s, -1.35 * H, L, 5.6, 2);
      stepOf(s, -1 * H, "carrier", L, 4, "Autoroute A1, vers Rabat");
      readingOf(s, -0.5 * H, L, 6, 3);
    }
    if (role === "manager") P(-12 * 60, "newcomer", "requestAccess", { role: ROLE_IDS.carrier, name: PEOPLE.newcomer.name });
    s.lot = role && role !== "supplier" ? L : null;
    return s;
  }

  // La suite de l'histoire, jouée par les autres rôles quand la personne la lance.
  function advance() {
    if (S.story || !S.lot) return;
    const t = now(), id = S.lot, ids = [];
    const at = (dt) => t + dt - S.T0;
    const P = (dt, by, m, a, x) => ids.push(push(S, t + dt, by, m, a, x).id);
    if (S.role === "supplier") {
      ids.push(stepOf(S, at(2.5), "carrier", id, 1, "Quai de chargement, Casablanca").id);
      ids.push(readingOf(S, at(5), id, 4.6, 0).id);
      ids.push(stepOf(S, at(8), "carrier", id, 4, "Autoroute A1, vers Rabat").id);
      ids.push(readingOf(S, at(11), id, 5.3, 3).id);
      P(14, "recipient", "confirmDelivery", { id });
    } else if (S.role === "carrier") {
      P(3, "recipient", "confirmDelivery", { id });
    } else if (S.role === "manager") {
      ids.push(readingOf(S, at(2.5), id, 9.4, 4).id);
      ids.push(readingOf(S, at(6), id, 9.1, 4).id);
      const note = "Colis arrivé à 9 °C : vaccins refusés, retour au fournisseur";
      P(9.5, "recipient", "raiseDispute", { id, reasonHash: noteHash(S, note) }, { note });
    }
    S.story = { ids };
    save();
  }
  const storyCount = () => (S.story ? S.events.filter((e) => S.story.ids.includes(e.id) && shown(e)).length : 0);
  const storyDone = () => Boolean(S.story) && storyCount() === S.story.ids.length;

  // ───────────── Ce que la chaîne contient à cet instant ─────────────
  function derive() {
    const evs = S.events.filter(shown).map((e) => ({ ...e, n: nOf(e.at) })).sort((a, b) => a.n - b.n || a.seq - b.seq);
    const members = new Map(), lots = new Map();
    for (const e of evs) {
      const a = e.args || {};
      const where = { block: e.n, tx: txHash(e), ts: tsOf(e.n) };
      if (e.method === "deploy") members.set(e.by, { role: "manager", requested: null });
      else if (e.method === "requestAccess") members.set(e.by, { role: null, ...members.get(e.by), requested: ROLE_KEYS[a.role] });
      else if (e.method === "grantRole") { const k = keyOf(a.account); members.set(k, { ...members.get(k), role: ROLE_KEYS[a.role] || null, requested: null }); }
      else if (e.method === "createLot") {
        lots.set(e.lot, { id: e.lot, e, by: e.by, to: keyOf(a.recipient), status: 0, breach: false, min: a.minTemp, max: a.maxTemp, deadline: a.deadline,
          history: [{ status: 0, by: e.by, note: null, ...where }], readings: [], anomalies: [],
          rules: [{ min: a.minTemp, max: a.maxTemp, deadline: a.deadline, by: e.by, ...where }] });
      } else {
        const l = lots.get(a.id);
        if (!l) continue;
        if (e.method === "updateStatus") { l.status = a.status; l.history.push({ status: a.status, by: e.by, note: e.note, ...where }); }
        if (e.method === "confirmDelivery") { l.status = 5; l.history.push({ status: 5, by: e.by, note: null, ...where }); }
        if (e.method === "raiseDispute") { l.status = 6; l.history.push({ status: 6, by: e.by, note: e.note || "Litige sans motif", ...where }); }
        if (e.method === "setRules") { Object.assign(l, { min: a.minTemp, max: a.maxTemp, deadline: a.deadline }); l.rules.push({ min: a.minTemp, max: a.maxTemp, deadline: a.deadline, by: e.by, reason: e.note, ...where }); }
        if (e.method === "recordSensorData") {
          // Comme le contrat : jugée contre la plage en vigueur, alerte à la première rupture seulement.
          const out = a.temperature < l.min || a.temperature > l.max;
          l.readings.push({ t: a.temperature, lat: a.lat, lon: a.lon, min: l.min, max: l.max, out, ...where });
          if (out && !l.breach) { l.breach = true; e.alert = true; l.anomalies.push({ reason: "Rupture de la chaine du froid", min: l.min, max: l.max, deadline: l.deadline, ...where }); }
        }
      }
    }
    return { evs, members, lots };
  }
  const me = () => (S.role && !S.out ? S.role : null);
  const roleOf = (w, k) => w.members.get(k)?.role || null;
  const holds = (l) => me() === "supplier" && l.by === "supplier"; // données privées : sur la machine du fournisseur seulement

  function lotOut(l) {
    const a = l.e.args;
    return { id: l.id, dataHash: a.dataHash, nature: a.nature, quantity: a.quantity, manufactureDate: a.manufactureDate, minTemp: l.min, maxTemp: l.max,
      deadline: l.deadline, supplier: addr(l.by), recipient: addr(l.to), status: l.status, coldChainBreach: l.breach, late: false, createdAt: l.history[0].ts,
      statusLabel: STATUS_LABELS[l.status] };
  }
  function lotDetail(id) {
    const l = derive().lots.get(String(id).toLowerCase());
    if (!l) throw fail("Lot inconnu");
    const pos = (v) => (v === NO_POS ? null : v / 1e6);
    const where = (x) => ({ block: x.block, tx: x.tx });
    const history = l.history.map((h) => ({ status: h.status, statusLabel: STATUS_LABELS[h.status], actor: addr(h.by), actorName: PEOPLE[h.by].name, timestamp: h.ts, note: h.note || null, ...where(h) }));
    const readings = l.readings.map((r) => ({ temperature: r.t / 10, lat: pos(r.lat), lon: pos(r.lon), timestamp: r.ts, min: r.min / 10, max: r.max / 10, out: r.out, ...where(r) }));
    const anomalies = l.anomalies.map((x) => ({ reason: x.reason, timestamp: x.ts, min: x.min / 10, max: x.max / 10, deadline: x.deadline, ...where(x) }));
    const rules = l.rules.map((r) => ({ min: r.min / 10, max: r.max / 10, deadline: r.deadline, at: r.ts, by: addr(r.by), byName: PEOPLE[r.by].name, ...where(r), ...(r.reason ? { reason: r.reason } : {}) }));
    const nums = [...new Set([...history, ...readings, ...anomalies, ...rules].map((x) => x.block))];
    return {
      lot: { ...lotOut(l), supplierName: PEOPLE[l.by].name, recipientName: PEOPLE[l.to].name },
      history, readings, anomalies, rules, integrity: holds(l) ? "ok" : "missing",
      proof: { blocks: Object.fromEntries(nums.map((n) => [n, { number: n, hash: bh(n), sealed: 4, validators: 4 }])), links: { checked: head(), broken: [] } },
      ...(me() && holds(l) ? { privateData: l.e.priv } : {}),
    };
  }

  // ───────────── Blocs et registre ─────────────
  function txOut(e) {
    const a = e.args;
    return { hash: txHash(e), from: addr(e.by), signer: who(e.by), signerName: PEOPLE[e.by].name, publicKey: pub(e.by),
      call: e.method === "deploy" ? "Déploiement du contrat" : `${e.method}(${Object.entries(a).map(([k, v]) => `${k}: ${v}`).join(", ")})`,
      method: e.method, args: e.method === "deploy" ? null : a };
  }
  const byBlock = (w) => w.evs.reduce((m, e) => m.set(e.n, [...(m.get(e.n) || []), e]), new Map());
  const blockInfo = (n, bb) => ({ number: n, hash: bh(n), parentHash: bh(n - 1), timestamp: tsOf(n), miner: vaddr(proposer(n)),
    proposer: `Nœud ${PEOPLE[proposer(n)].node}`, txs: (bb.get(n) || []).map(txOut) });
  const seals = (n) => NODES.map((k) => `0x${hex(`seal:${S.T0}:${n}:${k}`, 130)}`);

  function beat() {
    const bb = byBlock(derive()), top = head();
    const samples = [];
    for (let n = 0; n < top; n += 600) samples.push([n, tsOf(n)]);
    samples.push([top, tsOf(top)]);
    const tx = [...bb].map(([n, evs]) => {
      const alert = evs.some((e) => e.alert);
      const temps = evs.filter((e) => e.method === "recordSensorData").map((e) => e.args.temperature);
      return { number: n, timestamp: tsOf(n), count: evs.length, alert, causes: alert ? ["cold"] : [], temp: alert ? temps.reduce((a, c) => (Math.abs(c) > Math.abs(a) ? c : a)) : null,
        methods: evs.map((e) => e.method), signers: [...new Set(evs.map((e) => addr(e.by)))] };
    });
    return { latest: { number: top, timestamp: tsOf(top), hash: bh(top), parentHash: bh(top - 1), miner: vaddr(proposer(top)) }, samples, tx, links: { checked: top, broken: [] } };
  }
  function blockDetail(n) {
    const top = head();
    if (!(n >= 0 && n <= top)) throw fail(`Le bloc #${n} n'existe pas encore (dernier bloc : #${top}).`);
    const bb = byBlock(derive());
    const around = [];
    for (let k = Math.max(0, n - 1); k <= Math.min(top, n + 4); k++) {
      around.push({ number: k, timestamp: tsOf(k), hash: bh(k), parentHash: bh(k - 1), miner: vaddr(proposer(k)), txCount: (bb.get(k) || []).length, seals: seals(k), proposer: PEOPLE[proposer(k)].node });
    }
    return { ...blockInfo(n, bb), seals: seals(n), around, latest: top };
  }
  function netStatus() {
    const bb = byBlock(derive()), top = head(), self = S.role && NODES.includes(S.role) ? S.role : "manager";
    const nodes = NODES.map((k, i) => ({ id: hex(`enode:${k}`, 128), validator: vaddr(k), name: PEOPLE[k].node, host: `192.168.1.${11 + i}`, p2pPort: 30303, appPort: 3000,
      self: k === self, connected: true, isValidator: true, votes: 0, votedByMe: false, votedBy: null }));
    const events = NODES.filter((k) => k !== self).map((k, i) => ({ at: (S.T0 - 30 + i * 4) * 1000, kind: "peer", text: `${PEOPLE[k].node} connectée`, tone: "ok" })).reverse();
    events.push({ at: (S.T0 - 40) * 1000, kind: "start", text: `Nœud de cette machine en ligne · bloc #${fmtN(B0 - 20)}`, tone: "ok" });
    return { block: top, syncing: false, peers: 3, unknownPeers: 0, nodes, validators: 4, quorum: 3, validatorsOnline: 4, votesNeeded: 3, iAmValidator: true, events,
      recent: Array.from({ length: 12 }, (_, i) => top - i).map((n) => ({ number: n, timestamp: tsOf(n), txCount: (bb.get(n) || []).length, validator: vaddr(proposer(n)), proposer: PEOPLE[proposer(n)].node })),
      name: NET, local: false, publicBase: { url: location.origin, scope: "public", configured: false }, invite: { code: null, addresses: [], host: "", ips: [] } };
  }

  // Notifications : la même règle que le serveur (ce qui concerne le rôle, sans ses propres actions).
  const KIND = { createLot: "created", updateStatus: "status", confirmDelivery: "delivered", raiseDispute: "dispute", requestAccess: "request", setRules: "rules" };
  const RELEVANT = {
    supplier: (n, own) => own.supplier && ["status", "anomaly", "rules", "delivered", "dispute"].includes(n),
    carrier: (n) => ["created", "anomaly", "rules", "delivered", "dispute"].includes(n),
    manager: (n) => ["request", "created", "anomaly", "delivered", "dispute"].includes(n),
    recipient: (n, own) => own.recipient && ["created", "status", "anomaly", "rules"].includes(n),
  };
  function notes() {
    const w = derive(), k = me(), role = k && roleOf(w, k);
    if (!RELEVANT[role]) return { items: [], seen: S.seen };
    const items = [];
    for (const e of [...w.evs].reverse()) {
      const kinds = [e.alert && "anomaly", KIND[e.method]].filter(Boolean);
      for (const kind of kinds) {
        const lotId = e.method === "createLot" ? e.lot : e.args?.id;
        const l = lotId && w.lots.get(lotId);
        if (!RELEVANT[role](kind, { supplier: l?.by === k, recipient: l?.to === k })) continue;
        const actor = kind === "anomaly" ? null : e.by;
        if (actor === k) continue;
        items.push({ kind, lotId, actor: actor ? addr(actor) : undefined, status: e.args?.status, reason: kind === "anomaly" ? "Rupture de la chaine du froid" : undefined,
          name: e.args?.name, role: e.args?.role, minTemp: e.args?.minTemp / 10, maxTemp: e.args?.maxTemp / 10, id: `${txHash(e)}:${kind}`, block: e.n, at: tsOf(e.n) });
      }
      if (items.length >= 30) break;
    }
    return { items, seen: S.seen };
  }

  // ───────────── Signer : le parcours d'une transaction, étape par étape ─────────────
  const CHECKS = {
    createLot: ["l'appelant a le rôle Fournisseur", "le destinataire a le rôle Destinataire", "seuils cohérents (min ≤ max)", "date limite dans le futur"],
    updateStatus: ["l'appelant a le rôle Transporteur", "le lot existe et n'est pas clôturé", "statut autorisé (un transporteur ne peut pas déclarer « Livré »)", "règle des délais"],
    recordSensorData: ["l'appelant a le rôle Transporteur", "le lot n'est pas clôturé", "température comparée à la plage tolérée", "règle des délais"],
    confirmDelivery: ["l'appelant a le rôle Destinataire", "c'est bien le destinataire de ce lot", "le lot n'est pas clôturé", "règle des délais"],
    raiseDispute: ["l'appelant a le rôle Destinataire", "c'est bien le destinataire de ce lot", "le lot n'est pas clôturé"],
    setRules: ["l'appelant a le rôle Gestionnaire", "seuils cohérents (min ≤ max)"],
    grantRole: ["l'appelant a le rôle Gestionnaire"],
    requestAccess: ["rôle demandé valide", "nom renseigné (64 caractères au plus)"],
  };
  const fail = (raw, steps) => Object.assign(new Error(humanError(raw)), { raw, steps });
  const step = (title, detail, phase, at, kind = "") => ({ title, detail, kind, phase, at });

  function send(actionId, method, args, { before = [], after = [], refuse = null, lot, note, priv, emits = [], extra = {} } = {}) {
    const by = me(), t = Date.now();
    const steps = before.map((s) => step(s[0], s[1], "prepare", t));
    steps.push(step("Construction de la transaction", `${method}(${Object.entries(args).map(([k, v]) => `${k} = ${v}`).join(", ")})\nDestination : le contrat ${CONTRACT}`, "build", t + 120));
    if (refuse) {
      steps.push(step("Refusée par le Smart Contract", `Le nœud a simulé la transaction et le contrat l'a rejetée : « ${refuse} ».\nRien n'a été inscrit sur la blockchain.`, "refused", t + 420, "bad"));
      return finish(actionId, steps, t + 600, { error: refuse });
    }
    // Inscrite dans le premier bloc produit après la diffusion.
    const e = push(S, (t + 1600) / 1000, by, method, args, { lot, note, priv });
    const n = nOf(e.at), done = tsOf(n) * 1000, k = proposer(n);
    const sig = (x) => `0x${hex(`${x}:${e.id}:${S.T0}`, 64)}`;
    steps.push(step(`Signée par ${who(by)}`, `Signature ECDSA avec sa clé privée (qui ne quitte jamais cette machine).\nr = ${sig("r")}\ns = ${sig("s")}\n`
      + `Les nœuds retrouvent la clé publique à partir de la signature : ${pub(by)}\n✓ L'adresse dérivée de cette clé publique est bien ${addr(by)} : l'auteur est prouvé.`, "sign", t + 420));
    steps.push(step("Diffusée au réseau", `Hash de la transaction : ${txHash(e)}\nLe nœud de cette machine la transmet aux 3 autres ; le prochain validateur désigné l'inclut dans son bloc.`, "broadcast", t + 700));
    steps.push(step("Exécutée par le Smart Contract sur chaque nœud", `Contrôles passés : ${(CHECKS[method] || []).join(" ; ")}.\nGaz consommé : ${40000 + (fnv(e.id) % 90000)} (gratuit sur ce réseau).`, "execute", done - 80, "ok"));
    steps.push(Object.assign(step(`Inscrite dans le bloc #${n}`, `Hash du bloc ${bh(n)}\nHash du bloc précédent ${bh(n - 1)} (c'est ce lien qui forme la chaîne : modifier un ancien bloc casserait tous les suivants)\n`
      + `Proposé par le validateur Nœud ${PEOPLE[k].node}, puis approuvé par au moins 3 des 4 validateurs (QBFT). Le bloc est final immédiatement.`, "block", done),
    { block: n, proposer: `Nœud ${PEOPLE[k].node}`, quorum: 3, validators: 4 }));
    if (emits.length) steps.push(step("Événements émis par le contrat", emits.join("\n"), "events", done + 30, emits.some((x) => x.startsWith("AnomalyRaised")) ? "bad" : ""));
    after.forEach((s) => steps.push(step(s[0], s[1], "events", done + 40)));
    save();
    return finish(actionId, steps, done + 80, { txHash: txHash(e), block: n, events: emits.map((x) => x.split("(")[0]), ...extra });
  }
  // L'interface relit /actions/:id toutes les 350 ms pendant l'attente : les étapes s'y découvrent à leur heure.
  function finish(id, steps, doneAt, result) {
    if (id) {
      S.actions[id] = { steps, doneAt, block: result.block, error: result.error || null };
      const keys = Object.keys(S.actions);
      if (keys.length > 12) delete S.actions[keys[0]];
      save();
    }
    return new Promise((ok, ko) => setTimeout(() => (result.error ? ko(fail(result.error, steps)) : ok({ ...result, steps })), Math.max(0, doneAt - Date.now())));
  }
  function actionState(id) {
    const a = S.actions[id];
    if (!a) return { state: "unknown" };
    const t = Date.now(), steps = a.steps.filter((s) => s.at <= t);
    return t < a.doneAt ? { state: "pending", steps } : a.error ? { state: "failed", error: a.error, steps } : { state: "done", block: a.block, steps };
  }

  // ───────────── api() du tutoriel ─────────────
  const NOT_HERE = "Indisponible dans le tutoriel : cette action touche à la machine elle-même, pas au réseau fictif.";
  async function fake(path, body) {
    const actionId = fake.actionId; // posé par act() juste avant l'appel (app.js) : lu avant toute attente
    await null;
    const [p, query = ""] = path.split("?");
    const q = new URLSearchParams(query);
    const [a, b, c] = p.split("/").filter(Boolean);
    const post = body !== undefined;
    const w = derive(), k = me(), role = k && roleOf(w, k);
    const lot = b && a === "lots" ? w.lots.get(b.toLowerCase()) : null;
    const needUser = () => { if (!k) throw fail("Connectez-vous d'abord : le tutoriel a gardé votre compte, sans mot de passe."); };
    const lotGate = (want) => (role !== want ? "Role non autorise" : !lot ? "Lot inconnu" : lot.status >= 5 ? "Lot cloture" : null);

    if (!post) {
      if (a === "state") return { phase: "ready", message: "", error: null, warning: null, local: false, synced: true, network: NET, node: PEOPLE[S.role && NODES.includes(S.role) ? S.role : "manager"].node };
      if (a === "auth" && b === "me") return { user: k ? { address: addr(k), publicKey: pub(k), name: PEOPLE[k].name, role, requested: w.members.get(k)?.requested || null } : null,
        accounts: S.role ? [{ name: PEOPLE[S.role].name, address: addr(S.role) }] : [] };
      if (a === "network" && b === "status") return netStatus();
      if (a === "network" && b === "diagnose") throw fail("Le diagnostic teste de vraies machines : il n'existe pas dans le tutoriel.");
      if (a === "network") return { name: NET, chainId: 1337, client: "besu (simulé par le tutoriel)", block: head(), peers: 3, contract: CONTRACT, consensus: { name: "QBFT", quorum: 3, validators: NODES.map(vaddr) } };
      if (a === "members") return [...w.members].map(([m, v]) => ({ address: addr(m), name: PEOPLE[m].name, role: v.role || null, requested: v.requested || null }));
      if (a === "lots" && !b) return [...w.lots.values()].map((l) => ({ ...lotOut(l), readingCount: l.readings.length, ...(k ? { ref: holds(l) ? l.e.priv.numeroLot : null, ack: S.ack[l.id] || null } : {}) }));
      if (a === "lots") return lotDetail(b);
      if (a === "alerts") return [...w.lots.values()].flatMap((l) => l.anomalies.map((x) => ({ lotId: l.id, reason: x.reason, timestamp: x.ts, block: x.block }))).sort((x, y) => y.block - x.block);
      if (a === "notifications") { needUser(); return notes(); }
      if (a === "actions") return actionState(b);
      if (a === "explorer" && b === "beat") return beat();
      if (a === "explorer" && b === "block") return blockDetail(Number(c));
      if (a === "explorer") {
        const bb = byBlock(w), count = Math.min(Number(q.get("count")) || 10, 64);
        if (!q.get("tx")) return Array.from({ length: count }, (_, i) => head() - i).map((n) => blockInfo(n, bb));
        const all = [...bb.keys()].sort((x, y) => y - x);
        return { blocks: all.slice(0, count).map((n) => blockInfo(n, bb)), total: all.length, latest: head() };
      }
      throw fail(NOT_HERE);
    }

    if (a === "auth" && b === "login") { if (!S.role) throw fail("Choisissez d'abord un rôle sur la page Tutoriel."); S.out = false; save(); return { address: addr(S.role), name: PEOPLE[S.role].name, token: "tutoriel" }; }
    if (a === "auth" && b === "logout") { S.out = true; save(); return {}; }
    if (a === "auth" && b === "register") throw fail("Dans le tutoriel, le compte est fourni avec le rôle choisi sur la page Tutoriel.");
    if (a === "notifications" && b === "seen") { S.seen = Math.max(0, Math.floor(Number(body.block) || 0)); save(); return { seen: S.seen }; }
    needUser();
    if (a === "auth" && b === "request") {
      const r = ROLE_IDS[body.role];
      return send(actionId, "requestAccess", { role: r, name: PEOPLE[k].name }, { refuse: r ? null : "Role invalide", emits: [`AccessRequested(account: ${addr(k)}, role: ${r})`] });
    }
    if (a === "roles") {
      const r = Number(body.role);
      return send(actionId, "grantRole", { account: String(body.address).toLowerCase(), role: r }, { refuse: role === "manager" ? null : "Role non autorise", emits: [`RoleGranted(account: ${String(body.address).toLowerCase()}, role: ${r})`] });
    }
    if (a === "lots" && !b) {
      const id = `0x${hex(`lot:${S.T0}:${actionId || S.seq}`, 64)}`, t = Math.floor(now());
      const priv = body.privateData || {};
      const args = { nature: body.nature, quantity: Number(body.quantity), manufactureDate: t, minTemp: Math.round(body.minTemp * 10), maxTemp: Math.round(body.maxTemp * 10),
        deadline: t + Math.round(body.deadlineMinutes * 60), recipient: String(body.recipient).toLowerCase(), dataHash: `0x${hex(`data:${S.T0}:${id}`, 64)}` };
      const refuse = role !== "supplier" ? "Role non autorise" : roleOf(w, keyOf(args.recipient)) !== "recipient" ? "Destinataire invalide"
        : args.minTemp > args.maxTemp ? "Seuils invalides" : args.deadline <= t ? "Date limite passee" : null;
      const url = `${location.origin}/lot.html?id=${id}`;
      const r = await send(actionId, "createLot", args, { refuse, lot: id, priv,
        before: [["Données privées hachées", `${JSON.stringify(priv)}\nkeccak256(JSON trié) = ${args.dataHash}\nSeul ce hash part sur la blockchain ; les données restent sur cette machine.`]],
        after: [["Données privées enregistrées hors chaîne", `Gardées par ce navigateur pendant le tutoriel, indexées par l'identifiant du lot.\nLe QR Code imprimé sur le colis contient ce lien : ${url}`]],
        emits: [`LotCreated(lotId: ${id}, supplier: ${addr(k)}, recipient: ${args.recipient})`], extra: { lotId: id, trackingUrl: url } });
      if (!S.lot) { S.lot = id; save(); }
      return r;
    }
    if (a === "lots" && c === "status") {
      const status = Number(body.status), note = String(body.note || "").trim();
      const h = noteHash(S, note);
      return send(actionId, "updateStatus", { id: b, status, noteHash: h }, { note: note || null, refuse: lotGate("carrier") || (status >= 1 && status <= 4 ? null : "Statut interdit"),
        before: note ? [["Note hachée et stockée hors chaîne", `« ${note} »\nkeccak256 = ${h} (seul ce hash est inscrit)`]] : [],
        emits: [`StatusUpdated(lotId: ${b}, status: ${status}, actor: ${addr(k)})`] });
    }
    if (a === "iot") {
      const l = w.lots.get(String(b).toLowerCase());
      const temperature = Math.round(Number(body.temperature) * 10);
      const has = Number.isFinite(body.lat) && Number.isFinite(body.lon);
      const out = l && (temperature < l.min || temperature > l.max);
      const anomaly = out && !l.breach;
      const refuse = role !== "carrier" ? "Role non autorise" : !l ? "Lot inconnu" : l.status >= 5 ? "Lot cloture" : null;
      const r = await send(actionId, "recordSensorData", { id: b, temperature, lat: has ? Math.round(body.lat * 1e6) : NO_POS, lon: has ? Math.round(body.lon * 1e6) : NO_POS }, { refuse,
        before: [["Mesure reçue du capteur par la passerelle IoT", `${body.temperature} °C ${has ? `à (${body.lat}, ${body.lon})` : "sans position (saisie manuelle)"}.\nUn capteur ne sait pas signer : la passerelle signe pour le compte du transporteur.`]],
        emits: [`SensorReading(lotId: ${b}, temperature: ${temperature})`, ...(anomaly ? [`AnomalyRaised(lotId: ${b}, reason: Rupture de la chaine du froid)`] : [])] });
      return { ...r, anomalies: anomaly ? ["Rupture de la chaine du froid"] : [], outOfRange: out ? { min: l.min / 10, max: l.max / 10 } : null };
    }
    if (a === "lots" && (c === "deliver" || c === "dispute")) {
      const refuse = role !== "recipient" ? "Role non autorise" : !lot ? "Lot inconnu" : lot.to !== k ? "Pas le destinataire" : lot.status >= 5 ? "Lot cloture" : null;
      if (c === "deliver") return send(actionId, "confirmDelivery", { id: b }, { refuse, emits: [`DeliveryConfirmed(lotId: ${b}, recipient: ${addr(k)})`] });
      const text = String(body.reason || "").trim() || "Litige sans motif", h = noteHash(S, text);
      return send(actionId, "raiseDispute", { id: b, reasonHash: h }, { refuse, note: text, before: [["Motif haché et stocké hors chaîne", `« ${text} »\nkeccak256 = ${h}`]],
        emits: [`DisputeRaised(lotId: ${b}, by: ${addr(k)}, reasonHash: ${h})`] });
    }
    if (a === "lots" && c === "rules") {
      const text = String(body.reason || "").trim();
      if (!text) throw fail("Indiquez le motif de la modification : il est joint à la transaction et affiché sur la page publique du lot.");
      const args = { id: b, minTemp: Math.round(body.minTemp * 10), maxTemp: Math.round(body.maxTemp * 10), deadline: Math.floor(now()) + Math.round(body.deadlineMinutes * 60) };
      const refuse = role !== "manager" ? "Role non autorise" : !lot ? "Lot inconnu" : args.minTemp > args.maxTemp ? "Seuils invalides" : null;
      return send(actionId, "setRules", args, { refuse, note: text, before: [["Motif haché et stocké hors chaîne", `« ${text} »\nkeccak256 = ${noteHash(S, text)} (joint à la transaction)`]],
        emits: [`RulesUpdated(lotId: ${b}, minTemp: ${args.minTemp}, maxTemp: ${args.maxTemp}, deadline: ${args.deadline})`] });
    }
    if (a === "lots" && c === "ack") {
      if (role !== "manager") throw fail("Role non autorise");
      if (lot?.status !== 6) throw fail("Seul un lot en litige peut être marqué comme pris en compte.");
      const comment = String(body.comment || "").trim();
      if (!comment) throw fail("Indiquez ce qui a été convenu avec le fournisseur et le destinataire.");
      S.ack[lot.id] = { comment, by: PEOPLE[k].name, at: Math.floor(now()) };
      save();
      return { ack: S.ack[lot.id] };
    }
    throw fail(NOT_HERE);
  }

  // QR Codes : le tutoriel n'en fabrique pas de vrai. Un motif d'exemple, à la forme d'un QR Code.
  function sampleQr(seed) {
    const N = 25, dark = [];
    const bits = [...hex(`qr:${seed}`, 160)].flatMap((ch) => [...parseInt(ch, 16).toString(2).padStart(4, "0")]);
    const finder = (x, y) => x >= 0 && y >= 0 && x < 7 && y < 7 && (x === 0 || y === 0 || x === 6 || y === 6 || (x > 1 && x < 5 && y > 1 && y < 5));
    const inFinder = (x, y) => [[0, 0], [N - 7, 0], [0, N - 7]].some(([fx, fy]) => x >= fx - 1 && y >= fy - 1 && x <= fx + 7 && y <= fy + 7);
    let i = 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const f = [[0, 0], [N - 7, 0], [0, N - 7]].find(([fx, fy]) => finder(x - fx, y - fy));
      const on = f ? true : inFinder(x, y) ? false : y === 6 || x === 6 ? (x + y) % 2 === 0 : bits[i++ % bits.length] === "1";
      if (on) dark.push(`M${x + 2} ${y + 2}h1v1h-1z`);
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${N + 4} ${N + 4}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path fill="#121c23" d="${dark.join("")}"/></svg>`;
    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
  }
  function swapQr() {
    document.querySelectorAll('img[src^="/api/lots/"]').forEach((img) => {
      img.src = sampleQr(/lots\/(0x[0-9a-fA-F]+)/.exec(img.getAttribute("src"))?.[1] || "");
      img.title = "QR Code d'exemple : le tutoriel n'en fabrique pas de vrai.";
    });
  }

  // ───────────── Le guide ─────────────
  const lotRoute = () => (S.lot ? `lots/${S.lot}` : null);
  // Les actions de la personne : signées depuis son entrée (l'histoire déjà écrite a les mêmes acteurs).
  const own = () => S.events.filter((e) => e.by === S.role && e.at >= S.T0 && shown(e));
  const mine = (...methods) => own().some((e) => methods.includes(e.method));
  const myLast = () => own().map((e) => nOf(e.at)).pop() ?? null;
  const card = (id) => el(id)?.closest(".card") || null;
  const visibleEl = (x) => Boolean(x && !x.hidden && x.getClientRects().length); // vaut aussi pour le tiroir (position fixe)
  const isOpen = (id) => visibleEl(el(id));
  const outcome = () => [...document.querySelectorAll("main .outcome")].filter(visibleEl).pop() || null;
  function fillExample() {
    const f = el("create-form");
    if (!f) return;
    const at = new Date(Date.now() + 6 * H * 1000);
    const local = new Date(at - at.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    const vals = { nature: "Vaccins antigrippaux", quantity: 500, recipient: addr("recipient"), minTemp: 2, maxTemp: 8, deadline: local, numeroLot: "VAX-2026-0412", prix: 85 };
    for (const [name, v] of Object.entries(vals)) { f[name].value = v; f[name].dispatchEvent(new Event("input", { bubbles: true })); }
    f.querySelector("button[type=submit]")?.focus();
  }
  const ROLE_HOME = {
    supplier: "Cette page sert à créer vos lots et à suivre vos expéditions.",
    carrier: "Vos missions : les lots en cours sur le réseau, les plus urgents d'abord.",
    manager: "Ce qui attend une décision y est rangé par gravité, dans « À traiter ».",
    recipient: "Vos livraisons attendues, à réceptionner à l'arrivée du colis.",
  };
  const STORY = {
    supplier: "Les autres rôles sont joués pour vous. <b>Frigo Sud Transport</b> va prendre le lot en charge et envoyer ses mesures, puis la <b>Clinique des Orangers</b> signera la réception. Chaque signature arrive dans la cloche des notifications.",
    carrier: "La <b>Clinique des Orangers</b> va recevoir le colis et signer sa réception. Sa signature arrivera dans la cloche des notifications.",
    manager: "Le capteur du colis va envoyer 9,4 °C, hors de la plage tolérée : le Smart Contract lèvera l'alerte tout seul. Puis la clinique refusera le lot. Suivez-le dans la cloche et dans « À traiter ».",
  };

  const STEPS = {
    choose: { title: () => "Choisissez votre rôle", route: () => "tutoriel", target: () => el("tour-form"),
      body: () => "Sur la page Tutoriel, choisissez le rôle que vous voulez jouer, puis lancez-vous. Les trois autres rôles seront joués pour vous." },
    accueil: { title: () => `Votre accueil de ${ROLE_LABELS[S.role]}`, route: () => "accueil", target: () => (visibleEl(el("nav-toggle")) && !document.body.classList.contains("nav-open") ? el("nav-toggle") : el("nav-list")),
      body: () => `Vous êtes <b>${PEOPLE[S.role].name}</b>. ${ROLE_HOME[S.role]} Le menu mène aux <b>Lots</b> du réseau, aux <b>Alertes</b> levées automatiquement, au <b>Réseau</b> des machines et au <b>Registre</b> de la blockchain.` },
    create: { title: () => "Créez un lot", route: () => "accueil", target: () => el("create-form"), done: () => mine("createLot"), wait: "Le tutoriel continue dès que le lot est inscrit.",
      body: () => "Un lot de vaccins pour la <b>Clinique des Orangers</b>, à garder entre 2 et 8 °C. Le n° interne et le prix sont des données privées : ils restent sur votre machine, seule leur empreinte part sur la blockchain. Remplissez le formulaire, puis « Vérifier et enregistrer le lot ».",
      actions: () => [{ label: "Remplir avec l'exemple", run: fillExample }] },
    mission: { title: () => "Ouvrez votre mission", route: () => "accueil", target: () => card("missions"), done: () => routeNow() === lotRoute(), wait: "Ouvrez le lot « Vaccins antigrippaux × 500 ».",
      body: () => "Le <b>Laboratoire Atlas Santé</b> vient d'enregistrer 500 doses de vaccins pour la Clinique des Orangers. Le lot est en tête de vos missions : ouvrez-le." },
    pickup: { title: () => "Signez la prise en charge", route: lotRoute, target: () => el("status-form"), done: () => mine("updateStatus"), wait: "Le tutoriel continue dès que l'étape est inscrite.",
      body: () => "Dans « Votre action », l'étape « Pris en charge » est déjà cochée. Ajoutez un lieu si vous voulez, puis signez : votre clé, gardée sur cette machine, prouve que c'est vous." },
    measure: { title: () => "Envoyez une mesure", route: lotRoute, target: () => el("iot-form"), done: () => mine("recordSensorData"), wait: "Le tutoriel continue dès que la mesure est inscrite.",
      body: () => "En temps normal, le capteur du colis l'envoie seul. Saisissez <b>5</b> °C : la plage tolérée va de 2 à 8 °C. Avec 9 °C, le Smart Contract lèverait lui-même une alerte de rupture de la chaîne du froid." },
    request: { title: () => "Validez une demande d'accès", route: () => "accueil", target: () => el("requests-card"), done: () => mine("grantRole"), wait: "Validez la demande pour continuer.",
      body: () => "<b>Transports du Rif</b> a créé un compte et demande le rôle Transporteur. Tant que vous ne l'avez pas validé, ce compte ne peut rien signer." },
    open: { title: () => "Ouvrez la livraison attendue", route: () => "accueil", target: () => card("expected"), done: () => routeNow() === lotRoute(), wait: "Ouvrez la livraison « Vaccins antigrippaux × 500 ».",
      body: () => "<b>Frigo Sud Transport</b> arrive avec 500 doses de vaccins du Laboratoire Atlas Santé. Ouvrez la livraison pour décider." },
    receive: { title: () => "Vérifiez, puis signez votre constat", route: lotRoute, target: () => el("lot-action"), done: () => mine("confirmDelivery", "raiseDispute"), wait: "Le tutoriel continue dès que votre constat est inscrit.",
      body: () => "La courbe plus bas montre chaque mesure du transport : toutes sont restées entre 2 et 8 °C. Choisissez « Conforme » et signez. « Non conforme » ouvrirait un litige, visible de quiconque scanne le colis." },
    // Le résultat peut disparaître avec sa carte (dernière demande d'accès validée), et le bouton
    // « Coulisses » de l'en-tête est masqué en vue métier : le guide ouvre alors les coulisses lui-même.
    receipt: { title: () => "Signé, puis inscrit", done: () => isOpen("coulisses"), wait: "Ouvrez les coulisses pour continuer.",
      target: () => outcome(),
      body: () => (outcome() ? "Le sceau vert le confirme : l'action est signée avec votre clé et inscrite sur la blockchain. Ouvrez « Voir en coulisses » pour suivre ce qui s'est passé entre les deux."
        : "Votre action est signée avec votre clé et inscrite sur la blockchain. Ouvrez les coulisses pour suivre ce qui s'est passé entre les deux."),
      actions: () => (outcome() ? [] : [{ label: "Ouvrir les coulisses", primary: true, run: () => el("rail-btn")?.click() }]) },
    rail: { title: () => "Les coulisses", target: () => (isOpen("coulisses") ? el("coulisses") : null),
      body: () => "Votre action a franchi cinq temps : préparée, signée, diffusée aux 4 machines du réseau, approuvée par au moins 3 validateurs, puis inscrite dans un bloc. « Données brutes » montre chaque valeur échangée. En <b>Vue blockchain</b>, en haut de l'écran, ces coulisses restent ouvertes à côté de chaque page." },
    story: { title: () => "La suite du lot", target: () => el("bell-btn"), done: storyDone, wait: "Lancez la suite pour continuer.",
      body: () => STORY[S.role],
      actions: () => (S.story ? [] : [{ label: "Faire avancer le lot", primary: true, run: advance }]),
      status: () => (!S.story ? "" : storyDone() ? "Toutes les signatures sont inscrites." : `${storyCount()} inscription${storyCount() > 1 ? "s" : ""} sur ${S.story.ids.length}, une toutes les quelques secondes…`) },
    dossier: { title: () => "Le dossier du lot", route: lotRoute, target: () => card("lot-stepper"),
      body: () => "Tout le lot sur une page : son état, les étapes signées et la courbe de température. Les onglets <b>Parcours</b> et <b>Preuve</b> disent qui a signé quoi, et si les données privées sont intactes."
        + (S.role === "supplier" ? "" : " Ici, elles sont « Absentes » : elles sont restées sur la machine du fournisseur, seule leur empreinte est partagée.")
        + (S.role === "manager" ? " Le litige y attend votre note : « Marquer comme traité » le retire de « À traiter »." : "") },
    registre: { title: () => "Votre bloc dans le registre", route: () => (myLast() ? `registre/${myLast()}` : "registre"), target: () => el("chain-block"),
      body: () => `Votre dernière inscription est dans le bloc <b>#${fmtN(myLast() ?? head())}</b>. Chaque bloc porte l'empreinte du précédent : modifier un ancien bloc casserait tous les liens qui suivent. Essayez « Simuler une falsification » : la simulation reste dans votre navigateur.` },
    public: { title: () => "La page publique du lot", done: () => S.publicSeen, wait: "Ouvrez la page publique pour continuer.",
      target: () => (PAGE === "lot" ? document.querySelector(".pub-journey table") : null),
      body: () => (PAGE === "lot" ? "C'est ce que voit quiconque scanne le QR Code du colis, sur son téléphone et sans compte. Touchez un numéro de bloc : sa preuve s'ouvre sur la ligne."
        : "C'est ce que voit quiconque scanne le QR Code du colis, sur son téléphone et sans compte : le verdict, puis chaque étape signée avec son bloc."),
      actions: () => (PAGE === "lot" ? [] : [{ label: "Ouvrir la page publique", primary: true, run: () => { location.href = `lot.html?id=${S.lot}`; } }]) },
    fin: { title: () => "Vous connaissez l'essentiel",
      body: () => (S.origin === "setup" ? "Pour commencer pour de vrai, une première machine crée le réseau ; les autres le rejoignent avec son adresse et un code d'invitation."
        : "Pour la suite, le Glossaire explique chaque mot de l'application, et le bouton « ? » à côté d'un mot le fait sur place."),
      actions: () => [{ label: S.origin === "setup" ? "Créer ou rejoindre un réseau" : "Revenir à l'application", primary: true, run: exit },
        { label: "Rejouer avec un autre rôle", run: () => { if (PAGE === "app") location.hash = "tutoriel"; else location.href = "/#tutoriel"; } }] },
    // Page publique ouverte avant l'étape prévue : on renvoie au guide.
    elsewhere: { title: () => "La page publique du lot", body: () => "Le tutoriel continue dans l'application.",
      actions: () => [{ label: "Revenir au tutoriel", primary: true, run: () => { location.href = "/"; } }] },
  };
  const FLOW = {
    supplier: ["accueil", "create", "receipt", "rail", "story", "dossier", "registre", "public", "fin"],
    carrier: ["accueil", "mission", "pickup", "measure", "receipt", "rail", "story", "dossier", "registre", "public", "fin"],
    manager: ["accueil", "request", "receipt", "rail", "story", "dossier", "registre", "public", "fin"],
    recipient: ["accueil", "open", "receive", "receipt", "rail", "dossier", "registre", "public", "fin"],
  };
  const flow = () => (S.role ? FLOW[S.role] : ["choose"]);
  const def = () => {
    const name = flow()[S.step];
    return STEPS[PAGE === "lot" && !["public", "fin"].includes(name) ? "elsewhere" : name];
  };

  let box = null, live = null, spotted = null, entryDone = true, advancing = false, scrollPending = false;
  function go(i, { focus = false } = {}) {
    S.step = Math.max(0, Math.min(i, flow().length - 1));
    save();
    const st = def();
    const r = st.route?.();
    // Le tiroir des coulisses cacherait la page de l'étape suivante.
    if (st !== STEPS.receipt && st !== STEPS.rail && document.body.classList.contains("rail-drawer")) el("rail-close")?.click();
    if (PAGE === "app" && r && routeNow() !== r) location.hash = r;
    entryDone = st.done ? st.done() : true;
    scrollPending = true;
    render();
    spot();
    live.textContent = `Tutoriel, étape ${S.step + 1} sur ${flow().length} : ${st.title()}`;
    if (focus) el("coach-title")?.focus();
  }
  function render() {
    const list = flow(), i = S.step, st = def(), ok = st.done ? st.done() : true;
    const nav = Boolean(S.role) && st !== STEPS.elsewhere;
    const acts = st.actions?.() || [];
    const r = st.route?.();
    const away = PAGE === "app" && r && routeNow() !== r && !(st.done && ok);
    const status = st.status?.() || "";
    patch(box, `<div class="coach-head">${icon("education")}<span class="coach-name">Tutoriel</span>${S.role ? `<span class="badge role">${ROLE_LABELS[S.role]}</span>` : ""}
        ${S.role ? `<span class="coach-count num">${i + 1} sur ${list.length}</span>` : '<span class="coach-count"></span>'}
        <button type="button" class="shell-btn coach-fold" id="coach-fold" aria-expanded="${!S.fold}" aria-controls="coach-body" aria-label="${S.fold ? "Déplier le tutoriel" : "Replier le tutoriel"}">${icon("chevron")}</button></div>
      <div class="coach-body" id="coach-body"${S.fold ? " hidden" : ""}>
        ${S.role ? `<ol class="coach-progress" aria-hidden="true">${list.map((_, k) => `<li class="${k < i ? "done" : k === i ? "now" : ""}"></li>`).join("")}</ol>` : ""}
        <h2 id="coach-title" tabindex="-1">${st.title()}</h2>
        <p class="coach-text">${st.body()}</p>
        ${acts.length || away ? `<div class="coach-acts">${acts.map((x, k) => `<button type="button" id="coach-act-${k}" class="small${x.primary ? "" : " secondary"}">${esc(x.label)}</button>`).join("")}${
          away ? `<button type="button" id="coach-here" class="ghost small">${icon("arrow")}Afficher la page de cette étape</button>` : ""}</div>` : ""}
        ${status ? `<p class="coach-status">${esc(status)}</p>` : ""}
        ${st.done && !ok ? `<p class="coach-wait" id="coach-wait">${icon("info")}<span>${esc(st.wait)}</span></p>` : ""}
        <div class="coach-foot"><button type="button" id="coach-quit" class="ghost small">Quitter le tutoriel</button>
          <span class="coach-nav">${i > 0 && nav ? '<button type="button" id="coach-prev" class="secondary small">Précédent</button>' : ""}${
            i < list.length - 1 && nav ? `<button type="button" id="coach-next" class="small"${ok ? "" : ' disabled aria-describedby="coach-wait"'}>Suivant</button>` : ""}</span></div>
      </div>`);
  }
  // Repère sur l'élément dont parle l'étape : un anneau, sans assombrir le reste (tout reste cliquable).
  function spot() {
    const t = def().target?.() || null;
    if (t !== spotted) { spotted?.classList.remove("coach-target"); spotted = t; }
    // Cible dans la moitié droite (bloc du registre, colonne de droite) : le guide passe à gauche.
    const tr = t?.closest("main") && t.getBoundingClientRect();
    document.body.classList.toggle("coach-alt", Boolean(tr && tr.left + tr.width / 2 > innerWidth * 0.6));
    if (!t) return;
    t.classList.add("coach-target");
    if (scrollPending && t.closest("main")) {
      scrollPending = false;
      const r = t.getBoundingClientRect();
      if (r.top < 64 || r.top > innerHeight * 0.55) t.scrollIntoView({ behavior: motion(), block: "start" });
    }
  }
  function tick() {
    const st = def();
    if (st.done && !entryDone && !advancing && st.done()) {
      advancing = true; // laisse voir le résultat un instant avant de passer à la suite
      setTimeout(() => { advancing = false; go(S.step + 1); }, 900);
    }
    render();
    spot();
    document.body.classList.toggle("coach-folded", Boolean(S.fold));
  }
  function onClick(e) {
    const b = e.target.closest("button");
    if (!b || b.disabled) return;
    if (b.id === "coach-next") go(S.step + 1, { focus: true });
    else if (b.id === "coach-prev") go(S.step - 1, { focus: true });
    else if (b.id === "coach-quit") exit();
    else if (b.id === "coach-fold") { S.fold = !S.fold; save(); render(); el("coach-fold")?.focus(); }
    else if (b.id === "coach-here") { const r = def().route?.(); if (r) location.hash = r; scrollPending = true; }
    else if (b.id.startsWith("coach-act-")) { def().actions()[Number(b.id.slice(10))]?.run(); render(); }
  }
  function mount() {
    box = document.createElement("aside");
    box.className = "coach";
    box.id = "coach";
    box.setAttribute("aria-label", "Tutoriel");
    live = document.createElement("p");
    live.className = "sr-only";
    live.setAttribute("aria-live", "polite");
    document.body.append(box, live);
    document.body.classList.add("has-coach");
    box.addEventListener("click", onClick);
    go(S.step);
    setInterval(tick, 400);
  }

  // ───────────── La page « Tutoriel » (#tutoriel) ─────────────
  const PLAN = {
    supplier: ["Créer un lot de vaccins à garder entre 2 et 8 °C, et obtenir son QR Code", "Suivre votre signature jusqu'au bloc, dans les coulisses", "Voir le transporteur, puis la clinique, faire leur part", "Lire la page publique du lot, comme quiconque scanne le colis"],
    carrier: ["Ouvrir votre mission : un lot de vaccins à 2–8 °C", "Signer sa prise en charge, puis une mesure de température", "Suivre votre signature jusqu'au bloc, dans les coulisses", "Voir la clinique réceptionner le lot, puis lire sa page publique"],
    recipient: ["Ouvrir la livraison attendue et lire sa courbe de température", "Signer votre constat de réception", "Suivre votre signature jusqu'au bloc, dans les coulisses", "Lire la page publique du lot, comme quiconque scanne le colis"],
    manager: ["Valider la demande d'accès d'un nouveau transporteur", "Suivre votre signature jusqu'au bloc, dans les coulisses", "Voir le Smart Contract lever seul une alerte de rupture du froid", "Voir la clinique refuser le lot, et le litige arriver dans « À traiter »"],
  };
  let pageReady = false;
  function page() {
    const form = el("tour-form");
    if (!form) return;
    if (!pageReady) {
      pageReady = true;
      const pick = S?.role || "supplier";
      el("tour-roles").innerHTML = ["supplier", "carrier", "recipient", "manager"].map((k) => `<label class="tile-choice">
        <input type="radio" name="tourRole" value="${k}" ${k === pick ? "checked" : ""} required><span class="tile-text"><b>${ROLE_LABELS[k]}</b><span class="muted">${ROLE_DESC[k]}</span></span></label>`).join("");
      form.addEventListener("change", plan);
      form.onsubmit = (e) => { e.preventDefault(); enter(form.tourRole.value, "app"); };
    }
    plan();
  }
  function plan() {
    const role = el("tour-form").tourRole.value;
    patch(el("tour-plan"), PLAN[role].map((x) => `<li>${esc(x)}</li>`).join(""));
    patch(el("tour-go"), `${S?.role === role ? "Recommencer" : "Commencer"} en tant que ${ROLE_LABELS[role]}`);
  }

  // ───────────── Démarrage ─────────────
  if (PAGE === "app" && el("btn-tour")) {
    el("btn-tour").innerHTML = `${icon("education")}Découvrir l'application`;
    el("btn-tour").onclick = () => enter(null, "setup");
  }
  if (S) {
    api = fake; // eslint-disable-line no-global-assign -- common.js : toutes les lectures et signatures passent ici
    if (PAGE === "lot") { S.publicSeen = true; save(); }
    if (PAGE === "app" && !S.role && routeNow() !== "tutoriel") history.replaceState(null, "", "#tutoriel");
    new MutationObserver(swapQr).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["src"] });
    // Lien « Page publique » : même onglet, pour garder le réseau fictif (il vit dans cet onglet).
    document.addEventListener("click", (e) => {
      const a = e.target.closest?.('a[href^="lot.html"]');
      if (a) { e.preventDefault(); location.href = a.href; }
    }, true);
    mount();
  }
  return { page, active: () => Boolean(S) };
})();
