import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const cfg = window.FENRIR_CONFIG;
export const supabase = createClient(cfg.SUPABASE_URL, cfg.SUPABASE_KEY);

export function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Texte : échappe le HTML, garde les retours à la ligne, rend les liens cliquables
export function texteRiche(s) {
  return esc(s)
    .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>')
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
