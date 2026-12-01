(function () {
  const $ = function (id) { return document.getElementById(id); };

  function remplir(f) {
    LDB.Fiche.CHAMPS.forEach(function (k) { $(k).value = f[k] || ""; });
  }

  function lireForm() {
    const f = {};
    LDB.Fiche.CHAMPS.forEach(function (k) { f[k] = $(k).value.trim(); });
    return f;
  }

  function majChargeUtile() {
    const ptac = parseFloat($("ptac").value);
    const pvom = parseFloat($("pvom").value);
    if (!isNaN(ptac) && !isNaN(pvom) && $("chargeUtile").value === "") {
      $("chargeUtile").value = String(Math.max(0, Math.round(ptac - pvom)));
    }
  }

  function activerOnglet(id) {
    document.querySelectorAll(".onglets button").forEach(function (b) {
      const actif = b.getAttribute("data-onglet") === id;
      b.classList.toggle("active", actif);
      b.setAttribute("aria-selected", actif ? "true" : "false");
    });
    document.querySelectorAll(".panneau").forEach(function (p) {
      p.hidden = p.id !== "panneau-" + id;
    });
  }

  function statut(msg, ok) {
    const el = $("fiche-statut");
    if (!el) return;
    el.textContent = msg;
    el.className = "nas-statut" + (ok ? " ok" : "");
  }

  function initialiser() {
    document.querySelectorAll(".onglets button").forEach(function (b) {
      b.addEventListener("click", function () { activerOnglet(b.getAttribute("data-onglet")); });
    });
    remplir(LDB.Fiche.lire());
    ["ptac", "pvom"].forEach(function (id) { $(id).addEventListener("input", majChargeUtile); });
    $("fiche-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      LDB.Fiche.ecrire(lireForm());
      statut("Fiche enregistrée", true);
      if (LDB.NAS.actif()) LDB.NAS.pousser();
    });

    if (LDB.NAS.actif()) {
      LDB.NAS.synchroniser().then(function (r) {
        if (r && r.ok && r.action === "telecharge") remplir(LDB.Fiche.lire());
      });
    }
  }

  document.addEventListener("DOMContentLoaded", initialiser);
})();
