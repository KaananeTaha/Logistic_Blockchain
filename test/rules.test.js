const { expect } = require("chai");
const { inForce } = require("../backend/src/routes/lots");

// Une mesure se juge contre les règles en vigueur quand elle a été inscrite : élargir la plage
// après coup ne doit pas effacer une rupture.
describe("Règles en vigueur au moment d'une mesure", () => {
  const ev = (blockNumber, index = 0) => ({ blockNumber, index });
  const key = (e) => e.blockNumber * 1e5 + e.index;
  const periods = [
    { key: key(ev(5)), minT: 20, maxT: 80 },  // création du lot : 2 à 8 °C
    { key: key(ev(20)), minT: 0, maxT: 150 }, // plage élargie ensuite : 0 à 15 °C
  ];
  const out = (e, t) => { const p = inForce(periods, e); return t < p.minT || t > p.maxT; };

  it("une mesure à 10 °C avant l'élargissement reste hors plage", () => {
    expect(out(ev(10), 100)).to.equal(true);
  });

  it("la même mesure après l'élargissement est dans la plage", () => {
    expect(out(ev(25), 100)).to.equal(false);
  });

  it("dans le bloc de la modification, l'ordre des événements départage", () => {
    expect(inForce(periods, ev(20, 0)).maxT).to.equal(150);
    expect(inForce(periods, ev(19, 3)).maxT).to.equal(80);
  });
});
