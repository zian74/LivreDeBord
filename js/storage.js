window.LDB = window.LDB || {};

LDB.config = { backend: "local" };

LDB.num = function (v) {
  return v !== null && v !== undefined && v !== "" && !isNaN(Number(v)) ? Number(v) : null;
};

LDB.numPositif = function (v) {
  const n = LDB.num(v);
  return n !== null && n >= 0 ? n : null;
};

function moduleListe(cle, nettoyer) {
  function lireTout() {
    try {
      const d = JSON.parse(localStorage.getItem(cle));
      return Array.isArray(d) ? d : [];
    } catch (e) {
      return [];
    }
  }
  function ecrireTout(liste) {
    localStorage.setItem(cle, JSON.stringify(liste));
    LDB.Stockage.marquer();
  }
  return {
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
}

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
      numero: s.numero !== null && s.numero !== undefined && s.numero !== "" && !isNaN(Number(s.numero)) && Number(s.numero) > 0 ? Math.floor(Number(s.numero)) : null,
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
          version: 9,
          exporteLe: new Date().toISOString(),
          sejours: lireTout(),
          fiche: LDB.Fiche ? LDB.Fiche.lire() : {},
          couts: LDB.Couts ? LDB.Couts.lire() : { achat: null, fraisUsage: null },
          entretien: LDB.Entretien ? LDB.Entretien.lister() : [],
          depenses: LDB.Depenses ? LDB.Depenses.lister() : [],
          carburant: LDB.Carburant ? LDB.Carburant.lister() : [],
          adblue: LDB.Adblue ? LDB.Adblue.lister() : [],
          pneusAchats: LDB.Pneus ? LDB.Pneus.achats.lister() : [],
          pneusPeriodes: LDB.Pneus ? LDB.Pneus.periodes.lister() : [],
          gazLyres: LDB.Gaz ? LDB.Gaz.lyres.lire() : { lyre1: {}, lyre2: {} },
          gazRecharges: LDB.Gaz ? LDB.Gaz.recharges.lister() : [],
          elecConfig: LDB.Elec ? LDB.Elec.config.lire() : { capaciteAh: null },
          elecEquipements: LDB.Elec ? LDB.Elec.equipements.lister() : [],
          celluleEquipements: LDB.Cellule ? LDB.Cellule.equipements.lister() : [],
          celluleConsoGaz: LDB.Cellule ? LDB.Cellule.consoGaz.lister() : [],
          chargeLignes: LDB.Charge ? LDB.Charge.lignes.lister() : []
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
        if (Array.isArray(data.depenses)) LDB.Depenses.remplacerTout(data.depenses);
        if (Array.isArray(data.carburant)) LDB.Carburant.remplacerTout(data.carburant);
        if (Array.isArray(data.adblue)) LDB.Adblue.remplacerTout(data.adblue);
        if (Array.isArray(data.pneusAchats)) LDB.Pneus.achats.remplacerTout(data.pneusAchats);
        if (Array.isArray(data.pneusPeriodes)) LDB.Pneus.periodes.remplacerTout(data.pneusPeriodes);
        if (data.gazLyres && typeof data.gazLyres === "object") LDB.Gaz.lyres.ecrire(data.gazLyres);
        if (Array.isArray(data.gazRecharges)) LDB.Gaz.recharges.remplacerTout(data.gazRecharges);
        if (data.elecConfig && typeof data.elecConfig === "object") LDB.Elec.config.ecrire(data.elecConfig);
        if (Array.isArray(data.elecEquipements)) LDB.Elec.equipements.remplacerTout(data.elecEquipements);
        if (Array.isArray(data.celluleEquipements)) LDB.Cellule.equipements.remplacerTout(data.celluleEquipements);
        if (Array.isArray(data.celluleConsoGaz)) LDB.Cellule.consoGaz.remplacerTout(data.celluleConsoGaz);
        if (Array.isArray(data.chargeLignes)) LDB.Charge.lignes.remplacerTout(data.chargeLignes);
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
    "premiereMiseEnCirculation",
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

LDB.Depenses = moduleListe("livredebord.depenses.v1", function (e) {
  return {
    id: String((e && e.id) || LDB.nouvelId()),
    date: e && typeof e.date === "string" ? e.date : "",
    type: e && e.type !== null && e.type !== undefined ? String(e.type).trim() : "",
    cout: LDB.numPositif(e && e.cout)
  };
});

LDB.Carburant = moduleListe("livredebord.carburant.v1", function (e) {
  return {
    id: String((e && e.id) || LDB.nouvelId()),
    date: e && typeof e.date === "string" ? e.date : "",
    litres: LDB.numPositif(e && e.litres),
    prixTotal: LDB.numPositif(e && e.prixTotal),
    km: LDB.numPositif(e && e.km)
  };
});

LDB.Adblue = moduleListe("livredebord.adblue.v1", function (e) {
  return {
    id: String((e && e.id) || LDB.nouvelId()),
    date: e && typeof e.date === "string" ? e.date : "",
    litres: LDB.numPositif(e && e.litres),
    prixTotal: LDB.numPositif(e && e.prixTotal),
    km: LDB.numPositif(e && e.km)
  };
});

LDB.Pneus = {
  achats: moduleListe("livredebord.pneus.achats.v1", function (e) {
    return {
      id: String((e && e.id) || LDB.nouvelId()),
      date: e && typeof e.date === "string" ? e.date : "",
      marque: e && e.marque != null ? String(e.marque) : "",
      modele: e && e.modele != null ? String(e.modele) : "",
      dimension: e && e.dimension != null ? String(e.dimension) : "",
      charge: e && e.charge != null ? String(e.charge) : "",
      vitesse: e && e.vitesse != null ? String(e.vitesse) : "",
      prix: LDB.numPositif(e && e.prix)
    };
  }),
  periodes: moduleListe("livredebord.pneus.periodes.v1", function (e) {
    return {
      id: String((e && e.id) || LDB.nouvelId()),
      jeu: LDB.JEUX_PNEUS.some(function (j) { return j.id === (e && e.jeu); }) ? e.jeu : "",
      poseDate: e && typeof e.poseDate === "string" ? e.poseDate : "",
      poseKm: LDB.numPositif(e && e.poseKm),
      retraitDate: e && typeof e.retraitDate === "string" ? e.retraitDate : "",
      retraitKm: LDB.numPositif(e && e.retraitKm)
    };
  })
};

function nettoyerLyre(l) {
  const n = LDB.num(l && l.niveauPct);
  return {
    datePeremption: l && typeof l.datePeremption === "string" ? l.datePeremption : "",
    note: l && l.note !== null && l.note !== undefined ? String(l.note) : "",
    niveauPct: n !== null && n >= 0 && n <= 100 ? n : null
  };
}

LDB.Gaz = {
  lyres: {
    CLE: "livredebord.gaz.lyres.v1",
    lire: function () {
      try {
        const d = JSON.parse(localStorage.getItem(this.CLE)) || {};
        return { lyre1: nettoyerLyre(d.lyre1), lyre2: nettoyerLyre(d.lyre2) };
      } catch (e) {
        return { lyre1: nettoyerLyre({}), lyre2: nettoyerLyre({}) };
      }
    },
    ecrire: function (obj) {
      localStorage.setItem(this.CLE, JSON.stringify({
        lyre1: nettoyerLyre(obj && obj.lyre1),
        lyre2: nettoyerLyre(obj && obj.lyre2)
      }));
      LDB.Stockage.marquer();
    }
  },
  recharges: moduleListe("livredebord.gaz.recharges.v1", function (e) {
    return {
      id: String((e && e.id) || LDB.nouvelId()),
      numero: e && e.numero !== null && e.numero !== undefined ? String(e.numero).trim() : "",
      bouteille: e && String(e.bouteille) === "2" ? "2" : "1",
      dateMiseEnService: e && typeof e.dateMiseEnService === "string" ? e.dateMiseEnService : "",
      prix: LDB.numPositif(e && e.prix)
    };
  })
};

LDB.Charge = {
  lignes: moduleListe("livredebord.charge.lignes.v1", function (e) {
    return {
      id: String((e && e.id) || LDB.nouvelId()),
      equipement: LDB.TYPES_EQUIP_CELLULE.some(function (t) { return t.id === (e && e.equipement); }) ? e.equipement : "",
      quantite: LDB.numPositif(e && e.quantite),
      comprisPvom: !!(e && e.comprisPvom),
      poidsUnitaire: LDB.num(e && e.poidsUnitaire)
    };
  })
};

LDB.Elec = {
  config: {
    CLE: "livredebord.elec.config.v1",
    lire: function () {
      try {
        const d = JSON.parse(localStorage.getItem(this.CLE)) || {};
        return { capaciteAh: LDB.numPositif(d.capaciteAh) };
      } catch (e) {
        return { capaciteAh: null };
      }
    },
    ecrire: function (c) {
      localStorage.setItem(this.CLE, JSON.stringify({ capaciteAh: LDB.numPositif(c && c.capaciteAh) }));
      LDB.Stockage.marquer();
    }
  },
  equipements: moduleListe("livredebord.elec.equipements.v1", function (e) {
    return {
      id: String((e && e.id) || LDB.nouvelId()),
      nom: e && e.nom !== null && e.nom !== undefined ? String(e.nom).trim() : "",
      actif: !!(e && e.actif),
      quantite: LDB.numPositif(e && e.quantite),
      puissanceW: LDB.numPositif(e && e.puissanceW),
      tempsH: LDB.numPositif(e && e.tempsH)
    };
  })
};

LDB.Cellule = {
  equipements: moduleListe("livredebord.cellule.equipements.v1", function (e) {
    return {
      id: String((e && e.id) || LDB.nouvelId()),
      type: LDB.TYPES_EQUIP_CELLULE.some(function (t) { return t.id === (e && e.type); }) ? e.type : "",
      marque: e && e.marque !== null && e.marque !== undefined ? String(e.marque).trim() : "",
      modele: e && e.modele !== null && e.modele !== undefined ? String(e.modele).trim() : "",
      largeur: LDB.numPositif(e && e.largeur),
      longueur: LDB.numPositif(e && e.longueur),
      hauteur: LDB.numPositif(e && e.hauteur),
      litrage: LDB.numPositif(e && e.litrage),
      numeroSerie: e && e.numeroSerie !== null && e.numeroSerie !== undefined ? String(e.numeroSerie).trim() : "",
      garantie: e && typeof e.garantie === "string" ? e.garantie : ""
    };
  }),
  consoGaz: moduleListe("livredebord.cellule.consoGaz.v1", function (e) {
    return {
      id: String((e && e.id) || LDB.nouvelId()),
      nom: e && e.nom !== null && e.nom !== undefined ? String(e.nom).trim() : "",
      actif: !(e && e.actif === false),
      consoGrH: LDB.numPositif(e && e.consoGrH),
      heuresParJour: LDB.numPositif(e && e.heuresParJour)
    };
  })
};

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
      if (Array.isArray(donnees.depenses)) LDB.Depenses.remplacerTout(donnees.depenses);
      if (Array.isArray(donnees.carburant)) LDB.Carburant.remplacerTout(donnees.carburant);
      if (Array.isArray(donnees.adblue)) LDB.Adblue.remplacerTout(donnees.adblue);
      if (Array.isArray(donnees.pneusAchats)) LDB.Pneus.achats.remplacerTout(donnees.pneusAchats);
      if (Array.isArray(donnees.pneusPeriodes)) LDB.Pneus.periodes.remplacerTout(donnees.pneusPeriodes);
      if (donnees.gazLyres && typeof donnees.gazLyres === "object") LDB.Gaz.lyres.ecrire(donnees.gazLyres);
      if (Array.isArray(donnees.gazRecharges)) LDB.Gaz.recharges.remplacerTout(donnees.gazRecharges);
      if (donnees.elecConfig && typeof donnees.elecConfig === "object") LDB.Elec.config.ecrire(donnees.elecConfig);
      if (Array.isArray(donnees.elecEquipements)) LDB.Elec.equipements.remplacerTout(donnees.elecEquipements);
      if (Array.isArray(donnees.celluleEquipements)) LDB.Cellule.equipements.remplacerTout(donnees.celluleEquipements);
      if (Array.isArray(donnees.celluleConsoGaz)) LDB.Cellule.consoGaz.remplacerTout(donnees.celluleConsoGaz);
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

LDB.kmActuelGlobal = function () {
  const kms = [];
  LDB.Stockage.lister().forEach(function (s) {
    if (s.kmRetour !== null && s.kmRetour !== undefined && !isNaN(Number(s.kmRetour))) kms.push(Number(s.kmRetour));
    if (s.kmDepart !== null && s.kmDepart !== undefined && !isNaN(Number(s.kmDepart))) kms.push(Number(s.kmDepart));
  });
  LDB.Carburant.lister().forEach(function (e) { if (e.km !== null) kms.push(Number(e.km)); });
  LDB.Adblue.lister().forEach(function (e) { if (e.km !== null) kms.push(Number(e.km)); });
  LDB.Pneus.periodes.lister().forEach(function (p) {
    if (p.poseKm !== null) kms.push(Number(p.poseKm));
    if (p.retraitKm !== null) kms.push(Number(p.retraitKm));
  });
  return kms.length ? Math.max.apply(null, kms) : null;
};
