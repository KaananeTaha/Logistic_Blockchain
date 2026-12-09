const { expect } = require("chai");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { paths } = require("../backend/src/config");
const store = require("../backend/src/store");

// Le stockage hors chaîne n'existe qu'ici : une erreur de lecture ne doit jamais l'écraser.
describe("Stockage hors chaîne", () => {
  const real = paths.offchain;
  const ADDR = "0x00000000000000000000000000000000000000aa";
  let file;
  beforeEach(() => {
    paths.offchain = fs.mkdtempSync(path.join(os.tmpdir(), "offchain-"));
    store.init(1337, ADDR);
    file = path.join(paths.offchain, `1337-${ADDR}.json`);
  });
  afterEach(() => { fs.rmSync(paths.offchain, { recursive: true, force: true }); paths.offchain = real; });

  it("un fichier absent vaut un stockage vide", () => {
    expect(store.getPrivate("lot")).to.equal(undefined);
    store.savePrivate("lot", { numeroLot: "A1" });
    expect(store.getPrivate("lot")).to.deep.equal({ numeroLot: "A1" });
  });

  it("un fichier abîmé fait échouer l'écriture au lieu d'effacer les données", () => {
    fs.writeFileSync(file, '{"lots":{"ancien":{"prix":85}');
    expect(() => store.savePrivate("nouveau", {})).to.throw();
    expect(fs.readFileSync(file, "utf8")).to.equal('{"lots":{"ancien":{"prix":85}');
  });
});
