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

  function initialiser() {
    LDB.lierOnglets();
    remplir(LDB.Fiche.lire());
    ["ptac", "pvom"].forEach(function (id) { $(id).addEventListener("input", majChargeUtile); });
    $("fiche-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      LDB.Fiche.ecrire(lireForm());
      statut("Fiche enregistrée", true);
      if (LDB.NAS.actif()) LDB.NAS.pousser();
    });

    remplirSelectTypes();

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
    if (LDB.NAS.actif()) {
      LDB.NAS.synchroniser().then(function (r) {
        if (r && r.ok && r.action === "telecharge") {
          remplir(LDB.Fiche.lire());
          rendreEquipements();
        }
      });
    }
  }

  document.addEventListener("DOMContentLoaded", initialiser);
})();
