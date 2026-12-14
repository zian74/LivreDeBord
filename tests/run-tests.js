const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const ROOT = path.join(__dirname, "..");
const tests = [];

function test(nom, fn) {
  tests.push({ nom: nom, fn: fn });
}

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
  const fichiers = ["js/model.js", "js/storage.js", "js/common.js", "js/app.js", "js/stats.js", "js/parametres.js", "js/donnees-techniques.js", "js/carnet-entretient.js", "js/carburant.js", "js/adblue.js", "js/pneumatique.js", "js/gaz.js", "js/autonomie-electrique.js", "sw.js", "tests/run-tests.js"];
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

test("stockage : CRUD complet + horodatage local", function () {
  LDB.Stockage.remplacerTout([]);
  LDB.Stockage.enregistrer(sejourValide);
  LDB.Stockage.enregistrer({ ...sejourValide, id: "t2", nom: "Deuxieme" });
  assert.strictEqual(LDB.Stockage.lister().length, 2);
  LDB.Stockage.enregistrer({ ...sejourValide, id: "t1", nom: "Modifie" });
  assert.strictEqual(LDB.Stockage.lister().length, 2);
  assert.strictEqual(LDB.Stockage.trouver("t1").nom, "Modifie");
  assert.ok(LDB.Stockage.dernierSyncLocal() > "2020-01-01");
  LDB.Stockage.supprimer("t1");
  assert.strictEqual(LDB.Stockage.lister().length, 1);
  assert.strictEqual(LDB.Stockage.trouver("t1"), null);
});

test("export JSON v7 puis reimport : sejours + fiche + couts + entretien + carburant/adblue/pneus + gaz + elec, aller-retour coherent", function () {
  LDB.Stockage.remplacerTout([sejourValide]);
  LDB.Fiche.ecrire({ immatriculation: "AB-123-CD", ptac: "3500" });
  LDB.Couts.ecrire({ achat: 42000, fraisUsage: 2500 });
  LDB.Entretien.remplacerTout([{ id: "e1", type: "vidange", date: "2024-01-10", km: 50000, note: "5W30" }]);
  const exporte = JSON.parse(LDB.Stockage.exporterJSON());
  assert.strictEqual(exporte.application, "LivreDeBord");
  assert.strictEqual(exporte.version, 9);
  assert.ok(exporte.exporteLe);
  assert.strictEqual(exporte.sejours.length, 1);
  assert.strictEqual(exporte.fiche.immatriculation, "AB-123-CD");
  assert.strictEqual(exporte.couts.achat, 42000);
  assert.strictEqual(exporte.entretien.length, 1);
  LDB.Stockage.remplacerTout([]);
  LDB.Fiche.ecrire({});
  LDB.Couts.ecrire({});
  LDB.Entretien.remplacerTout([]);
  const n = LDB.Stockage.importerJSON(JSON.stringify(exporte));
  assert.strictEqual(n, 1);
  assert.deepStrictEqual(LDB.valider(LDB.Stockage.trouver("t1")), []);
  assert.strictEqual(LDB.Fiche.lire().immatriculation, "AB-123-CD");
  assert.strictEqual(LDB.Couts.lire().fraisUsage, 2500);
  assert.strictEqual(LDB.Entretien.lister()[0].type, "vidange");
});

test("Entretien : CRUD + nettoyage (type invalide rejete, km invalide -> null) + marqueur synchro", function () {
  LDB.Entretien.remplacerTout([]);
  LDB.Stockage.marquer("2020-01-01T00:00:00.000Z");
  LDB.Entretien.enregistrer({ id: "e1", type: "vidange", date: "2024-01-10", km: 50000, note: "5W30" });
  assert.ok(LDB.Stockage.dernierSyncLocal() > "2020-01-01T00:00:00.000Z", "Entretien doit marquer la synchro");
  LDB.Entretien.enregistrer({ id: "e2", type: "pirate", date: "2024-02-01", km: "abc", note: null });
  const e2 = LDB.Entretien.lister().find(function (x) { return x.id === "e2"; });
  assert.strictEqual(e2.type, "");
  assert.strictEqual(e2.km, null);
  assert.strictEqual(e2.note, "");
  LDB.Entretien.supprimer("e1");
  assert.strictEqual(LDB.Entretien.lister().length, 1);
});

test("echeances : vidange tous les 2 ans ou 48000 km depuis la derniere intervention", function () {
  const fiche = { premiereMiseEnCirculation: "2020-06-15" };
  const entrees = [{ id: "e1", type: "vidange", date: "2024-01-10", km: 50000, note: "" }];
  const e = LDB.prochaineEcheance("vidange", entrees, fiche, 60000, "2025-06-01");
  assert.strictEqual(e.prochaineDate, "2026-01-10");
  assert.strictEqual(e.prochaineKm, 98000);
  assert.strictEqual(e.statut, "ok");
  assert.strictEqual(LDB.prochaineEcheance("vidange", entrees, fiche, 60000, "2026-02-01").statut, "retard");
  assert.strictEqual(LDB.prochaineEcheance("vidange", entrees, fiche, 98500, "2025-06-01").statut, "retard");
  const sansHist = LDB.prochaineEcheance("vidange", [], fiche, null, "2025-06-01");
  assert.strictEqual(sansHist.prochaineDate, "2022-06-15");
  assert.strictEqual(sansHist.prochaineKm, null);
});

test("echeances : CT 4 ans apres 1ere mise en circulation puis tous les 2 ans", function () {
  const fiche = { premiereMiseEnCirculation: "2020-06-15" };
  const sansCt = LDB.prochaineEcheance("ct", [], fiche, null, "2025-01-01");
  assert.strictEqual(sansCt.prochaineDate, "2024-06-15");
  assert.strictEqual(sansCt.statut, "retard");
  const avecCt = LDB.prochaineEcheance("ct", [{ id: "c1", type: "ct", date: "2024-06-20", km: 90000, note: "" }], fiche, null, "2025-01-01");
  assert.strictEqual(avecCt.prochaineDate, "2026-06-20");
  assert.strictEqual(avecCt.statut, "ok");
});

test("echeances : courroie 5 ans apres 1ere mise en circulation ou 144000 km", function () {
  const fiche = { premiereMiseEnCirculation: "2020-06-15" };
  const e = LDB.prochaineEcheance("courroie", [], fiche, 100000, "2025-06-01");
  assert.strictEqual(e.prochaineDate, "2025-06-15");
  assert.strictEqual(e.prochaineKm, 144000);
  assert.strictEqual(e.statut, "bientot");
  assert.strictEqual(LDB.prochaineEcheance("courroie", [], fiche, 100000, "2025-01-01").statut, "ok");
  assert.strictEqual(LDB.prochaineEcheance("courroie", [], fiche, 145000, "2025-01-01").statut, "retard");
  const apres = LDB.prochaineEcheance("courroie", [{ id: "b1", type: "courroie", date: "2025-06-01", km: 120000, note: "" }], fiche, 130000, "2025-08-01");
  assert.strictEqual(apres.prochaineDate, "2030-06-01");
  assert.strictEqual(apres.prochaineKm, 264000);
  assert.strictEqual(apres.statut, "ok");
});

test("echeances : etancheite tous les ans", function () {
  const fiche = { premiereMiseEnCirculation: "2020-06-15" };
  const e = LDB.prochaineEcheance("etancheite", [{ id: "t1", type: "etancheite", date: "2025-03-01", km: 95000, note: "" }], fiche, null, "2025-06-01");
  assert.strictEqual(e.prochaineDate, "2026-03-01");
  assert.strictEqual(e.statut, "ok");
  const sans = LDB.prochaineEcheance("etancheite", [], fiche, null, "2025-06-01");
  assert.strictEqual(sans.prochaineDate, "2021-06-15");
  assert.strictEqual(sans.statut, "retard");
});

test("kmActuel : max des km saisis dans les sejours", function () {
  assert.strictEqual(LDB.kmActuel([{ kmDepart: 100, kmRetour: 500 }, { kmDepart: 500, kmRetour: 900 }]), 900);
  assert.strictEqual(LDB.kmActuel([]), null);
  assert.strictEqual(LDB.kmActuel([{ kmDepart: null, kmRetour: null }]), null);
});

test("page Carnet d'entretient : 4 types, formulaire, script charge et en cache SW", function () {
  const html = fs.readFileSync(path.join(ROOT, "carnet-entretient.html"), "utf8");
  for (const id of ["entretien-form", "e-type", "e-date", "e-km", "e-note", "entretien-types", "km-actuel"]) {
    assert.ok(html.includes('id="' + id + '"'), "carnet-entretient.html manque #" + id);
  }
  assert.ok(html.includes('src="js/carnet-entretient.js"'));
  const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  assert.ok(sw.includes('"js/carnet-entretient.js"'), "script absent du cache SW");
  const js = fs.readFileSync(path.join(ROOT, "js/carnet-entretient.js"), "utf8");
  for (const t of LDB.TYPES_ENTRETIEN) assert.ok(js.includes("prochaineEcheance"), "rendu des échéances absent");
});

test("import v1 (sejours seuls) : la fiche et les couts locaux sont preserves", function () {
  LDB.Fiche.ecrire({ immatriculation: "ZZ-999-ZZ" });
  LDB.Couts.ecrire({ achat: 1000 });
  const texte = fs.readFileSync(path.join(ROOT, "data/exemple-sejours.json"), "utf8");
  LDB.Stockage.importerJSON(texte);
  assert.strictEqual(LDB.Fiche.lire().immatriculation, "ZZ-999-ZZ");
  assert.strictEqual(LDB.Couts.lire().achat, 1000);
});

test("ecriture Fiche/Couts : bump du marqueur de synchro local", function () {
  LDB.Stockage.marquer("2020-01-01T00:00:00.000Z");
  LDB.Fiche.ecrire({ immatriculation: "AA-111-AA" });
  assert.ok(LDB.Stockage.dernierSyncLocal() > "2020-01-01T00:00:00.000Z", "Fiche.ecrire doit marquer la synchro");
  LDB.Stockage.marquer("2020-01-01T00:00:00.000Z");
  LDB.Couts.ecrire({ fraisUsage: 10 });
  assert.ok(LDB.Stockage.dernierSyncLocal() > "2020-01-01T00:00:00.000Z", "Couts.ecrire doit marquer la synchro");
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

const PAGES = ["index.html", "stats.html", "parametres.html", "donnees-techniques.html", "autonomie-electrique.html", "carnet-entretient.html", "carburant.html", "adblue.html", "pneumatique.html", "gaz.html"];

test("toutes les pages existent et ont une nav dynamique (data-page + common.js)", function () {
  for (const page of PAGES) {
    const p = path.join(ROOT, page);
    assert.ok(fs.existsSync(p), "page absente : " + page);
    const html = fs.readFileSync(p, "utf8");
    assert.ok(/class="app-nav" id="nav-principale" data-page="[^"]+"/.test(html), page + " : nav sans id/data-page");
    const bouton = html.match(/<button[^>]*id="btn-menu"[^>]*>/);
    assert.ok(bouton, page + " : bouton menu hamburger absent");
    assert.ok(bouton && bouton[0].includes('aria-controls="nav-principale"') && bouton[0].includes('aria-expanded="false"'), page + " : bouton hamburger non accessible (aria)");
    assert.ok(html.includes('src="js/common.js"'), page + " : js/common.js non charge");
  }
});

test("pages thematiques avec un titre de page en haut", function () {
  const attendues = {
    "carburant.html": "Carburant",
    "adblue.html": "AdBlue",
    "gaz.html": "Gaz",
    "autonomie-electrique.html": "Autonomie électrique",
    "parametres.html": "Paramètres",
  };
  for (const [page, titre] of Object.entries(attendues)) {
    const html = fs.readFileSync(path.join(ROOT, page), "utf8");
    assert.ok(new RegExp('<h2 class="titre-page">[^<]*' + titre).test(html), page + " : titre de page '" + titre + "' absent");
  }
});

test("pas de faute 'Conommation' (sans s) dans les sources", function () {
  const fichiers = [...PAGES, ...fs.readdirSync(path.join(ROOT, "js")).filter((f) => f.endsWith(".js")).map((f) => "js/" + f)];
  for (const f of fichiers) {
    const contenu = fs.readFileSync(path.join(ROOT, f), "utf8");
    assert.ok(!/Conommation|conommation/.test(contenu), f + " : faute 'Conommation' (il manque le s de Consommation)");
  }
});

test("toutes les ressources referencees par les pages existent", function () {
  for (const page of PAGES) {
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

test("NAS : configurer rend actif et fixe le backend, sans URL il reste inactif", function () {
  const c = LDB.NAS.configurer({ url: "https://nas.local:8443/LivreDeBord/livre-de-bord.json/", utilisateur: "u", motDePasse: "p", active: true });
  assert.strictEqual(c.url, "https://nas.local:8443/LivreDeBord/livre-de-bord.json");
  assert.ok(LDB.NAS.actif());
  assert.strictEqual(LDB.config.backend, "nas");
  LDB.NAS.configurer({ url: "", active: true });
  assert.ok(!LDB.NAS.actif());
  assert.strictEqual(LDB.config.backend, "local");
  LDB.NAS.configurer({ url: "https://nas.local/f.json", utilisateur: "", motDePasse: "", active: true });
});

test("NAS : pousser envoie un PUT avec le JSON local et l'en-tete Basic", async function () {
  LDB.Stockage.remplacerTout([sejourValide]);
  LDB.NAS.configurer({ url: "https://nas.local/f.json", utilisateur: "u", motDePasse: "p", active: true });
  let appel = null;
  global.fetch = async function (url, opts) {
    appel = { url: url, opts: opts };
    return { ok: true, status: 201, text: async () => "" };
  };
  const r = await LDB.NAS.pousser();
  assert.ok(r.ok && r.action === "envoye" && r.nb === 1);
  assert.strictEqual(appel.url, "https://nas.local/f.json");
  assert.strictEqual(appel.opts.method, "PUT");
  assert.strictEqual(appel.opts.headers["Authorization"], "Basic " + Buffer.from("u:p").toString("base64"));
  const body = JSON.parse(appel.opts.body);
  assert.strictEqual(body.application, "LivreDeBord");
  assert.strictEqual(body.sejours.length, 1);
  assert.ok(body.exporteLe);
});

test("NAS : tirer adopte le fichier distant plus recent", async function () {
  LDB.Stockage.remplacerTout([sejourValide]);
  LDB.Stockage.marquer("2020-01-01T00:00:00.000Z");
  const distant = {
    application: "LivreDeBord", version: 1, exporteLe: "2030-06-01T00:00:00.000Z",
    sejours: [{ id: "n1", nom: "Distant", dateDebut: "2025-01-01", dateFin: "2025-01-03", kmDepart: 10, kmRetour: 210, stationnement: "Camping", meteo: "Froid" }]
  };
  global.fetch = async function () {
    return { ok: true, status: 200, text: async () => JSON.stringify(distant) };
  };
  const r = await LDB.NAS.tirer();
  assert.ok(r.ok && r.action === "telecharge" && r.nb === 1);
  assert.strictEqual(LDB.Stockage.lister().length, 1);
  assert.strictEqual(LDB.Stockage.trouver("n1").nom, "Distant");
  assert.strictEqual(LDB.Stockage.dernierSyncLocal(), "2030-06-01T00:00:00.000Z");
});

test("NAS : tirer garde le local quand il est plus recent", async function () {
  LDB.Stockage.remplacerTout([sejourValide]);
  const distant = {
    exporteLe: "2020-01-01T00:00:00.000Z",
    sejours: [{ id: "x", nom: "Vieux", dateDebut: "2025-01-01", dateFin: "2025-01-02", kmDepart: 1, kmRetour: 2, stationnement: "Free", meteo: "Froid" }]
  };
  global.fetch = async function () {
    return { ok: true, status: 200, text: async () => JSON.stringify(distant) };
  };
  const r = await LDB.NAS.tirer();
  assert.ok(r.ok && r.action === "local_plus_recent");
  assert.strictEqual(LDB.Stockage.trouver("t1").nom, "Test");
});

test("NAS : synchroniser pousse quand le fichier distant est absent (404)", async function () {
  LDB.Stockage.remplacerTout([sejourValide]);
  LDB.NAS.configurer({ url: "https://nas.local/f.json", active: true });
  const methodes = [];
  global.fetch = async function (url, opts) {
    const m = (opts && opts.method) || "GET";
    methodes.push(m);
    if (m === "GET") return { ok: false, status: 404, text: async () => "" };
    return { ok: true, status: 201, text: async () => "" };
  };
  const r = await LDB.NAS.synchroniser();
  assert.ok(r.ok && r.action === "envoye");
  assert.deepStrictEqual(methodes, ["GET", "PUT"]);
});

test("NAS : tirer applique aussi fiche et couts distants (format v2)", async function () {
  LDB.Stockage.remplacerTout([sejourValide]);
  LDB.Stockage.marquer("2020-01-01T00:00:00.000Z");
  LDB.Fiche.ecrire({ immatriculation: "LOCAL-1" });
  const distant = {
    application: "LivreDeBord", version: 3, exporteLe: "2032-01-01T00:00:00.000Z",
    sejours: [{ id: "n5", nom: "Distant", dateDebut: "2025-03-01", dateFin: "2025-03-04", kmDepart: 5, kmRetour: 305, stationnement: "Mixte", meteo: "Frais" }],
    fiche: { immatriculation: "NAS-42", ptac: "3500" },
    couts: { achat: 50000, fraisUsage: 3000 },
    entretien: [{ id: "e9", type: "ct", date: "2024-06-20", km: 90000, note: "OK" }]
  };
  global.fetch = async function () {
    return { ok: true, status: 200, text: async () => JSON.stringify(distant) };
  };
  LDB.NAS.configurer({ url: "https://nas.local/f.json", active: true });
  const r = await LDB.NAS.tirer();
  assert.ok(r.ok && r.action === "telecharge");
  assert.strictEqual(LDB.Fiche.lire().immatriculation, "NAS-42");
  assert.strictEqual(LDB.Fiche.lire().ptac, "3500");
  assert.strictEqual(LDB.Couts.lire().achat, 50000);
  assert.strictEqual(LDB.Stockage.trouver("n5").nom, "Distant");
  assert.strictEqual(LDB.Entretien.lister()[0].id, "e9");
});

test("NAS : apres modif locale de la fiche, synchroniser pousse (ne ecrase pas)", async function () {
  LDB.Stockage.remplacerTout([sejourValide]);
  LDB.Stockage.marquer("2020-01-01T00:00:00.000Z");
  const distant = {
    application: "LivreDeBord", version: 3, exporteLe: "2021-01-01T00:00:00.000Z",
    sejours: [sejourValide],
    fiche: { immatriculation: "ANCIEN" },
    couts: { achat: null, fraisUsage: null },
    entretien: []
  };
  const appels = [];
  let bodyPut = null;
  global.fetch = async function (url, opts) {
    const m = (opts && opts.method) || "GET";
    appels.push(m);
    if (m === "GET") return { ok: true, status: 200, text: async () => JSON.stringify(distant) };
    bodyPut = JSON.parse(opts.body);
    return { ok: true, status: 201, text: async () => "" };
  };
  LDB.NAS.configurer({ url: "https://nas.local/f.json", active: true });
  LDB.Fiche.ecrire({ immatriculation: "NOUVEAU" });
  const r = await LDB.NAS.synchroniser();
  assert.ok(r.ok && r.action === "envoye", "la modif locale de la fiche doit partir en push");
  assert.deepStrictEqual(appels, ["GET", "PUT"]);
  assert.strictEqual(bodyPut.version, 9);
  assert.strictEqual(bodyPut.fiche.immatriculation, "NOUVEAU");
  assert.strictEqual(LDB.Fiche.lire().immatriculation, "NOUVEAU");
});

test("NAS : synchroniser tire quand le distant est plus recent", async function () {
  LDB.Stockage.remplacerTout([sejourValide]);
  LDB.Stockage.marquer("2020-01-01T00:00:00.000Z");
  const distant = {
    exporteLe: "2031-01-01T00:00:00.000Z",
    sejours: [{ id: "n9", nom: "Neuf", dateDebut: "2025-02-01", dateFin: "2025-02-02", kmDepart: 1, kmRetour: 2, stationnement: "Free", meteo: "Glacial" }]
  };
  global.fetch = async function () {
    return { ok: true, status: 200, text: async () => JSON.stringify(distant) };
  };
  const r = await LDB.NAS.synchroniser();
  assert.ok(r.ok && r.action === "telecharge");
  assert.strictEqual(LDB.Stockage.trouver("n9").nom, "Neuf");
});

test("NAS : une erreur reseau remonte proprement sans casser le local", async function () {
  LDB.Stockage.remplacerTout([sejourValide]);
  LDB.NAS.configurer({ url: "https://nas.local/f.json", active: true });
  global.fetch = async function () { throw new TypeError("Failed to fetch"); };
  const r = await LDB.NAS.synchroniser();
  assert.ok(!r.ok);
  assert.ok(/fetch/i.test(r.erreur));
  assert.strictEqual(LDB.Stockage.lister().length, 1);
});

test("NAS : HTTP 500 distant remonte le statut", async function () {
  LDB.NAS.configurer({ url: "https://nas.local/f.json", active: true });
  global.fetch = async function () {
    return { ok: false, status: 500, text: async () => "err" };
  };
  const r = await LDB.NAS.tester();
  assert.ok(!r.ok && r.statut === 500);
});

test("agregats TBO : totaux, durees min/max, km et jours par mois/an", function () {
  const sejours = JSON.parse(fs.readFileSync(path.join(ROOT, "data/exemple-sejours.json"), "utf8")).sejours;
  const a = LDB.aggreger(sejours);
  assert.strictEqual(a.nb, 3);
  assert.strictEqual(a.kmTotal, 3680);
  assert.strictEqual(a.nuitsTotal, 23);
  assert.strictEqual(a.dureeTotale, 26);
  assert.strictEqual(a.dureeMin, 3);
  assert.strictEqual(a.dureeMax, 15);
  assert.ok(Math.abs(a.kmParSejour - 3680 / 3) < 1e-9);
  assert.strictEqual(a.periode.mois, 4);
  assert.strictEqual(a.kmParMois, 920);
  assert.strictEqual(a.kmParAn, 11040);
  assert.strictEqual(a.joursParMois, 6.5);
  assert.strictEqual(a.joursParAn, 78);
});

test("agregats TBO : sans sejour, rien ne plante", function () {
  const a = LDB.aggreger([]);
  assert.strictEqual(a.nb, 0);
  assert.strictEqual(a.kmTotal, 0);
  assert.strictEqual(a.dureeMin, null);
  assert.strictEqual(a.periode, null);
  assert.strictEqual(a.kmParMois, null);
});

test("calcul des couts par jour d'utilisation : brut = achat + frais, net = frais", function () {
  const c = LDB.calculerCouts(30000, 1200, 26);
  assert.ok(Math.abs(c.brutParJour - 31200 / 26) < 1e-9);
  assert.ok(Math.abs(c.netParJour - 1200 / 26) < 1e-9);
  assert.deepStrictEqual(LDB.calculerCouts(30000, 1200, 0), { brutParJour: null, netParJour: null });
  const c2 = LDB.calculerCouts(null, 600, 10);
  assert.strictEqual(c2.brutParJour, 60);
  assert.strictEqual(c2.netParJour, 60);
});

test("Couts : lecture/ecriture avec valeurs nulles par defaut", function () {
  localStorage.removeItem("livredebord.couts.v1");
  assert.deepStrictEqual(LDB.Couts.lire(), { achat: null, fraisUsage: null });
  LDB.Couts.ecrire({ achat: 42000, fraisUsage: "2500.5" });
  assert.deepStrictEqual(LDB.Couts.lire(), { achat: 42000, fraisUsage: 2500.5 });
  LDB.Couts.ecrire({ achat: "abc", fraisUsage: null });
  assert.deepStrictEqual(LDB.Couts.lire(), { achat: null, fraisUsage: null });
});

test("page Sejours : boutons Modifier/Supprimer en icones (crayon, poubelle)", function () {
  const app = fs.readFileSync(path.join(ROOT, "js/app.js"), "utf8");
  assert.ok(app.includes("LDB.ICONE_CRAYON") && app.includes('data-action="modifier"'), "bouton modifier sans icone crayon");
  assert.ok(app.includes("LDB.ICONE_POUBELLE") && app.includes('data-action="supprimer"'), "bouton supprimer sans icone poubelle");
  assert.ok(!app.includes(">Modifier</button>") && !app.includes(">Supprimer</button>"), "anciens textes encore presents");
  const common = fs.readFileSync(path.join(ROOT, "js/common.js"), "utf8");
  assert.ok(common.includes("ICONE_CRAYON") && common.includes("ICONE_POUBELLE"), "icones non definies dans common.js");
  assert.ok(LDB.ICONE_CRAYON.includes("<svg") && LDB.ICONE_POUBELLE.includes("<svg"));
});

test("page TBO : Par annee juste sous le TBO, avec jours ajoutes", function () {
  const html = fs.readFileSync(path.join(ROOT, "stats.html"), "utf8");
  assert.ok(html.indexOf('id="stats-resume"') < html.indexOf('id="stats-annees"'), "Par annee doit suivre le TBO");
  assert.ok(html.indexOf('id="stats-annees"') < html.indexOf('id="stats-stationnement"'), "Par annee doit etre avant Par stationnement");
  const js = fs.readFileSync(path.join(ROOT, "js/stats.js"), "utf8");
  assert.ok(js.includes("g.jours") && js.includes("fmtDuree(g.jours)"), "Par annee doit afficher les jours");
  assert.ok(js.includes("joursParMois") && js.includes("joursParAn"), "utilisation j/mois et j/an absente");
  assert.ok(js.includes("calculerCouts") && js.includes("Coût brut") && js.includes("Coût net"), "couts par jour absents");
});

test("Fiche technique : champs par defaut vides, aller-retour lire/ecrire, cles inconnues ignorees", function () {
  localStorage.removeItem("livredebord.fiche.v1");
  const vide = LDB.Fiche.lire();
  assert.strictEqual(LDB.Fiche.CHAMPS.length, 17);
  for (const k of LDB.Fiche.CHAMPS) assert.strictEqual(vide[k], "", "champ non vide par defaut : " + k);
  LDB.Fiche.ecrire({ immatriculation: "AB-123-CD", ptac: "3500", pvom: "2750", chargeUtile: "750", hack: "x" });
  const relue = LDB.Fiche.lire();
  assert.strictEqual(relue.immatriculation, "AB-123-CD");
  assert.strictEqual(relue.ptac, "3500");
  assert.ok(!("hack" in relue), "cle inconnue non nettoyee");
});

test("page Donnees techniques : tous les champs LDB.Fiche.CHAMPS presents + script charge + en cache SW", function () {
  const html = fs.readFileSync(path.join(ROOT, "donnees-techniques.html"), "utf8");
  assert.ok(html.includes('id="fiche-form"'), "formulaire absent");
  for (const k of LDB.Fiche.CHAMPS) {
    assert.ok(html.includes('id="' + k + '"'), "champ absent du formulaire : " + k);
  }
  assert.ok(html.includes('src="js/donnees-techniques.js"'), "script de la page non charge");
  const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  assert.ok(sw.includes('"js/donnees-techniques.js"'), "js/donnees-techniques.js absent du cache SW");
});

test("TBO : la 5e tuile (Utilisation) est large : nouvelle ligne, double largeur", function () {
  const js = fs.readFileSync(path.join(ROOT, "js/stats.js"), "utf8");
  assert.ok(/carte\("Utilisation",[\s\S]*?,\s*true\)/.test(js), "la tuile Utilisation ne recoit pas large=true");
  assert.ok(js.includes('" large"'), "la classe large n'est pas appliquee");
  const css = fs.readFileSync(path.join(ROOT, "css/style.css"), "utf8");
  assert.ok(css.includes(".stat.large") && css.includes("1 / span 2"), "CSS .stat.large avec 1 / span 2 absent");
});

test("statsCarburant : prix/L, conso L/100km par plein et par annee, cout total", function () {
  const entrees = [
    { id: "e1", date: "2025-01-10", litres: 40, prixTotal: 60, km: 10000 },
    { id: "e2", date: "2025-03-15", litres: 45, prixTotal: 70, km: 10800 },
    { id: "e3", date: "2026-02-01", litres: 50, prixTotal: 80, km: 11600 }
  ];
  const s = LDB.statsCarburant(entrees);
  assert.strictEqual(s.nb, 3);
  assert.strictEqual(s.coutTotal, 210);
  assert.strictEqual(s.litresTotal, 135);
  assert.ok(Math.abs(s.prixMoyenL - 210 / 135) < 1e-9);
  assert.strictEqual(s.consoParEntree.e1, null);
  assert.ok(Math.abs(s.consoParEntree.e2 - 45 / 800 * 100) < 1e-9);
  assert.ok(Math.abs(s.consoParEntree.e3 - 50 / 800 * 100) < 1e-9);
  assert.ok(Math.abs(s.consoGlobaleL100 - 95 / 1600 * 100) < 1e-9);
  assert.ok(Math.abs(s.parAnnee["2025"].consoL100 - 45 / 800 * 100) < 1e-9);
  assert.strictEqual(s.parAnnee["2025"].cout, 130);
  assert.strictEqual(s.parAnnee["2025"].km, 800);
  assert.strictEqual(s.parAnnee["2026"].cout, 80);
  assert.ok(Math.abs(s.parAnnee["2026"].consoL100 - 50 / 800 * 100) < 1e-9);
});

test("statsAdblue : km depuis le dernier plein, conso par annee en L", function () {
  const entrees = [
    { id: "a1", date: "2025-01-05", litres: 10, km: 10000 },
    { id: "a2", date: "2025-06-01", litres: 8, km: 12000 }
  ];
  const s = LDB.statsAdblue(entrees, 13000);
  assert.strictEqual(s.nb, 2);
  assert.strictEqual(s.dernier.id, "a2");
  assert.strictEqual(s.kmDepuisDernier, 1000);
  assert.strictEqual(s.kmParEntree.a1, 2000);
  assert.strictEqual(s.kmParEntree.a2, 1000);
  assert.strictEqual(s.parAnnee["2025"].litres, 18);
  assert.ok(Math.abs(s.parAnnee["2025"].consoL100 - 8 / 2000 * 100) < 1e-9);
  assert.strictEqual(LDB.statsAdblue([], null).kmDepuisDernier, null);
});

test("statsAdblue : résumé (coutTotal, litresTotal, prixMoyenL, consoGlobaleL100)", function () {
  const entrees = [
    { id: "a1", date: "2025-01-05", litres: 10, prixTotal: 15, km: 10000 },
    { id: "a2", date: "2025-06-01", litres: 8, prixTotal: null, km: 12000 }
  ];
  const s = LDB.statsAdblue(entrees, 13000);
  assert.strictEqual(s.coutTotal, 15);
  assert.strictEqual(s.litresTotal, 18);
  assert.ok(Math.abs(s.prixMoyenL - 15 / 18) < 1e-9);
  assert.ok(Math.abs(s.consoGlobaleL100 - 8 / 2000 * 100) < 1e-9, "conso globale = litres du segment / km du segment");
  const vide = LDB.statsAdblue([], null);
  assert.strictEqual(vide.coutTotal, 0);
  assert.strictEqual(vide.prixMoyenL, null);
  assert.strictEqual(vide.consoGlobaleL100, null);
});

test("statsPneus : jours/km par periode, km total par jeu, cout des achats", function () {
  const achats = [
    { id: "pa1", date: "2025-03-01", marque: "Michelin", modele: "Agilis", dimension: "225/75 R16C", charge: "121", vitesse: "R", prix: 520 },
    { id: "pa2", date: "2025-11-01", marque: "Continental", modele: "VancoWinter", dimension: "225/75 R16C", charge: "121", vitesse: "R", prix: 480 }
  ];
  const periodes = [
    { id: "p1", jeu: "ete", poseDate: "2025-03-01", poseKm: 10000, retraitDate: "2025-11-01", retraitKm: 12000 },
    { id: "p2", jeu: "hiver", poseDate: "2025-11-01", poseKm: 12000, retraitDate: "", retraitKm: null }
  ];
  const j1 = Math.round((new Date("2025-11-01T00:00:00") - new Date("2025-03-01T00:00:00")) / 86400000);
  const j2 = Math.round((new Date("2026-03-01T00:00:00") - new Date("2025-11-01T00:00:00")) / 86400000);
  const s = LDB.statsPneus(achats, periodes, 13000, "2026-03-01");
  assert.strictEqual(s.achatsNb, 2);
  assert.strictEqual(s.achatsCoutTotal, 1000);
  assert.strictEqual(s.parJeu.ete.kmTotal, 2000);
  assert.strictEqual(s.parJeu.ete.joursTotal, j1);
  assert.strictEqual(s.parJeu.ete.periodes[0].enCours, false);
  assert.strictEqual(s.parJeu.hiver.kmTotal, 1000);
  assert.strictEqual(s.parJeu.hiver.joursTotal, j2);
  assert.strictEqual(s.parJeu.hiver.periodes[0].enCours, true);
});

test("modules Carburant/Adblue/Pneus : CRUD + nettoyage + marqueur synchro", function () {
  LDB.Carburant.remplacerTout([]);
  LDB.Stockage.marquer("2020-01-01T00:00:00.000Z");
  LDB.Carburant.enregistrer({ id: "c1", date: "2025-01-10", litres: "52.4", prixTotal: "84.90", km: "52300" });
  assert.ok(LDB.Stockage.dernierSyncLocal() > "2020-01-01T00:00:00.000Z");
  let c = LDB.Carburant.lister()[0];
  assert.strictEqual(c.litres, 52.4);
  assert.strictEqual(c.prixTotal, 84.9);
  LDB.Carburant.enregistrer({ id: "c2", date: "x", litres: "abc", prixTotal: null, km: -5 });
  c = LDB.Carburant.lister().find(function (x) { return x.id === "c2"; });
  assert.strictEqual(c.litres, null);
  assert.strictEqual(c.km, null);
  LDB.Adblue.remplacerTout([{ id: "a1", date: "2025-01-05", litres: 10, km: 10000, extra: "ignore" }]);
  assert.strictEqual(LDB.Adblue.lister()[0].litres, 10);
  assert.ok(!("extra" in LDB.Adblue.lister()[0]));
  LDB.Pneus.periodes.remplacerTout([{ id: "p1", jeu: "lune", poseDate: "2025-01-01", poseKm: 1, retraitDate: "", retraitKm: null }]);
  assert.strictEqual(LDB.Pneus.periodes.lister()[0].jeu, "");
  LDB.Pneus.achats.supprimer("n-existe-pas");
});

test("statutPeremption : ok / bientot (<= 60 j) / perimee / non renseignee", function () {
  assert.strictEqual(LDB.statutPeremption("", "2026-01-01").statut, null);
  assert.strictEqual(LDB.statutPeremption("2027-06-01", "2026-01-01").statut, "ok");
  const b = LDB.statutPeremption("2026-02-15", "2026-01-01");
  assert.strictEqual(b.statut, "bientot");
  assert.strictEqual(b.joursRestants, 45);
  const p = LDB.statutPeremption("2025-12-01", "2026-01-01");
  assert.strictEqual(p.statut, "perimee");
  assert.strictEqual(p.joursRestants, -31);
});

test("Gaz : lyres (lire/ecrire + marqueur synchro) et recharges (CRUD + nettoyage)", function () {
  LDB.Stockage.marquer("2020-01-01T00:00:00.000Z");
  LDB.Gaz.lyres.ecrire({ lyre1: { datePeremption: "2027-05-01", note: " neuve" }, lyre2: { datePeremption: "2025-12-01" } });
  assert.ok(LDB.Stockage.dernierSyncLocal() > "2020-01-01T00:00:00.000Z", "lyres.ecrire doit marquer la synchro");
  const l = LDB.Gaz.lyres.lire();
  assert.strictEqual(l.lyre1.datePeremption, "2027-05-01");
  assert.strictEqual(l.lyre1.note, " neuve");
  assert.strictEqual(l.lyre2.datePeremption, "2025-12-01");
  LDB.Gaz.recharges.remplacerTout([]);
  LDB.Gaz.recharges.enregistrer({ id: "g1", numero: " 13kg n°48213 ", dateMiseEnService: "2025-02-01" });
  LDB.Gaz.recharges.enregistrer({ id: "g2", numero: "", bouteille: "2", dateMiseEnService: "x" });
  LDB.Gaz.recharges.enregistrer({ id: "g3", numero: "7", bouteille: "9", dateMiseEnService: "2025-03-01" });
  const r = LDB.Gaz.recharges.lister();
  assert.strictEqual(r[0].numero, "13kg n°48213");
  assert.strictEqual(r[0].bouteille, "1", "bouteille par défaut = 1 (rétrocompatible)");
  assert.strictEqual(r[1].numero, "");
  assert.strictEqual(r[1].bouteille, "2");
  assert.strictEqual(r[2].bouteille, "1", "bouteille invalide ramenée à 1");
  LDB.Gaz.recharges.supprimer("g1");
  assert.strictEqual(LDB.Gaz.recharges.lister().length, 2);
});

test("prochainNumeroRecharge : incrément automatique à partir du max existant", function () {
  assert.strictEqual(LDB.prochainNumeroRecharge([]), "1");
  assert.strictEqual(LDB.prochainNumeroRecharge(null), "1");
  assert.strictEqual(LDB.prochainNumeroRecharge([{ numero: "3" }, { numero: "abc" }, { numero: "12" }, { numero: "" }]), "13");
});

test("renumeroterRecharges : numérotation par date de mise en service (plus ancienne = n° 1)", function () {
  const r = LDB.renumeroterRecharges([
    { id: "b", dateMiseEnService: "2025-06-01", numero: 9 },
    { id: "a", dateMiseEnService: "2024-01-15", numero: 7 },
    { id: "c", dateMiseEnService: "2025-06-01", numero: 8 }
  ]);
  assert.deepStrictEqual(r.map(function (x) { return x.id; }), ["a", "b", "c"]);
  assert.deepStrictEqual(r.map(function (x) { return x.numero; }), [1, 2, 3]);
  assert.deepStrictEqual(LDB.renumeroterRecharges([]), []);
  assert.deepStrictEqual(LDB.renumeroterRecharges(null), []);
  // l'objet d'origine n'est pas muté
  const orig = [{ id: "x", dateMiseEnService: "2025-01-01", numero: 42 }];
  LDB.renumeroterRecharges(orig);
  assert.strictEqual(orig[0].numero, 42);
});

test("statsRecharges : nombre, prix moyen et coût total", function () {
  const s = LDB.statsRecharges([
    { prix: 30 }, { prix: 50 }, { prix: null }, { prix: "abc" }
  ]);
  assert.strictEqual(s.nb, 4);
  assert.strictEqual(s.nbAvecPrix, 2);
  assert.strictEqual(s.coutTotal, 80);
  assert.strictEqual(s.prixMoyen, 40);
  const vide = LDB.statsRecharges([]);
  assert.strictEqual(vide.nb, 0);
  assert.strictEqual(vide.coutTotal, 0);
  assert.strictEqual(vide.prixMoyen, null);
});

test("prochainNumeroSejour : incrément automatique à partir du max existant", function () {
  assert.strictEqual(LDB.prochainNumeroSejour([]), 1);
  assert.strictEqual(LDB.prochainNumeroSejour(null), 1);
  assert.strictEqual(LDB.prochainNumeroSejour([{ numero: 3 }, { numero: "abc" }, { numero: 12 }, { numero: null }]), 13);
});

test("séjour : le numéro est conservé par normaliser/export/import et ignoré s'il est invalide", function () {
  LDB.Stockage.remplacerTout([{ ...sejourValide, id: "t1", numero: 7 }, { ...sejourValide, id: "t2", numero: "abc" }, { ...sejourValide, id: "t3" }]);
  assert.strictEqual(LDB.Stockage.trouver("t1").numero, 7);
  assert.strictEqual(LDB.Stockage.trouver("t2").numero, null);
  assert.strictEqual(LDB.Stockage.trouver("t3").numero, null);
  const exporte = JSON.parse(LDB.Stockage.exporterJSON());
  LDB.Stockage.remplacerTout([]);
  LDB.Stockage.importerJSON(JSON.stringify(exporte));
  assert.strictEqual(LDB.Stockage.trouver("t1").numero, 7);
  assert.strictEqual(LDB.prochainNumeroSejour(LDB.Stockage.lister()), 8);
  assert.deepStrictEqual(LDB.valider(LDB.Stockage.trouver("t1")), []);
});

test("export v7 : blocs gaz (lyres + recharges) presents ; reimport les applique ; v5 preserve le gaz local", function () {
  LDB.Gaz.lyres.ecrire({ lyre1: { datePeremption: "2027-05-01" }, lyre2: { datePeremption: "" } });
  LDB.Gaz.recharges.remplacerTout([{ id: "g1", numero: "13kg n°1", dateMiseEnService: "2025-02-01" }]);
  LDB.Carburant.remplacerTout([{ id: "c1", date: "2025-01-10", litres: 40, prixTotal: 60, km: 10000 }]);
  LDB.Adblue.remplacerTout([{ id: "a1", date: "2025-01-05", litres: 10, km: 10000 }]);
  LDB.Pneus.achats.remplacerTout([{ id: "pa1", date: "2025-03-01", marque: "Michelin", modele: "Agilis", dimension: "225/75 R16C", charge: "121", vitesse: "R", prix: 520 }]);
  LDB.Pneus.periodes.remplacerTout([{ id: "p1", jeu: "ete", poseDate: "2025-03-01", poseKm: 10000, retraitDate: "2025-11-01", retraitKm: 12000 }]);
  const exporte = JSON.parse(LDB.Stockage.exporterJSON());
  assert.strictEqual(exporte.version, 9);
  assert.strictEqual(exporte.gazLyres.lyre1.datePeremption, "2027-05-01");
  assert.strictEqual(exporte.gazRecharges.length, 1);
  assert.strictEqual(exporte.carburant.length, 1);
  LDB.Gaz.lyres.ecrire({ lyre1: { datePeremption: "" }, lyre2: { datePeremption: "" } });
  LDB.Gaz.recharges.remplacerTout([]);
  LDB.Stockage.importerJSON(JSON.stringify(exporte));
  assert.strictEqual(LDB.Gaz.lyres.lire().lyre1.datePeremption, "2027-05-01");
  assert.strictEqual(LDB.Gaz.recharges.lister().length, 1);
  const v4 = JSON.parse(JSON.stringify(exporte));
  delete v4.gazLyres;
  delete v4.gazRecharges;
  LDB.Gaz.lyres.ecrire({ lyre1: { datePeremption: "2030-01-01" }, lyre2: { datePeremption: "" } });
  LDB.Stockage.importerJSON(JSON.stringify(v4));
  assert.strictEqual(LDB.Gaz.lyres.lire().lyre1.datePeremption, "2030-01-01", "import v4 ne doit pas ecraser le gaz local");
});

test("page Gaz : tuile Bouteilles (13 kg) en haut avec saisie des % + enregistrer, 3 onglets Equipements/Autonomie/Lyres, recharge avec bouteille choisie et n° auto, lyres dans leur onglet, calculateur seul dans Autonomie + script en cache SW", function () {
  const html = fs.readFileSync(path.join(ROOT, "gaz.html"), "utf8");
  for (const id of ["gaz-resume", "bouteilles-statut", "bouteilles-form", "bouteille1-niveau", "bouteille2-niveau", "bouteilles-resultats", "lyres-form", "lyres-table", "lyre1-date", "lyre2-date", "badge-lyre1", "badge-lyre2", "btn-ajouter-recharge", "recharge-carte", "recharge-titre", "recharge-form", "btn-recharge-enregistrer", "r-bouteille", "r-date", "recharges-body", "recharges-vide", "gaz-table", "gaz-body", "gaz-vide", "gaz-resultats", "gaz-form-carte", "gaz-form", "gz-nom", "gz-conso", "gz-heures", "gz-actif", "btn-ajouter-gaz", "js/gaz.js"]) {
    assert.ok(html.includes('id="' + id + '"') || html.includes(id), "gaz.html manque " + id);
  }
  for (const o of ["equipements", "autonomie", "lyres"]) {
    assert.ok(html.includes('data-onglet="' + o + '"'), "gaz.html manque l'onglet " + o);
    assert.ok(html.includes('data-panneau="' + o + '"'), "gaz.html manque le panneau " + o);
  }
  assert.ok(/id="panneau-lyres"[^>]*hidden/.test(html), "le panneau Lyres doit être masqué au départ");
  const iPanneauLyres = html.indexOf('id="panneau-lyres"');
  const iLyresTable = html.indexOf('id="lyres-table"');
  assert.ok(iPanneauLyres > -1 && iPanneauLyres < iLyresTable, "la carte Lyres de gaz doit être dans le 3e onglet Lyres");
  assert.ok(!html.includes('id="lyre1-niveau"') && !html.includes('id="lyre2-niveau"'), "les capacités restantes ne doivent plus être saisies dans les lyres");
  assert.ok(!html.includes('id="r-numero"'), "le numéro de bouteille ne doit plus être saisissable (auto)");
  assert.ok(/<select id="r-bouteille"[^>]*>[\s\S]*value="1"[\s\S]*value="2"/.test(html), "la recharge doit proposer la bouteille 1 ou 2");
  assert.ok(/id="recharge-carte"[^>]*hidden/.test(html), "la carte recharge doit être masquée au départ");
  assert.ok(/id="panneau-autonomie"[^>]*hidden/.test(html), "le panneau Autonomie doit être masqué au départ");
  const iOnglets = html.indexOf('class="onglets"');
  const iForm = html.indexOf('id="bouteilles-form"');
  const iResultats = html.indexOf('id="bouteilles-resultats"');
  assert.ok(iForm > -1 && iResultats > -1 && iForm < iOnglets && iResultats < iOnglets, "la saisie des capacités restantes et les résultats doivent être dans la tuile Bouteilles en haut, avant les onglets");
  const iRecharges = html.indexOf('id="recharges-table"');
  const iAutonomie = html.indexOf('id="panneau-autonomie"');
  assert.ok(iRecharges > -1 && iRecharges < iAutonomie, "l'historique des recharges doit rester dans l'onglet Equipements");
  const iGazTable = html.indexOf('id="gaz-table"');
  assert.ok(iAutonomie > -1 && iAutonomie < iGazTable, "le calculateur de conso gaz doit être dans l'onglet Autonomie");
  assert.ok(iGazTable < html.length && html.indexOf('id="bouteilles-form"') < iAutonomie, "la carte bouteilles ne doit plus être dans l'onglet Autonomie");
  const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  assert.ok(sw.includes('"js/gaz.js"'), "js/gaz.js absent du cache SW");
  const js = fs.readFileSync(path.join(ROOT, "js/gaz.js"), "utf8");
  for (const ref of ["LDB.lierOnglets", "LDB.calculGaz", "LDB.Cellule.consoGaz", "LDB.Gaz.lyres", "LDB.renumeroterRecharges", "LDB.statsRecharges", '"gaz-resume"', "Nombre de recharges", "Prix moyen de la recharge", "Coût total gaz", "data-edit-recharge", "remplirFormRecharge", "editionRechargeId", "Modifier la recharge n°", "r-bouteille", "niveauPct = 100", "bouteille1-niveau", "Bouteille 1", "data-toggle-gaz", "gz-actif"]) {
    assert.ok(js.includes(ref), "js/gaz.js : référence manquante " + ref);
  }
});

test("export v7 : blocs carburant/adblue/pneus presents ; reimport les applique", function () {
  LDB.Carburant.remplacerTout([{ id: "c1", date: "2025-01-10", litres: 40, prixTotal: 60, km: 10000 }]);
  LDB.Adblue.remplacerTout([{ id: "a1", date: "2025-01-05", litres: 10, km: 10000 }]);
  LDB.Pneus.achats.remplacerTout([{ id: "pa1", date: "2025-03-01", marque: "Michelin", modele: "Agilis", dimension: "225/75 R16C", charge: "121", vitesse: "R", prix: 520 }]);
  LDB.Pneus.periodes.remplacerTout([{ id: "p1", jeu: "ete", poseDate: "2025-03-01", poseKm: 10000, retraitDate: "2025-11-01", retraitKm: 12000 }]);
  const exporte = JSON.parse(LDB.Stockage.exporterJSON());
  assert.strictEqual(exporte.version, 9);
  assert.strictEqual(exporte.carburant.length, 1);
  assert.strictEqual(exporte.adblue.length, 1);
  assert.strictEqual(exporte.pneusAchats[0].marque, "Michelin");
  assert.strictEqual(exporte.pneusPeriodes[0].jeu, "ete");
  LDB.Carburant.remplacerTout([]);
  LDB.Adblue.remplacerTout([]);
  LDB.Pneus.achats.remplacerTout([]);
  LDB.Pneus.periodes.remplacerTout([]);
  LDB.Stockage.importerJSON(JSON.stringify(exporte));
  assert.strictEqual(LDB.Carburant.lister().length, 1);
  assert.strictEqual(LDB.Adblue.lister().length, 1);
  assert.strictEqual(LDB.Pneus.achats.lister().length, 1);
  assert.strictEqual(LDB.Pneus.periodes.lister().length, 1);
});

test("pages Carburant/AdBlue/Pneumatique : formulaires + scripts charges et en cache SW", function () {
  const attentes = {
    "carburant.html": ["carbu-form", "c-date", "c-litres", "c-prix", "c-km", "carbu-resume", "carbu-annees", "carbu-liste", "js/carburant.js"],
    "adblue.html": ["adblue-form", "a-date", "a-litres", "a-km", "adblue-annees", "adblue-liste", "km-depuis-dernier", "js/adblue.js"],
    "pneumatique.html": ["achat-form", "p-date", "p-marque", "p-modele", "p-dimension", "p-charge", "p-vitesse", "p-prix", "btn-permutation", "perm-form", "perm-carte", "perm-titre", "perm-date", "perm-km", "btn-perm-annuler", "pneus-jeux", "js/pneumatique.js"]
  };
  const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  for (const [page, ids] of Object.entries(attentes)) {
    const html = fs.readFileSync(path.join(ROOT, page), "utf8");
    for (const id of ids) {
      assert.ok(html.includes(id), page + " manque " + id);
    }
    assert.ok(sw.includes('"' + ids[ids.length - 1] + '"'), "sw.js ne cache pas " + ids[ids.length - 1]);
  }
});

test("calcul elec : A = W/12, Ah/j = A*h*qté, autonomie jours/heures sur batterie Ah", function () {
  assert.strictEqual(LDB.consoUnitaireA(120), 10);
  assert.strictEqual(LDB.consoUnitaireA(0), null);
  assert.strictEqual(LDB.consoUnitaireA("abc"), null);
  assert.strictEqual(LDB.consoJourAh({ puissanceW: 120, tempsH: 2, quantite: 3 }), 60);
  const equips = [
    { id: "e1", nom: "Frigo", actif: true, quantite: 1, puissanceW: 120, tempsH: 2 },
    { id: "e2", nom: "TV", actif: false, quantite: 1, puissanceW: 60, tempsH: 5 },
    { id: "e3", nom: "LED", actif: true, quantite: 2, puissanceW: 60, tempsH: 1 }
  ];
  const r = LDB.calculElec(100, equips);
  assert.strictEqual(r.nbActifs, 2);
  assert.strictEqual(r.totalAhJour, 20 + 10);
  assert.ok(Math.abs(r.autonomieJours - 100 / 30) < 1e-9);
  assert.ok(Math.abs(r.autonomieHeures - 100 / 30 * 24) < 1e-9);
  assert.strictEqual(r.parEquipement.e1, 20);
  assert.strictEqual(r.parEquipement.e3, 10);
  assert.ok(!("e2" in r.parEquipement), "équipement décoché exclu");
  const vide = LDB.calculElec(100, []);
  assert.strictEqual(vide.totalAhJour, 0);
  assert.strictEqual(vide.autonomieJours, null);
  assert.strictEqual(LDB.calculElec(null, equips).autonomieJours, null);
  assert.strictEqual(LDB.fmtHeures(80), "80 h 00 min");
  assert.strictEqual(LDB.fmtHeures(3.5), "3 h 30 min");
  assert.strictEqual(LDB.fmtHeures(null), "—");
});

test("Elec : config batterie + equipements (CRUD, nettoyage, actif, marqueur synchro)", function () {
  LDB.Stockage.marquer("2020-01-01T00:00:00.000Z");
  LDB.Elec.config.ecrire({ capaciteAh: "100" });
  assert.ok(LDB.Stockage.dernierSyncLocal() > "2020-01-01T00:00:00.000Z");
  assert.strictEqual(LDB.Elec.config.lire().capaciteAh, 100);
  LDB.Elec.config.ecrire({ capaciteAh: -5 });
  assert.strictEqual(LDB.Elec.config.lire().capaciteAh, null);
  LDB.Elec.equipements.remplacerTout([]);
  LDB.Elec.equipements.enregistrer({ id: "e1", nom: " Frigo ", actif: 1, quantite: "2", puissanceW: "60", tempsH: "3.5" });
  const e = LDB.Elec.equipements.lister()[0];
  assert.strictEqual(e.nom, "Frigo");
  assert.strictEqual(e.actif, true);
  assert.strictEqual(e.quantite, 2);
  assert.strictEqual(e.puissanceW, 60);
  assert.strictEqual(e.tempsH, 3.5);
  LDB.Elec.equipements.enregistrer({ id: "e1", actif: false });
  assert.strictEqual(LDB.Elec.equipements.lister()[0].actif, false);
});

test("export v7 inclut elecConfig/elecEquipements ; reimport les applique ; v5 preserve l'elec local", function () {
  LDB.Elec.config.ecrire({ capaciteAh: 100 });
  LDB.Elec.equipements.remplacerTout([{ id: "e1", nom: "Frigo", actif: true, quantite: 1, puissanceW: 120, tempsH: 2 }]);
  LDB.Carburant.remplacerTout([{ id: "c1", date: "2025-01-10", litres: 40, prixTotal: 60, km: 10000 }]);
  const exporte = JSON.parse(LDB.Stockage.exporterJSON());
  assert.strictEqual(exporte.version, 9);
  assert.strictEqual(exporte.elecConfig.capaciteAh, 100);
  assert.strictEqual(exporte.elecEquipements.length, 1);
  LDB.Elec.config.ecrire({ capaciteAh: null });
  LDB.Elec.equipements.remplacerTout([]);
  LDB.Stockage.importerJSON(JSON.stringify(exporte));
  assert.strictEqual(LDB.Elec.config.lire().capaciteAh, 100);
  assert.strictEqual(LDB.Elec.equipements.lister().length, 1);
  const v5 = JSON.parse(JSON.stringify(exporte));
  delete v5.elecConfig;
  delete v5.elecEquipements;
  LDB.Elec.config.ecrire({ capaciteAh: 200 });
  LDB.Stockage.importerJSON(JSON.stringify(v5));
  assert.strictEqual(LDB.Elec.config.lire().capaciteAh, 200, "import v5 ne doit pas ecraser l'elec local");
});

test("page Autonomie electrique : batterie, formulaire equipement masque, tableau, resultats + script en cache SW", function () {
  const html = fs.readFileSync(path.join(ROOT, "autonomie-electrique.html"), "utf8");
  for (const id of ["batterie-form", "b-capacite", "equipement-carte", "equipement-form", "e-nom", "e-quantite", "e-puissance", "e-temps", "e-actif", "btn-ajouter-equipement", "equipements-body", "elec-resultats", "js/autonomie-electrique.js"]) {
    assert.ok(html.includes(id), "autonomie-electrique.html manque " + id);
  }
  assert.ok(/id="equipement-carte"[^>]*hidden/.test(html), "la carte équipement doit etre masquee au depart");
  const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  assert.ok(sw.includes('"js/autonomie-electrique.js"'), "js/autonomie-electrique.js absent du cache SW");
});

test("navigation : ordre des pages demandé et une icône SVG devant chaque nom", function () {
  assert.deepStrictEqual(LDB.PAGES.map(function (p) { return p.id; }), ["tbo", "sejours", "entretient", "donnees-techniques", "carburant", "adblue", "pneumatique", "gaz", "autonomie-electrique", "parametres"]);
  for (const p of LDB.PAGES) {
    assert.ok(p.icone && p.icone.indexOf("<svg") === 0, "icône manquante pour " + p.id);
  }
  assert.strictEqual(typeof LDB.lierOnglets, "function");
  assert.strictEqual(typeof LDB.activerOnglet, "function");
});

test("page Données techniques : onglets Porteur/Cellule, fiche actuelle dans l'onglet Porteur", function () {
  const html = fs.readFileSync(path.join(ROOT, "donnees-techniques.html"), "utf8");
  assert.ok(/data-onglet="porteur"/.test(html) && /data-onglet="cellule"/.test(html), "boutons d'onglets manquants");
  for (const id of ["panneau-porteur", "panneau-cellule", "fiche-form"]) {
    assert.ok(html.includes('id="' + id + '"'), "donnees-techniques.html manque #" + id);
  }
  assert.ok(/id="panneau-cellule"[^>]*hidden/.test(html), "le panneau Cellule doit être masqué au départ");
  const iPorteur = html.indexOf('id="panneau-porteur"');
  const iForm = html.indexOf('id="fiche-form"');
  const iCellule = html.indexOf('id="panneau-cellule"');
  assert.ok(iPorteur > -1 && iPorteur < iForm && iForm < iCellule, "la fiche doit se trouver dans le panneau Porteur, avant le panneau Cellule");
  const js = fs.readFileSync(path.join(ROOT, "js/donnees-techniques.js"), "utf8");
  assert.ok(js.includes("LDB.lierOnglets"), "bascule des onglets absente de js/donnees-techniques.js");
});

test("Cellule : équipements CRUD + nettoyage (type invalide -> '', dimensions/litrage invalides -> null, champs texte tronqués)", function () {
  LDB.Stockage.marquer("2020-01-01T00:00:00.000Z");
  LDB.Cellule.equipements.remplacerTout([]);
  LDB.Cellule.equipements.enregistrer({ id: "q1", type: "frigo", marque: " Dometic ", modele: "CBX 40", largeur: "50", longueur: "abc", hauteur: "-3", litrage: "40.5", numeroSerie: " SN123 ", garantie: "2027-01-01", extra: "ignore" });
  assert.ok(LDB.Stockage.dernierSyncLocal() > "2020-01-01T00:00:00.000Z", "equipements.enregistrer doit marquer la synchro");
  const e = LDB.Cellule.equipements.lister().find(function (x) { return x.id === "q1"; });
  assert.strictEqual(e.type, "frigo");
  assert.strictEqual(e.marque, "Dometic");
  assert.strictEqual(e.largeur, 50);
  assert.strictEqual(e.longueur, null);
  assert.strictEqual(e.hauteur, null);
  assert.strictEqual(e.litrage, 40.5);
  assert.strictEqual(e.numeroSerie, "SN123");
  assert.strictEqual(e.garantie, "2027-01-01");
  assert.ok(!("extra" in e));
  LDB.Cellule.equipements.enregistrer({ id: "q2", type: "pirate" });
  assert.strictEqual(LDB.Cellule.equipements.lister().find(function (x) { return x.id === "q2"; }).type, "");
  LDB.Cellule.equipements.supprimer("q1");
  assert.strictEqual(LDB.Cellule.equipements.lister().length, 1);
});

test("Cellule : conso gaz CRUD + nettoyage + marqueur synchro", function () {
  LDB.Stockage.marquer("2020-01-01T00:00:00.000Z");
  LDB.Cellule.consoGaz.remplacerTout([]);
  LDB.Cellule.consoGaz.enregistrer({ id: "g1", nom: " Chauffage ", consoGrH: "250", heuresParJour: "4" });
  assert.ok(LDB.Stockage.dernierSyncLocal() > "2020-01-01T00:00:00.000Z");
  let a = LDB.Cellule.consoGaz.lister().find(function (x) { return x.id === "g1"; });
  assert.strictEqual(a.nom, "Chauffage");
  assert.strictEqual(a.consoGrH, 250);
  assert.strictEqual(a.heuresParJour, 4);
  assert.strictEqual(a.actif, true, "actif par défaut à true (rétrocompatible)");
  LDB.Cellule.consoGaz.enregistrer({ id: "g2", nom: "", actif: false, consoGrH: "abc", heuresParJour: -1 });
  a = LDB.Cellule.consoGaz.lister().find(function (x) { return x.id === "g2"; });
  assert.strictEqual(a.consoGrH, null);
  assert.strictEqual(a.heuresParJour, null);
  assert.strictEqual(a.actif, false);
  LDB.Cellule.consoGaz.supprimer("g1");
  assert.strictEqual(LDB.Cellule.consoGaz.lister().length, 1);
});

test("calculGaz : conso gr/h et gr/j, gaz restant (bouteille 13 kg) selon %, autonomie heures/jours par lyre", function () {
  assert.strictEqual(LDB.CAPACITE_BOUTEILLE_G, 13000);
  assert.strictEqual(LDB.gazRestantGr(50), 6500);
  assert.strictEqual(LDB.gazRestantGr(0), 0);
  assert.strictEqual(LDB.gazRestantGr(120), null);
  assert.strictEqual(LDB.gazRestantGr("abc"), null);
  const appareils = [
    { id: "a1", nom: "Chauffage", consoGrH: 250, heuresParJour: 4 },
    { id: "a2", nom: "Plaques", consoGrH: 120, heuresParJour: 0.5 },
    { id: "a3", nom: "Invalide", consoGrH: null, heuresParJour: null }
  ];
  const r = LDB.calculGaz(appareils, { lyre1: { niveauPct: 100 }, lyre2: { niveauPct: 50 } });
  assert.strictEqual(r.consoGrH, 370);
  assert.strictEqual(r.consoGrJour, 250 * 4 + 120 * 0.5);
  assert.strictEqual(r.parAppareil.a1, 1000);
  assert.strictEqual(r.parAppareil.a2, 60);
  assert.strictEqual(r.parAppareil.a3, 0);
  assert.strictEqual(r.nbActifs, 3, "sans champ actif, tout est inclus (rétrocompatible)");
  const avecInactif = LDB.calculGaz([
    { id: "a1", nom: "Chauffage", consoGrH: 250, heuresParJour: 4, actif: true },
    { id: "a2", nom: "Plaques", consoGrH: 120, heuresParJour: 0.5, actif: false }
  ], { lyre1: { niveauPct: 100 }, lyre2: {} });
  assert.strictEqual(avecInactif.nbActifs, 1);
  assert.strictEqual(avecInactif.consoGrH, 250);
  assert.strictEqual(avecInactif.consoGrJour, 1000);
  assert.ok(!("a2" in avecInactif.parAppareil), "appareil décoché exclu du calcul");
  assert.ok(Math.abs(avecInactif.lyre1.autonomieHeures - 13000 / 250) < 1e-9);
  assert.strictEqual(r.lyre1.gazRestantGr, 13000);
  assert.ok(Math.abs(r.lyre1.autonomieHeures - 13000 / 370) < 1e-9);
  assert.ok(Math.abs(r.lyre1.autonomieJours - 13000 / 1060) < 1e-9);
  assert.strictEqual(r.lyre2.gazRestantGr, 6500);
  assert.ok(Math.abs(r.lyre2.autonomieHeures - 6500 / 370) < 1e-9);
  const vide = LDB.calculGaz([], { lyre1: { niveauPct: null }, lyre2: {} });
  assert.strictEqual(vide.consoGrH, 0);
  assert.strictEqual(vide.consoGrJour, 0);
  assert.strictEqual(vide.lyre1.niveauPct, null);
  assert.strictEqual(vide.lyre1.gazRestantGr, null);
  assert.strictEqual(vide.lyre1.autonomieHeures, null);
  assert.strictEqual(r.total.nbRenseignees, 2);
  assert.strictEqual(r.total.gazRestantGr, 19500);
  assert.ok(Math.abs(r.total.autonomieHeures - 19500 / 370) < 1e-9);
  assert.ok(Math.abs(r.total.autonomieJours - 19500 / 1060) < 1e-9);
  const uneSeule = LDB.calculGaz(appareils, { lyre1: { niveauPct: 50 }, lyre2: {} });
  assert.strictEqual(uneSeule.total.nbRenseignees, 1);
  assert.strictEqual(uneSeule.total.gazRestantGr, 6500);
  assert.ok(Math.abs(uneSeule.total.autonomieHeures - 6500 / 370) < 1e-9);
  assert.strictEqual(vide.total.nbRenseignees, 0);
  assert.strictEqual(vide.total.gazRestantGr, null);
  assert.strictEqual(vide.total.autonomieHeures, null);
});

test("lyres : niveauPct persiste (lire/ecrire + nettoyage) et hors plage -> null", function () {
  LDB.Stockage.marquer("2020-01-01T00:00:00.000Z");
  LDB.Gaz.lyres.ecrire({ lyre1: { datePeremption: "2027-05-01", note: " neuve ", niveauPct: "45" }, lyre2: { niveauPct: 150 } });
  assert.ok(LDB.Stockage.dernierSyncLocal() > "2020-01-01T00:00:00.000Z");
  const l = LDB.Gaz.lyres.lire();
  assert.strictEqual(l.lyre1.datePeremption, "2027-05-01");
  assert.strictEqual(l.lyre1.note, " neuve ");
  assert.strictEqual(l.lyre1.niveauPct, 45);
  assert.strictEqual(l.lyre2.niveauPct, null);
});

test("export v7 inclut celluleEquipements/celluleConsoGaz + niveauPct des lyres ; reimport applique ; v6 preserve la cellule locale", function () {
  LDB.Cellule.equipements.remplacerTout([{ id: "q1", type: "frigo", marque: "Dometic" }]);
  LDB.Cellule.consoGaz.remplacerTout([{ id: "g1", nom: "Chauffage", consoGrH: 250, heuresParJour: 4 }]);
  LDB.Gaz.lyres.ecrire({ lyre1: { datePeremption: "2027-05-01", niveauPct: 45 }, lyre2: { niveauPct: 80 } });
  const exporte = JSON.parse(LDB.Stockage.exporterJSON());
  assert.strictEqual(exporte.version, 9);
  assert.strictEqual(exporte.celluleEquipements.length, 1);
  assert.strictEqual(exporte.celluleEquipements[0].marque, "Dometic");
  assert.strictEqual(exporte.celluleConsoGaz[0].consoGrH, 250);
  assert.strictEqual(exporte.gazLyres.lyre1.niveauPct, 45);
  LDB.Cellule.equipements.remplacerTout([]);
  LDB.Cellule.consoGaz.remplacerTout([]);
  LDB.Gaz.lyres.ecrire({ lyre1: { niveauPct: null }, lyre2: { niveauPct: null } });
  LDB.Stockage.importerJSON(JSON.stringify(exporte));
  assert.strictEqual(LDB.Cellule.equipements.lister()[0].marque, "Dometic");
  assert.strictEqual(LDB.Cellule.consoGaz.lister().length, 1);
  assert.strictEqual(LDB.Gaz.lyres.lire().lyre1.niveauPct, 45);
  const v6 = JSON.parse(JSON.stringify(exporte));
  delete v6.celluleEquipements;
  delete v6.celluleConsoGaz;
  delete v6.gazLyres;
  LDB.Cellule.equipements.remplacerTout([{ id: "local", type: "four" }]);
  LDB.Cellule.consoGaz.remplacerTout([{ id: "l1", nom: "Four", consoGrH: 300, heuresParJour: 1 }]);
  LDB.Gaz.lyres.ecrire({ lyre1: { niveauPct: 10 }, lyre2: { niveauPct: null } });
  LDB.Stockage.importerJSON(JSON.stringify(v6));
  assert.strictEqual(LDB.Cellule.equipements.lister().length, 1);
  assert.strictEqual(LDB.Cellule.equipements.lister()[0].id, "local", "import v6 ne doit pas écraser les équipements locaux");
  assert.strictEqual(LDB.Cellule.consoGaz.lister().length, 1, "import v6 ne doit pas écraser la conso gaz locale");
  assert.strictEqual(LDB.Gaz.lyres.lire().lyre1.niveauPct, 10, "import v6 sans gazLyres preserve le niveau local");
});

test("page Données techniques (onglet Cellule) : équipements seuls, calculateur gaz et bouteilles déplacés sur la page Gaz + script en cache SW", function () {
  const html = fs.readFileSync(path.join(ROOT, "donnees-techniques.html"), "utf8");
  for (const id of ["panneau-cellule", "equipements-table", "equipements-body", "equipements-vide", "equip-carte", "equip-form", "eq-type", "eq-marque", "eq-modele", "eq-largeur", "eq-longueur", "eq-hauteur", "eq-litrage", "eq-serie", "eq-garantie", "btn-ajouter-equip", "cellule-statut"]) {
    assert.ok(html.includes('id="' + id + '"'), "donnees-techniques.html manque #" + id);
  }
  for (const id of ["gaz-form", "gz-nom", "bouteilles-form", "bouteille1-niveau", "bouteilles-resultats", "gaz-table"]) {
    assert.ok(!html.includes('id="' + id + '"'), "donnees-techniques.html ne doit plus contenir #" + id + " (déplacé page Gaz)");
  }
  assert.ok(html.includes('src="js/donnees-techniques.js"'), "script de la page non chargé");
  const js = fs.readFileSync(path.join(ROOT, "js/donnees-techniques.js"), "utf8");
  assert.ok(js.includes("LDB.Cellule.equipements"), "logique équipements absente de js/donnees-techniques.js");
  assert.ok(js.includes("LDB.lierOnglets"), "bascule des onglets via LDB.lierOnglets absente");
  assert.ok(!js.includes("LDB.calculGaz"), "le calculateur gaz ne doit plus être géré par cette page");
  const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  assert.ok(sw.includes('"js/donnees-techniques.js"'), "js/donnees-techniques.js absent du cache SW");
});

test("sw.js : network-first, version bumpée, toutes les pages de LDB.PAGES en cache", function () {
  const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  assert.ok(sw.includes('const VERSION = "livredebord-v33"'), "VERSION du cache non bumpée (risque de vieux fichiers servis)");
  assert.ok(sw.includes('fetch(e.request, { cache: "reload" })'), "le SW doit ignorer le cache HTTP (cache: reload) pour toujours servir la version reseau");
  assert.ok(sw.indexOf('fetch(e.request, { cache: "reload" })') > -1 && sw.indexOf('fetch(e.request, { cache: "reload" })') < sw.indexOf("caches.match(e.request)"), "le SW doit tenter le reseau AVANT le cache");
  assert.ok(sw.includes('e.request.method !== "GET"'), "les requetes non-GET (WebDAV NAS) ne doivent pas etre interceptees");
  for (const p of LDB.PAGES) {
    assert.ok(sw.includes('"' + p.href + '"'), "sw.js ne met pas en cache " + p.href);
    assert.ok(fs.existsSync(path.join(ROOT, p.href)), "page de LDB.PAGES absente : " + p.href);
  }
});

test("page Sejours : carte Nouveau sejour masquee en haut, au-dessus de Mes sejours", function () {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  assert.ok(html.includes('id="btn-nouveau"'), "bouton Nouveau sejour absent");
  assert.ok(/id="formulaire-carte"[^>]*hidden/.test(html), "la carte formulaire doit etre masquee au chargement");
  assert.ok(html.indexOf('id="formulaire-carte"') < html.indexOf('id="liste-sejours"'), "la carte formulaire doit se trouver avant Mes sejours dans le DOM");
});

test("page Sejours : les elements NAS sont retires (statut, Synchroniser, NAS...)", function () {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  for (const id of ["nas-statut", "btn-sync", "btn-nas-config", "nas-dialog"]) {
    assert.ok(!html.includes('id="' + id + '"'), "index.html contient encore #" + id);
  }
});

test("page Sejours : boutons Exporter/Importer JSON retires (deplaces sur la page Parametres)", function () {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  assert.ok(!html.includes('id="btn-exporter"'), "index.html ne doit plus contenir #btn-exporter");
  assert.ok(!html.includes('id="input-importer"'), "index.html ne doit plus contenir #input-importer");
  const js = fs.readFileSync(path.join(ROOT, "js/app.js"), "utf8");
  assert.ok(!js.includes("btn-exporter") && !js.includes("input-importer"), "js/app.js ne doit plus gerer l'export/import");
  assert.ok(!js.includes("exporterJSON") && !js.includes("importerJSON"), "js/app.js ne doit plus appeler exporterJSON/importerJSON");
});

test("page Parametres : statut NAS + boutons Synchroniser/NAS + dialogue + export/import JSON de toutes les données presents", function () {
  const html = fs.readFileSync(path.join(ROOT, "parametres.html"), "utf8");
  for (const id of ["nas-statut", "btn-sync", "btn-nas-config", "nas-dialog", "nas-form", "btn-nas-test", "stockage-statut", "btn-exporter", "input-importer"]) {
    assert.ok(html.includes('id="' + id + '"'), "parametres.html manque #" + id);
  }
  assert.ok(/<label class="btn" for="input-importer">/.test(html), "le label Importer JSON doit cibler #input-importer");
  assert.ok(html.includes('accept="application/json,.json"'), "le sélecteur de fichier doit accepter le JSON");
  assert.ok(html.includes('src="js/parametres.js"'), "parametres.html : js/parametres.js non charge");
  const js = fs.readFileSync(path.join(ROOT, "js/parametres.js"), "utf8");
  for (const ref of ["LDB.Stockage.exporterJSON", "LDB.Stockage.importerJSON", "btn-exporter", "input-importer", "FileReader"]) {
    assert.ok(js.includes(ref), "js/parametres.js : référence manquante " + ref);
  }
  const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  assert.ok(sw.includes('"js/parametres.js"'), "js/parametres.js absent du cache SW");
});


test("page TBO : tuile Par annee classee par annee, pas par kilometrage", function () {
  const js = fs.readFileSync(path.join(ROOT, "js/stats.js"), "utf8");
  assert.ok(/stats-annees"\)\.innerHTML = barres\([\s\S]*?return b\.localeCompare\(a\);/.test(js), "Par annee doit etre triee par annee (decroissante), pas par km");
});

test("pages Carnet/Carburant/AdBlue/Pneumatique : bouton d\u2019ajout + tuile de saisie masquee au chargement", function () {
  const attentes = {
    "carnet-entretient.html": ["entretien-carte", "btn-nouvelle", "js/carnet-entretient.js"],
    "carburant.html": ["carbu-carte", "btn-nouveau-plein", "js/carburant.js"],
    "adblue.html": ["adblue-carte", "btn-nouveau-plein", "js/adblue.js"],
    "pneumatique.html": ["achat-carte", "btn-nouvel-achat", "js/pneumatique.js"]
  };
  for (const [page, ids] of Object.entries(attentes)) {
    const html = fs.readFileSync(path.join(ROOT, page), "utf8");
    const carte = ids[0], btn = ids[1], script = ids[2];
    assert.ok(new RegExp('id="' + carte + '"[^>]*hidden').test(html), page + " : la tuile de saisie doit etre masquee au chargement");
    assert.ok(html.includes('id="' + btn + '"'), page + " manque #" + btn);
    const js = fs.readFileSync(path.join(ROOT, script), "utf8");
    assert.ok(js.includes('$("' + btn + '").addEventListener'), script + " : le bouton n\u2019ouvre pas la tuile");
    assert.ok(js.includes('$("' + carte + '").hidden = false') && js.includes('$("' + carte + '").hidden = true'), script + " : la tuile n\u2019est pas ouverte/fermee");
  }
});

test("pages Carburant/AdBlue/Gaz : bouton d’ajout à droite du titre de page (titre-page-bar)", function () {
  const attentes = {
    "carburant.html": 'id="btn-nouveau-plein"',
    "adblue.html": 'id="btn-nouveau-plein"',
    "gaz.html": 'id="btn-ajouter-recharge"'
  };
  for (const [page, btn] of Object.entries(attentes)) {
    const html = fs.readFileSync(path.join(ROOT, page), "utf8");
    const iBar = html.indexOf('class="titre-page-bar"');
    const iTitre = html.indexOf('class="titre-page"');
    const iBtn = html.indexOf(btn);
    const iFinBar = html.indexOf("</div>", iBar);
    assert.ok(iBar > -1 && iTitre > iBar, page + " : .titre-page-bar avec le titre absent");
    assert.ok(iBtn > iTitre && iBtn < iFinBar, page + " : le bouton d’ajout doit être dans la barre du titre, à droite du titre");
  }
});

test("page Donnees techniques : champ prochaine visite technique supprime (gere dans le carnet d\u2019entretient)", function () {
  const html = fs.readFileSync(path.join(ROOT, "donnees-techniques.html"), "utf8");
  assert.ok(!html.includes("prochaineVisiteTechnique"), "donnees-techniques.html contient encore prochaineVisiteTechnique");
  assert.ok(!LDB.Fiche.CHAMPS.includes("prochaineVisiteTechnique"), "prochaineVisiteTechnique encore dans LDB.Fiche.CHAMPS");
});

test("page Autonomie electrique : tuile Resultats en haut de la page", function () {
  const html = fs.readFileSync(path.join(ROOT, "autonomie-electrique.html"), "utf8");
  assert.ok(html.indexOf('id="elec-resultats"') > -1, "tuile Resultats absente");
  assert.ok(html.indexOf('id="elec-resultats"') < html.indexOf('id="batterie-form"'), "Resultats doit etre avant la tuile Batterie");
});



test("pages Carburant/AdBlue : tuile Par annee en barres comme le TBO (classe barres, barre-remplissage, tri par annee)", function () {
  for (const [page, cid, script] of [["carburant.html", "carbu-annees", "js/carburant.js"], ["adblue.html", "adblue-annees", "js/adblue.js"]]) {
    const html = fs.readFileSync(path.join(ROOT, page), "utf8");
    assert.ok(html.includes('id="' + cid + '" class="barres"'), page + " : le conteneur Par annee doit utiliser class=\"barres\"");
    const js = fs.readFileSync(path.join(ROOT, script), "utf8");
    assert.ok(js.includes("barre-ligne") && js.includes("barre-remplissage") && js.includes("barre-piste"), script + " : rendu en barres absent");
    assert.ok(/annees = Object\.keys\(stats\.parAnnee\)\.sort\(function \(a, b\) \{ return b\.localeCompare\(a\);/.test(js), script + " : Par annee doit etre triee par annee decroissante");
  }
});



test("page TBO : stationnement et meteo classes par nombre de sejours (decroissant), pas par km", function () {
  const js = fs.readFileSync(path.join(ROOT, "js/stats.js"), "utf8");
  const tri = 'function (ka, kb, ga, gb) { return gb.count - ga.count; }';
  assert.ok(js.includes('stats-stationnement")\.innerHTML = barres(') && js.includes(tri), "stationnement doit etre trie par count");
  const blocMeteo = js.slice(js.indexOf('stats-meteo")\.innerHTML = barres('), js.indexOf('stats-meteo")\.innerHTML = barres(') + 400);
  assert.ok(blocMeteo.includes(tri), "meteo doit etre trie par count");
});



test("page Pneumatique : 2 onglets Achat / Utilisation (boutons data-onglet + panneaux data-panneau, lierOnglets appele)", function () {
  const html = fs.readFileSync(path.join(ROOT, "pneumatique.html"), "utf8");
  assert.ok(html.includes('data-onglet="achat"') && html.includes('data-onglet="utilisation"'), "boutons d'onglets absents");
  assert.ok(html.includes('id="panneau-achat" data-panneau="achat"') && html.includes('id="panneau-utilisation" data-panneau="utilisation"'), "panneaux absents");
  assert.ok(/id="panneau-achat"[^>]*hidden/.test(html), "le panneau Achat doit etre masque au depart (Utilisation actif par defaut)");
  assert.ok(html.indexOf('data-onglet="utilisation"') < html.indexOf('data-onglet="achat"'), "l'onglet Utilisation doit etre avant Achat");
  assert.ok(html.indexOf('id="panneau-utilisation"') < html.indexOf('id="panneau-achat"'), "le panneau Utilisation doit etre avant le panneau Achat");
  assert.ok(html.indexOf('id="panneau-utilisation"') < html.indexOf('id="pneus-jeux"') && html.indexOf('id="panneau-achat"') < html.indexOf('id="pneus-achats"'), "chaque panneau contient son contenu (jeux / achats)");
  const js = fs.readFileSync(path.join(ROOT, "js/pneumatique.js"), "utf8");
  assert.ok(js.includes("LDB.lierOnglets()"), "js/pneumatique.js n'active pas les onglets");
});



test("page Pneumatique (Utilisation) : bouton Permutation en haut, fenetre perm masquee, boutons Pose/Retrait supprimes", function () {
  const html = fs.readFileSync(path.join(ROOT, "pneumatique.html"), "utf8");
  assert.ok(!html.includes("Ajouter une période de pose"), "l'ancien formulaire pose permanent doit etre supprime");
  assert.ok(html.includes('id="btn-permutation"'), "bouton + Permutation absent en haut de l'onglet Utilisation");
  assert.ok(html.indexOf('id="panneau-utilisation"') < html.indexOf('id="btn-permutation"') && html.indexOf('id="btn-permutation"') < html.indexOf('id="pneus-jeux"'), "le bouton Permutation doit etre en haut du panneau Utilisation");
  assert.ok(/id="perm-carte"[^>]*hidden/.test(html), "la fenetre de permutation doit etre masquee au depart");
  const js = fs.readFileSync(path.join(ROOT, "js/pneumatique.js"), "utf8");
  assert.ok(!js.includes('data-pose="') && !js.includes('data-retrait="'), "les boutons Pose/Retrait par tuile doivent etre supprimes");
  assert.ok(js.includes('("btn-permutation").addEventListener("click", ouvrirPerm)'), "le bouton Permutation doit ouvrir la fenetre");
  assert.ok(js.includes("retraitDate: date, retraitKm: km") && js.includes('poseDate: date, poseKm: km, retraitDate: ""'), "la permutation doit clore le jeu en cours et poser l'autre jeu a la meme date/km");
});



test("page Pneumatique : periode en cours = jours affiches mais PAS le km", function () {
  const js = fs.readFileSync(path.join(ROOT, "js/pneumatique.js"), "utf8");
  assert.ok(js.includes('p.enCours ? "" : " \u00b7 <strong>" + (p.km !== null ? LDB.fmtKm(p.km)'), "le km d'une periode en cours doit etre masque (jours conserves)");
});



test("page TBO : tuile Points de vigilance avant Par annee (entretien en retard + lyres perimees)", function () {
  const html = fs.readFileSync(path.join(ROOT, "stats.html"), "utf8");
  assert.ok(html.includes('id="tbo-vigilance"') && html.includes('id="stats-vigilance"'), "tuile Points de vigilance absente");
  assert.ok(/id="tbo-vigilance"[^>]*hidden/.test(html), "la tuile doit etre masquee au depart");
  assert.ok(html.indexOf('id="stats-resume"') < html.indexOf('id="tbo-vigilance"') && html.indexOf('id="tbo-vigilance"') < html.indexOf('id="stats-annees"'), "Points de vigilance doit etre entre le TBO et Par annee");
  const js = fs.readFileSync(path.join(ROOT, "js/stats.js"), "utf8");
  assert.ok(js.includes("rendreVigilance") && js.includes('e.statut !== "retard"'), "points entretien en retard absents");
  assert.ok(js.includes("LDB.Gaz.lyres.lire()") && js.includes('"perimee"'), "lyres perimees absentes");
});



test("types equipement cellule : Batterie auxiliaire, Pompe a eau, Panneau solaire presents", function () {
  const labels = LDB.TYPES_EQUIP_CELLULE.map(function (t) { return t.label; });
  assert.ok(labels.includes("Batterie auxiliaire"), "Batterie auxiliaire absente");
  assert.ok(labels.includes("Pompe à eau"), "Pompe à eau absente");
  assert.ok(labels.includes("Panneau solaire"), "Panneau solaire absent");
});

test("calculCharge : poids total = qte x poids unit, hors/compris PVOM, poids vehicule et restant bagages", function () {
  const lignes = [
    { equipement: "batterie-aux", quantite: 2, poidsUnitaire: 25, comprisPvom: false },
    { equipement: "frigo", quantite: 1, poidsUnitaire: 40, comprisPvom: true },
    { equipement: "panneau-solaire", quantite: 1, poidsUnitaire: 5.5, comprisPvom: false }
  ];
  const c = LDB.calculCharge(3500, 2750, lignes);
  assert.strictEqual(c.totalHorsPvom, 55.5);
  assert.strictEqual(c.totalComprisPvom, 40);
  assert.strictEqual(c.poidsVehicule, 2750 + 55.5);
  assert.strictEqual(c.restantBagages, 3500 - 2750 - 55.5);
  const vide = LDB.calculCharge("", "", []);
  assert.strictEqual(vide.poidsVehicule, null);
  assert.strictEqual(vide.restantBagages, null);
});

test("export v8 inclut chargeLignes ; reimport les applique ; v7 preserve les lignes locales", function () {
  LDB.Charge.lignes.remplacerTout([{ id: "l1", equipement: "batterie-aux", quantite: 2, comprisPvom: true, poidsUnitaire: 25 }]);
  const exporte = JSON.parse(LDB.Stockage.exporterJSON());
  assert.strictEqual(exporte.version, 9);
  assert.strictEqual(exporte.chargeLignes.length, 1);
  assert.strictEqual(exporte.chargeLignes[0].equipement, "batterie-aux");
  LDB.Charge.lignes.remplacerTout([]);
  LDB.Stockage.importerJSON(JSON.stringify(exporte));
  assert.strictEqual(LDB.Charge.lignes.lister().length, 1);
  assert.strictEqual(LDB.Charge.lignes.lister()[0].comprisPvom, true);
  const v7 = JSON.parse(JSON.stringify(exporte));
  delete v7.chargeLignes;
  LDB.Charge.lignes.remplacerTout([{ id: "l9", equipement: "frigo", quantite: 1, comprisPvom: false, poidsUnitaire: 40 }]);
  LDB.Stockage.importerJSON(JSON.stringify(v7));
  assert.strictEqual(LDB.Charge.lignes.lister()[0].id, "l9", "import v7 ne doit pas ecraser les lignes locales");
});

test("page Donnees techniques : onglet Calcul de charge (bouton, panneau, tuile ligne masquee, champs, resultats)", function () {
  const html = fs.readFileSync(path.join(ROOT, "donnees-techniques.html"), "utf8");
  assert.ok(html.includes('data-onglet="charge"'), "bouton onglet Calcul de charge absent");
  assert.ok(html.includes('id="panneau-charge"') && html.includes('data-panneau="charge"') && /id="panneau-charge"[^>]*hidden/.test(html), "panneau charge absent ou non masque");
  for (const id of ["btn-ajouter-ligne", "charge-table", "charge-body", "charge-vide", "charge-resultats", "charge-ptac", "charge-pvom", "ligne-carte", "ligne-form", "ch-equip", "ch-quantite", "ch-compris", "ch-poids", "ch-total", "btn-ligne-annuler"]) {
    assert.ok(html.includes('id="' + id + '"'), "donnees-techniques.html manque #" + id);
  }
  assert.ok(/id="ligne-carte"[^>]*hidden/.test(html), "la tuile de saisie ligne doit etre masquee au depart");
  const js = fs.readFileSync(path.join(ROOT, "js/donnees-techniques.js"), "utf8");
  for (const ref of ["LDB.Charge.lignes", "LDB.calculCharge", "rendreCharge", "majPoidsTotal", "btn-ajouter-ligne"]) {
    assert.ok(js.includes(ref), "js/donnees-techniques.js : reference manquante " + ref);
  }
});



test("page Sejours : ordre des champs = nom, stationnement+meteo, dateDebut+kmDepart, dateFin+kmRetour", function () {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const ordre = ["nom", "stationnement", "meteo", "dateDebut", "kmDepart", "dateFin", "kmRetour"];
  for (let i = 1; i < ordre.length; i++) {
    assert.ok(html.indexOf('id="' + ordre[i - 1] + '"') < html.indexOf('id="' + ordre[i] + '"'), "champ " + ordre[i] + " mal place");
  }
});

test("pages Carburant/AdBlue : tuile Ajouter un plein juste avant Historique des pleins (apres Par annee)", function () {
  for (const [page, carte, annees, liste] of [["carburant.html", "carbu-carte", "carbu-annees", "carbu-liste"], ["adblue.html", "adblue-carte", "adblue-annees", "adblue-liste"]]) {
    const html = fs.readFileSync(path.join(ROOT, page), "utf8");
    assert.ok(html.indexOf('id="' + annees + '"') < html.indexOf('id="' + carte + '"'), page + " : la tuile doit etre apres Par annee");
    assert.ok(html.indexOf('id="' + carte + '"') < html.indexOf('id="' + liste + '"'), page + " : la tuile doit etre avant l'historique");
  }
});



test("page Sejours : formulaire en 2 colonnes des 640px (sauts de ligne nom / stationnement+meteo / dates+km)", function () {
  const css = fs.readFileSync(path.join(ROOT, "css/style.css"), "utf8");
  assert.ok(/@media \(min-width: 640px\)[\s\S]*?#sejour-form \.grid \{ grid-template-columns: 1fr 1fr; \}/.test(css), "#sejour-form .grid doit rester en 2 colonnes (pas 3 a 900px)");
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  assert.ok(/id="sejour-form"[\s\S]*?<div class="grid">/.test(html), "la grille .grid doit etre DANS le formulaire #sejour-form");
});


test("Depenses : CRUD + nettoyage (date non string -> '', type tronque, cout invalide -> null) + marqueur synchro", function () {
  LDB.Stockage.marquer("2020-01-01T00:00:00.000Z");
  LDB.Depenses.remplacerTout([]);
  LDB.Depenses.enregistrer({ id: "d1", date: "2025-04-12", type: " Vidange ", cout: "120.50" });
  assert.ok(LDB.Stockage.dernierSyncLocal() > "2020-01-01T00:00:00.000Z", "Depenses doit marquer la synchro");
  let d = LDB.Depenses.lister().find(function (x) { return x.id === "d1"; });
  assert.strictEqual(d.date, "2025-04-12");
  assert.strictEqual(d.type, "Vidange");
  assert.strictEqual(d.cout, 120.5);
  LDB.Depenses.enregistrer({ id: "d2", date: 42, type: null, cout: -5 });
  d = LDB.Depenses.lister().find(function (x) { return x.id === "d2"; });
  assert.strictEqual(d.date, "");
  assert.strictEqual(d.type, "");
  assert.strictEqual(d.cout, null);
  LDB.Depenses.supprimer("d1");
  assert.strictEqual(LDB.Depenses.lister().length, 1);
});

test("export v9 inclut depenses + prix des recharges gaz + prixTotal AdBlue ; reimport applique ; v8 preserve les depenses locales", function () {
  LDB.Depenses.remplacerTout([{ id: "d1", date: "2025-04-12", type: "Pneu", cout: 300 }]);
  LDB.Gaz.recharges.remplacerTout([{ id: "g1", numero: "1", bouteille: "1", dateMiseEnService: "2025-02-01", prix: 35 }]);
  LDB.Adblue.remplacerTout([{ id: "a1", date: "2025-01-05", litres: 10, prixTotal: 12, km: 10000 }]);
  const exporte = JSON.parse(LDB.Stockage.exporterJSON());
  assert.strictEqual(exporte.version, 9);
  assert.strictEqual(exporte.depenses.length, 1);
  assert.strictEqual(exporte.depenses[0].cout, 300);
  assert.strictEqual(exporte.gazRecharges[0].prix, 35);
  assert.strictEqual(exporte.adblue[0].prixTotal, 12);
  LDB.Depenses.remplacerTout([]);
  LDB.Gaz.recharges.remplacerTout([]);
  LDB.Adblue.remplacerTout([]);
  LDB.Stockage.importerJSON(JSON.stringify(exporte));
  assert.strictEqual(LDB.Depenses.lister()[0].type, "Pneu");
  assert.strictEqual(LDB.Gaz.recharges.lister()[0].prix, 35);
  assert.strictEqual(LDB.Adblue.lister()[0].prixTotal, 12);
  const v8 = JSON.parse(JSON.stringify(exporte));
  delete v8.depenses;
  LDB.Depenses.remplacerTout([{ id: "loc", date: "2025-05-01", type: "Reparation", cout: 80 }]);
  LDB.Stockage.importerJSON(JSON.stringify(v8));
  assert.strictEqual(LDB.Depenses.lister()[0].id, "loc", "import v8 ne doit pas ecraser les depenses locales");
});

test("coutsUsage : totaux gazoil, AdBlue, depenses entretien, pneus, recharges gaz et total", function () {
  const u = LDB.coutsUsage(
    [{ prixTotal: 60 }, { prixTotal: 70 }, { prixTotal: null }],
    [{ prixTotal: 12 }, { prixTotal: null }],
    [{ cout: 300 }, { cout: null }],
    [{ prix: 520 }, { prix: 480 }, { prix: null }],
    [{ prix: 35 }, { prix: null }]
  );
  assert.strictEqual(u.gazoil, 130);
  assert.strictEqual(u.adblue, 12);
  assert.strictEqual(u.depenses, 300);
  assert.strictEqual(u.pneus, 1000);
  assert.strictEqual(u.gaz, 35);
  assert.strictEqual(u.total, 1477);
  assert.deepStrictEqual(LDB.coutsUsage([], [], [], [], []), { gazoil: 0, adblue: 0, depenses: 0, pneus: 0, gaz: 0, total: 0 });
  assert.deepStrictEqual(LDB.coutsUsage(null, null, null, null, null), { gazoil: 0, adblue: 0, depenses: 0, pneus: 0, gaz: 0, total: 0 });
});

test("coutsUsage : tolérance aux pleins sans prixTotal (fallback prix au litre x litres)", function () {
  const u = LDB.coutsUsage(
    [{ prixTotal: 100 }, { prix: 1.75, litres: 60 }, { prixTotal: null, prix: null, litres: 50 }],
    [{ prix: 2, litres: 10 }],
    [], [], []
  );
  assert.strictEqual(u["gazoil"], 100 + 1.75 * 60, "gazoil doit inclure le fallback prix*litres");
  assert.strictEqual(u["adblue"], 20, "adblue doit inclure le fallback prix*litres");
  assert.strictEqual(u.total, 100 + 105 + 20);
});

test("couts par jour avec frais reels : brut = (achat + gazoil + adblue + depenses + pneus + gaz) / jours, net = frais / jours", function () {
  const u = LDB.coutsUsage([{ prixTotal: 500 }], [{ prixTotal: 20 }], [{ cout: 180 }], [{ prix: 1000 }], [{ prix: 35 }]);
  const c = LDB.calculerCouts(67950, u.total, 26);
  assert.ok(Math.abs(c.brutParJour - (67950 + 1735) / 26) < 1e-9);
  assert.ok(Math.abs(c.netParJour - 1735 / 26) < 1e-9);
});

test("page Carnet d'entretient : onglets Interventions/Depenses, tuile depense (date, type, cout) masquee, tableau + total", function () {
  const html = fs.readFileSync(path.join(ROOT, "carnet-entretient.html"), "utf8");
  assert.ok(html.includes('data-onglet="interventions"') && html.includes('data-onglet="depenses"'), "onglets absents");
  assert.ok(html.includes('id="panneau-interventions" data-panneau="interventions"') && html.includes('id="panneau-depenses" data-panneau="depenses"'), "panneaux absents");
  assert.ok(/id="panneau-depenses"[^>]*hidden/.test(html), "le panneau Depenses doit etre masque au depart");
  for (const id of ["depense-carte", "depense-form", "d-date", "d-type", "d-cout", "depense-statut", "btn-nouvelle-depense", "depenses-table", "depenses-body", "depenses-vide", "depenses-total"]) {
    assert.ok(html.includes('id="' + id + '"'), "carnet-entretient.html manque #" + id);
  }
  assert.ok(/id="depense-carte"[^>]*hidden/.test(html), "la tuile de saisie depense doit etre masquee au depart");
  assert.ok(html.indexOf('id="panneau-interventions"') < html.indexOf('id="entretien-carte"'), "les interventions restent dans le 1er onglet");
  const js = fs.readFileSync(path.join(ROOT, "js/carnet-entretient.js"), "utf8");
  for (const ref of ["LDB.lierOnglets()", "LDB.Depenses.enregistrer", "LDB.Depenses.supprimer", "rendreDepenses", "btn-nouvelle-depense"]) {
    assert.ok(js.includes(ref), "js/carnet-entretient.js : reference manquante " + ref);
  }
});

test("page Gaz : champ prix de la recharge + prix enregistre et affiche", function () {
  const html = fs.readFileSync(path.join(ROOT, "gaz.html"), "utf8");
  assert.ok(html.includes('id="r-prix"'), "gaz.html manque #r-prix");
  const js = fs.readFileSync(path.join(ROOT, "js/gaz.js"), "utf8");
  assert.ok(js.includes("r-prix") && js.includes("prix: prix"), "js/gaz.js ne gere pas le prix de la recharge");
});

test("page AdBlue : champ prix total facultatif enregistre en prixTotal", function () {
  const html = fs.readFileSync(path.join(ROOT, "adblue.html"), "utf8");
  assert.ok(html.includes('id="a-prix"'), "adblue.html manque #a-prix");
  const js = fs.readFileSync(path.join(ROOT, "js/adblue.js"), "utf8");
  assert.ok(js.includes("a-prix") && js.includes("prixTotal: prix"), "js/adblue.js ne gere pas le prix du plein");
});

test("page AdBlue : tuile Résumé comme Carburant (stats-grid + 4 cartes)", function () {
  const html = fs.readFileSync(path.join(ROOT, "adblue.html"), "utf8");
  assert.ok(html.includes('id="adblue-resume" class="stats-grid"'), "adblue.html manque #adblue-resume stats-grid");
  const js = fs.readFileSync(path.join(ROOT, "js/adblue.js"), "utf8");
  for (const ref of ['$("adblue-resume")', "Pleins saisis", "Prix moyen de l'AdBlue", "Consommation moyenne", "Coût total AdBlue", "stats.consoGlobaleL100", "stats.coutTotal", "stats.prixMoyenL"]) {
    assert.ok(js.includes(ref), "js/adblue.js : référence manquante " + ref);
  }
});

test("page TBO : couts brut/net calcules depuis les frais reels (coutsUsage), sans formulaire de prix d'achat (deplace dans Donnees techniques)", function () {
  const html = fs.readFileSync(path.join(ROOT, "stats.html"), "utf8");
  assert.ok(!html.includes('id="achat-form"') && !html.includes('id="achat-prix"'), "stats.html ne doit plus contenir le formulaire de prix d'achat");
  const js = fs.readFileSync(path.join(ROOT, "js/stats.js"), "utf8");
  for (const ref of ["LDB.coutsUsage", "LDB.statsCarburant", "coutTotal", "LDB.Carburant.lister()", "LDB.Adblue.lister()", "LDB.Depenses.lister()", "LDB.Pneus.achats.lister()", "LDB.Gaz.recharges.lister()", "calculerCouts", "Coût brut", "Coût net", "usage.pneus"]) {
    assert.ok(js.includes(ref), "js/stats.js : reference manquante " + ref);
  }
  assert.ok(!js.includes("achat-form"), "js/stats.js ne doit plus gerer le formulaire de prix d'achat");
});

test("page Donnees techniques (onglet Porteur) : prix d'achat du vehicule apres la section Maintenance, enregistre dans LDB.Couts.achat", function () {
  const html = fs.readFileSync(path.join(ROOT, "donnees-techniques.html"), "utf8");
  assert.ok(html.includes('id="prixAchat"'), "donnees-techniques.html manque #prixAchat");
  const iPorteur = html.indexOf('id="panneau-porteur"');
  const iMaintenance = html.indexOf("<h3>Maintenance</h3>");
  const iGarantie = html.indexOf('id="garantieBatterieMoteur"');
  const iPrix = html.indexOf('id="prixAchat"');
  const iForm = html.indexOf("</form>");
  assert.ok(iPorteur > -1 && iPorteur < iMaintenance && iMaintenance < iGarantie && iGarantie < iPrix && iPrix < iForm, "le prix d'achat doit etre dans le formulaire Porteur, apres Maintenance");
  const js = fs.readFileSync(path.join(ROOT, "js/donnees-techniques.js"), "utf8");
  for (const ref of ["prixAchat", "LDB.Couts.lire()", "LDB.Couts.ecrire"]) {
    assert.ok(js.includes(ref), "js/donnees-techniques.js : reference manquante " + ref);
  }
});

(async function () {
  let echoues = 0;
  for (const t of tests) {
    try {
      await t.fn();
      console.log("ok - " + t.nom);
    } catch (e) {
      echoues += 1;
      console.error("FAIL - " + t.nom);
      console.error(e && e.stack ? e.stack : e);
    }
  }
  if (echoues > 0) {
    console.error(echoues + " test(s) en echec");
    process.exit(1);
  }
  console.log("Tous les tests passent (" + tests.length + " tests).");
})();
