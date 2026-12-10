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

LDB.fmtHeures = function (h) {
  if (h === null || h === undefined || isNaN(Number(h))) return "—";
  const total = Number(h);
  const hh = Math.floor(total);
  const mm = Math.round((total - hh) * 60);
  return hh + " h " + String(mm).padStart(2, "0") + " min";
};

LDB.fmtEuros = function (n) {
  if (n === null || n === undefined || isNaN(Number(n))) return "—";
  return Number(n).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
};

LDB.ICONE_CRAYON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>';

LDB.ICONE_POUBELLE = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>';

function iconeNav(d) {
  return '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="' + d + '"/></svg>';
}

LDB.PAGES = [
  { id: "tbo", href: "stats.html", label: "Tableau de bord", icone: iconeNav("M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z") },
  { id: "sejours", href: "index.html", label: "Séjours", icone: iconeNav("M20.5 3l-.16.03L15 5.1 9 3 3.36 4.9c-.21.07-.36.25-.36.48V20.5c0 .28.22.5.5.5l.16-.03L9 18.9l6 2.1 5.64-1.9c.21-.07.36-.25.36-.48V3.5c0-.28-.22-.5-.5-.5zM15 19l-6-2.11V5l6 2.11V19z") },
  { id: "entretient", href: "carnet-entretient.html", label: "Carnet d'entretient", icone: iconeNav("M22.7 19l-9.1-9.1c.9-2.3.4-5-1.5-6.9-2-2-5-2.4-7.4-1.3L9 6 6 9 1.6 4.7C.4 7.1.9 10.1 2.9 12.1c1.9 1.9 4.6 2.4 6.9 1.5l9.1 9.1c.4.4 1 .4 1.4 0l2.3-2.3c.5-.4.5-1.1.1-1.4z") },
  { id: "donnees-techniques", href: "donnees-techniques.html", label: "Données techniques", icone: iconeNav("M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5H8V7h5v2z") },
  { id: "carburant", href: "carburant.html", label: "Carburant", icone: iconeNav("M19.77 7.23l.01-.01-3.72-3.72L15 4.56l2.11 2.11c-.94.36-1.61 1.26-1.61 2.33 0 1.38 1.12 2.5 2.5 2.5.36 0 .69-.08 1-.21v7.21c0 .55-.45 1-1 1s-1-.45-1-1V14c0-1.1-.9-2-2-2h-1V5c0-1.1-.9-2-2-2H6c-1.1 0-2 .9-2 2v16h10v-7.5h1.5v5c0 1.38 1.12 2.5 2.5 2.5s2.5-1.12 2.5-2.5V9c0-.69-.28-1.32-.73-1.77zM12 10H6V5h6v5zm6 0c-.83 0-1.5-.67-1.5-1.5S17.17 7 18 7s1.5.67 1.5 1.5S18.83 10 18 10z") },
  { id: "adblue", href: "adblue.html", label: "AdBlue", icone: iconeNav("M12 2c-5.33 4.55-8 8.48-8 11.8 0 4.98 3.8 8.2 8 8.2s8-3.22 8-8.2C20 10.48 17.33 6.55 12 2z") },
  { id: "pneumatique", href: "pneumatique.html", label: "Pneumatique", icone: iconeNav("M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 13c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3-1.34 3-3 3z") },
  { id: "gaz", href: "gaz.html", label: "Gaz", icone: iconeNav("M13.5.67s.74 2.65.74 4.8c0 2.06-1.35 3.73-3.41 3.73-2.07 0-3.63-1.67-3.63-3.73l.03-.36C5.21 7.51 4 10.62 4 14c0 4.42 3.58 8 8 8s8-3.58 8-8C20 8.61 17.41 3.8 13.5.67zM11.71 19c-1.78 0-3.22-1.4-3.22-3.14 0-1.62 1.05-2.76 2.81-3.12 1.77-.36 3.6-1.21 4.62-2.58.39 1.29.59 2.65.59 4.04 0 2.65-2.15 4.8-4.8 4.8z") },
  { id: "autonomie-electrique", href: "autonomie-electrique.html", label: "Autonomie élec.", icone: iconeNav("M7 2v11h3v9l7-12h-4l4-8z") },
  { id: "parametres", href: "parametres.html", label: "Paramètres", icone: iconeNav("M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18-.14-.23-.41-.12-.61l1.92-3.32c.12-.22.37-.29.59-.22l2.39.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39-.96c.22-.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z") }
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
    return '<a href="' + p.href + '"' + (actif ? ' class="active" aria-current="page"' : "") + ">" + (p.icone || "") + LDB.echapper(p.label) + "</a>";
  }).join("");
};

LDB.lierMenu = function () {
  const btn = document.getElementById("btn-menu");
  const nav = document.getElementById("nav-principale");
  if (!btn || !nav) return;
  const fermer = function () {
    nav.classList.remove("ouvert");
    btn.setAttribute("aria-expanded", "false");
    btn.setAttribute("aria-label", "Ouvrir le menu de navigation");
  };
  const ouvrir = function () {
    nav.classList.add("ouvert");
    btn.setAttribute("aria-expanded", "true");
    btn.setAttribute("aria-label", "Fermer le menu de navigation");
  };
  btn.addEventListener("click", function () {
    if (nav.classList.contains("ouvert")) { fermer(); } else { ouvrir(); }
  });
  document.addEventListener("click", function (e) {
    if (nav.classList.contains("ouvert") && !nav.contains(e.target) && !btn.contains(e.target)) fermer();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") fermer();
  });
  nav.addEventListener("click", function (e) {
    if (e.target.closest("a")) fermer();
  });
};

LDB.activerOnglet = function (id) {
  document.querySelectorAll(".onglets button[data-onglet]").forEach(function (b) {
    const actif = b.getAttribute("data-onglet") === id;
    b.classList.toggle("active", actif);
    b.setAttribute("aria-selected", actif ? "true" : "false");
  });
  document.querySelectorAll(".panneau").forEach(function (p) {
    const courant = p.getAttribute("data-panneau") || String(p.id || "").replace(/^panneau-/, "");
    p.hidden = courant !== id;
  });
};

LDB.lierOnglets = function () {
  document.querySelectorAll(".onglets button[data-onglet]").forEach(function (b) {
    b.addEventListener("click", function () { LDB.activerOnglet(b.getAttribute("data-onglet")); });
  });
};

if (typeof document !== "undefined") {
  document.addEventListener("DOMContentLoaded", function () {
    LDB.rendreNav();
    LDB.lierMenu();
  });
}

if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
  window.addEventListener("load", function () {
    navigator.serviceWorker.register("sw.js").catch(function () {});
  });
}
