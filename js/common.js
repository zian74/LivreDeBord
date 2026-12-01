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

if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
  window.addEventListener("load", function () {
    navigator.serviceWorker.register("sw.js").catch(function () {});
  });
}
