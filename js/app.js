(function () {
  const $ = function (id) { return document.getElementById(id); };
  let editionId = null;

  function remplirSelects() {
    const opts = function (valeurs) {
      return '<option value="">— Choisir —</option>' + valeurs.map(function (v) {
        return '<option value="' + LDB.echapper(v) + '">' + LDB.echapper(v) + "</option>";
      }).join("");
    };
    $("stationnement").innerHTML = opts(LDB.STATIONNEMENTS);
    $("meteo").innerHTML = opts(LDB.METEOS);
  }

  function lireFormulaire() {
    return {
      id: editionId || LDB.nouvelId(),
      nom: $("nom").value.trim(),
      dateDebut: $("dateDebut").value,
      dateFin: $("dateFin").value,
      kmDepart: $("kmDepart").value === "" ? null : Number($("kmDepart").value),
      kmRetour: $("kmRetour").value === "" ? null : Number($("kmRetour").value),
      stationnement: $("stationnement").value,
      meteo: $("meteo").value
    };
  }

  function remplirFormulaire(s) {
    editionId = s.id;
    $("nom").value = s.nom;
    $("dateDebut").value = s.dateDebut;
    $("dateFin").value = s.dateFin;
    $("kmDepart").value = s.kmDepart === null ? "" : s.kmDepart;
    $("kmRetour").value = s.kmRetour === null ? "" : s.kmRetour;
    $("stationnement").value = s.stationnement;
    $("meteo").value = s.meteo;
    $("form-titre").textContent = "Modifier le séjour";
    $("btn-enregistrer").textContent = "Enregistrer les modifications";
    $("btn-annuler").hidden = false;
    $("form-erreurs").hidden = true;
    ouvrirFormulaire();
  }

  function reinitialiserFormulaire() {
    editionId = null;
    $("sejour-form").reset();
    $("form-titre").textContent = "Nouveau séjour";
    $("btn-enregistrer").textContent = "Enregistrer";
    $("btn-annuler").hidden = true;
    $("form-erreurs").hidden = true;
  }

  function ouvrirFormulaire() {
    const carte = $("formulaire-carte");
    carte.hidden = false;
    carte.scrollIntoView({ behavior: "smooth", block: "start" });
    $("nom").focus();
  }

  function fermerFormulaire() {
    reinitialiserFormulaire();
    $("formulaire-carte").hidden = true;
  }

  function afficherErreurs(erreurs) {
    const zone = $("form-erreurs");
    if (!erreurs.length) { zone.hidden = true; return; }
    zone.innerHTML = erreurs.map(function (e) { return "<li>" + LDB.echapper(e) + "</li>"; }).join("");
    zone.hidden = false;
  }

  function carteSejour(s) {
    const c = LDB.calculs(s);
    const el = document.createElement("article");
    el.className = "sejour";
    el.innerHTML =
      '<div class="sejour-titre">' +
        '<h3>' + LDB.echapper(s.nom) + "</h3>" +
        '<span class="badge">' + LDB.echapper(s.stationnement || "—") + "</span>" +
        '<span class="badge meteo">' + LDB.echapper(s.meteo || "—") + "</span>" +
      "</div>" +
      '<p class="sejour-dates">Du <strong>' + LDB.fmtDate(s.dateDebut) + "</strong> au <strong>" + LDB.fmtDate(s.dateFin) + "</strong></p>" +
      '<dl class="sejour-chiffres">' +
        "<div><dt>Durée</dt><dd>" + LDB.fmtDuree(c.dureeJours) + "</dd></div>" +
        "<div><dt>Nuits</dt><dd>" + LDB.fmtNuits(c.nuits) + "</dd></div>" +
        "<div><dt>Km parcourus</dt><dd>" + LDB.fmtKm(c.kmParcourus) + "</dd></div>" +
        "<div><dt>Départ</dt><dd>" + LDB.fmtKm(s.kmDepart) + "</dd></div>" +
        "<div><dt>Retour</dt><dd>" + LDB.fmtKm(s.kmRetour) + "</dd></div>" +
      "</dl>" +
      '<div class="actions">' +
        '<button type="button" class="btn petit" data-action="modifier" data-id="' + LDB.echapper(s.id) + '">Modifier</button>' +
        '<button type="button" class="btn petit danger" data-action="supprimer" data-id="' + LDB.echapper(s.id) + '">Supprimer</button>' +
      "</div>";
    return el;
  }

  function rendreListe() {
    const sejours = LDB.Stockage.lister().sort(function (a, b) {
      return String(b.dateDebut || "").localeCompare(String(a.dateDebut || ""));
    });
    const liste = $("liste-sejours");
    liste.innerHTML = "";
    sejours.forEach(function (s) { liste.appendChild(carteSejour(s)); });
    $("liste-vide").hidden = sejours.length > 0;
  }

  function afficherNas(r) {
    const el = $("nas-statut");
    if (!el) return;
    if (!LDB.NAS.actif()) {
      el.textContent = "NAS : non configuré";
      el.className = "nas-statut";
      return;
    }
    if (!r) {
      el.textContent = "NAS : synchronisation…";
      el.className = "nas-statut";
      return;
    }
    if (r.ok) {
      const txt = {
        telecharge: "NAS : " + r.nb + " séjour(s) téléchargé(s)",
        envoye: "NAS : " + r.nb + " séjour(s) envoyé(s)",
        local_plus_recent: "NAS : à jour (" + r.nb + " séjour(s) local)",
        absent: "NAS : aucun fichier distant"
      }[r.action] || "NAS : OK";
      el.textContent = txt;
      el.className = "nas-statut ok";
    } else {
      el.textContent = "NAS : erreur (" + (r.erreur || r.statut || "?") + ")";
      el.className = "nas-statut ko";
    }
  }

  function synchroniserNas() {
    if (!LDB.NAS.actif()) { afficherNas(null); return; }
    afficherNas(null);
    LDB.NAS.synchroniser().then(function (r) {
      if (r && r.ok && r.action === "telecharge") rendreListe();
      afficherNas(r);
    });
  }

  function pousserSiNas() {
    if (!LDB.NAS.actif()) return;
    LDB.NAS.pousser().then(afficherNas);
  }

  function exporter() {
    const blob = new Blob([LDB.Stockage.exporterJSON()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const d = new Date();
    const pad = function (n) { return String(n).padStart(2, "0"); };
    a.href = url;
    a.download = "livre-de-bord-" + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + ".json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function importer(fichier) {
    const lecteur = new FileReader();
    lecteur.onload = function () {
      try {
        const nb = LDB.Stockage.importerJSON(String(lecteur.result));
        reinitialiserFormulaire();
        rendreListe();
        pousserSiNas();
        alert(nb + " séjour(s) importé(s).");
      } catch (e) {
        alert("Import impossible : " + e.message);
      }
    };
    lecteur.readAsText(fichier);
  }

  function initialiser() {
    remplirSelects();

    $("sejour-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      const s = lireFormulaire();
      const erreurs = LDB.valider(s);
      afficherErreurs(erreurs);
      if (erreurs.length) return;
      LDB.Stockage.enregistrer(s);
      fermerFormulaire();
      rendreListe();
      pousserSiNas();
    });

    $("btn-annuler").addEventListener("click", fermerFormulaire);
    $("btn-nouveau").addEventListener("click", function () {
      reinitialiserFormulaire();
      ouvrirFormulaire();
    });

    $("liste-sejours").addEventListener("click", function (ev) {
      const btn = ev.target.closest("button[data-action]");
      if (!btn) return;
      const id = btn.getAttribute("data-id");
      if (btn.getAttribute("data-action") === "modifier") {
        const s = LDB.Stockage.trouver(id);
        if (s) remplirFormulaire(s);
      } else if (btn.getAttribute("data-action") === "supprimer") {
        if (confirm("Supprimer ce séjour ?")) {
          LDB.Stockage.supprimer(id);
          if (editionId === id) fermerFormulaire();
          rendreListe();
          pousserSiNas();
        }
      }
    });

    $("btn-exporter").addEventListener("click", exporter);
    $("input-importer").addEventListener("change", function (ev) {
      const fichier = ev.target.files && ev.target.files[0];
      if (fichier) importer(fichier);
      ev.target.value = "";
    });

    $("btn-sync").addEventListener("click", synchroniserNas);

    const dialog = $("nas-dialog");
    $("btn-nas-config").addEventListener("click", function () {
      const c = LDB.NAS.config();
      $("nas-url").value = c.url || "";
      $("nas-user").value = c.utilisateur || "";
      $("nas-pass").value = c.motDePasse || "";
      $("nas-active").checked = c.active !== false;
      $("nas-message").hidden = true;
      dialog.showModal();
    });
    $("nas-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      LDB.NAS.configurer({
        url: $("nas-url").value,
        utilisateur: $("nas-user").value,
        motDePasse: $("nas-pass").value,
        active: $("nas-active").checked
      });
      dialog.close();
      synchroniserNas();
    });
    $("btn-nas-annuler").addEventListener("click", function () { dialog.close(); });
    $("btn-nas-test").addEventListener("click", function () {
      LDB.NAS.configurer({
        url: $("nas-url").value,
        utilisateur: $("nas-user").value,
        motDePasse: $("nas-pass").value,
        active: $("nas-active").checked
      });
      const msg = $("nas-message");
      msg.hidden = false;
      msg.className = "";
      msg.textContent = "Test en cours…";
      LDB.NAS.tester().then(function (r) {
        if (r.ok) {
          msg.textContent = "Connexion OK — HTTP " + r.statut + ", " + r.nb + " séjour(s) sur le NAS" + (r.exporteLe ? " (export du " + String(r.exporteLe).slice(0, 10) + ")" : "");
          msg.className = "succes";
        } else {
          msg.textContent = "Échec : " + (r.erreur || r.statut || "inconnu");
          msg.className = "erreurs";
        }
      });
    });

    rendreListe();
    synchroniserNas();
  }

  document.addEventListener("DOMContentLoaded", initialiser);
})();
