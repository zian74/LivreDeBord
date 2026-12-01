window.LDB = window.LDB || {};

LDB.echapper = function (texte) {
  return String(texte == null ? "" : texte)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
};

LDB.fmtDate = function (iso) {
  if (!iso) return "—";
  const parties = iso.split("-");
  if (parties.length !== 3) return iso;
  return parties[2] + "/" + parties[1] + "/" + parties[0];
};

LDB.fmtKm = function (n) {
  if (n === null || n === undefined || isNaN(Number(n))) return "—";
  return Number(n).toLocaleString("fr-FR") + " km";
};

LDB.fmtDuree = function (jours) {
  if (jours === null || jours === undefined) return "—";
  return jours + (jours > 1 ? " jours" : " jour");
};

LDB.fmtNuits = function (nuits) {
  if (nuits === null || nuits === undefined) return "—";
  return nuits + (nuits > 1 ? " nuits" : " nuit");
};

LDB.PAGES = [
  { id: "sejours", href: "index.html", label: "Séjours" },
  { id: "tbo", href: "stats.html", label: "Tableau de bord" },
  { id: "donnees-techniques", href: "donnees-techniques.html", label: "Données techniques" },
  { id: "autonomie-electrique", href: "autonomie-electrique.html", label: "Autonomie élec." },
  { id: "entretient", href: "carnet-entretient.html", label: "Carnet d'entretient" },
  { id: "carburant", href: "carburant.html", label: "Carburant" },
  { id: "adblue", href: "adblue.html", label: "AdBlue" },
  { id: "pneumatique", href: "pneumatique.html", label: "Pneumatique" },
  { id: "gaz", href: "gaz.html", label: "Gaz" },
  { id: "parametres", href: "parametres.html", label: "Paramètres" }
];

LDB.rendreNav = function () {
  const nav = document.querySelector(".app-nav");
  if (!nav) return;
  const parFichier = {};
  LDB.PAGES.forEach(function (p) { parFichier[p.href] = p.id; });
  const fichier = location.pathname.split("/").pop() || "index.html";
  const id = nav.getAttribute("data-page") || parFichier[fichier] || "sejours";
  nav.innerHTML = LDB.PAGES.map(function (p) {
    const actif = p.id === id;
    return '<a href="' + p.href + '"' + (actif ? ' class="active" aria-current="page"' : "") + ">" + LDB.echapper(p.label) + "</a>";
  }).join("");
};

if (typeof document !== "undefined") {
  document.addEventListener("DOMContentLoaded", LDB.rendreNav);
}

if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
  window.addEventListener("load", function () {
    navigator.serviceWorker.register("sw.js").catch(function () {});
  });
}
