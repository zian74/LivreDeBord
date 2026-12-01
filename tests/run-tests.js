const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const ROOT = path.join(__dirname, "..");
let echoues = 0;

function test(nom, fn) {
  try {
    fn();
    console.log("ok - " + nom);
  } catch (e) {
    echoues += 1;
    console.error("FAIL - " + nom);
    console.error(e && e.stack ? e.stack : e);
  }
}

function chargerLDB() {
  global.window = global;
  global.localStorage = {
    _d: Object.create(null),
    getItem(k) { return Object.prototype.hasOwnProperty.call(this._d, k) ? this._d[k] : null; },
    setItem(k, v) { this._d[k] = String(v); },
    removeItem(k) { delete this._d[k]; }
  };
  for (const f of ["js/model.js", "js/storage.js", "js/common.js"]) {
    eval(fs.readFileSync(path.join(ROOT, f), "utf8"));
  }
}

chargerLDB();

const sejourValide = {
  id: "t1",
  nom: "Test",
  dateDebut: "2025-07-10",
  dateFin: "2025-07-15",
  kmDepart: 1000,
  kmRetour: 1750,
  stationnement: "Free",
  meteo: "Confort"
};

test("syntaxe de tous les fichiers JS", function () {
  const fichiers = ["js/model.js", "js/storage.js", "js/common.js", "js/app.js", "js/stats.js", "sw.js", "tests/run-tests.js"];
  for (const f of fichiers) {
    execFileSync(process.execPath, ["--check", path.join(ROOT, f)]);
  }
});

test("JSON du manifest et du fichier d'exemple valides", function () {
  JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.webmanifest"), "utf8"));
  const exemple = JSON.parse(fs.readFileSync(path.join(ROOT, "data/exemple-sejours.json"), "utf8"));
  assert.ok(Array.isArray(exemple.sejours) && exemple.sejours.length > 0);
});

test("calculs : duree, nuits, km parcourus", function () {
  const c = LDB.calculs(sejourValide);
  assert.strictEqual(c.dureeJours, 6);
  assert.strictEqual(c.nuits, 5);
  assert.strictEqual(c.kmParcourus, 750);
});

test("calculs : journee unique = 1 jour, 0 nuit, 0 km", function () {
  const c = LDB.calculs({ ...sejourValide, dateFin: sejourValide.dateDebut, kmRetour: sejourValide.kmDepart });
  assert.strictEqual(c.dureeJours, 1);
  assert.strictEqual(c.nuits, 0);
  assert.strictEqual(c.kmParcourus, 0);
});

test("validation : sejour valide sans erreur", function () {
  assert.deepStrictEqual(LDB.valider(sejourValide), []);
  for (const st of LDB.STATIONNEMENTS) for (const me of LDB.METEOS) {
    assert.deepStrictEqual(LDB.valider({ ...sejourValide, stationnement: st, meteo: me }), []);
  }
});

test("validation : sejour invalide remonte les bonnes erreurs", function () {
  const erreurs = LDB.valider({ ...sejourValide, nom: " ", dateFin: "2025-07-01", kmRetour: 500, stationnement: "X", meteo: "Y" });
  assert.strictEqual(erreurs.length, 5);
});

test("stockage : CRUD complet", function () {
  LDB.Stockage.remplacerTout([]);
  LDB.Stockage.enregistrer(sejourValide);
  LDB.Stockage.enregistrer({ ...sejourValide, id: "t2", nom: "Deuxieme" });
  assert.strictEqual(LDB.Stockage.lister().length, 2);
  LDB.Stockage.enregistrer({ ...sejourValide, id: "t1", nom: "Modifie" });
  assert.strictEqual(LDB.Stockage.lister().length, 2);
  assert.strictEqual(LDB.Stockage.trouver("t1").nom, "Modifie");
  LDB.Stockage.supprimer("t1");
  assert.strictEqual(LDB.Stockage.lister().length, 1);
  assert.strictEqual(LDB.Stockage.trouver("t1"), null);
});

test("export JSON puis reimport : aller-retour coherent", function () {
  LDB.Stockage.remplacerTout([sejourValide]);
  const exporte = JSON.parse(LDB.Stockage.exporterJSON());
  assert.strictEqual(exporte.application, "LivreDeBord");
  assert.strictEqual(exporte.sejours.length, 1);
  LDB.Stockage.remplacerTout([]);
  const n = LDB.Stockage.importerJSON(JSON.stringify(exporte));
  assert.strictEqual(n, 1);
  assert.deepStrictEqual(LDB.valider(LDB.Stockage.trouver("t1")), []);
});

test("import du fichier d'exemple : tous les sejours valides", function () {
  const texte = fs.readFileSync(path.join(ROOT, "data/exemple-sejours.json"), "utf8");
  const n = LDB.Stockage.importerJSON(texte);
  assert.strictEqual(n, 3);
  for (const s of LDB.Stockage.lister()) {
    assert.deepStrictEqual(LDB.valider(s), [], "sejour invalide : " + s.id);
  }
});

test("import d'un format invalide : erreur claire", function () {
  assert.throws(function () { LDB.Stockage.importerJSON('{"foo": 1}'); }, /sejours/);
});

test("toutes les ressources referencees par les pages existent", function () {
  for (const page of ["index.html", "stats.html"]) {
    const html = fs.readFileSync(path.join(ROOT, page), "utf8");
    const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]).filter((r) => !r.startsWith("http"));
    for (const r of refs) {
      assert.ok(fs.existsSync(path.join(ROOT, r)), page + " reference un fichier absent : " + r);
    }
  }
});

test("les enums demandes sont complets", function () {
  assert.deepStrictEqual(LDB.STATIONNEMENTS, ["Free", "France Passion", "Camping", "Mixte", "Autre"]);
  assert.deepStrictEqual(LDB.METEOS, ["Canicule", "Chaud", "Confort", "Frais", "Froid", "Glacial"]);
});

if (echoues > 0) {
  console.error(echoues + " test(s) en echec");
  process.exit(1);
}
console.log("Tous les tests passent.");
