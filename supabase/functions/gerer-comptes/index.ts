// Fonction Supabase "gerer-comptes" : création, suppression et changement de
// mot de passe des comptes artistes. Elle tourne sur les serveurs Supabase,
// avec la clé secrète qui n'apparaît jamais dans le navigateur ni dans le dépôt.
// Seul un compte admin peut l'appeler.
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const rep = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    // Vérifie que l'appelant est connecté ET admin
    const jeton = (req.headers.get("Authorization") || "").replace("Bearer ", "");
    const { data: { user } } = await admin.auth.getUser(jeton);
    if (!user) return rep({ erreur: "Non connecté" }, 401);
    const { data: p } = await admin.from("profiles").select("is_admin").eq("id", user.id).single();
    if (!p?.is_admin) return rep({ erreur: "Réservé à l'admin" }, 403);

    const { action, email, mot_de_passe, nom, id } = await req.json();

    if (action === "creer") {
      const { data, error } = await admin.auth.admin.createUser({
        email, password: mot_de_passe, email_confirm: true, user_metadata: { nom },
      });
      if (error) return rep({ erreur: error.message }, 400);
      return rep({ id: data.user.id });
    }
    if (action === "mot_de_passe") {
      const { error } = await admin.auth.admin.updateUserById(id, { password: mot_de_passe });
      if (error) return rep({ erreur: error.message }, 400);
      return rep({ ok: true });
    }
    if (action === "supprimer") {
      if (id === user.id) return rep({ erreur: "Impossible de supprimer votre propre compte" }, 400);
      // supprime aussi ses fichiers
      const { data: fichiers } = await admin.storage.from("documents").list(id);
      if (fichiers?.length) await admin.storage.from("documents").remove(fichiers.map((f) => `${id}/${f.name}`));
      const { error } = await admin.auth.admin.deleteUser(id);
      if (error) return rep({ erreur: error.message }, 400);
      return rep({ ok: true });
    }
    return rep({ erreur: "Action inconnue" }, 400);
  } catch (e) {
    return rep({ erreur: String(e) }, 500);
  }
});
