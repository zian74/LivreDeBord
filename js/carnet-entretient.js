(function () {
  const $ = function (id) { return document.getElementById(id); };

  const BADGES = { ok: "À jour", bientot: "Bientôt", retard: "En retard" };

  function statut(msg, ok) {
    const el = $("entretien-statut");
    if (!el) return;
    el.textContent = msg;
    el.className = "nas-statut" + (ok ? " ok" : " ko");
  }

  function statutDepense(msg, ok) {
    const el = $("depense-statut");
    if (!el) return;
    el.textContent = msg;
    el.className = "nas-statut" + (ok ? " ok" : " ko");
  }

  function rendreDepenses() {
    const depenses = LDB.Depenses.lister().slice().sort(function (a, b) {
      return String(b.date || "").localeCompare(String(a.date || ""));
    });
    $("depenses-vide").hidden = depenses.length > 0;
    const total = depenses.reduce(function (acc, d) { return acc + (Number(d.cout) || 0); }, 0);
    $("depenses-total").textContent = LDB.fmtEuros(total);
    const body = $("depenses-body");
    body.innerHTML = "";
    depenses.forEach(function (d) {
      const tr = document.createElement("tr");
      tr.innerHTML =
        "<td>" + LDB.fmtDate(d.date) + "</td>" +
        "<td>" + LDB.echapper(d.type || "—") + "</td>" +
        "<td>" + LDB.fmtEuros(d.cout) + "</td>" +
        '<td><button type="button" class="btn petit danger icone" data-id="' + LDB.echapper(d.id) + '" title="Supprimer" aria-label="Supprimer">' + LDB.ICONE_POUBELLE + "</button></td>";
      body.appendChild(tr);
    });
  }

  function ouvrirCarteDepense() {
    $("depense-carte").hidden = false;
    $("depense-carte").scrollIntoView({ behavior: "smooth", block: "start" });
    $("d-date").focus();
  }

  function fermerCarteDepense() {
    $("depense-form").reset();
    $("depense-carte").hidden = true;
  }

  function remplirSelect() {
    $("e-type").innerHTML = '<option value="">— Choisir —</option>' + LDB.TYPES_ENTRETIEN.map(function (t) {
      return '<option value="' + t.id + '">' + LDB.echapper(t.label) + "</option>";
    }).join("");
  }

  function carteType(t, echeance, historique) {
    const el = document.createElement("section");
    el.className = "card";
    const prochaine = [];
    if (echeance.prochaineDate) prochaine.push("le " + LDB.fmtDate(echeance.prochaineDate));
    if (echeance.prochaineKm !== null) prochaine.push("à " + LDB.fmtKm(echeance.prochaineKm));
    const badge = echeance.statut
      ? '<span class="badge statut-' + echeance.statut + '">' + LDB.echapper(BADGES[echeance.statut]) + "</span>"
      : '<span class="badge">—</span>';
    const hist = historique.length
      ? historique.map(function (h) {
          return (
            '<li class="hist-ligne">' +
              "<span>" + LDB.fmtDate(h.date) + " · " + LDB.fmtKm(h.km) + (h.note ? " · " + LDB.echapper(h.note) : "") + "</span>" +
              '<button type="button" class="btn petit danger icone" data-id="' + LDB.echapper(h.id) + '" title="Supprimer" aria-label="Supprimer">' + LDB.ICONE_POUBELLE + "</button>" +
            "</li>"
          );
        }).join("")
      : '<li class="vide">Aucun historique.</li>';
    el.innerHTML =
      '<div class="card-head">' +
        "<h2>" + LDB.echapper(t.label) + "</h2>" +
        '<div class="actions">' + badge + "</div>" +
      "</div>" +
      '<p class="note">' + LDB.echapper(t.regle) + "</p>" +
      '<p class="echeance">Prochaine échéance : <strong>' + (prochaine.length ? LDB.echapper(prochaine.join(" ou ")) : "—") + "</strong></p>" +
      '<ul class="hist">' + hist + "</ul>";
    return el;
  }

  function rendre() {
    rendreDepenses();
    const entrees = LDB.Entretien.lister();
    const fiche = LDB.Fiche.lire();
    const kmActuel = LDB.kmActuel(LDB.Stockage.lister());
    $("km-actuel").textContent = kmActuel !== null ? LDB.fmtKm(kmActuel) : "—";
    $("fiche-mise-circulation").textContent = fiche.premiereMiseEnCirculation ? LDB.fmtDate(fiche.premiereMiseEnCirculation) : "—";
    const zone = $("entretien-types");
    zone.innerHTML = "";
    LDB.TYPES_ENTRETIEN.forEach(function (t) {
      const echeance = LDB.prochaineEcheance(t.id, entrees, fiche, kmActuel);
      const historique = entrees
        .filter(function (x) { return x.type === t.id; })
        .sort(function (a, b) { return String(b.date || "").localeCompare(String(a.date || "")); });
      zone.appendChild(carteType(t, echeance, historique));
    });
  }

  function ouvrirCarte() {
    $("entretien-carte").hidden = false;
    $("entretien-carte").scrollIntoView({ behavior: "smooth", block: "start" });
    $("e-type").focus();
  }

  function fermerCarte() {
    $("entretien-form").reset();
    $("entretien-carte").hidden = true;
  }

  function initialiser() {
    LDB.lierOnglets();
    remplirSelect();

    $("btn-nouvelle").addEventListener("click", function () {
      fermerCarte();
      ouvrirCarte();
    });

    $("btn-nouvelle-depense").addEventListener("click", function () {
      fermerCarteDepense();
      ouvrirCarteDepense();
    });

    $("depense-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      const date = $("d-date").value;
      const type = $("d-type").value.trim();
      const cout = LDB.numPositif($("d-cout").value);
      if (!date) { statutDepense("La date est obligatoire.", false); return; }
      if (!type) { statutDepense("Le type de dépense est obligatoire.", false); return; }
      if (cout === null) { statutDepense("Le coût doit être un nombre positif.", false); return; }
      LDB.Depenses.enregistrer({ id: LDB.nouvelId(), date: date, type: type, cout: cout });
      fermerCarteDepense();
      rendreDepenses();
      statutDepense("Dépense enregistrée", true);
      if (LDB.NAS.actif()) LDB.NAS.pousser();
    });

    $("depenses-body").addEventListener("click", function (ev) {
      const btn = ev.target.closest("button[data-id]");
      if (!btn) return;
      if (confirm("Supprimer cette dépense ?")) {
        LDB.Depenses.supprimer(btn.getAttribute("data-id"));
        rendreDepenses();
        if (LDB.NAS.actif()) LDB.NAS.pousser();
      }
    });

    $("entretien-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      const type = $("e-type").value;
      const date = $("e-date").value;
      if (!LDB.Entretien.TYPES.includes(type)) { statut("Choisissez un type d'intervention.", false); return; }
      if (!date) { statut("La date est obligatoire.", false); return; }
      const km = $("e-km").value === "" ? null : Number($("e-km").value);
      if (km !== null && (isNaN(km) || km < 0)) { statut("Kilométrage invalide.", false); return; }
      LDB.Entretien.enregistrer({ id: LDB.nouvelId(), type: type, date: date, km: km, note: $("e-note").value.trim() });
      fermerCarte();
      rendre();
      statut("Intervention enregistrée", true);
      if (LDB.NAS.actif()) LDB.NAS.pousser();
    });

    $("entretien-types").addEventListener("click", function (ev) {
      const btn = ev.target.closest("button[data-id]");
      if (!btn) return;
      if (confirm("Supprimer cette intervention ?")) {
        LDB.Entretien.supprimer(btn.getAttribute("data-id"));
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
