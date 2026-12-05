import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const cfg = window.FENRIR_CONFIG;
export const supabase = createClient(cfg.SUPABASE_URL, cfg.SUPABASE_KEY);

export function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Texte : échappe le HTML, garde les retours à la ligne, et rend cliquables
// les liens web, les adresses e-mail et les numéros de téléphone.
const MOTIF_LIENS = /(https?:\/\/[^\s<]+)|([\w.+-]+@[\w-]+(?:\.[\w-]+)+)|((?:\+33[\s.\-]?|\b0)[1-9](?:[\s.\-]?\d{2}){4})(?!\d)/g;
export function texteRiche(s) {
  return esc(s)
    .replace(MOTIF_LIENS, (m, url, mail, tel) => {
      if (url) return `<a href="${url}" target="_blank" rel="noopener">${url}</a>`;
      if (mail) return `<a href="mailto:${mail}">${mail}</a>`;
      const num = tel.replace(/[\s.\-]/g, "").replace(/^0/, "+33");
      return `<a href="tel:${num}">${tel}</a>`;
    })
    .replace(/\n/g, "<br>");
}

export function dateFr(s) {
  const d = new Date(s);
  if (isNaN(d)) return esc(s);
  const avecHeure = /T\d\d:\d\d/.test(s);
  return d.toLocaleString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", ...(avecHeure ? { hour: "2-digit", minute: "2-digit" } : {}) });
}

export async function profilCourant() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return null;
  const { data } = await supabase.from("profiles").select("id, nom, is_admin").eq("id", session.user.id).single();
  return data ? { ...data, email: session.user.email } : null;
}

export async function deconnexion() {
  await supabase.auth.signOut();
  location.href = "./";
}

// Les artistes se connectent avec un simple identifiant. Supabase exige une
// adresse e-mail : on en fabrique une interne, jamais montrée ni utilisée pour
// envoyer des mails. Un identifiant contenant "@" (compte admin) reste tel quel.
const DOMAINE_INTERNE = "artistes.festivalfenrir.com";
export function versEmail(identifiant) {
  const id = identifiant.trim().toLowerCase();
  return id.includes("@") ? id : `${id}@${DOMAINE_INTERNE}`;
}
export function versIdentifiant(email) {
  return (email || "").endsWith("@" + DOMAINE_INTERNE) ? email.split("@")[0] : (email || "");
}
export function identifiantValide(id) {
  return /^[a-z0-9][a-z0-9._-]{1,39}$/.test(id);
}

// Nom lisible d'un fichier stocké ("abc/12-plan.pdf" -> "plan.pdf")
export function nomFichier(chemin) {
  return (chemin || "").split("/").pop().replace(/^\d+-/, "");
}
export const TYPES_FICHIERS = "application/pdf,image/*";
export function fichierAccepte(f) {
  return f && (f.type === "application/pdf" || f.type.startsWith("image/"));
}
