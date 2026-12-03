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

  function statut(msg, ok) {
    const el = $("fiche-statut");
    if (!el) return;
    el.textContent = msg;
    el.className = "nas-statut" + (ok ? " ok" : "");
  }

  let editionEquipId = null;

  function statutCellule(msg, ok) {
    const el = $("cellule-statut");
    if (!el) return;
    el.textContent = msg;
    el.className = "nas-statut" + (ok ? " ok" : " ko");
  }

  function typeEquipLabel(id) {
    const t = LDB.TYPES_EQUIP_CELLULE.find(function (x) { return x.id === id; });
    return t ? t.label : "—";
  }

  function remplirSelectTypes() {
    const sel = $("eq-type");
    if (!sel) return;
    LDB.TYPES_EQUIP_CELLULE.forEach(function (t) {
      const o = document.createElement("option");
      o.value = t.id;
      o.textContent = t.label;
      sel.appendChild(o);
    });
  }

  function ouvrirFormulaire(carteId, focusId) {
    const c = $(carteId);
    c.hidden = false;
    c.scrollIntoView({ behavior: "smooth", block: "start" });
    $(focusId).focus();
  }

  function fermerFormEquip() {
    editionEquipId = null;
    $("equip-form").reset();
    $("equip-titre").textContent = "Ajouter un équipement";
    $("btn-eq-enregistrer").textContent = "Enregistrer";
    $("equip-carte").hidden = true;
  }

  function remplirFormEquip(e) {
    editionEquipId = e.id;
    $("eq-type").value = e.type || "";
    $("eq-marque").value = e.marque || "";
    $("eq-modele").value = e.modele || "";
    $("eq-largeur").value = e.largeur === null ? "" : e.largeur;
    $("eq-longueur").value = e.longueur === null ? "" : e.longueur;
    $("eq-hauteur").value = e.hauteur === null ? "" : e.hauteur;
    $("eq-litrage").value = e.litrage === null ? "" : e.litrage;
    $("eq-serie").value = e.numeroSerie || "";
    $("eq-garantie").value = e.garantie || "";
    $("equip-titre").textContent = "Modifier l'équipement";
    $("btn-eq-enregistrer").textContent = "Enregistrer les modifications";
    ouvrirFormulaire("equip-carte", "eq-type");
  }

  function rendreEquipements() {
    const liste = LDB.Cellule.equipements.lister().slice().sort(function (a, b) {
      return typeEquipLabel(a.type).localeCompare(typeEquipLabel(b.type)) || String(a.marque).localeCompare(String(b.marque));
    });
    $("equipements-vide").hidden = liste.length > 0;
    const body = $("equipements-body");
    body.innerHTML = "";
    liste.forEach(function (e) {
      const dims = [e.largeur, e.longueur, e.hauteur].some(function (d) { return d !== null; })
        ? [e.largeur, e.longueur, e.hauteur].map(function (d) { return d === null ? "?" : d; }).join(" × ")
        : "—";
      const tr = document.createElement("tr");
      tr.innerHTML =
        "<td>" + LDB.echapper(typeEquipLabel(e.type)) + "</td>" +
        "<td>" + LDB.echapper(e.marque || "—") + "</td>" +
        "<td>" + LDB.echapper(e.modele || "—") + "</td>" +
        "<td>" + LDB.echapper(dims) + "</td>" +
        "<td>" + (e.litrage === null ? "—" : e.litrage + " L") + "</td>" +
        "<td>" + LDB.echapper(e.numeroSerie || "—") + "</td>" +
        "<td>" + LDB.fmtDate(e.garantie) + "</td>" +
        '<td><button type="button" class="btn petit icone" data-edit-equip="' + LDB.echapper(e.id) + '" title="Modifier" aria-label="Modifier">' + LDB.ICONE_CRAYON + '</button> ' +
        '<button type="button" class="btn petit danger icone" data-suppr-equip="' + LDB.echapper(e.id) + '" title="Supprimer" aria-label="Supprimer">' + LDB.ICONE_POUBELLE + "</button></td>";
      body.appendChild(tr);
    });
  }

  function statutCharge(msg, ok) {
    const el = $("charge-statut");
    if (!el) return;
    el.textContent = msg;
    el.className = "nas-statut" + (ok ? " ok" : " ko");
  }

  function remplirSelectEquipCharge() {
    const sel = $("ch-equip");
    if (!sel) return;
    LDB.TYPES_EQUIP_CELLULE.forEach(function (t) {
      const o = document.createElement("option");
      o.value = t.id;
      o.textContent = t.label;
      sel.appendChild(o);
    });
  }

  function equipLabel(id) {
    const t = LDB.TYPES_EQUIP_CELLULE.find(function (x) { return x.id === id; });
    return t ? t.label : "—";
  }

  function majPoidsTotal() {
    const q = LDB.numPositif($("ch-quantite").value) || 0;
    const p = LDB.num($("ch-poids").value);
    $("ch-total").value = p !== null && p >= 0 ? String(Math.round(q * p * 10) / 10) : "";
  }

  function ouvrirLigne() {
    $("ligne-form").reset();
    $("ch-quantite").value = "1";
    majPoidsTotal();
    statutCharge("", true);
    $("ligne-carte").hidden = false;
    $("ligne-carte").scrollIntoView({ behavior: "smooth", block: "start" });
    $("ch-equip").focus();
  }

  function fermerLigne() {
    $("ligne-form").reset();
    $("ch-quantite").value = "1";
    $("ch-total").value = "";
    $("ligne-carte").hidden = true;
  }

  function carteStat(label, valeur, sous) {
    return (
      '<div class="stat">' +
        '<span class="stat-valeur">' + LDB.echapper(valeur) + "</span>" +
        '<span class="stat-label">' + LDB.echapper(label) + "</span>" +
        (sous ? '<span class="stat-sous">' + LDB.echapper(sous) + "</span>" : "") +
      "</div>"
    );
  }

  function fmtKg(n) {
    return n === null || n === undefined || isNaN(Number(n)) ? "—" : Number(n).toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + " kg";
  }

  function rendreCharge() {
    const fiche = LDB.Fiche.lire();
    const ptac = LDB.num(fiche.ptac);
    const pvom = LDB.num(fiche.pvom);
    $("charge-ptac").textContent = ptac !== null ? fmtKg(ptac) : "—";
    $("charge-pvom").textContent = pvom !== null ? fmtKg(pvom) : "—";
    const lignes = LDB.Charge.lignes.lister();
    $("charge-vide").hidden = lignes.length > 0;
    const body = $("charge-body");
    body.innerHTML = "";
    lignes.forEach(function (l) {
      const total = (Number(l.quantite) || 0) * (Number(l.poidsUnitaire) || 0);
      const tr = document.createElement("tr");
      tr.innerHTML =
        "<td>" + LDB.echapper(equipLabel(l.equipement)) + "</td>" +
        "<td>" + (l.quantite === null ? "—" : l.quantite) + "</td>" +
        "<td>" + (l.comprisPvom ? "oui" : "non") + "</td>" +
        "<td>" + (l.poidsUnitaire === null ? "—" : l.poidsUnitaire + " kg") + "</td>" +
        "<td>" + fmtKg(total) + "</td>" +
        '<td><button type="button" class="btn petit danger icone" data-suppr-ligne="' + LDB.echapper(l.id) + '" title="Supprimer" aria-label="Supprimer">' + LDB.ICONE_POUBELLE + "</button></td>";
      body.appendChild(tr);
    });
    const c = LDB.calculCharge(ptac, pvom, lignes);
    $("charge-resultats").innerHTML =
      carteStat("Poids compris dans le PVOM", fmtKg(c.totalComprisPvom)) +
      carteStat("Poids ajouté hors PVOM", fmtKg(c.totalHorsPvom)) +
      carteStat("Poids total estimé du véhicule", c.poidsVehicule !== null ? fmtKg(c.poidsVehicule) : "—",
        pvom !== null ? "PVOM " + fmtKg(pvom) + " + hors PVOM" : "renseignez le PVOM") +
      carteStat("Poids restant pour les bagages", c.restantBagages !== null ? fmtKg(c.restantBagages) : "—",
        "PTAC − poids total estimé");
  }

  function initialiser() {
    LDB.lierOnglets();
    remplir(LDB.Fiche.lire());
    const achat = LDB.Couts.lire().achat;
    $("prixAchat").value = achat === null ? "" : achat;
    ["ptac", "pvom"].forEach(function (id) { $(id).addEventListener("input", majChargeUtile); });
    $("fiche-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      const prixAchat = $("prixAchat").value === "" ? null : LDB.numPositif($("prixAchat").value);
      if ($("prixAchat").value !== "" && prixAchat === null) { statut("Le prix d'achat est invalide.", false); return; }
      LDB.Fiche.ecrire(lireForm());
      LDB.Couts.ecrire({ achat: prixAchat, fraisUsage: LDB.Couts.lire().fraisUsage });
      statut("Fiche enregistrée", true);
      if (LDB.NAS.actif()) LDB.NAS.pousser();
    });

    remplirSelectTypes();
    remplirSelectEquipCharge();
    ["ch-quantite", "ch-poids"].forEach(function (id) { $(id).addEventListener("input", majPoidsTotal); });

    $("btn-ajouter-ligne").addEventListener("click", ouvrirLigne);
    $("btn-ligne-annuler").addEventListener("click", fermerLigne);
    $("ligne-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      const equip = $("ch-equip").value;
      const quantite = LDB.numPositif($("ch-quantite").value);
      const poids = LDB.num($("ch-poids").value);
      if (!LDB.TYPES_EQUIP_CELLULE.some(function (t) { return t.id === equip; })) { statutCharge("Choisissez un équipement.", false); return; }
      if (quantite === null || quantite < 1) { statutCharge("Quantité invalide.", false); return; }
      if (poids === null || poids < 0) { statutCharge("Poids unitaire invalide.", false); return; }
      LDB.Charge.lignes.enregistrer({
        id: LDB.nouvelId(), equipement: equip, quantite: quantite,
        comprisPvom: $("ch-compris").checked, poidsUnitaire: poids
      });
      fermerLigne();
      rendreCharge();
      statutCharge("Ligne enregistrée", true);
      if (LDB.NAS.actif()) LDB.NAS.pousser();
    });
    $("charge-body").addEventListener("click", function (ev) {
      const btn = ev.target.closest("button[data-suppr-ligne]");
      if (!btn) return;
      if (confirm("Supprimer cette ligne ?")) {
        LDB.Charge.lignes.supprimer(btn.getAttribute("data-suppr-ligne"));
        rendreCharge();
        if (LDB.NAS.actif()) LDB.NAS.pousser();
      }
    });

    $("btn-ajouter-equip").addEventListener("click", function () { fermerFormEquip(); ouvrirFormulaire("equip-carte", "eq-type"); });
    $("btn-eq-annuler").addEventListener("click", fermerFormEquip);
    $("equip-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      const type = $("eq-type").value;
      if (!type) { statutCellule("Le type est obligatoire.", false); return; }
      const modif = !!editionEquipId;
      LDB.Cellule.equipements.enregistrer({
        id: editionEquipId || LDB.nouvelId(),
        type: type,
        marque: $("eq-marque").value,
        modele: $("eq-modele").value,
        largeur: $("eq-largeur").value,
        longueur: $("eq-longueur").value,
        hauteur: $("eq-hauteur").value,
        litrage: $("eq-litrage").value,
        numeroSerie: $("eq-serie").value,
        garantie: $("eq-garantie").value
      });
      fermerFormEquip();
      rendreEquipements();
      statutCellule(modif ? "Équipement modifié" : "Équipement ajouté", true);
      if (LDB.NAS.actif()) LDB.NAS.pousser();
    });
    $("equipements-body").addEventListener("click", function (ev) {
      const t = ev.target.closest("button");
      if (!t) return;
      if (t.hasAttribute("data-edit-equip")) {
        const e = LDB.Cellule.equipements.lister().find(function (x) { return x.id === t.getAttribute("data-edit-equip"); });
        if (e) remplirFormEquip(e);
        return;
      }
      if (t.hasAttribute("data-suppr-equip") && confirm("Supprimer cet équipement ?")) {
        LDB.Cellule.equipements.supprimer(t.getAttribute("data-suppr-equip"));
        if (editionEquipId === t.getAttribute("data-suppr-equip")) fermerFormEquip();
        rendreEquipements();
        if (LDB.NAS.actif()) LDB.NAS.pousser();
      }
    });

    rendreEquipements();
    rendreCharge();
    if (LDB.NAS.actif()) {
      LDB.NAS.synchroniser().then(function (r) {
        if (r && r.ok && r.action === "telecharge") {
          remplir(LDB.Fiche.lire());
          rendreEquipements();
          rendreCharge();
        }
      });
    }
  }

  document.addEventListener("DOMContentLoaded", initialiser);
})();
