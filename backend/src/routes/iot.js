const router = require("express").Router();
const chain = require("../chain");
const { requireUser } = require("../auth");
const { NO_POSITION } = require("./lots");

// Fct3 : passerelle IoT. Les capteurs (ou scripts/iot-simulator.js) envoient ici leurs mesures, au nom
// du Transporteur dont ils portent la session ; la passerelle signe avec son compte. Les seuils sont
// vérifiés par le contrat.
router.post("/:lotId", requireUser, async (req, res) => {
  const { temperature, lat, lon } = req.body; // °C et degrés décimaux ; position facultative (saisie manuelle)
  const hasPosition = Number.isFinite(lat) && Number.isFinite(lon);
  const before = [chain.step("Mesure reçue du capteur par la passerelle IoT",
    `${temperature} °C ${hasPosition ? `à (${lat}, ${lon})` : "sans position (saisie manuelle)"}.\nUn capteur ne sait pas signer : la passerelle signe pour le compte du transporteur.`)];
  try {
    const r = await chain.send(req.user.wallet, "recordSensorData", [
      req.params.lotId, Math.round(temperature * 10),
      hasPosition ? Math.round(lat * 1e6) : NO_POSITION, hasPosition ? Math.round(lon * 1e6) : NO_POSITION,
    ], { before });
    const anomalies = r.events.filter((e) => e.name === "AnomalyRaised").map((e) => e.args.reason);
    // Le contrat ne lève l'alerte qu'à la première rupture : les mesures hors plage suivantes passent
    // sans événement. On le dit quand même à celui qui vient de l'envoyer.
    const lot = await chain.readLot(req.params.lotId);
    const t = Math.round(temperature * 10);
    const outOfRange = t < lot.minTemp || t > lot.maxTemp ? { min: lot.minTemp / 10, max: lot.maxTemp / 10 } : null;
    res.json({ txHash: r.txHash, block: r.block, anomalies, outOfRange, steps: r.steps });
  } catch (e) {
    res.status(400).json({ error: chain.reason(e), steps: e.steps });
  }
});

module.exports = router;
