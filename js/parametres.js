(function () {
  const $ = function (id) { return document.getElementById(id); };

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
    LDB.NAS.synchroniser().then(afficherNas);
  }

  function statutStockage(msg, ok) {
    const el = $("stockage-statut");
    if (!el) return;
    el.textContent = msg;
    el.className = "nas-statut" + (ok === false ? " ko" : ok ? " ok" : "");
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
    statutStockage("Export JSON téléchargé (toutes les données, v7)", true);
  }

  function importer(fichier) {
    const lecteur = new FileReader();
    lecteur.onload = function () {
      try {
        const nb = LDB.Stockage.importerJSON(String(lecteur.result));
        statutStockage("Import OK : " + nb + " séjour(s) + blocs associés", true);
        if (LDB.NAS.actif()) LDB.NAS.pousser();
      } catch (e) {
        statutStockage("Import impossible : " + e.message, false);
      }
    };
    lecteur.onerror = function () { statutStockage("Lecture du fichier impossible", false); };
    lecteur.readAsText(fichier);
  }

  function initialiser() {
    $("btn-sync").addEventListener("click", synchroniserNas);

    $("btn-exporter").addEventListener("click", exporter);
    $("input-importer").addEventListener("change", function (ev) {
      const fichier = ev.target.files && ev.target.files[0];
      if (fichier) importer(fichier);
      ev.target.value = "";
    });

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

    synchroniserNas();
  }

  document.addEventListener("DOMContentLoaded", initialiser);
})();
