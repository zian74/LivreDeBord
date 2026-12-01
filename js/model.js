window.LDB = window.LDB || {};

LDB.STATIONNEMENTS = ["Free", "France Passion", "Camping", "Mixte", "Autre"];
LDB.METEOS = ["Canicule", "Chaud", "Confort", "Frais", "Froid", "Glacial"];

LDB.nouvelId = function () {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  return "id-" + Date.now() + "-" + Math.random().toString(16).slice(2);
};

LDB.nouveauSejour = function () {
  return {
    id: LDB.nouvelId(),
    nom: "",
    dateDebut: "",
    dateFin: "",
    kmDepart: null,
    kmRetour: null,
    stationnement: "",
    meteo: ""
  };
};

LDB.valider = function (s) {
  const erreurs = [];
  if (!s.nom || !s.nom.trim()) erreurs.push("Le nom du séjour est obligatoire.");
  if (!s.dateDebut) erreurs.push("La date de début est obligatoire.");
  if (!s.dateFin) erreurs.push("La date de fin est obligatoire.");
  else if (s.dateDebut && s.dateFin < s.dateDebut) {
    erreurs.push("La date de fin doit être postérieure ou égale à la date de début.");
  }
  if (s.kmDepart === null || s.kmDepart === "" || isNaN(Number(s.kmDepart)) || Number(s.kmDepart) < 0) {
    erreurs.push("Le kilométrage au départ doit être un nombre positif.");
  }
  if (s.kmRetour === null || s.kmRetour === "" || isNaN(Number(s.kmRetour)) || Number(s.kmRetour) < 0) {
    erreurs.push("Le kilométrage au retour doit être un nombre positif.");
  } else if (s.kmDepart !== null && s.kmDepart !== "" && !isNaN(Number(s.kmDepart)) && Number(s.kmRetour) < Number(s.kmDepart)) {
    erreurs.push("Le kilométrage au retour doit être supérieur ou égal à celui du départ.");
  }
  if (!LDB.STATIONNEMENTS.includes(s.stationnement)) erreurs.push("Choisissez un type de stationnement.");
  if (!LDB.METEOS.includes(s.meteo)) erreurs.push("Choisissez une météo.");
  return erreurs;
};

LDB.aggreger = function (sejours) {
  const avecC = sejours.map(function (s) { return LDB.calculs(s); });
  const kmTotal = avecC.reduce(function (acc, c) { return acc + (c.kmParcourus || 0); }, 0);
  const nuitsTotal = avecC.reduce(function (acc, c) { return acc + (c.nuits || 0); }, 0);
  const dureeTotale = avecC.reduce(function (acc, c) { return acc + (c.dureeJours || 0); }, 0);
  const durees = avecC.map(function (c) { return c.dureeJours; }).filter(function (d) { return d !== null; });
  const dureeMin = durees.length ? Math.min.apply(null, durees) : null;
  const dureeMax = durees.length ? Math.max.apply(null, durees) : null;

  const debuts = sejours.map(function (s) { return s.dateDebut; }).filter(Boolean).sort();
  const fins = sejours.map(function (s) { return s.dateFin; }).filter(Boolean).sort();
  let periode = null;
  if (debuts.length && fins.length) {
    const d0 = new Date(debuts[0] + "T00:00:00");
    const d1 = new Date(fins[fins.length - 1] + "T00:00:00");
    const mois = Math.max(1, (d1.getFullYear() - d0.getFullYear()) * 12 + (d1.getMonth() - d0.getMonth()) + 1);
    periode = { debut: debuts[0], fin: fins[fins.length - 1], mois: mois, annees: mois / 12 };
  }

  const nb = sejours.length;
  return {
    nb: nb,
    kmTotal: kmTotal,
    nuitsTotal: nuitsTotal,
    dureeTotale: dureeTotale,
    dureeMin: dureeMin,
    dureeMax: dureeMax,
    kmParSejour: nb ? kmTotal / nb : null,
    kmParMois: periode ? kmTotal / periode.mois : null,
    kmParAn: periode ? (kmTotal * 12) / periode.mois : null,
    joursParMois: periode ? dureeTotale / periode.mois : null,
    joursParAn: periode ? (dureeTotale * 12) / periode.mois : null,
    periode: periode
  };
};

LDB.calculerCouts = function (achat, fraisUsage, joursUtilisation) {
  if (!joursUtilisation || joursUtilisation <= 0) return { brutParJour: null, netParJour: null };
  const a = achat === null || achat === undefined || isNaN(Number(achat)) ? 0 : Number(achat);
  const f = fraisUsage === null || fraisUsage === undefined || isNaN(Number(fraisUsage)) ? 0 : Number(fraisUsage);
  return { brutParJour: (a + f) / joursUtilisation, netParJour: f / joursUtilisation };
};

LDB.calculs = function (s) {
  const debut = s.dateDebut ? new Date(s.dateDebut + "T00:00:00") : null;
  const fin = s.dateFin ? new Date(s.dateFin + "T00:00:00") : null;
  let nuits = null;
  let dureeJours = null;
  if (debut && fin && fin >= debut) {
    nuits = Math.round((fin - debut) / 86400000);
    dureeJours = nuits + 1;
  }
  const kmParcourus =
    s.kmDepart !== null && s.kmDepart !== "" && s.kmRetour !== null && s.kmRetour !== "" &&
    !isNaN(Number(s.kmDepart)) && !isNaN(Number(s.kmRetour))
      ? Number(s.kmRetour) - Number(s.kmDepart)
      : null;
  return { nuits: nuits, dureeJours: dureeJours, kmParcourus: kmParcourus };
};
