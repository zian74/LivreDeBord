(function () {
  const $ = function (id) { return document.getElementById(id); };

  function statut(msg, ok) {
    const el = $("carbu-statut");
    if (!el) return;
    el.textContent = msg;
    el.className = "nas-statut" + (ok ? " ok" : " ko");
  }

  function fmtL(n) {
    return n === null || n === undefined || isNaN(Number(n)) ? "—" : Number(n).toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + " L";
  }

  function fmtL100(n) {
    return n === null || n === undefined || isNaN(Number(n)) ? "—" : Number(n).toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 2 }) + " L/100km";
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
    const entrees = LDB.Carburant.lister();
    const stats = LDB.statsCarburant(entrees);
    const kmActuel = LDB.kmActuelGlobal();
    $("km-actuel").textContent = kmActuel !== null ? LDB.fmtKm(kmActuel) : "—";

    $("carbu-resume").innerHTML =
      carte("Pleins saisis", String(stats.nb)) +
      carte("Prix moyen du carburant", stats.prixMoyenL !== null ? LDB.fmtEuros(stats.prixMoyenL) + "/L" : "—", stats.litresTotal > 0 ? fmtL(stats.litresTotal) + " au total" : "") +
      carte("Consommation moyenne", fmtL100(stats.consoGlobaleL100), "sur les pleins complets") +
      carte("Coût total carburant", LDB.fmtEuros(stats.coutTotal));

    const annees = Object.keys(stats.parAnnee).sort(function (a, b) { return b.localeCompare(a); });
    $("carbu-annees-vide").hidden = annees.length > 0;
    const maxL = Math.max.apply(null, annees.map(function (a) { return stats.parAnnee[a].litres; }).concat([1]));
    $("carbu-annees").innerHTML = annees.map(function (a) {
      const p = stats.parAnnee[a];
      const pct = Math.round((p.litres / maxL) * 100);
      return (
        '<div class="barre-ligne">' +
          '<span class="barre-titre">' + LDB.echapper(a) + "</span>" +
          '<span class="barre-piste"><span class="barre-remplissage" style="width:' + pct + '%"></span></span>' +
          '<span class="barre-valeur">' + LDB.echapper(fmtL100(p.consoL100) + " · " + fmtL(p.litres) + " · coût " + LDB.fmtEuros(p.cout) + (p.km > 0 ? " · " + LDB.fmtKm(p.km) : "")) + "</span>" +
        "</div>"
      );
    }).join("");

    const trie = entrees.slice().sort(function (a, b) {
      return String(b.date || "").localeCompare(String(a.date || "")) || (Number(b.km) || 0) - (Number(a.km) || 0);
    });
    $("carbu-vide").hidden = trie.length > 0;
    const liste = $("carbu-liste");
    liste.innerHTML = "";
    trie.forEach(function (e) {
      const el = document.createElement("article");
      el.className = "sejour";
      const prixL = e.litres > 0 && e.prixTotal !== null ? e.prixTotal / e.litres : null;
      const conso = stats.consoParEntree[e.id];
      el.innerHTML =
        '<div class="sejour-titre"><h3>' + LDB.fmtDate(e.date) + "</h3>" +
        '<span class="badge">' + fmtL(e.litres) + "</span>" +
        '<span class="badge meteo">' + LDB.fmtKm(e.km) + "</span></div>" +
        '<dl class="sejour-chiffres">' +
          "<div><dt>Prix total</dt><dd>" + LDB.fmtEuros(e.prixTotal) + "</dd></div>" +
          "<div><dt>Prix au litre</dt><dd>" + (prixL !== null ? LDB.fmtEuros(prixL) + "/L" : "—") + "</dd></div>" +
          "<div><dt>Conso (depuis plein précédent)</dt><dd>" + fmtL100(conso) + "</dd></div>" +
        "</dl>" +
        '<div class="actions"><button type="button" class="btn petit danger icone" data-id="' + LDB.echapper(e.id) + '" title="Supprimer" aria-label="Supprimer">' + LDB.ICONE_POUBELLE + "</button></div>";
      liste.appendChild(el);
    });
  }

  function ouvrirCarte() {
    $("carbu-carte").hidden = false;
    $("carbu-carte").scrollIntoView({ behavior: "smooth", block: "start" });
    $("c-date").focus();
  }

  function fermerCarte() {
    $("carbu-form").reset();
    $("carbu-carte").hidden = true;
  }

  function initialiser() {
    $("btn-nouveau-plein").addEventListener("click", function () {
      fermerCarte();
      ouvrirCarte();
    });

    $("carbu-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      const date = $("c-date").value;
      const litres = LDB.num($("c-litres").value);
      const prix = LDB.num($("c-prix").value);
      const km = LDB.num($("c-km").value);
      if (!date) { statut("La date est obligatoire.", false); return; }
      if (litres === null || litres <= 0) { statut("Quantité en L invalide.", false); return; }
      if (prix === null || prix < 0) { statut("Prix total invalide.", false); return; }
      if (km === null || km < 0) { statut("Kilométrage invalide.", false); return; }
      LDB.Carburant.enregistrer({ id: LDB.nouvelId(), date: date, litres: litres, prixTotal: prix, km: km });
      fermerCarte();
      rendre();
      statut("Plein enregistré", true);
      if (LDB.NAS.actif()) LDB.NAS.pousser();
    });

    $("carbu-liste").addEventListener("click", function (ev) {
      const btn = ev.target.closest("button[data-id]");
      if (!btn) return;
      if (confirm("Supprimer ce plein ?")) {
        LDB.Carburant.supprimer(btn.getAttribute("data-id"));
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
