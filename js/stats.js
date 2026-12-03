(function () {
  const $ = function (id) { return document.getElementById(id); };

  function regrouper(sejours, cle) {
    const groupes = {};
    sejours.forEach(function (s) {
      const k = cle(s);
      if (!groupes[k]) groupes[k] = { count: 0, km: 0, nuits: 0, jours: 0 };
      groupes[k].count += 1;
      const c = LDB.calculs(s);
      groupes[k].km += c.kmParcourus || 0;
      groupes[k].nuits += c.nuits || 0;
      groupes[k].jours += c.dureeJours || 0;
    });
    return groupes;
  }

  function carte(label, valeur, sous, large) {
    return (
      '<div class="stat' + (large ? " large" : "") + '">' +
        '<span class="stat-valeur">' + LDB.echapper(valeur) + "</span>" +
        '<span class="stat-label">' + LDB.echapper(label) + "</span>" +
        (sous ? '<span class="stat-sous">' + LDB.echapper(sous) + "</span>" : "") +
      "</div>"
    );
  }

  function barres(groupes, titreValeur, tri) {
    const cles = Object.keys(groupes).sort(function (a, b) {
      return (tri || function (ka, kb, ga, gb) { return gb.km - ga.km; })(a, b, groupes[a], groupes[b]);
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

  function rendreVigilance() {
    const points = [];
    const entrees = LDB.Entretien.lister();
    const fiche = LDB.Fiche.lire();
    const kmActuel = LDB.kmActuel(LDB.Stockage.lister());
    LDB.TYPES_ENTRETIEN.forEach(function (t) {
      const e = LDB.prochaineEcheance(t.id, entrees, fiche, kmActuel);
      if (e.statut !== "retard") return;
      const echeance = [];
      if (e.prochaineDate) echeance.push("le " + LDB.fmtDate(e.prochaineDate));
      if (e.prochaineKm !== null) echeance.push("à " + LDB.fmtKm(e.prochaineKm));
      points.push(t.label + " — en retard (échéance : " + (echeance.length ? echeance.join(" ou ") : "—") + ")");
    });
    const lyres = LDB.Gaz.lyres.lire();
    [["Lyre 1", lyres.lyre1], ["Lyre 2", lyres.lyre2]].forEach(function (paire) {
      if (LDB.statutPeremption(paire[1].datePeremption).statut === "perimee") {
        points.push(paire[0] + " — périmée le " + LDB.fmtDate(paire[1].datePeremption));
      }
    });
    $("tbo-vigilance").hidden = points.length === 0;
    $("stats-vigilance").innerHTML = points.map(function (p) {
      return '<li class="hist-ligne"><span>' + LDB.echapper(p) + "</span></li>";
    }).join("");
  }

  function rendre() {
    const sejours = LDB.Stockage.lister();
    rendreVigilance();

    $("stats-vide").hidden = sejours.length > 0;
    if (!sejours.length) {
      $("stats-resume").innerHTML = "";
      $("stats-annees").innerHTML = "";
      $("stats-stationnement").innerHTML = "";
      $("stats-meteo").innerHTML = "";
      return;
    }

    const a = LDB.aggreger(sejours);
    const couts = LDB.Couts.lire();
    const usage = LDB.coutsUsage(LDB.Carburant.lister(), LDB.Adblue.lister(), LDB.Depenses.lister(), LDB.Gaz.recharges.lister());
    const cj = LDB.calculerCouts(couts.achat, usage.total, a.dureeTotale);

    const kmSous = (a.kmParSejour !== null ? LDB.fmtKm(Math.round(a.kmParSejour)) + "/séjour" : "—") +
      " · " + (a.kmParMois !== null ? LDB.fmtKm(Math.round(a.kmParMois)) + "/mois" : "—") +
      " · " + (a.kmParAn !== null ? LDB.fmtKm(Math.round(a.kmParAn)) + "/an" : "—");

    $("stats-resume").innerHTML =
      carte("Séjours", String(a.nb), a.dureeMin !== null ? "durée min " + a.dureeMin + " j · max " + a.dureeMax + " j" : "") +
      carte("Kilométrage", LDB.fmtKm(a.kmTotal), kmSous) +
      carte("Durée totale", LDB.fmtDuree(a.dureeTotale), a.nb ? "moy. " + (a.dureeTotale / a.nb).toFixed(1) + " jours / séjour" : "") +
      carte("Nuits passées", LDB.fmtNuits(a.nuitsTotal), a.nb ? "moy. " + (a.nuitsTotal / a.nb).toFixed(1) + " / séjour" : "") +
      carte("Utilisation", a.joursParMois !== null ? a.joursParMois.toFixed(1) + " j/mois · " + a.joursParAn.toFixed(1) + " j/an" : "—",
        a.periode ? "période couverte : " + a.periode.mois + " mois (" + LDB.fmtDate(a.periode.debut) + " → " + LDB.fmtDate(a.periode.fin) + ")" : "", true) +
      carte("Coût brut / jour d'utilisation", LDB.fmtEuros(cj.brutParJour),
        "achat " + LDB.fmtEuros(couts.achat) + " + frais d'usage " + LDB.fmtEuros(usage.total) + " sur " + LDB.fmtDuree(a.dureeTotale)) +
      carte("Coût net / jour d'utilisation", LDB.fmtEuros(cj.netParJour),
        "gazoil " + LDB.fmtEuros(usage.gasoil) + " · AdBlue " + LDB.fmtEuros(usage.adblue) + " · entretien " + LDB.fmtEuros(usage.depenses) + " · gaz " + LDB.fmtEuros(usage.gaz));

    $("stats-annees").innerHTML = barres(
      regrouper(sejours, function (s) { return String(s.dateDebut || "").slice(0, 4) || "Inconnue"; }),
      function (g) { return g.count + " séjour(s) · " + LDB.fmtKm(g.km) + " · " + LDB.fmtNuits(g.nuits) + " · " + LDB.fmtDuree(g.jours); },
      function (a, b) { return b.localeCompare(a); }
    );

    $("stats-stationnement").innerHTML = barres(
      regrouper(sejours, function (s) { return s.stationnement || "Non renseigné"; }),
      function (g) { return g.count + " séjour(s) · " + LDB.fmtKm(g.km); },
      function (ka, kb, ga, gb) { return gb.count - ga.count; }
    );

    $("stats-meteo").innerHTML = barres(
      regrouper(sejours, function (s) { return s.meteo || "Non renseignée"; }),
      function (g) { return g.count + " séjour(s) · " + LDB.fmtKm(g.km); },
      function (ka, kb, ga, gb) { return gb.count - ga.count; }
    );
  }

  function statutAchat(msg, ok) {
    const el = $("achat-statut");
    if (!el) return;
    el.textContent = msg;
    el.className = "nas-statut" + (ok ? " ok" : " ko");
  }

  function initialiser() {
    const couts = LDB.Couts.lire();
    $("achat-prix").value = couts.achat === null ? "" : couts.achat;
    $("achat-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      const prix = $("achat-prix").value === "" ? null : LDB.numPositif($("achat-prix").value);
      if ($("achat-prix").value !== "" && prix === null) { statutAchat("Prix d'achat invalide.", false); return; }
      LDB.Couts.ecrire({ achat: prix, fraisUsage: LDB.Couts.lire().fraisUsage });
      rendre();
      statutAchat("Prix d'achat enregistré", true);
      if (LDB.NAS.actif()) LDB.NAS.pousser();
    });
    rendre();
    if (LDB.NAS.actif()) {
      LDB.NAS.synchroniser().then(function (r) {
        if (r && r.ok && r.action === "telecharge") {
          const c = LDB.Couts.lire();
          $("achat-prix").value = c.achat === null ? "" : c.achat;
          rendre();
        }
      });
    }
  }

  document.addEventListener("DOMContentLoaded", initialiser);
})();
