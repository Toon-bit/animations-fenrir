// Numéro de version affiché en bas de chaque page.
// À augmenter à chaque mise à jour publiée de l'application.
window.FENRIR_VERSION = "1.0.0";
document.addEventListener("DOMContentLoaded", () => {
  const p = document.createElement("footer");
  p.className = "version";
  p.textContent = "Version " + window.FENRIR_VERSION;
  document.body.appendChild(p);
});
