(function () {
  const $ = function (id) { return document.getElementById(id); };
  let editionId = null;

  function statut(msg, ok) {
    const el = $("elec-statut");
    if (!el) return;
    el.textContent = msg;
    el.className = "nas-statut" + (ok ? " ok" : " ko");
  }

  function fmtA(n) {
    return n === null || isNaN(Number(n)) ? "—" : Number(n).toLocaleString("fr-FR", { maximumFractionDigits: 2 }) + " A";
  }

  function fmtAh(n) {
    return n === null || isNaN(Number(n)) ? "—" : Number(n).toLocaleString("fr-FR", { maximumFractionDigits: 2 }) + " Ah";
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

  function ouvrirFormulaire() {
    const c = $("equipement-carte");
    c.hidden = false;
    c.scrollIntoView({ behavior: "smooth", block: "start" });
    $("e-nom").focus();
  }

  function fermerFormulaire() {
    editionId = null;
    $("equipement-form").reset();
    $("e-quantite").value = "1";
    $("e-actif").checked = true;
    $("equipement-titre").textContent = "Ajouter un équipement";
    $("btn-eq-enregistrer").textContent = "Enregistrer";
    $("equipement-carte").hidden = true;
  }

  function remplirFormulaire(e) {
    editionId = e.id;
    $("e-nom").value = e.nom;
    $("e-quantite").value = e.quantite === null ? "" : e.quantite;
    $("e-puissance").value = e.puissanceW === null ? "" : e.puissanceW;
    $("e-temps").value = e.tempsH === null ? "" : e.tempsH;
    $("e-actif").checked = e.actif;
    $("equipement-titre").textContent = "Modifier l'équipement";
    $("btn-eq-enregistrer").textContent = "Enregistrer les modifications";
    ouvrirFormulaire();
  }

  function rendre() {
    const config = LDB.Elec.config.lire();
    $("b-capacite").value = config.capaciteAh === null ? "" : config.capaciteAh;

    const equipements = LDB.Elec.equipements.lister();
    const res = LDB.calculElec(config.capaciteAh, equipements);

    $("equipements-vide").hidden = equipements.length > 0;
    const body = $("equipements-body");
    body.innerHTML = "";
    equipements.forEach(function (e) {
      const a = LDB.consoUnitaireA(e.puissanceW);
      const ah = res.parEquipement[e.id];
      const tr = document.createElement("tr");
      tr.innerHTML =
        '<td><input type="checkbox" data-toggle="' + LDB.echapper(e.id) + '"' + (e.actif ? " checked" : "") + ' aria-label="Inclure dans le calcul"></td>' +
        "<td>" + LDB.echapper(e.nom || "—") + "</td>" +
        "<td>" + (e.quantite === null ? "—" : e.quantite) + "</td>" +
        "<td>" + (e.puissanceW === null ? "—" : e.puissanceW + " W") + "</td>" +
        "<td>" + fmtA(a) + "</td>" +
        "<td>" + (e.tempsH === null ? "—" : e.tempsH + " h") + "</td>" +
        "<td>" + fmtAh(ah !== undefined ? ah : LDB.consoJourAh(e)) + "</td>" +
        '<td><button type="button" class="btn petit icone" data-edit="' + LDB.echapper(e.id) + '" title="Modifier" aria-label="Modifier">' + LDB.ICONE_CRAYON + '</button> ' +
        '<button type="button" class="btn petit danger icone" data-suppr="' + LDB.echapper(e.id) + '" title="Supprimer" aria-label="Supprimer">' + LDB.ICONE_POUBELLE + "</button></td>";
      body.appendChild(tr);
    });

    $("elec-resultats").innerHTML =
      carte("Consommation totale / jour", fmtAh(res.totalAhJour), res.nbActifs + " équipement(s) inclus") +
      carte("Autonomie (jours)", res.autonomieJours !== null ? res.autonomieJours.toLocaleString("fr-FR", { maximumFractionDigits: 2 }) + " j" : "—",
        config.capaciteAh !== null ? "batterie " + config.capaciteAh + " Ah" : "renseignez la capacité batterie") +
      carte("Autonomie (heures)", LDB.fmtHeures(res.autonomieHeures));
  }

  function initialiser() {
    $("batterie-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      const cap = LDB.numPositif($("b-capacite").value);
      if (cap === null || cap <= 0) { statut("Capacité en Ah invalide.", false); return; }
      LDB.Elec.config.ecrire({ capaciteAh: cap });
      rendre();
      statut("Batterie enregistrée", true);
      if (LDB.NAS.actif()) LDB.NAS.pousser();
    });

    $("btn-ajouter-equipement").addEventListener("click", function () {
      fermerFormulaire();
      ouvrirFormulaire();
    });
    $("btn-eq-annuler").addEventListener("click", fermerFormulaire);

    $("equipement-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      const nom = $("e-nom").value.trim();
      const quantite = LDB.numPositif($("e-quantite").value);
      const puissance = LDB.numPositif($("e-puissance").value);
      const temps = LDB.numPositif($("e-temps").value);
      if (!nom) { statut("Le type/nom est obligatoire.", false); return; }
      if (quantite === null || quantite < 1) { statut("Quantité invalide.", false); return; }
      if (puissance === null || puissance <= 0) { statut("Puissance en W invalide.", false); return; }
      if (temps === null || temps < 0) { statut("Temps d'utilisation invalide.", false); return; }
      LDB.Elec.equipements.enregistrer({
        id: editionId || LDB.nouvelId(),
        nom: nom,
        actif: $("e-actif").checked,
        quantite: quantite,
        puissanceW: puissance,
        tempsH: temps
      });
      fermerFormulaire();
      rendre();
      statut(editionId ? "Équipement modifié" : "Équipement ajouté", true);
      if (LDB.NAS.actif()) LDB.NAS.pousser();
    });

    $("equipements-body").addEventListener("click", function (ev) {
      const t = ev.target.closest("button");
      if (t && t.hasAttribute("data-edit")) {
        const e = LDB.Elec.equipements.lister().find(function (x) { return x.id === t.getAttribute("data-edit"); });
        if (e) remplirFormulaire(e);
        return;
      }
      if (t && t.hasAttribute("data-suppr")) {
        if (confirm("Supprimer cet équipement ?")) {
          LDB.Elec.equipements.supprimer(t.getAttribute("data-suppr"));
          if (editionId === t.getAttribute("data-suppr")) fermerFormulaire();
          rendre();
          if (LDB.NAS.actif()) LDB.NAS.pousser();
        }
      }
    });

    $("equipements-body").addEventListener("change", function (ev) {
      const cb = ev.target.closest('input[data-toggle]');
      if (!cb) return;
      const e = LDB.Elec.equipements.lister().find(function (x) { return x.id === cb.getAttribute("data-toggle"); });
      if (!e) return;
      e.actif = cb.checked;
      LDB.Elec.equipements.enregistrer(e);
      rendre();
      if (LDB.NAS.actif()) LDB.NAS.pousser();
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
