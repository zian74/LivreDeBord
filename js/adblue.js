(function () {
  const $ = function (id) { return document.getElementById(id); };

  function statut(msg, ok) {
    const el = $("adblue-statut");
    if (!el) return;
    el.textContent = msg;
    el.className = "nas-statut" + (ok ? " ok" : " ko");
  }

  function fmtL(n) {
    return n === null || n === undefined || isNaN(Number(n)) ? "—" : Number(n).toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + " L";
  }

  function fmtL100(n) {
    return n === null || n === undefined || isNaN(Number(n)) ? "—" : Number(n).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " L/100km";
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

  function rendre() {
    const entrees = LDB.Adblue.lister();
    const kmActuel = LDB.kmActuelGlobal();
    const stats = LDB.statsAdblue(entrees, kmActuel);
    $("km-actuel").textContent = kmActuel !== null ? LDB.fmtKm(kmActuel) : "—";
    $("km-depuis-dernier").textContent = stats.kmDepuisDernier !== null ? LDB.fmtKm(stats.kmDepuisDernier) : "—";

    $("adblue-resume").innerHTML =
      carte("Pleins saisis", String(stats.nb)) +
      carte("Prix moyen de l'AdBlue", stats.prixMoyenL !== null ? LDB.fmtEuros(stats.prixMoyenL) + "/L" : "—", stats.litresTotal > 0 ? fmtL(stats.litresTotal) + " au total" : "") +
      carte("Consommation moyenne", fmtL100(stats.consoGlobaleL100), "L/100 km") +
      carte("Coût total AdBlue", LDB.fmtEuros(stats.coutTotal));

    const annees = Object.keys(stats.parAnnee).sort(function (a, b) { return b.localeCompare(a); });
    $("adblue-annees-vide").hidden = annees.length > 0;
    const maxL = Math.max.apply(null, annees.map(function (a) { return stats.parAnnee[a].litres; }).concat([1]));
    $("adblue-annees").innerHTML = annees.map(function (a) {
      const p = stats.parAnnee[a];
      const pct = Math.round((p.litres / maxL) * 100);
      return (
        '<div class="barre-ligne">' +
          '<span class="barre-titre">' + LDB.echapper(a) + "</span>" +
          '<span class="barre-piste"><span class="barre-remplissage" style="width:' + pct + '%"></span></span>' +
          '<span class="barre-valeur">' + LDB.echapper(fmtL(p.litres) + (p.consoL100 !== null ? " · conso " + fmtL100(p.consoL100) : "")) + "</span>" +
        "</div>"
      );
    }).join("");

    const trie = entrees.slice().sort(function (a, b) {
      return String(b.date || "").localeCompare(String(a.date || "")) || (Number(b.km) || 0) - (Number(a.km) || 0);
    });
    $("adblue-vide").hidden = trie.length > 0;
    const liste = $("adblue-liste");
    liste.innerHTML = "";
    trie.forEach(function (e) {
      const el = document.createElement("article");
      el.className = "sejour";
      el.innerHTML =
        '<div class="sejour-titre"><h3>' + LDB.fmtDate(e.date) + "</h3>" +
        '<span class="badge">' + fmtL(e.litres) + "</span>" +
        '<span class="badge meteo">' + LDB.fmtKm(e.km) + "</span>" +
        (e.prixTotal !== null ? '<span class="badge">' + LDB.fmtEuros(e.prixTotal) + "</span>" : "") + "</div>" +
        '<dl class="sejour-chiffres">' +
          "<div><dt>Km depuis ce plein</dt><dd>" + (stats.kmParEntree[e.id] !== null && stats.kmParEntree[e.id] !== undefined ? LDB.fmtKm(stats.kmParEntree[e.id]) : "—") + "</dd></div>" +
        "</dl>" +
        '<div class="actions"><button type="button" class="btn petit danger icone" data-id="' + LDB.echapper(e.id) + '" title="Supprimer" aria-label="Supprimer">' + LDB.ICONE_POUBELLE + "</button></div>";
      liste.appendChild(el);
    });
  }

  function ouvrirCarte() {
    $("adblue-carte").hidden = false;
    $("adblue-carte").scrollIntoView({ behavior: "smooth", block: "start" });
    $("a-date").focus();
  }

  function fermerCarte() {
    $("adblue-form").reset();
    $("adblue-carte").hidden = true;
  }

  function initialiser() {
    $("btn-nouveau-plein").addEventListener("click", function () {
      fermerCarte();
      ouvrirCarte();
    });

    $("adblue-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      const date = $("a-date").value;
      const litres = LDB.num($("a-litres").value);
      const prix = $("a-prix").value === "" ? null : LDB.numPositif($("a-prix").value);
      const km = LDB.num($("a-km").value);
      if (!date) { statut("La date est obligatoire.", false); return; }
      if (litres === null || litres <= 0) { statut("Quantité en L invalide.", false); return; }
      if ($("a-prix").value !== "" && prix === null) { statut("Le prix total est invalide.", false); return; }
      if (km === null || km < 0) { statut("Kilométrage invalide.", false); return; }
      LDB.Adblue.enregistrer({ id: LDB.nouvelId(), date: date, litres: litres, prixTotal: prix, km: km });
      fermerCarte();
      rendre();
      statut("Plein enregistré", true);
      if (LDB.NAS.actif()) LDB.NAS.pousser();
    });

    $("adblue-liste").addEventListener("click", function (ev) {
      const btn = ev.target.closest("button[data-id]");
      if (!btn) return;
      if (confirm("Supprimer ce plein ?")) {
        LDB.Adblue.supprimer(btn.getAttribute("data-id"));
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
