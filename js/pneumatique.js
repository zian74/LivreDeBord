(function () {
  const $ = function (id) { return document.getElementById(id); };

  function statut(msg, ok) {
    const el = $("pneus-statut");
    if (!el) return;
    el.textContent = msg;
    el.className = "nas-statut" + (ok ? " ok" : " ko");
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

  function rendreAchats(stats) {
    $("pneus-resume").innerHTML =
      carte("Achats enregistrés", String(stats.achatsNb)) +
      carte("Coût total des pneus", LDB.fmtEuros(stats.achatsCoutTotal));
    const achats = LDB.Pneus.achats.lister().slice().sort(function (a, b) {
      return String(b.date || "").localeCompare(String(a.date || ""));
    });
    $("pneus-achats-vide").hidden = achats.length > 0;
    const liste = $("pneus-achats");
    liste.innerHTML = "";
    achats.forEach(function (a) {
      const el = document.createElement("article");
      el.className = "sejour";
      el.innerHTML =
        '<div class="sejour-titre"><h3>' + LDB.echapper(a.marque + " " + a.modele) + "</h3>" +
        '<span class="badge">' + LDB.fmtDate(a.date) + "</span></div>" +
        '<dl class="sejour-chiffres">' +
          "<div><dt>Dimension</dt><dd>" + LDB.echapper(a.dimension || "—") + "</dd></div>" +
          "<div><dt>Charge</dt><dd>" + LDB.echapper(a.charge || "—") + "</dd></div>" +
          "<div><dt>Vitesse</dt><dd>" + LDB.echapper(a.vitesse || "—") + "</dd></div>" +
          "<div><dt>Prix</dt><dd>" + LDB.fmtEuros(a.prix) + "</dd></div>" +
        "</dl>" +
        '<div class="actions"><button type="button" class="btn petit danger icone" data-achat="' + LDB.echapper(a.id) + '" title="Supprimer" aria-label="Supprimer">' + LDB.ICONE_POUBELLE + "</button></div>";
      liste.appendChild(el);
    });
  }

  function rendreJeux(stats) {
    const zone = $("pneus-jeux");
    zone.innerHTML = "";
    Object.keys(stats.parJeu).forEach(function (jeuId) {
      const j = stats.parJeu[jeuId];
      const el = document.createElement("section");
      el.className = "card";
      const lignes = j.periodes.length
        ? j.periodes.map(function (p) {
            return (
              '<li class="hist-ligne"><span>' +
                "posé le " + LDB.fmtDate(p.poseDate) + " à " + LDB.fmtKm(p.poseKm) +
                " → " + (p.enCours ? '<span class="badge en-cours">en cours</span>' : "retiré le " + LDB.fmtDate(p.retraitDate) + " à " + LDB.fmtKm(p.retraitKm)) +
                " · <strong>" + LDB.fmtDuree(p.jours) + "</strong>" + (p.enCours ? "" : " · <strong>" + (p.km !== null ? LDB.fmtKm(p.km) : "—") + "</strong>") +
              "</span>" +
              '<button type="button" class="btn petit danger icone" data-periode="' + LDB.echapper(p.id) + '" title="Supprimer" aria-label="Supprimer">' + LDB.ICONE_POUBELLE + "</button>" +
              "</li>"
            );
          }).join("")
        : '<li class="vide">Aucune période enregistrée.</li>';
      const derniere = j.periodes[0] || null;
      const bouton = derniere && derniere.enCours
        ? '<button type="button" class="btn primaire" data-retrait="' + LDB.echapper(jeuId) + '">Retrait</button>'
        : '<button type="button" class="btn primaire" data-pose="' + LDB.echapper(jeuId) + '">Pose</button>';
      el.innerHTML =
        '<div class="card-head"><h2>' + LDB.echapper(j.label) + "</h2>" +
        '<div class="actions">' + bouton +
        '<span class="badge">' + LDB.fmtKm(j.kmTotal) + " au total</span>" +
        '<span class="badge meteo">' + LDB.fmtDuree(j.joursTotal) + " d'utilisation</span></div></div>" +
        '<ul class="hist">' + lignes + "</ul>";
      zone.appendChild(el);
    });
  }

  function rendre() {
    const kmActuel = LDB.kmActuelGlobal();
    $("km-actuel").textContent = kmActuel !== null ? LDB.fmtKm(kmActuel) : "—";
    const stats = LDB.statsPneus(LDB.Pneus.achats.lister(), LDB.Pneus.periodes.lister(), kmActuel);
    rendreAchats(stats);
    rendreJeux(stats);
  }

  function ouvrirCarteAchat() {
    $("achat-carte").hidden = false;
    $("achat-carte").scrollIntoView({ behavior: "smooth", block: "start" });
    $("p-date").focus();
  }

  function fermerCarteAchat() {
    $("achat-form").reset();
    $("achat-carte").hidden = true;
  }

  let poseMode = null;
  let poseJeu = null;

  function statutPose(msg, ok) {
    const el = $("pose-statut");
    if (!el) return;
    el.textContent = msg;
    el.className = "nas-statut" + (ok ? " ok" : " ko");
  }

  function jeuLabel(id) {
    const j = LDB.JEUX_PNEUS.find(function (x) { return x.id === id; });
    return j ? j.label : id;
  }

  function ouvrirPose(jeuId, mode) {
    poseJeu = jeuId;
    poseMode = mode;
    const retrait = mode === "retrait";
    $("pose-titre").textContent = (retrait ? "Ajouter un retrait" : "Ajouter une pose") + " — " + jeuLabel(jeuId);
    $("pose-date-label").firstChild.textContent = retrait ? "Date de retrait " : "Date de pose ";
    $("pose-form").reset();
    statutPose("", true);
    $("pose-carte").hidden = false;
    $("pose-carte").scrollIntoView({ behavior: "smooth", block: "start" });
    $("po-date").focus();
  }

  function fermerPose() {
    poseMode = null;
    poseJeu = null;
    $("pose-form").reset();
    $("pose-carte").hidden = true;
  }

  function initialiser() {
    LDB.lierOnglets();

    $("btn-nouvel-achat").addEventListener("click", function () {
      fermerCarteAchat();
      ouvrirCarteAchat();
    });

    $("achat-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      const date = $("p-date").value;
      if (!date) { statut("La date est obligatoire.", false); return; }
      if (!$("p-marque").value.trim() || !$("p-modele").value.trim() || !$("p-dimension").value.trim()) {
        statut("Marque, modèle et dimension sont obligatoires.", false);
        return;
      }
      const prix = LDB.num($("p-prix").value);
      if (prix !== null && prix < 0) { statut("Prix invalide.", false); return; }
      LDB.Pneus.achats.enregistrer({
        id: LDB.nouvelId(), date: date,
        marque: $("p-marque").value.trim(), modele: $("p-modele").value.trim(), dimension: $("p-dimension").value.trim(),
        charge: $("p-charge").value.trim(), vitesse: $("p-vitesse").value.trim(), prix: prix
      });
      fermerCarteAchat();
      rendre();
      statut("Achat enregistré", true);
      if (LDB.NAS.actif()) LDB.NAS.pousser();
    });

    $("btn-pose-annuler").addEventListener("click", fermerPose);

    $("pose-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (!poseJeu || !poseMode) return;
      const date = $("po-date").value;
      const km = LDB.num($("po-km").value);
      if (!date) { statutPose("La date est obligatoire.", false); return; }
      if (km === null || km < 0) { statutPose("Kilométrage invalide.", false); return; }
      if (poseMode === "pose") {
        LDB.Pneus.periodes.enregistrer({ id: LDB.nouvelId(), jeu: poseJeu, poseDate: date, poseKm: km, retraitDate: "", retraitKm: null });
        fermerPose();
        rendre();
        statut("Pose enregistrée", true);
      } else {
        const courante = LDB.Pneus.periodes.lister()
          .filter(function (p) { return p.jeu === poseJeu && !p.retraitDate; })
          .sort(function (a, b) { return String(b.poseDate || "").localeCompare(String(a.poseDate || "")); })[0];
        if (!courante) { statutPose("Aucune période en cours pour ce jeu.", false); return; }
        if (date < courante.poseDate) { statutPose("La date de retrait doit être postérieure à la pose.", false); return; }
        if (km < Number(courante.poseKm)) { statutPose("Le km au retrait doit être ≥ km à la pose.", false); return; }
        LDB.Pneus.periodes.enregistrer({ id: courante.id, jeu: poseJeu, poseDate: courante.poseDate, poseKm: courante.poseKm, retraitDate: date, retraitKm: km });
        fermerPose();
        rendre();
        statut("Retrait enregistré", true);
      }
      if (LDB.NAS.actif()) LDB.NAS.pousser();
    });

    document.addEventListener("click", function (ev) {
      const btnAchat = ev.target.closest("button[data-achat]");
      if (btnAchat) {
        if (confirm("Supprimer cet achat ?")) {
          LDB.Pneus.achats.supprimer(btnAchat.getAttribute("data-achat"));
          rendre();
          if (LDB.NAS.actif()) LDB.NAS.pousser();
        }
        return;
      }
      const btnPose = ev.target.closest("button[data-pose]");
      if (btnPose) { ouvrirPose(btnPose.getAttribute("data-pose"), "pose"); return; }
      const btnRetrait = ev.target.closest("button[data-retrait]");
      if (btnRetrait) { ouvrirPose(btnRetrait.getAttribute("data-retrait"), "retrait"); return; }
      const btnPeriode = ev.target.closest("button[data-periode]");
      if (btnPeriode && confirm("Supprimer cette période ?")) {
        LDB.Pneus.periodes.supprimer(btnPeriode.getAttribute("data-periode"));
        rendre();
        if (LDB.NAS.actif()) LDB.NAS.pousser();
      }
    });

    rendre();
    if (LDB.NAS.actif()) {
      LDB.NAS.synchroniser().then(function (r) {
        if (r && r.ok && r.action === "telecharge") rendre();
      });
    }
  }

  document.addEventListener("DOMContentLoaded", initialiser);
})();
