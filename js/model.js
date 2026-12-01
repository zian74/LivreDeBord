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
