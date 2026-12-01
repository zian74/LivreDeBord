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

  let editionEquipId = null;
  let editionGazId = null;

  function statutCellule(msg, ok) {
    const el = $("cellule-statut");
    if (!el) return;
    el.textContent = msg;
    el.className = "nas-statut" + (ok ? " ok" : " ko");
  }

  function carte(label, valeur, sous) {
    return '<div class="stat"><span class="stat-valeur">' + LDB.echapper(valeur) + '</span><span class="stat-label">' + LDB.echapper(label) + "</span>" + (sous ? '<span class="stat-sous">' + LDB.echapper(sous) + "</span>" : "") + "</div>";
  }

  function fmtGr(n) {
    return n === null || n === undefined || isNaN(Number(n)) ? "—" : Number(n).toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + " gr";
  }

  function fmtKg(gr) {
    return gr === null || gr === undefined || isNaN(Number(gr)) ? "—" : (Number(gr) / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 2 }) + " kg";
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

  function fermerFormGaz() {
    editionGazId = null;
    $("gaz-form").reset();
    $("gaz-titre").textContent = "Ajouter un appareil";
    $("btn-gz-enregistrer").textContent = "Enregistrer";
    $("gaz-form-carte").hidden = true;
  }

  function remplirFormGaz(a) {
    editionGazId = a.id;
    $("gz-nom").value = a.nom || "";
    $("gz-conso").value = a.consoGrH === null ? "" : a.consoGrH;
    $("gz-heures").value = a.heuresParJour === null ? "" : a.heuresParJour;
    $("gaz-titre").textContent = "Modifier l'appareil";
    $("btn-gz-enregistrer").textContent = "Enregistrer les modifications";
    ouvrirFormulaire("gaz-form-carte", "gz-nom");
  }

  function rendreGaz() {
    const appareils = LDB.Cellule.consoGaz.lister();
    const res = LDB.calculGaz(appareils, LDB.Gaz.lyres.lire());
    $("gaz-vide").hidden = appareils.length > 0;
    const body = $("gaz-body");
    body.innerHTML = "";
    appareils.forEach(function (a) {
      const tr = document.createElement("tr");
      tr.innerHTML =
        "<td>" + LDB.echapper(a.nom || "—") + "</td>" +
        "<td>" + (a.consoGrH === null ? "—" : a.consoGrH + " gr/h") + "</td>" +
        "<td>" + (a.heuresParJour === null ? "—" : a.heuresParJour + " h") + "</td>" +
        "<td>" + fmtGr(res.parAppareil[a.id] || 0) + "/j</td>" +
        '<td><button type="button" class="btn petit icone" data-edit-gaz="' + LDB.echapper(a.id) + '" title="Modifier" aria-label="Modifier">' + LDB.ICONE_CRAYON + '</button> ' +
        '<button type="button" class="btn petit danger icone" data-suppr-gaz="' + LDB.echapper(a.id) + '" title="Supprimer" aria-label="Supprimer">' + LDB.ICONE_POUBELLE + "</button></td>";
      body.appendChild(tr);
    });
    $("gaz-resultats").innerHTML =
      carte("Consommation totale (gr/h)", fmtGr(res.consoGrH), "tous les appareils allumés") +
      carte("Consommation / jour (gr/j)", fmtGr(res.consoGrJour), appareils.length + " appareil(s) renseigné(s)");
    rendreBouteilles(res);
  }

  function carteLyre(nom, infos) {
    const pct = infos.niveauPct === null ? "—" : infos.niveauPct + " %";
    const sous = infos.autonomieHeures !== null
      ? "autonomie : " + LDB.fmtHeures(infos.autonomieHeures) + (infos.autonomieJours !== null ? " (≈ " + infos.autonomieJours.toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + " j)" : "")
      : "renseignez les appareils et le niveau";
    return carte(nom + " — capacité restante", pct, "gaz restant : " + fmtKg(infos.gazRestantGr) + " · " + sous);
  }

  function rendreBouteilles(res) {
    const lyres = LDB.Gaz.lyres.lire();
    $("lyre1-niveau").value = lyres.lyre1.niveauPct === null ? "" : lyres.lyre1.niveauPct;
    $("lyre2-niveau").value = lyres.lyre2.niveauPct === null ? "" : lyres.lyre2.niveauPct;
    const r = res || LDB.calculGaz(LDB.Cellule.consoGaz.lister(), lyres);
    $("bouteilles-resultats").innerHTML = carteLyre("Lyre 1", r.lyre1) + carteLyre("Lyre 2", r.lyre2);
  }

  function rendreCellule() {
    rendreEquipements();
    rendreGaz();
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
      rendreCellule();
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
        rendreCellule();
        if (LDB.NAS.actif()) LDB.NAS.pousser();
      }
    });

    $("btn-ajouter-gaz").addEventListener("click", function () { fermerFormGaz(); ouvrirFormulaire("gaz-form-carte", "gz-nom"); });
    $("btn-gz-annuler").addEventListener("click", fermerFormGaz);
    $("gaz-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      const nom = $("gz-nom").value.trim();
      const conso = LDB.numPositif($("gz-conso").value);
      const heures = LDB.numPositif($("gz-heures").value);
      if (!nom) { statutCellule("Le nom de l'équipement est obligatoire.", false); return; }
      if (conso === null || conso <= 0) { statutCellule("Consommation en gr/h invalide.", false); return; }
      if (heures === null) { statutCellule("Heures d'utilisation invalides.", false); return; }
      const modif = !!editionGazId;
      LDB.Cellule.consoGaz.enregistrer({ id: editionGazId || LDB.nouvelId(), nom: nom, consoGrH: conso, heuresParJour: heures });
      fermerFormGaz();
      rendreCellule();
      statutCellule(modif ? "Appareil modifié" : "Appareil ajouté", true);
      if (LDB.NAS.actif()) LDB.NAS.pousser();
    });
    $("gaz-body").addEventListener("click", function (ev) {
      const t = ev.target.closest("button");
      if (!t) return;
      if (t.hasAttribute("data-edit-gaz")) {
        const a = LDB.Cellule.consoGaz.lister().find(function (x) { return x.id === t.getAttribute("data-edit-gaz"); });
        if (a) remplirFormGaz(a);
        return;
      }
      if (t.hasAttribute("data-suppr-gaz") && confirm("Supprimer cet appareil ?")) {
        LDB.Cellule.consoGaz.supprimer(t.getAttribute("data-suppr-gaz"));
        if (editionGazId === t.getAttribute("data-suppr-gaz")) fermerFormGaz();
        rendreCellule();
        if (LDB.NAS.actif()) LDB.NAS.pousser();
      }
    });

    $("bouteilles-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      const l = LDB.Gaz.lyres.lire();
      LDB.Gaz.lyres.ecrire({
        lyre1: { datePeremption: l.lyre1.datePeremption, note: l.lyre1.note, niveauPct: $("lyre1-niveau").value },
        lyre2: { datePeremption: l.lyre2.datePeremption, note: l.lyre2.note, niveauPct: $("lyre2-niveau").value }
      });
      rendreCellule();
      statutCellule("Niveaux enregistrés", true);
      if (LDB.NAS.actif()) LDB.NAS.pousser();
    });

    rendreCellule();
    if (LDB.NAS.actif()) {
      LDB.NAS.synchroniser().then(function (r) {
        if (r && r.ok && r.action === "telecharge") {
          remplir(LDB.Fiche.lire());
          rendreCellule();
        }
      });
    }
  }

  document.addEventListener("DOMContentLoaded", initialiser);
})();
