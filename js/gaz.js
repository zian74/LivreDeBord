(function () {
  const $ = function (id) { return document.getElementById(id); };

  const BADGES = { ok: "OK", bientot: "Expire bientôt", perimee: "Périmée" };
  let editionGazId = null;
  let editionRechargeId = null;

  function statut(msg, ok) {
    const el = $("gaz-statut");
    if (!el) return;
    el.textContent = msg;
    el.className = "nas-statut" + (ok ? " ok" : " ko");
  }

  function statutBouteilles(msg, ok) {
    const el = $("bouteilles-statut");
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

  function rendreLyres() {
    const lyres = LDB.Gaz.lyres.lire();
    $("lyre1-date").value = lyres.lyre1.datePeremption || "";
    $("lyre2-date").value = lyres.lyre2.datePeremption || "";
    $("badge-lyre1").innerHTML = badgePeremption(lyres.lyre1.datePeremption);
    $("badge-lyre2").innerHTML = badgePeremption(lyres.lyre2.datePeremption);
  }

  function rendreResumeRecharges() {
    const s = LDB.statsRecharges(LDB.Gaz.recharges.lister());
    $("gaz-resume").innerHTML =
      carte("Nombre de recharges", String(s.nb)) +
      carte("Prix moyen de la recharge", s.prixMoyen !== null ? LDB.fmtEuros(s.prixMoyen) : "—", s.nbAvecPrix > 0 ? "sur " + s.nbAvecPrix + " recharge(s) tarifée(s)" : "") +
      carte("Coût total gaz", LDB.fmtEuros(s.coutTotal));
  }

  function renumeroterEtPersister() {
    const renumerotées = LDB.renumeroterRecharges(LDB.Gaz.recharges.lister());
    LDB.Gaz.recharges.remplacerTout(renumerotées);
    return renumerotées;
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
        "<td>n° " + LDB.echapper(r.numero || "—") + "</td>" +
        "<td>Bouteille " + LDB.echapper(r.bouteille || "1") + "</td>" +
        "<td>" + LDB.fmtDate(r.dateMiseEnService) + "</td>" +
        "<td>" + (age !== null && age >= 0 ? age + " j" : "—") + "</td>" +
        "<td>" + LDB.fmtEuros(r.prix) + "</td>" +
        '<td><button type="button" class="btn petit icone" data-edit-recharge="' + LDB.echapper(r.id) + '" title="Modifier" aria-label="Modifier">' + LDB.ICONE_CRAYON + "</button> " +
        '<button type="button" class="btn petit danger icone" data-id="' + LDB.echapper(r.id) + '" title="Supprimer" aria-label="Supprimer">' + LDB.ICONE_POUBELLE + "</button></td>";
      body.appendChild(tr);
    });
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

  function ouvrirFormulaire(carteId, focusId) {
    const c = $(carteId);
    c.hidden = false;
    c.scrollIntoView({ behavior: "smooth", block: "start" });
    $(focusId).focus();
  }

  function fermerFormGaz() {
    editionGazId = null;
    $("gaz-form").reset();
    $("gz-actif").checked = true;
    $("gaz-titre").textContent = "Ajouter un appareil";
    $("btn-gz-enregistrer").textContent = "Enregistrer";
    $("gaz-form-carte").hidden = true;
  }

  function remplirFormGaz(a) {
    editionGazId = a.id;
    $("gz-nom").value = a.nom || "";
    $("gz-conso").value = a.consoGrH === null ? "" : a.consoGrH;
    $("gz-heures").value = a.heuresParJour === null ? "" : a.heuresParJour;
    $("gz-actif").checked = a.actif !== false;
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
        '<td><input type="checkbox" data-toggle-gaz="' + LDB.echapper(a.id) + '"' + (a.actif !== false ? " checked" : "") + ' aria-label="Inclure dans le calcul"></td>' +
        "<td>" + LDB.echapper(a.nom || "—") + "</td>" +
        "<td>" + (a.consoGrH === null ? "—" : a.consoGrH + " gr/h") + "</td>" +
        "<td>" + (a.heuresParJour === null ? "—" : a.heuresParJour + " h") + "</td>" +
        "<td>" + fmtGr(res.parAppareil[a.id] || 0) + "/j</td>" +
        '<td><button type="button" class="btn petit icone" data-edit-gaz="' + LDB.echapper(a.id) + '" title="Modifier" aria-label="Modifier">' + LDB.ICONE_CRAYON + '</button> ' +
        '<button type="button" class="btn petit danger icone" data-suppr-gaz="' + LDB.echapper(a.id) + '" title="Supprimer" aria-label="Supprimer">' + LDB.ICONE_POUBELLE + "</button></td>";
      body.appendChild(tr);
    });
    $("gaz-resultats").innerHTML =
      carte("Consommation totale (gr/h)", fmtGr(res.consoGrH), "tous les appareils inclus allumés") +
      carte("Consommation / jour (gr/j)", fmtGr(res.consoGrJour), res.nbActifs + " / " + appareils.length + " appareil(s) inclus");
    return res;
  }

  function carteBouteille(nom, infos) {
    const pct = infos.niveauPct === null ? "—" : infos.niveauPct + " %";
    const sous = infos.autonomieHeures !== null
      ? "autonomie : " + LDB.fmtHeures(infos.autonomieHeures) + (infos.autonomieJours !== null ? " (≈ " + infos.autonomieJours.toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + " j)" : "")
      : "renseignez les appareils et le niveau";
    return carte(nom + " — capacité restante", pct, "gaz restant : " + fmtKg(infos.gazRestantGr) + " · " + sous);
  }

  function carteTotal(total) {
    const sous = total.gazRestantGr !== null
      ? "gaz restant total : " + fmtKg(total.gazRestantGr) + (total.autonomieJours !== null ? " · ≈ " + total.autonomieJours.toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + " j" : "")
      : "renseignez le niveau des bouteilles";
    return carte("Autonomie restante (2 bouteilles)", total.autonomieHeures !== null ? LDB.fmtHeures(total.autonomieHeures) : "—", sous);
  }

  function rendreBouteilles(res) {
    const lyres = LDB.Gaz.lyres.lire();
    $("bouteille1-niveau").value = lyres.lyre1.niveauPct === null ? "" : lyres.lyre1.niveauPct;
    $("bouteille2-niveau").value = lyres.lyre2.niveauPct === null ? "" : lyres.lyre2.niveauPct;
    const r = res || LDB.calculGaz(LDB.Cellule.consoGaz.lister(), lyres);
    $("bouteilles-resultats").innerHTML = carteBouteille("Bouteille 1", r.lyre1) + carteBouteille("Bouteille 2", r.lyre2) + carteTotal(r.total);
  }

  function rendreAutonomie() {
    const res = rendreGaz();
    rendreBouteilles(res);
  }

  function remplirFormRecharge(r) {
    editionRechargeId = r.id;
    $("r-bouteille").value = r.bouteille === "2" ? "2" : "1";
    $("r-date").value = r.dateMiseEnService || "";
    $("r-prix").value = r.prix === null || r.prix === undefined ? "" : r.prix;
    $("recharge-titre").textContent = "Modifier la recharge n° " + (r.numero || "—");
    $("btn-recharge-enregistrer").textContent = "Enregistrer les modifications";
    const carte = $("recharge-carte");
    carte.hidden = false;
    carte.scrollIntoView({ behavior: "smooth", block: "start" });
    $("r-bouteille").focus();
  }

  function fermerFormRecharge() {
    editionRechargeId = null;
    $("recharge-form").reset();
    $("recharge-titre").textContent = "Ajouter une recharge";
    $("btn-recharge-enregistrer").textContent = "Enregistrer";
    $("recharge-carte").hidden = true;
  }

  function rendre() {
    rendreLyres();
    rendreRecharges();
    rendreResumeRecharges();
    rendreAutonomie();
  }

  function initialiser() {
    LDB.lierOnglets();

    $("lyres-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      const l = LDB.Gaz.lyres.lire();
      LDB.Gaz.lyres.ecrire({
        lyre1: { datePeremption: $("lyre1-date").value, note: l.lyre1.note, niveauPct: l.lyre1.niveauPct },
        lyre2: { datePeremption: $("lyre2-date").value, note: l.lyre2.note, niveauPct: l.lyre2.niveauPct }
      });
      rendreLyres();
      rendreAutonomie();
      statut("Lyres enregistrées", true);
      if (LDB.NAS.actif()) LDB.NAS.pousser();
    });

    $("btn-ajouter-recharge").addEventListener("click", function () {
      fermerFormRecharge();
      const carte = $("recharge-carte");
      carte.hidden = false;
      carte.scrollIntoView({ behavior: "smooth", block: "start" });
      $("r-bouteille").focus();
    });
    $("btn-recharge-annuler").addEventListener("click", fermerFormRecharge);

    $("recharge-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      const date = $("r-date").value;
      if (!date) { statut("La date de mise en service est obligatoire.", false); return; }
      const prix = $("r-prix").value === "" ? null : LDB.numPositif($("r-prix").value);
      if ($("r-prix").value !== "" && prix === null) { statut("Le prix de la recharge est invalide.", false); return; }
      const bouteille = $("r-bouteille").value === "2" ? "2" : "1";
      const modif = !!editionRechargeId;
      const id = editionRechargeId || LDB.nouvelId();
      LDB.Gaz.recharges.enregistrer({ id: id, numero: null, bouteille: bouteille, dateMiseEnService: date, prix: prix });
      const renumerotées = renumeroterEtPersister();
      const enregistree = renumerotées.find(function (r) { return r.id === id; });
      const numero = enregistree ? String(enregistree.numero) : "—";
      const l = LDB.Gaz.lyres.lire();
      const maj = {
        lyre1: { datePeremption: l.lyre1.datePeremption, note: l.lyre1.note, niveauPct: l.lyre1.niveauPct },
        lyre2: { datePeremption: l.lyre2.datePeremption, note: l.lyre2.note, niveauPct: l.lyre2.niveauPct }
      };
      maj["lyre" + bouteille].niveauPct = 100;
      LDB.Gaz.lyres.ecrire(maj);
      fermerFormRecharge();
      rendre();
      statut(modif ? "Recharge n° " + numero + " modifiée" : "Recharge n° " + numero + " enregistrée", true);
      statutBouteilles("Bouteille " + bouteille + " passée à 100 %", true);
      if (LDB.NAS.actif()) LDB.NAS.pousser();
    });

    $("recharges-body").addEventListener("click", function (ev) {
      const btn = ev.target.closest("button");
      if (!btn) return;
      if (btn.hasAttribute("data-edit-recharge")) {
        const r = LDB.Gaz.recharges.lister().find(function (x) { return x.id === btn.getAttribute("data-edit-recharge"); });
        if (r) remplirFormRecharge(r);
        return;
      }
      if (btn.hasAttribute("data-id") && confirm("Supprimer cette recharge ?")) {
        LDB.Gaz.recharges.supprimer(btn.getAttribute("data-id"));
        renumeroterEtPersister();
        rendreRecharges();
        rendreResumeRecharges();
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
      if (!nom) { statutBouteilles("Le nom de l'équipement est obligatoire.", false); return; }
      if (conso === null || conso <= 0) { statutBouteilles("Consommation en gr/h invalide.", false); return; }
      if (heures === null) { statutBouteilles("Heures d'utilisation invalides.", false); return; }
      const modif = !!editionGazId;
      LDB.Cellule.consoGaz.enregistrer({ id: editionGazId || LDB.nouvelId(), nom: nom, actif: $("gz-actif").checked, consoGrH: conso, heuresParJour: heures });
      fermerFormGaz();
      rendreAutonomie();
      statutBouteilles(modif ? "Appareil modifié" : "Appareil ajouté", true);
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
        rendreAutonomie();
        if (LDB.NAS.actif()) LDB.NAS.pousser();
      }
    });
    $("gaz-body").addEventListener("change", function (ev) {
      const cb = ev.target.closest('input[data-toggle-gaz]');
      if (!cb) return;
      const a = LDB.Cellule.consoGaz.lister().find(function (x) { return x.id === cb.getAttribute("data-toggle-gaz"); });
      if (!a) return;
      a.actif = cb.checked;
      LDB.Cellule.consoGaz.enregistrer(a);
      rendreAutonomie();
      if (LDB.NAS.actif()) LDB.NAS.pousser();
    });

    $("bouteilles-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      const l = LDB.Gaz.lyres.lire();
      LDB.Gaz.lyres.ecrire({
        lyre1: { datePeremption: l.lyre1.datePeremption, note: l.lyre1.note, niveauPct: $("bouteille1-niveau").value },
        lyre2: { datePeremption: l.lyre2.datePeremption, note: l.lyre2.note, niveauPct: $("bouteille2-niveau").value }
      });
      rendreAutonomie();
      statutBouteilles("Niveaux enregistrés", true);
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
