window.LDB = window.LDB || {};

LDB.config = { backend: "local" };

LDB.Stockage = (function () {
  const CLE = "livredebord.sejours.v1";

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
      return s;
    },
    supprimer: function (id) {
      ecrireTout(lireTout().filter(function (s) { return s.id !== id; }));
    },
    remplacerTout: function (liste) { ecrireTout(liste.map(normaliser)); },
    exporterJSON: function () {
      return JSON.stringify(
        { application: "LivreDeBord", version: 1, exporteLe: new Date().toISOString(), sejours: lireTout() },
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
      return nettoyes.length;
    }
  };
})();
