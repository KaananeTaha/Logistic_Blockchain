// Page publique de traçabilité (Fct5) : c'est elle qu'ouvre le QR Code collé sur le colis.
// Un horaire signé : le verdict en une ligne, puis chaque inscription du lot avec son heure, son
// auteur et le bloc qui la contient. La preuve est sur chaque ligne : toucher un bloc l'ouvre sur son
// empreinte, ses sceaux et son lien avec la chaîne.
const id = new URLSearchParams(location.search).get("id");
const content = document.getElementById("content");
const live = document.getElementById("live");
const ID_RE = /^0x[0-9a-fA-F]{64}$/;
const q = (s) => `« ${esc(String(s).replace(/[\s.]+$/, ""))} »`; // guillemets insécables

let last = null, timer = null, actor = null, served = null;
const open = new Set();  // lignes dont la preuve est ouverte (par transaction)
let seen = null;         // transactions déjà affichées : une nouvelle ligne arrive avec un éclat

// Lien de retour : seulement pour un acteur de l'application, pas pour qui scanne le colis.
api("/auth/me").then((me) => {
  actor = me.user;
  const back = document.getElementById("back");
  if (actor || (document.referrer && new URL(document.referrer).origin === location.origin)) {
    back.innerHTML = `${icon("back")}<span>Retour à l'application</span>`;
    back.hidden = false;
  }
  if (last) show(last, true);
}).catch(() => {});

// Cette page est lue sur une seule machine du réseau : on la nomme, au lieu de promettre « vérifiable par tous ».
api("/state").then((st) => {
  served = st;
  if (st.node) document.getElementById("served-by").textContent = `Lu sur « ${st.node} »`;
  if (last) show(last, true);
}).catch(() => {});

// Heure d'une ligne : l'heure seule si tout le parcours tient dans une journée, sinon la date au-dessus.
function whenFn(all) {
  const day = (ts) => new Date(ts * 1000).toDateString();
  const oneDay = all.every((ts) => day(ts) === day(all[0]));
  const date = (ts) => new Date(ts * 1000).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" });
  return { oneDay, cell: (ts) => (oneDay ? fmtClock(ts) : `<span class="tt-date">${date(ts)}</span>${fmtClock(ts)}`) };
}

// Toutes les lignes de l'horaire : étapes signées, alertes automatiques, changements de règles.
function rows(t) {
  const ROLE = (s) => (s === 0 ? "Fournisseur" : s >= 5 ? "Destinataire" : "Transporteur");
  const out = [
    ...t.history.map((h) => ({ ts: h.timestamp, block: h.block, tx: h.tx, cls: h.status === 5 ? "ok" : h.status === 6 ? "bad" : "",
      icon: STATUS_ICON[h.status], title: h.status === 6 ? "Livraison refusée" : h.status === 5 ? "Réception signée" : h.statusLabel,
      who: `${ROLE(h.status)} · ${esc(h.actorName || short(h.actor))}`, signer: h.actor, signerName: h.actorName,
      note: h.note ? `${h.status === 6 ? "Motif : " : ""}${q(h.note)}` : "" })),
    ...t.anomalies.map((a) => {
      const cold = /froid/i.test(anomalyLabel(a.reason));
      const r = cold ? t.readings.find((x) => x.tx === a.tx) : null;
      return { ts: a.timestamp, block: a.block, tx: a.tx, cls: cold ? "al" : "al late", icon: cold ? "thermo" : "clock",
        title: cold ? `Rupture${r ? ` ${fmtTemp(r.temperature)}` : " de la chaîne du froid"}` : "Échéance dépassée",
        who: "Alerte levée automatiquement, sans intervention humaine",
        note: cold ? `Plage en vigueur : ${range(a)}` : `Échéance du ${fmtTime(a.deadline)}`, auto: true };
    }),
    ...t.rules.slice(1).map((r, i) => {
      const b = t.rules[i];
      const what = [sameRange(b, r) ? "" : `plage ${range(b)} → ${range(r)}`, b.deadline === r.deadline ? "" : `échéance ${fmtTime(b.deadline)} → ${fmtTime(r.deadline)}`].filter(Boolean).join(" · ");
      return { ts: r.at, block: r.block, tx: r.tx, cls: "rules", icon: "edit", title: "Règles modifiées",
        who: `Gestionnaire · ${esc(r.byName || short(r.by))}`, signer: r.by, signerName: r.byName,
        note: `${what}${r.reason ? `. Motif : ${q(r.reason)}` : ""}` };
    }),
  ];
  return out.sort((a, b) => a.ts - b.ts || (a.auto ? 1 : 0) - (b.auto ? 1 : 0));
}

// Un bloc est scellé quand au moins les deux tiers de ses validateurs l'ont approuvé (QBFT).
const sealOk = (p) => p && p.sealed !== null && p.validators && p.sealed >= Math.ceil((2 * p.validators) / 3);
const linkOk = (n, links) => (links.broken.some((b) => b === n || b === n + 1) ? "bad" : links.checked >= n + 1 ? "ok" : "wait");

function proofPanel(r, t) {
  const p = t.proof?.blocks?.[r.block];
  const link = linkOk(r.block, t.proof.links);
  const LINK = { ok: [icon("link"), "Relié aux blocs voisins par leur empreinte : vérifié"], wait: [icon("clock"), "Lien avec le bloc suivant : en cours de vérification"], bad: [icon("unlink"), "Lien cassé avec un bloc voisin : la chaîne de cette machine a été modifiée"] }[link];
  return `<div class="tt-proof-in">
    <dl class="keys">
      <dt>${term("empreinte", "Empreinte")} du bloc</dt><dd>${p ? hashChip(p.hash) : '<span class="muted">non lue</span>'}</dd>
      <dt>${term("sceau", "Sceaux")}</dt><dd class="${sealOk(p) ? "" : "warn-text"}">${p && p.validators ? `${icon(sealOk(p) ? "checkFilled" : "warn")}Scellé par ${plural(p.sealed, "validateur", "validateurs")} sur ${p.validators}` : "Sceaux illisibles sur cette machine"}</dd>
      <dt>Chaîne</dt><dd class="${link === "bad" ? "bad-text" : ""}">${LINK[0]}${LINK[1]}</dd>
      ${r.signer ? `<dt>${term("signature", "Signé par")}</dt><dd>${esc(r.signerName || "compte inconnu")} ${hashChip(r.signer)}</dd>` : `<dt>Signé par</dt><dd>Le ${term("contrat", "Smart Contract")}, dans la transaction qui l'a déclenchée</dd>`}
      <dt>Transaction</dt><dd>${hashChip(r.tx)}</dd>
    </dl></div>`;
}

// Bande de température : la plage tolérée en glacier, une pastille par mesure, un losange rouge hors plage.
function strip(readings, width) {
  if (!readings.length) return "";
  const W = Math.max(240, Math.round(width)), H = 28, pad = 5;
  const lo = Math.min(...readings.map((r) => Math.min(r.temperature, r.min))), hi = Math.max(...readings.map((r) => Math.max(r.temperature, r.max)));
  const span = hi - lo || 1;
  const y = (v) => pad + (1 - (v - lo) / span) * (H - 2 * pad);
  const t0 = readings[0].timestamp, t1 = readings[readings.length - 1].timestamp;
  const x = (r, i) => pad + (t1 > t0 ? (r.timestamp - t0) / (t1 - t0) : readings.length > 1 ? i / (readings.length - 1) : 0.5) * (W - 2 * pad);
  const band = readings.map((r, i) => `${x(r, i).toFixed(1)},${y(r.max).toFixed(1)}`).concat(readings.slice().reverse().map((r, k) => `${x(r, readings.length - 1 - k).toFixed(1)},${y(r.min).toFixed(1)}`));
  const one = readings.length === 1;
  const bandShape = one ? `<rect class="strip-band" x="0" y="${y(readings[0].max)}" width="${W}" height="${y(readings[0].min) - y(readings[0].max)}"/>` : `<polygon class="strip-band" points="${band.join(" ")}"/>`;
  const line = one ? "" : `<polyline class="strip-line" points="${readings.map((r, i) => `${x(r, i).toFixed(1)},${y(r.temperature).toFixed(1)}`).join(" ")}"/>`;
  const dots = readings.map((r, i) => {
    const cx = x(r, i).toFixed(1), cy = y(r.temperature).toFixed(1);
    return r.out ? `<rect class="strip-out" x="${cx - 4}" y="${cy - 4}" width="8" height="8" transform="rotate(45 ${cx} ${cy})"/>` : `<circle class="strip-pt" cx="${cx}" cy="${cy}" r="2.5"/>`;
  }).join("");
  return `<svg class="temp-strip" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">${bandShape}${line}${dots}</svg>`;
}

function render(t) {
  const { lot, history, readings, rules, privateData, integrity } = t;
  document.title = `${lot.nature} × ${lot.quantity} · Suivi du lot`;
  let [cls, ico, title, sub, next] = verdict(t);
  const [icls, iico, imsg] = INTEGRITY[integrity];
  // Données privées modifiées : le verdict de la chaîne reste lisible, mais il ne doit pas rassurer.
  if (integrity === "tampered") {
    sub = `Les données privées de ce lot ne correspondent plus à l'empreinte inscrite sur la blockchain à sa création : elles ont été modifiées sur la machine qui affiche cette page. Sans tenir compte de cette modification : ${title.toLowerCase()}.`;
    [cls, ico, title] = ["bad", "alert", "Données du fournisseur modifiées après coup"];
    next = "Ne vous fiez pas à cette page : faites vérifier le lot par un autre membre du réseau.";
  }
  const now = rules[rules.length - 1], orig = rules[0];
  const end = history.find((h) => h.status >= 5);
  if (lot.status === 6 && /froid/i.test(end?.note || "")) sub = sub.replace(" La chaîne du froid avait aussi été rompue.", "");
  const closedAt = end?.timestamp ?? null;
  const list = rows(t);
  const when = whenFn(list.map((r) => r.ts));
  const st = readingStats(readings, closedAt);
  const txs = new Set([...history, ...readings, ...t.anomalies, ...rules].map((x) => x.tx).filter(Boolean));
  const blocks = Object.values(t.proof?.blocks || {});
  const allSealed = blocks.length > 0 && blocks.every(sealOk);
  const broken = t.proof?.links.broken.length > 0;
  const maxBlock = Math.max(0, ...list.map((r) => r.block ?? 0));
  // Ce que compte la bande des sceaux : les étapes et changements de règles (lignes de l'horaire) et les
  // mesures (bande de température et tableau des mesures, chacune avec son bloc).
  const signedSteps = history.length + rules.length - 1;
  // Contrôle automatique : transaction qui ne porte qu'une alerte (vérification de l'échéance par le nœud).
  const stepTx = new Set([...history, ...readings, ...rules].map((x) => x.tx));
  const checks = new Set(t.anomalies.filter((a) => a.tx && !stepTx.has(a.tx)).map((a) => a.tx)).size;
  const parts = [plural(signedSteps, "étape signée", "étapes signées"), readings.length ? plural(readings.length, "mesure", "mesures") : "", checks ? plural(checks, "contrôle automatique", "contrôles automatiques") : ""].filter(Boolean).map((p) => p.replace(/ /g, "\u00a0"));
  const fresh = seen ? new Set(list.filter((r) => r.tx && !seen.has(`${r.tx}:${r.title}`)).map((r) => `${r.tx}:${r.title}`)) : new Set();
  seen = new Set(list.map((r) => `${r.tx}:${r.title}`));
  const wide = content.clientWidth >= 900;
  const leftW = wide ? content.clientWidth * 7 / 12 - 48 : content.clientWidth - 2;

  // Règles du lot en une ligne : plage tolérée, puis l'échéance tant que le lot est en route, la date de clôture ensuite.
  const d = (ts) => new Date(ts * 1000).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).replace(" ", " à ");
  const deadline = end
    ? `${end.status === 5 ? "livré" : "refusé"} le ${d(end.timestamp)}${end.timestamp > now.deadline ? ", après l'échéance" : ""}`
    : Date.now() / 1000 > now.deadline
      ? `<span class="warn-text">échéance dépassée le ${d(now.deadline)}</span>`
      : `à livrer avant le ${d(now.deadline)}${orig.deadline === now.deadline ? "" : ` <span class="muted">(à l'origine ${d(orig.deadline)})</span>`}`;

  const seal = broken
    ? `<a class="seal-row bad" href="#proof">${icon("unlink")}<span><b>Chaîne modifiée sur cette machine</b> : un lien entre deux blocs est cassé.</span><span class="go">Preuve${icon("arrow")}</span></a>`
    : `<a class="seal-row" href="#proof"><span class="seal-ring">${icon("check")}</span><span><b>${plural(txs.size, "inscription", "inscriptions")}</b> sur la ${term("blockchain")}${allSealed ? `, ${txs.size > 1 ? "toutes" : ""} ${term("sceau", txs.size > 1 ? "scellées" : "scellée")}` : ""}<span class="seal-parts">${parts.join(" · ")}</span></span><span class="go">Preuve${icon("arrow")}</span></a>`;

  const table = `<div class="table-wrap"><table class="timetable">
    <caption class="sr-only">Parcours signé du lot : chaque inscription, son heure, son auteur et son bloc</caption>
    <thead><tr><th scope="col">Heure</th><th scope="col">Étape</th><th scope="col" class="tt-b">${term("bloc", "Bloc")}</th></tr></thead>
    <tbody>${list.map((r, i) => {
      const isOpen = open.has(r.tx + r.title);
      const ok = sealOk(t.proof?.blocks?.[r.block]);
      return `<tr class="tt-row ${r.cls}${fresh.has(`${r.tx}:${r.title}`) ? " fresh" : ""}${isOpen ? " open" : ""}">
        <td class="tt-h num">${when.cell(r.ts)}</td>
        <td class="tt-step"><p class="tt-title">${r.cls === "al" || r.cls === "bad" || r.cls === "ok" || r.cls === "rules" ? icon(r.icon) : ""}<b>${esc(r.title)}</b></p>
          <p class="tt-who">${r.who}</p>${r.note ? `<p class="tt-note">${r.note}</p>` : ""}</td>
        <td class="tt-b">${r.block !== undefined ? `<button type="button" class="tt-blk" data-row="${esc(r.tx + r.title)}" aria-expanded="${isOpen}" aria-controls="tt-p-${i}" aria-label="Preuve du bloc ${fmtN(r.block)}${ok ? ", scellé" : ""}"><span class="num">#${fmtN(r.block)}</span>${icon(ok ? "check" : "chevron", "tt-mark")}</button>` : ""}</td></tr>
      <tr class="tt-proof" id="tt-p-${i}"${isOpen ? "" : " hidden"}><td colspan="3">${proofPanel(r, t)}</td></tr>`;
    }).join("")}</tbody></table></div>`;

  const day = when.oneDay && list.length ? ` le ${new Date(list[0].ts * 1000).toLocaleDateString("fr-FR")}` : "";
  const stripLine = st.n
    ? `<p class="strip-sum num">${plural(st.n, "mesure", "mesures")}${st.outCount ? ` · <b class="bad-text">${st.outCount} hors plage</b>` : " · toutes dans la plage"} · max. ${fmtTemp(st.max)} <span class="strip-min">· min. ${fmtTemp(st.min)}</span> <a href="#chart" data-readings>Détail et blocs</a></p>`
    : `<p class="strip-sum muted">${lot.status >= 5 ? "Aucune mesure de température pendant le transport." : "Aucune mesure de température reçue pour l'instant."}</p>`;

  return `
    <header class="pub-head">
      <h1 class="lot-title">${esc(lot.nature)} <span class="muted">×&nbsp;${fmtN(lot.quantity)}</span></h1>
      <p class="pub-route">${esc(lot.supplierName || short(lot.supplier))} <span aria-label="vers">→</span> ${esc(lot.recipientName || short(lot.recipient))}</p>
      <p class="pub-rules">${rangeText(now.min, now.max, lot.coldChainBreach)}${sameRange(orig, now) ? "" : ` <span class="muted">(à l'origine ${range(orig)})</span>`}<span class="num pub-deadline">${deadline}</span></p>
    </header>
    <section class="pub-verdict ${cls}" aria-labelledby="verdict-title">
      ${icon(ico, "big")}
      <div><h2 id="verdict-title">${esc(title)}</h2><p>${esc(sub)}</p><p class="next"><b>Que faire ?</b> ${esc(next)}</p></div>
    </section>
    ${actorBar(lot)}
    ${seal}
    <div class="pub-grid">
      <section class="pub-journey" aria-labelledby="h-journey">
        <h2 id="h-journey">Parcours signé<span class="h-sub">${day}</span></h2>
        ${strip(readings, leftW)}${stripLine}
        ${table}
      </section>
      <div class="pub-side">
        ${st.n ? `<section class="card chart" id="chart" aria-labelledby="h-chart">
          <h2 id="h-chart">Température pendant le transport</h2>
          ${chartBlock(readings, rules, lot.status >= 5, Math.min(640, (wide ? content.clientWidth * 5 / 12 : content.clientWidth) - 50), { closedAt, height: 200, blocks: true })}
        </section>` : ""}
        <section class="card pub-proof" id="proof" aria-labelledby="h-proof">
          <h2 id="h-proof">Preuve</h2>
          <p class="hint">Lu sur la copie de la ${term("blockchain")} de la machine${served?.node ? ` « ${esc(served.node)} »` : " qui affiche cette page"}.</p>
            <dl class="keys">
              <dt>Identifiant du lot</dt><dd>${hashChip(id)}</dd>
              <dt>Inscriptions</dt><dd>${parts.join(" · ")}</dd>
              <dt>${term("prives", "Données du fournisseur")}</dt><dd><span class="badge ${icls}">${icon(iico)}${{ ok: "Intactes", tampered: "Modifiées", missing: "Absentes de cette machine" }[integrity]}</span><div class="muted">${esc(imsg)}</div></dd>
              <dt>Chaîne</dt><dd>${broken ? `<span class="badge bad">${icon("unlink")}Lien cassé</span>` : t.proof.links.checked < maxBlock ? `Vérification des ${term("lien", "liens entre blocs")} en cours…` : `Tous les ${term("lien", "liens entre blocs")} vérifiés jusqu'au bloc #${fmtN(maxBlock)}, aucun cassé`}</dd>
            </dl>
          ${privateData !== undefined ? `<h3>Données privées</h3>
            <p class="hint">Visibles parce que vous êtes connecté sur la machine qui les détient. Elles ne sont jamais montrées à qui scanne le colis.</p>
            <pre class="mono">${esc(JSON.stringify(privateData, null, 2))}</pre>` : ""}
        </section>
      </div>
    </div>`;
}

// Une personne connectée sur cette machine, avec un rôle qui peut agir sur ce lot : un bouton l'y mène.
// Les autres visiteurs (public, colis scanné) voient seulement le lien discret vers l'application.
function actorBar(lot) {
  if (lot.status >= 5) return "";
  const go = `/#lots/${encodeURIComponent(id)}`;
  const own = actor && lot.recipient.toLowerCase() === actor.address.toLowerCase();
  const offer = actor?.role === "carrier" ? ["Vous êtes Transporteur : enregistrez une étape ou une mesure pour ce lot.", "Ouvrir dans l'application"]
    : actor?.role === "recipient" && own ? ["Ce lot vous est destiné : signez sa réception ou refusez-la.", "Réceptionner ce lot"]
    : actor?.role === "manager" ? ["Vous êtes Gestionnaire : vous pouvez modifier les règles de ce lot.", "Ouvrir dans l'application"] : null;
  if (offer) return `<div class="actor-bar"><p>${offer[0]}</p><a class="button" href="${go}">${offer[1]} ${icon("arrow")}</a></div>`;
  return actor ? "" : `<p class="hint actor-hint">Transporteur ou destinataire de ce lot ? <a href="${go}">Agir sur ce lot dans l'application</a></p>`;
}

function fatal(title, text) {
  clearInterval(timer);
  content.innerHTML = `<div class="card empty-page"><h1>${title}</h1>${text}</div>`;
}

async function load() {
  // Un lien abîmé (QR Code mal lu, adresse tronquée) ne deviendra jamais valable : inutile d'insister.
  if (!id) return fatal("Aucun lot indiqué", "<p>Cette page s'ouvre en scannant le QR Code collé sur un colis. Scannez-le à nouveau, ou demandez le lien à l'expéditeur.</p>");
  if (!ID_RE.test(id)) return fatal("Lien incomplet", "<p>L'identifiant du lot dans ce lien est abîmé : le QR Code a peut-être été mal lu, ou l'adresse coupée en la recopiant. Scannez le QR Code à nouveau, de près et bien à plat.</p>");
  let t;
  try {
    t = await api(`/lots/${id}`);
  } catch (e) {
    if (last) { live.textContent = "Connexion à la blockchain perdue : nouvel essai dans quelques secondes. Les informations ci-dessus restent valables."; return; }
    content.innerHTML = e.raw === "Lot inconnu"
      ? `<div class="card empty-page"><h1>Lot introuvable</h1><p>Ce QR Code ne correspond à aucun lot de ce réseau. Il provient peut-être d'un autre réseau, ou cette machine n'a pas encore reçu les derniers blocs : la page réessaie toute seule.</p></div>`
      : `<div class="card empty-page"><h1>Lecture impossible</h1><p>${esc(e.message)}</p><p class="hint">Nouvel essai automatique dans quelques secondes.</p></div>`;
    return;
  }
  live.textContent = "";
  const first = !last;
  last = t;
  show(t);
  if (first) show(t, true); // la largeur réelle des colonnes n'est connue qu'après le premier rendu
  // Un lot clôturé (livré ou en litige) ne change plus : inutile de continuer à interroger la chaîne.
  // On attend seulement la fin de la vérification des liens de la chaîne.
  const top = Math.max(0, ...[...t.history, ...t.readings, ...t.anomalies, ...t.rules].map((x) => x.block ?? 0));
  if (t.lot.status >= 5 && t.proof.links.checked >= top) { clearInterval(timer); live.textContent = ""; }
}

load();
timer = setInterval(load, 3000); // suit le lot en direct pendant le transport
let readingsOpen = false;
function show(t, force = false) {
  if (force) content._html = null;
  if (patch(content, render(t)) && readingsOpen) { const d = content.querySelector("#chart details.readings"); if (d) d.open = true; }
}
content.addEventListener("toggle", (e) => { if (e.target.matches?.("details.readings")) readingsOpen = e.target.open; }, true);
// Toucher un bloc ouvre sa preuve sous la ligne, sans attendre le prochain rendu.
content.addEventListener("click", (e) => {
  if (e.target.closest("[data-readings]")) { const d = content.querySelector("#chart details.readings"); if (d) { d.open = true; readingsOpen = true; } return; }
  const b = e.target.closest(".tt-blk");
  if (!b) return;
  const key = b.dataset.row, row = document.getElementById(b.getAttribute("aria-controls"));
  const opening = !open.has(key);
  if (opening) open.add(key); else open.delete(key);
  b.setAttribute("aria-expanded", String(opening));
  b.closest("tr").classList.toggle("open", opening);
  row.hidden = !opening;
  if (opening) {
    const inner = row.querySelector(".tt-proof-in");
    inner.classList.add("opening");
    inner.addEventListener("animationend", () => inner.classList.remove("opening"), { once: true });
  }
  if (last) content._html = render(last); // le rendu suivant ne redessine pas : le focus reste sur le bouton
});
let resizeTimer;
addEventListener("resize", () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { if (last) show(last, true); }, 150); });
