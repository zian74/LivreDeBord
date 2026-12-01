(function () {
  const $ = function (id) { return document.getElementById(id); };

  const BADGES = { ok: "OK", bientot: "Expire bientôt", perimee: "Périmée" };

  function statut(msg, ok) {
    const el = $("gaz-statut");
    if (!el) return;
    el.textContent = msg;
    el.className = "nas-statut" + (ok ? " ok" : " ko");
  }

  function badgePeremption(datePeremption) {
    const s = LDB.statutPeremption(datePeremption);
    if (!s.statut) return '<span class="badge">—</span>';
    const cls = s.statut === "perimee" ? "statut-retard" : s.statut;
    const detail = s.statut === "perimee" ? "depuis " + (-s.joursRestants) + " j" : s.joursRestants + " j restants";
    return '<span class="badge ' + cls + '">' + LDB.echapper(BADGES[s.statut]) + " (" + detail + ")</span>";
  }

  function carteLyre(nom, lyre) {
    const date = lyre.datePeremption ? LDB.fmtDate(lyre.datePeremption) : "non renseignée";
    const niveau = lyre.niveauPct === null ? "" : " · " + lyre.niveauPct + " % restant";
    return '<div class="stat"><span class="stat-valeur">' + LDB.echapper(nom) + '</span>' +
      '<span class="stat-label">' + LDB.echapper(date) + '</span>' +
      '<span class="stat-sous">' + badgePeremption(lyre.datePeremption) + niveau + '</span></div>';
  }

  function rendreLyres() {
    const lyres = LDB.Gaz.lyres.lire();
    $("lyre1-date").value = lyres.lyre1.datePeremption || "";
    $("lyre1-niveau").value = lyres.lyre1.niveauPct === null ? "" : lyres.lyre1.niveauPct;
    $("lyre2-date").value = lyres.lyre2.datePeremption || "";
    $("lyre2-niveau").value = lyres.lyre2.niveauPct === null ? "" : lyres.lyre2.niveauPct;
    $("lyres-badges").innerHTML = carteLyre("Lyre 1", lyres.lyre1) + carteLyre("Lyre 2", lyres.lyre2);
  }

  function rendreRecharges() {
    const recharges = LDB.Gaz.recharges.lister().slice().sort(function (a, b) {
      return String(b.dateMiseEnService || "").localeCompare(String(a.dateMiseEnService || ""));
    });
    $("recharges-vide").hidden = recharges.length > 0;
    const body = $("recharges-body");
    body.innerHTML = "";
    recharges.forEach(function (r) {
      const tr = document.createElement("tr");
      const age = r.dateMiseEnService ? Math.round((new Date() - new Date(r.dateMiseEnService + "T00:00:00")) / 86400000) : null;
      tr.innerHTML =
        "<td>" + LDB.echapper(r.numero || "—") + "</td>" +
        "<td>" + LDB.fmtDate(r.dateMiseEnService) + "</td>" +
        "<td>" + (age !== null && age >= 0 ? age + " j" : "—") + "</td>" +
        '<td><button type="button" class="btn petit danger icone" data-id="' + LDB.echapper(r.id) + '" title="Supprimer" aria-label="Supprimer">' + LDB.ICONE_POUBELLE + "</button></td>";
      body.appendChild(tr);
    });
  }

  function rendre() {
    rendreLyres();
    rendreRecharges();
  }

  function initialiser() {
    $("lyres-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      LDB.Gaz.lyres.ecrire({
        lyre1: { datePeremption: $("lyre1-date").value, niveauPct: $("lyre1-niveau").value },
        lyre2: { datePeremption: $("lyre2-date").value, niveauPct: $("lyre2-niveau").value }
      });
      rendreLyres();
      statut("Lyres enregistrées", true);
      if (LDB.NAS.actif()) LDB.NAS.pousser();
    });

    $("btn-ajouter-recharge").addEventListener("click", function () {
      const carte = $("recharge-carte");
      carte.hidden = false;
      carte.scrollIntoView({ behavior: "smooth", block: "start" });
      $("r-numero").focus();
    });
    $("btn-recharge-annuler").addEventListener("click", function () {
      $("recharge-form").reset();
      $("recharge-carte").hidden = true;
    });

    $("recharge-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      const numero = $("r-numero").value.trim();
      const date = $("r-date").value;
      if (!numero) { statut("Le numéro de bouteille est obligatoire.", false); return; }
      if (!date) { statut("La date de mise en service est obligatoire.", false); return; }
      LDB.Gaz.recharges.enregistrer({ id: LDB.nouvelId(), numero: numero, dateMiseEnService: date });
      $("recharge-form").reset();
      $("recharge-carte").hidden = true;
      rendreRecharges();
      statut("Recharge enregistrée", true);
      if (LDB.NAS.actif()) LDB.NAS.pousser();
    });

    $("recharges-body").addEventListener("click", function (ev) {
      const btn = ev.target.closest("button[data-id]");
      if (!btn) return;
      if (confirm("Supprimer cette recharge ?")) {
        LDB.Gaz.recharges.supprimer(btn.getAttribute("data-id"));
        rendreRecharges();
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
