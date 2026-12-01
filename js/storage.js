window.LDB = window.LDB || {};

LDB.config = { backend: "local" };

LDB.Stockage = (function () {
  const CLE = "livredebord.sejours.v1";
  const CLE_SYNC = "livredebord.sync.local.v1";

  function lireTout() {
    try {
      const brut = localStorage.getItem(CLE);
      const data = brut ? JSON.parse(brut) : [];
      return Array.isArray(data) ? data : [];
    } catch (e) {
      return [];
    }
  }

  function ecrireTout(liste) {
    localStorage.setItem(CLE, JSON.stringify(liste));
  }

  function marquer(iso) {
    try {
      localStorage.setItem(CLE_SYNC, iso || new Date().toISOString());
    } catch (e) {}
  }

  function normaliser(s) {
    return {
      id: String(s.id),
      nom: String(s.nom || ""),
      dateDebut: s.dateDebut || "",
      dateFin: s.dateFin || "",
      kmDepart: s.kmDepart !== null && s.kmDepart !== undefined && s.kmDepart !== "" ? Number(s.kmDepart) : null,
      kmRetour: s.kmRetour !== null && s.kmRetour !== undefined && s.kmRetour !== "" ? Number(s.kmRetour) : null,
      stationnement: LDB.STATIONNEMENTS.includes(s.stationnement) ? s.stationnement : "",
      meteo: LDB.METEOS.includes(s.meteo) ? s.meteo : ""
    };
  }

  return {
    lister: function () { return lireTout(); },
    trouver: function (id) {
      return lireTout().find(function (s) { return s.id === id; }) || null;
    },
    enregistrer: function (s) {
      const tout = lireTout();
      const i = tout.findIndex(function (x) { return x.id === s.id; });
      if (i >= 0) tout[i] = s; else tout.push(s);
      ecrireTout(tout);
      marquer();
      return s;
    },
    supprimer: function (id) {
      ecrireTout(lireTout().filter(function (s) { return s.id !== id; }));
      marquer();
    },
    remplacerTout: function (liste) {
      ecrireTout(liste.map(normaliser));
      marquer();
    },
    exporterJSON: function () {
      return JSON.stringify(
        {
          application: "LivreDeBord",
          version: 3,
          exporteLe: new Date().toISOString(),
          sejours: lireTout(),
          fiche: LDB.Fiche ? LDB.Fiche.lire() : {},
          couts: LDB.Couts ? LDB.Couts.lire() : { achat: null, fraisUsage: null },
          entretien: LDB.Entretien ? LDB.Entretien.lister() : []
        },
        null,
        2
      );
    },
    importerJSON: function (texte) {
      const data = JSON.parse(texte);
      const sejours = Array.isArray(data) ? data : data.sejours;
      if (!Array.isArray(sejours)) throw new Error("Format invalide : la clé « sejours » est manquante.");
      const nettoyes = sejours
        .filter(function (s) { return s && s.id && s.nom; })
        .map(normaliser);
      ecrireTout(nettoyes);
      if (!Array.isArray(data)) {
        if (data.fiche && typeof data.fiche === "object") LDB.Fiche.ecrire(data.fiche);
        if (data.couts && typeof data.couts === "object") LDB.Couts.ecrire(data.couts);
        if (Array.isArray(data.entretien)) LDB.Entretien.remplacerTout(data.entretien);
      }
      marquer();
      return nettoyes.length;
    },
    normaliser: normaliser,
    marquer: marquer,
    dernierSyncLocal: function () {
      return localStorage.getItem(CLE_SYNC) || "1970-01-01T00:00:00.000Z";
    }
  };
})();

LDB.Fiche = (function () {
  const CLE = "livredebord.fiche.v1";
  const CHAMPS = [
    "generation", "immatriculation", "numeroChassis", "puissance", "cylindree", "boite",
    "premiereMiseEnCirculation", "prochaineVisiteTechnique",
    "longueur", "largeur", "hauteur",
    "ptac", "pvom", "chargeUtile", "ptra",
    "huileMoteur", "batterieMoteur", "garantieBatterieMoteur"
  ];

  function nettoyer(d) {
    const f = {};
    CHAMPS.forEach(function (k) {
      f[k] = d && d[k] !== null && d[k] !== undefined ? String(d[k]) : "";
    });
    return f;
  }

  return {
    CHAMPS: CHAMPS,
    lire: function () {
      try {
        return nettoyer(JSON.parse(localStorage.getItem(CLE)) || {});
      } catch (e) {
        return nettoyer({});
      }
    },
    ecrire: function (f) {
      const propre = nettoyer(f);
      localStorage.setItem(CLE, JSON.stringify(propre));
      LDB.Stockage.marquer();
      return propre;
    }
  };
})();

LDB.Couts = (function () {
  const CLE = "livredebord.couts.v1";

  function lire() {
    try {
      const c = JSON.parse(localStorage.getItem(CLE)) || {};
      return {
        achat: c.achat !== null && c.achat !== undefined && c.achat !== "" && !isNaN(Number(c.achat)) ? Number(c.achat) : null,
        fraisUsage: c.fraisUsage !== null && c.fraisUsage !== undefined && c.fraisUsage !== "" && !isNaN(Number(c.fraisUsage)) ? Number(c.fraisUsage) : null
      };
    } catch (e) {
      return { achat: null, fraisUsage: null };
    }
  }

  function ecrire(c) {
    localStorage.setItem(CLE, JSON.stringify({
      achat: c && c.achat !== null && c.achat !== undefined && c.achat !== "" && !isNaN(Number(c.achat)) ? Number(c.achat) : null,
      fraisUsage: c && c.fraisUsage !== null && c.fraisUsage !== undefined && c.fraisUsage !== "" && !isNaN(Number(c.fraisUsage)) ? Number(c.fraisUsage) : null
    }));
    LDB.Stockage.marquer();
  }

  return { lire: lire, ecrire: ecrire };
})();

LDB.Entretien = (function () {
  const CLE = "livredebord.entretien.v1";

  function nettoyer(e) {
    return {
      id: String((e && e.id) || LDB.nouvelId()),
      type: LDB.TYPES_ENTRETIEN.some(function (t) { return t.id === (e && e.type); }) ? e.type : "",
      date: e && typeof e.date === "string" ? e.date : "",
      km: e && e.km !== null && e.km !== undefined && e.km !== "" && !isNaN(Number(e.km)) ? Number(e.km) : null,
      note: e && e.note !== null && e.note !== undefined ? String(e.note) : ""
    };
  }

  function lireTout() {
    try {
      const d = JSON.parse(localStorage.getItem(CLE));
      return Array.isArray(d) ? d : [];
    } catch (e) {
      return [];
    }
  }

  function ecrireTout(liste) {
    localStorage.setItem(CLE, JSON.stringify(liste));
    LDB.Stockage.marquer();
  }

  return {
    TYPES: LDB.TYPES_ENTRETIEN.map(function (t) { return t.id; }),
    lister: function () { return lireTout(); },
    enregistrer: function (e) {
      const n = nettoyer(e);
      const tout = lireTout();
      const i = tout.findIndex(function (x) { return x.id === n.id; });
      if (i >= 0) tout[i] = n; else tout.push(n);
      ecrireTout(tout);
      return n;
    },
    supprimer: function (id) {
      ecrireTout(lireTout().filter(function (x) { return x.id !== id; }));
    },
    remplacerTout: function (liste) {
      ecrireTout((liste || []).map(nettoyer));
    }
  };
})();

LDB.NAS = (function () {
  const CLE_CFG = "livredebord.nas.config.v1";

  function config() {
    try {
      return JSON.parse(localStorage.getItem(CLE_CFG)) || {};
    } catch (e) {
      return {};
    }
  }

  function configurer(cfg) {
    const propre = {
      url: String((cfg && cfg.url) || "").trim().replace(/\/+$/, ""),
      utilisateur: String((cfg && cfg.utilisateur) || ""),
      motDePasse: String((cfg && cfg.motDePasse) || ""),
      active: !(cfg && cfg.active === false)
    };
    localStorage.setItem(CLE_CFG, JSON.stringify(propre));
    LDB.config.backend = propre.url && propre.active ? "nas" : "local";
    return propre;
  }

  function effacerConfig() {
    localStorage.removeItem(CLE_CFG);
    LDB.config.backend = "local";
  }

  function actif() {
    const c = config();
    return !!(c.url && c.active);
  }

  function versBase64(texte) {
    const octets = new TextEncoder().encode(texte);
    let binaire = "";
    octets.forEach(function (o) { binaire += String.fromCharCode(o); });
    return btoa(binaire);
  }

  function entetes() {
    const c = config();
    const h = { "Content-Type": "application/json; charset=utf-8" };
    if (c.utilisateur) h["Authorization"] = "Basic " + versBase64(c.utilisateur + ":" + c.motDePasse);
    return h;
  }

  async function lireDistante() {
    const c = config();
    let rep;
    try {
      rep = await fetch(c.url, { method: "GET", headers: entetes(), cache: "no-store" });
    } catch (e) {
      return { ok: false, erreur: (e && e.message) || String(e) };
    }
    if (rep.status === 404) return { ok: true, statut: 404, donnees: null };
    if (!rep.ok) return { ok: false, statut: rep.status, erreur: "HTTP " + rep.status };
    try {
      const texte = await rep.text();
      return { ok: true, statut: rep.status, donnees: JSON.parse(texte) };
    } catch (e) {
      return { ok: false, statut: rep.status, erreur: "Réponse illisible : " + ((e && e.message) || e) };
    }
  }

  function sejoursDistants(donnees) {
    const sejours = Array.isArray(donnees) ? donnees : donnees.sejours;
    if (!Array.isArray(sejours)) throw new Error("Format invalide côté NAS (clé « sejours » manquante).");
    return sejours.filter(function (s) { return s && s.id && s.nom; }).map(LDB.Stockage.normaliser);
  }

  function appliquerExtras(donnees) {
    if (donnees && typeof donnees === "object" && !Array.isArray(donnees)) {
      if (donnees.fiche && typeof donnees.fiche === "object") LDB.Fiche.ecrire(donnees.fiche);
      if (donnees.couts && typeof donnees.couts === "object") LDB.Couts.ecrire(donnees.couts);
      if (Array.isArray(donnees.entretien)) LDB.Entretien.remplacerTout(donnees.entretien);
    }
  }

  async function tirer() {
    const r = await lireDistante();
    if (!r.ok) return r;
    if (!r.donnees) return { ok: true, statut: r.statut, action: "absent", nb: 0 };
    const sejours = sejoursDistants(r.donnees);
    const distant = String(r.donnees.exporteLe || "");
    const local = LDB.Stockage.dernierSyncLocal();
    if (distant > local) {
      LDB.Stockage.remplacerTout(sejours);
      appliquerExtras(r.donnees);
      LDB.Stockage.marquer(distant || new Date().toISOString());
      return { ok: true, statut: r.statut, action: "telecharge", nb: sejours.length, exporteLe: distant };
    }
    return { ok: true, statut: r.statut, action: "local_plus_recent", nb: LDB.Stockage.lister().length, exporteLe: distant };
  }

  async function pousser() {
    const c = config();
    const payload = JSON.parse(LDB.Stockage.exporterJSON());
    let rep;
    try {
      rep = await fetch(c.url, { method: "PUT", headers: entetes(), body: JSON.stringify(payload) });
    } catch (e) {
      return { ok: false, erreur: (e && e.message) || String(e) };
    }
    if (!rep.ok) return { ok: false, statut: rep.status, erreur: "HTTP " + rep.status };
    LDB.Stockage.marquer(payload.exporteLe);
    return { ok: true, statut: rep.status, action: "envoye", nb: payload.sejours.length, exporteLe: payload.exporteLe };
  }

  async function synchroniser() {
    const r = await lireDistante();
    if (!r.ok) return r;
    if (!r.donnees) return pousser();
    const distant = String(r.donnees.exporteLe || "");
    const local = LDB.Stockage.dernierSyncLocal();
    if (distant > local) return tirer();
    return pousser();
  }

  async function tester() {
    const r = await lireDistante();
    if (!r.ok) return { ok: false, statut: r.statut, erreur: r.erreur };
    return {
      ok: true,
      statut: r.statut,
      nb: r.donnees ? sejoursDistants(r.donnees).length : 0,
      exporteLe: r.donnees && r.donnees.exporteLe ? r.donnees.exporteLe : null
    };
  }

  return {
    config: config,
    configurer: configurer,
    effacerConfig: effacerConfig,
    actif: actif,
    tirer: tirer,
    pousser: pousser,
    synchroniser: synchroniser,
    tester: tester
  };
})();
