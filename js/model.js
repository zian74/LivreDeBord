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
    numero: null,
    nom: "",
    dateDebut: "",
    dateFin: "",
    kmDepart: null,
    kmRetour: null,
    stationnement: "",
    meteo: ""
  };
};

LDB.prochainNumeroSejour = function (sejours) {
  let max = 0;
  (sejours || []).forEach(function (s) {
    const n = parseInt(s && s.numero, 10);
    if (!isNaN(n) && n > max) max = n;
  });
  return max + 1;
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

LDB.TYPES_ENTRETIEN = [
  { id: "vidange", label: "Vidange huile moteur", regle: "Tous les 2 ans ou 48 000 km" },
  { id: "ct", label: "Contrôle technique", regle: "4 ans après la 1ère mise en circulation, puis tous les 2 ans" },
  { id: "courroie", label: "Courroie de distribution", regle: "5 ans après la 1ère mise en circulation ou 144 000 km" },
  { id: "etancheite", label: "Contrôle d'étanchéité", regle: "Tous les ans" }
];

LDB.kmActuel = function (sejours) {
  let max = null;
  (sejours || []).forEach(function (s) {
    [s.kmRetour, s.kmDepart].forEach(function (k) {
      if (k !== null && k !== undefined && k !== "" && !isNaN(Number(k))) {
        const n = Number(k);
        if (max === null || n > max) max = n;
      }
    });
  });
  return max;
};

function ajouterAnnees(iso, annees) {
  if (!iso) return null;
  const d = new Date(iso + "T00:00:00");
  if (isNaN(d.getTime())) return null;
  d.setFullYear(d.getFullYear() + annees);
  return d.toISOString().slice(0, 10);
}

function diffJours(isoA, isoB) {
  return Math.round((new Date(isoB + "T00:00:00") - new Date(isoA + "T00:00:00")) / 86400000);
}

LDB.prochaineEcheance = function (type, entrees, fiche, kmActuel, aujourdhui) {
  const auj = aujourdhui || new Date().toISOString().slice(0, 10);
  const liste = (entrees || []).filter(function (e) { return e.type === type; })
    .sort(function (a, b) { return String(b.date || "").localeCompare(String(a.date || "")); });
  const dernier = liste[0] || null;
  const premiere = (fiche && fiche.premiereMiseEnCirculation) || null;
  let prochaineDate = null;
  let prochaineKm = null;
  if (type === "vidange") {
    prochaineDate = ajouterAnnees((dernier && dernier.date) || premiere, 2);
    if (dernier && dernier.km !== null && dernier.km !== undefined && !isNaN(Number(dernier.km))) {
      prochaineKm = Number(dernier.km) + 48000;
    }
  } else if (type === "ct") {
    prochaineDate = ajouterAnnees((dernier && dernier.date) || premiere, dernier ? 2 : 4);
  } else if (type === "courroie") {
    prochaineDate = ajouterAnnees((dernier && dernier.date) || premiere, 5);
    const baseKm = dernier && !isNaN(Number(dernier.km)) ? Number(dernier.km) : 0;
    prochaineKm = baseKm + 144000;
  } else if (type === "etancheite") {
    prochaineDate = ajouterAnnees((dernier && dernier.date) || premiere, 1);
  }
  let statut = null;
  if (prochaineDate || prochaineKm !== null) {
    const joursRestants = prochaineDate ? diffJours(auj, prochaineDate) : null;
    const kmRestants = prochaineKm !== null && kmActuel !== null && kmActuel !== undefined && !isNaN(Number(kmActuel))
      ? prochaineKm - Number(kmActuel)
      : null;
    const enRetard = (joursRestants !== null && joursRestants <= 0) || (kmRestants !== null && kmRestants <= 0);
    const bientot = !enRetard && ((joursRestants !== null && joursRestants <= 30) || (kmRestants !== null && kmRestants <= 2000));
    if (enRetard) statut = "retard";
    else if (bientot) statut = "bientot";
    else statut = "ok";
  }
  return { type: type, dernier: dernier, prochaineDate: prochaineDate, prochaineKm: prochaineKm, statut: statut };
};

function trierParKm(entries) {
  return (entries || []).slice().sort(function (a, b) {
    return (Number(a.km) || 0) - (Number(b.km) || 0) || String(a.date || "").localeCompare(String(b.date || ""));
  });
}

function anneeDe(date) {
  return String(date || "").slice(0, 4) || "Inconnue";
}

LDB.statsCarburant = function (entries) {
  const trie = trierParKm((entries || []).filter(function (e) { return Number(e.litres) > 0 && e.km !== null && e.km !== undefined; }));
  let coutTotal = 0;
  let litresTotal = 0;
  const parAnnee = {};
  let kmSegments = 0;
  let litresSegments = 0;
  const parEntree = {};
  for (let i = 0; i < trie.length; i++) {
    const e = trie[i];
    const litres = Number(e.litres);
    const prix = Number(e.prixTotal) || 0;
    coutTotal += prix;
    litresTotal += litres;
    const a = anneeDe(e.date);
    if (!parAnnee[a]) parAnnee[a] = { litres: 0, km: 0, cout: 0, litresSeg: 0 };
    parAnnee[a].litres += litres;
    parAnnee[a].cout += prix;
    if (i > 0) {
      const prev = trie[i - 1];
      const dKm = Number(e.km) - Number(prev.km);
      if (dKm > 0) {
        parAnnee[a].km += dKm;
        parAnnee[a].litresSeg += litres;
        kmSegments += dKm;
        litresSegments += litres;
        parEntree[e.id] = (litres / dKm) * 100;
      } else {
        parEntree[e.id] = null;
      }
    } else {
      parEntree[e.id] = null;
    }
  }
  Object.keys(parAnnee).forEach(function (a) {
    const p = parAnnee[a];
    p.consoL100 = p.km > 0 ? (p.litresSeg / p.km) * 100 : null;
    delete p.litresSeg;
  });
  return {
    nb: trie.length,
    coutTotal: coutTotal,
    litresTotal: litresTotal,
    prixMoyenL: litresTotal > 0 ? coutTotal / litresTotal : null,
    consoGlobaleL100: kmSegments > 0 ? (litresSegments / kmSegments) * 100 : null,
    parAnnee: parAnnee,
    consoParEntree: parEntree
  };
};

LDB.statsAdblue = function (entries, kmActuel) {
  const trie = trierParKm((entries || []).filter(function (e) { return Number(e.litres) > 0 && e.km !== null && e.km !== undefined; }));
  const dernier = trie.length ? trie[trie.length - 1] : null;
  const kmDepuisDernier = dernier && kmActuel !== null && kmActuel !== undefined && !isNaN(Number(kmActuel))
    ? Number(kmActuel) - Number(dernier.km)
    : null;
  const parAnnee = {};
  const kmParEntree = {};
  let coutTotal = 0;
  let litresTotal = 0;
  let kmSegments = 0;
  let litresSegments = 0;
  for (let i = 0; i < trie.length; i++) {
    const e = trie[i];
    const litres = Number(e.litres);
    const prix = Number(e.prixTotal) || 0;
    coutTotal += prix;
    litresTotal += litres;
    const a = anneeDe(e.date);
    if (!parAnnee[a]) parAnnee[a] = { litres: 0, km: 0, litresSeg: 0 };
    parAnnee[a].litres += litres;
    const kmFin = i + 1 < trie.length ? Number(trie[i + 1].km) : (kmActuel !== null && kmActuel !== undefined && !isNaN(Number(kmActuel)) ? Number(kmActuel) : null);
    const dKm = kmFin !== null ? kmFin - Number(e.km) : null;
    kmParEntree[e.id] = dKm !== null && dKm >= 0 ? dKm : null;
    if (i > 0) {
      const prev = trie[i - 1];
      const seg = Number(e.km) - Number(prev.km);
      if (seg > 0) {
        parAnnee[a].km += seg;
        parAnnee[a].litresSeg += litres;
        kmSegments += seg;
        litresSegments += litres;
      }
    }
  }
  Object.keys(parAnnee).forEach(function (a) {
    const p = parAnnee[a];
    p.consoL100 = p.km > 0 ? (p.litresSeg / p.km) * 100 : null;
    delete p.litresSeg;
  });
  return {
    nb: trie.length,
    dernier: dernier,
    kmDepuisDernier: kmDepuisDernier,
    parAnnee: parAnnee,
    kmParEntree: kmParEntree,
    coutTotal: coutTotal,
    litresTotal: litresTotal,
    prixMoyenL: litresTotal > 0 ? coutTotal / litresTotal : null,
    consoGlobaleL100: kmSegments > 0 ? (litresSegments / kmSegments) * 100 : null
  };
};

LDB.JEUX_PNEUS = [
  { id: "ete", label: "Jeu été" },
  { id: "hiver", label: "Jeu hiver" }
];

LDB.statsPneus = function (achats, periodes, kmActuel, aujourdhui) {
  const auj = aujourdhui || new Date().toISOString().slice(0, 10);
  const parJeu = {};
  LDB.JEUX_PNEUS.forEach(function (j) {
    parJeu[j.id] = { label: j.label, periodes: [], kmTotal: 0, joursTotal: 0 };
  });
  (periodes || []).forEach(function (p) {
    if (!parJeu[p.jeu]) return;
    const finKm = p.retraitKm !== null && p.retraitKm !== undefined ? Number(p.retraitKm) : (kmActuel !== null && kmActuel !== undefined ? Number(kmActuel) : null);
    const km = finKm !== null && p.poseKm !== null && p.poseKm !== undefined ? finKm - Number(p.poseKm) : null;
    const finDate = p.retraitDate || auj;
    const jours = p.poseDate ? diffJours(p.poseDate, finDate) : null;
    const enCours = !p.retraitDate;
    const ligne = { id: p.id, poseDate: p.poseDate, poseKm: p.poseKm, retraitDate: p.retraitDate || null, retraitKm: p.retraitKm !== null && p.retraitKm !== undefined ? Number(p.retraitKm) : null, km: km, jours: jours, enCours: enCours };
    parJeu[p.jeu].periodes.push(ligne);
    if (km !== null && km >= 0) parJeu[p.jeu].kmTotal += km;
    if (jours !== null && jours >= 0) parJeu[p.jeu].joursTotal += jours;
  });
  Object.keys(parJeu).forEach(function (j) {
    parJeu[j].periodes.sort(function (a, b) { return String(b.poseDate || "").localeCompare(String(a.poseDate || "")); });
  });
  const achatsTotal = (achats || []).reduce(function (acc, a) { return acc + (Number(a.prix) || 0); }, 0);
  return { parJeu: parJeu, achatsNb: (achats || []).length, achatsCoutTotal: achatsTotal };
};

LDB.prochainNumeroRecharge = function (recharges) {
  let max = 0;
  (recharges || []).forEach(function (r) {
    const n = parseInt(r && r.numero, 10);
    if (!isNaN(n) && n > max) max = n;
  });
  return String(max + 1);
};

// Numérotation des recharges selon la date de mise en service :
// la plus ancienne = n° 1, la plus récente = n° N. À réappliquer après chaque ajout/suppression.
LDB.renumeroterRecharges = function (recharges) {
  const tries = (recharges || []).slice().sort(function (a, b) {
    const da = String((a && a.dateMiseEnService) || "");
    const db = String((b && b.dateMiseEnService) || "");
    if (da !== db) return da < db ? -1 : 1;
    return String((a && a.id) || "").localeCompare(String((b && b.id) || ""));
  });
  return tries.map(function (r, i) {
    const copie = {};
    for (const k in r) copie[k] = r[k];
    copie.numero = i + 1;
    return copie;
  });
};

LDB.statsRecharges = function (recharges) {
  const liste = recharges || [];
  const avecPrix = liste.filter(function (r) { return r && r.prix !== null && r.prix !== undefined && !isNaN(Number(r.prix)); });
  const coutTotal = avecPrix.reduce(function (acc, r) { return acc + Number(r.prix); }, 0);
  return {
    nb: liste.length,
    nbAvecPrix: avecPrix.length,
    coutTotal: coutTotal,
    prixMoyen: avecPrix.length > 0 ? coutTotal / avecPrix.length : null
  };
};

LDB.JOURS_ALERTE_PEREMPTION = 60;

LDB.statutPeremption = function (datePeremption, aujourdhui) {
  const auj = aujourdhui || new Date().toISOString().slice(0, 10);
  if (!datePeremption) return { statut: null, joursRestants: null };
  const d = diffJours(auj, datePeremption);
  const statut = d < 0 ? "perimee" : d <= LDB.JOURS_ALERTE_PEREMPTION ? "bientot" : "ok";
  return { statut: statut, joursRestants: d };
};

LDB.TYPES_EQUIP_CELLULE = [
  { id: "frigo", label: "Frigo" },
  { id: "chauffage", label: "Chauffage" },
  { id: "plaques", label: "Plaques de cuisson" },
  { id: "four", label: "Four" },
  { id: "chauffe-eau", label: "Chauffe-eau" },
  { id: "clim", label: "Climatisation" },
  { id: "batterie-aux", label: "Batterie auxiliaire" },
  { id: "pompe-eau", label: "Pompe à eau" },
  { id: "panneau-solaire", label: "Panneau solaire" },
  { id: "autre", label: "Autre" }
];

LDB.calculCharge = function (ptac, pvom, lignes) {
  let horsPvom = 0;
  let comprisPvom = 0;
  (lignes || []).forEach(function (l) {
    const total = (Number(l.quantite) || 0) * (Number(l.poidsUnitaire) || 0);
    if (l.comprisPvom) comprisPvom += total; else horsPvom += total;
  });
  const p = LDB.num(ptac);
  const v = LDB.num(pvom);
  const poidsVehicule = v !== null ? v + horsPvom : null;
  const restant = p !== null && v !== null ? p - poidsVehicule : null;
  return {
    totalHorsPvom: horsPvom,
    totalComprisPvom: comprisPvom,
    poidsVehicule: poidsVehicule,
    restantBagages: restant
  };
};

LDB.CAPACITE_BOUTEILLE_G = 13000;

LDB.gazRestantGr = function (niveauPct, capaciteGr) {
  if (niveauPct === null || niveauPct === undefined || niveauPct === "") return null;
  const cap = capaciteGr === undefined || capaciteGr === null ? LDB.CAPACITE_BOUTEILLE_G : Number(capaciteGr);
  const p = Number(niveauPct);
  if (isNaN(p) || p < 0 || p > 100 || isNaN(cap) || cap <= 0) return null;
  return (p / 100) * cap;
};

LDB.calculGaz = function (appareils, lyres) {
  let consoGrH = 0;
  let consoGrJour = 0;
  const parAppareil = {};
  const actifs = (appareils || []).filter(function (a) { return a && a.actif !== false; });
  actifs.forEach(function (a) {
    const g = Number(a.consoGrH);
    const h = Number(a.heuresParJour);
    const gh = !isNaN(g) && g > 0 ? g : 0;
    const hj = !isNaN(h) && h >= 0 ? h : 0;
    if (a.id) parAppareil[a.id] = gh * hj;
    consoGrH += gh;
    consoGrJour += gh * hj;
  });
  function infosLyre(lyre) {
    const pct = lyre && lyre.niveauPct !== null && lyre.niveauPct !== undefined && !isNaN(Number(lyre.niveauPct)) ? Number(lyre.niveauPct) : null;
    const restant = LDB.gazRestantGr(pct);
    return {
      niveauPct: pct,
      gazRestantGr: restant,
      autonomieHeures: restant !== null && consoGrH > 0 ? restant / consoGrH : null,
      autonomieJours: restant !== null && consoGrJour > 0 ? restant / consoGrJour : null
    };
  }
  const l1 = infosLyre(lyres && lyres.lyre1);
  const l2 = infosLyre(lyres && lyres.lyre2);
  const renseignees = [l1, l2].filter(function (l) { return l.gazRestantGr !== null; });
  const totalGr = renseignees.length ? renseignees.reduce(function (acc, l) { return acc + l.gazRestantGr; }, 0) : null;
  return {
    consoGrH: consoGrH,
    consoGrJour: consoGrJour,
    nbActifs: actifs.length,
    parAppareil: parAppareil,
    lyre1: l1,
    lyre2: l2,
    total: {
      nbRenseignees: renseignees.length,
      gazRestantGr: totalGr,
      autonomieHeures: totalGr !== null && consoGrH > 0 ? totalGr / consoGrH : null,
      autonomieJours: totalGr !== null && consoGrJour > 0 ? totalGr / consoGrJour : null
    }
  };
};

LDB.TENSION_BATTERIE = 12;

LDB.consoUnitaireA = function (puissanceW) {
  const p = Number(puissanceW);
  return isNaN(p) || p <= 0 ? null : p / LDB.TENSION_BATTERIE;
};

LDB.consoJourAh = function (e) {
  const a = LDB.consoUnitaireA(e && e.puissanceW);
  if (a === null) return null;
  const q = Number(e.quantite) || 0;
  const t = Number(e.tempsH) || 0;
  return a * t * q;
};

LDB.calculElec = function (capaciteAh, equipements) {
  const actifs = (equipements || []).filter(function (e) { return e.actif; });
  let totalAh = 0;
  const parEquipement = {};
  actifs.forEach(function (e) {
    const c = LDB.consoJourAh(e);
    if (c !== null && c > 0) {
      totalAh += c;
      parEquipement[e.id] = c;
    }
  });
  const cap = Number(capaciteAh);
  const autonomieJours = cap > 0 && totalAh > 0 ? cap / totalAh : null;
  return {
    totalAhJour: totalAh,
    nbActifs: actifs.length,
    autonomieJours: autonomieJours,
    autonomieHeures: autonomieJours !== null ? autonomieJours * 24 : null,
    parEquipement: parEquipement
  };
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

LDB.coutsUsage = function (carburant, adblue, depenses, pneusAchats, rechargesGaz) {
  function somme(liste, champ) {
    return (liste || []).reduce(function (acc, e) { return acc + (Number(e && e[champ]) || 0); }, 0);
  }
  // Tolérance : un plein sans prixTotal mais avec un prix au litre (prix) et des litres compte prix * litres.
  function sommePlein(liste) {
    return (liste || []).reduce(function (acc, e) {
      if (!e) return acc;
      const pt = Number(e.prixTotal);
      if (!isNaN(pt) && pt > 0) return acc + pt;
      const pl = Number(e.prix) || 0;
      const li = Number(e.litres) || 0;
      return acc + (pl > 0 && li > 0 ? pl * li : 0);
    }, 0);
  }
  const gazoil = sommePlein(carburant);
  const adblueCout = sommePlein(adblue);
  const depensesCout = somme(depenses, "cout");
  const pneus = somme(pneusAchats, "prix");
  const gaz = somme(rechargesGaz, "prix");
  return { gazoil: gazoil, adblue: adblueCout, depenses: depensesCout, pneus: pneus, gaz: gaz, total: gazoil + adblueCout + depensesCout + pneus + gaz };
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
