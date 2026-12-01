(function () {
  const $ = function (id) { return document.getElementById(id); };

  function sommer(sejours, cle) {
    return sejours.reduce(function (acc, s) { return acc + (cle(s) || 0); }, 0);
  }

  function regrouper(sejours, cle) {
    const groupes = {};
    sejours.forEach(function (s) {
      const k = cle(s);
      if (!groupes[k]) groupes[k] = { count: 0, km: 0, nuits: 0 };
      groupes[k].count += 1;
      const c = LDB.calculs(s);
      groupes[k].km += c.kmParcourus || 0;
      groupes[k].nuits += c.nuits || 0;
    });
    return groupes;
  }

  function carte(label, valeur, sous) {
    return (
      '<div class="stat">' +
        '<span class="stat-valeur">' + LDB.echapper(valeur) + "</span>" +
        '<span class="stat-label">' + LDB.echapper(label) + "</span>" +
        (sous ? '<span class="stat-sous">' + LDB.echapper(sous) + "</span>" : "") +
      "</div>"
    );
  }

  function barres(groupes, titreValeur) {
    const cles = Object.keys(groupes).sort(function (a, b) {
      return groupes[b].km - groupes[a].km;
    });
    if (!cles.length) return '<p class="vide">Aucune donnée.</p>';
    const max = Math.max.apply(null, cles.map(function (k) { return groupes[k].km; }).concat([1]));
    return cles.map(function (k) {
      const g = groupes[k];
      const pct = Math.round((g.km / max) * 100);
      return (
        '<div class="barre-ligne">' +
          '<span class="barre-titre">' + LDB.echapper(k) + "</span>" +
          '<span class="barre-piste"><span class="barre-remplissage" style="width:' + pct + '%"></span></span>' +
          '<span class="barre-valeur">' + LDB.echapper(titreValeur(g)) + "</span>" +
        "</div>"
      );
    }).join("");
  }

  function rendre() {
    const sejours = LDB.Stockage.lister();
    const avecCalculs = sejours.map(function (s) {
      return { s: s, c: LDB.calculs(s) };
    });

    $("stats-vide").hidden = sejours.length > 0;
    if (!sejours.length) {
      $("stats-resume").innerHTML = "";
      $("stats-stationnement").innerHTML = "";
      $("stats-meteo").innerHTML = "";
      $("stats-annees").innerHTML = "";
      return;
    }

    const kmTotal = sommer(avecCalculs, function (x) { return x.c.kmParcourus || 0; });
    const nuitsTotal = sommer(avecCalculs, function (x) { return x.c.nuits || 0; });
    const dureeTotale = sommer(avecCalculs, function (x) { return x.c.dureeJours || 0; });
    const nb = sejours.length;

    $("stats-resume").innerHTML =
      carte("Séjours", String(nb)) +
      carte("Kilomètres parcourus", LDB.fmtKm(kmTotal), nb ? "moy. " + LDB.fmtKm(Math.round(kmTotal / nb)) + " / séjour" : "") +
      carte("Nuits passées", LDB.fmtNuits(nuitsTotal), "moy. " + (nb ? (nuitsTotal / nb).toFixed(1) : "0") + " / séjour") +
      carte("Durée totale", LDB.fmtDuree(dureeTotale), "moy. " + (nb ? (dureeTotale / nb).toFixed(1) : "0") + " jours / séjour");

    $("stats-stationnement").innerHTML = barres(
      regrouper(sejours, function (s) { return s.stationnement || "Non renseigné"; }),
      function (g) { return g.count + " séjour(s) · " + LDB.fmtKm(g.km); }
    );

    $("stats-meteo").innerHTML = barres(
      regrouper(sejours, function (s) { return s.meteo || "Non renseignée"; }),
      function (g) { return g.count + " séjour(s) · " + LDB.fmtKm(g.km); }
    );

    $("stats-annees").innerHTML = barres(
      regrouper(sejours, function (s) { return String(s.dateDebut || "").slice(0, 4) || "Inconnue"; }),
      function (g) { return g.count + " séjour(s) · " + LDB.fmtKm(g.km) + " · " + LDB.fmtNuits(g.nuits); }
    );
  }

  document.addEventListener("DOMContentLoaded", rendre);
})();
