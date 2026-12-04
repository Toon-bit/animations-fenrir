-- =====================================================================
-- FENRIR – infos artistes : création de la base et des règles de sécurité
-- À coller une seule fois dans Supabase > SQL Editor, puis "Run".
-- =====================================================================

-- 1. Profils (un par compte : artiste ou admin) ------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  nom         text not null default '',
  is_admin    boolean not null default false,
  created_at  timestamptz not null default now()
);
alter table public.profiles add column if not exists email text;

-- Crée automatiquement un profil à chaque nouveau compte
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, nom, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'nom', new.email), new.email);
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Fonction utilitaire : l'utilisateur connecté est-il admin ?
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

-- 2. Rubriques (modifiables depuis la page admin) ----------------------
create table if not exists public.rubriques (
  id        bigint generated always as identity primary key,
  libelle   text not null,
  type      text not null default 'texte',
  ordre     int  not null default 0,
  active    boolean not null default true
);

-- rattrape l'e-mail des comptes créés avant cette colonne
update public.profiles p set email = u.email from auth.users u where u.id = p.id and p.email is null;

-- Types de rubrique autorisés ("info" = message important affiché en haut)
alter table public.rubriques drop constraint if exists rubriques_type_check;
alter table public.rubriques add constraint rubriques_type_check
  check (type in ('texte','lien','date','fichier','info'));

-- 3. Valeurs par artiste et par rubrique ------------------------------
create table if not exists public.infos (
  artiste_id  uuid   not null references public.profiles(id) on delete cascade,
  rubrique_id bigint not null references public.rubriques(id) on delete cascade,
  valeur      text   not null default '',
  visible     boolean not null default false,
  updated_at  timestamptz not null default now(),
  primary key (artiste_id, rubrique_id)
);

-- 4. Sécurité (Row Level Security) ------------------------------------
alter table public.profiles  enable row level security;
alter table public.rubriques enable row level security;
alter table public.infos     enable row level security;

-- Profils : chacun lit le sien, l'admin lit et modifie tout
drop policy if exists profils_lecture on public.profiles;
create policy profils_lecture on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());
drop policy if exists profils_admin on public.profiles;
create policy profils_admin on public.profiles
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Rubriques : lisibles par tout compte connecté, modifiables par l'admin
drop policy if exists rubriques_lecture on public.rubriques;
create policy rubriques_lecture on public.rubriques
  for select to authenticated using (active or public.is_admin());
drop policy if exists rubriques_admin on public.rubriques;
create policy rubriques_admin on public.rubriques
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Infos : un artiste ne lit QUE ses infos marquées visibles ; l'admin gère tout
drop policy if exists infos_lecture on public.infos;
create policy infos_lecture on public.infos
  for select to authenticated
  using ((artiste_id = auth.uid() and visible) or public.is_admin());
drop policy if exists infos_admin on public.infos;
create policy infos_admin on public.infos
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Droits d'accès explicites (fonctionne que l'option « Grant API access
-- automatically » soit cochée ou non). Les visiteurs non connectés : rien.
revoke all on public.profiles, public.rubriques, public.infos from anon;
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.rubriques, public.infos to authenticated;
grant usage on all sequences in schema public to authenticated;
grant execute on function public.is_admin() to authenticated;

-- Empêche un artiste de se donner lui-même les droits admin
revoke insert, update, delete on public.profiles from authenticated;
grant  update (nom) on public.profiles to authenticated;
-- (l'admin passe par la policy profils_admin ; la colonne is_admin
--  ne se modifie que depuis le SQL Editor)

-- 5. Fichiers (plans, fiches techniques…) -----------------------------
-- Bucket privé ; chaque fichier est rangé dans un dossier au nom de l'id de l'artiste
insert into storage.buckets (id, name, public)
values ('documents', 'documents', false)
on conflict (id) do nothing;

drop policy if exists documents_lecture on storage.objects;
create policy documents_lecture on storage.objects
  for select to authenticated
  using (bucket_id = 'documents'
         and ((storage.foldername(name))[1] = auth.uid()::text
              or (storage.foldername(name))[1] = 'commun'
              or public.is_admin()));
drop policy if exists documents_admin on storage.objects;
create policy documents_admin on storage.objects
  for all to authenticated
  using (bucket_id = 'documents' and public.is_admin())
  with check (bucket_id = 'documents' and public.is_admin());

-- 6. Rubriques de départ ----------------------------------------------
insert into public.rubriques (libelle, type, ordre)
select * from (values
  ('Horaires de passage', 'texte',   10),
  ('Accès et plan',       'texte',   20),
  ('Plan du site',        'fichier', 25),
  ('Hébergement',         'texte',   30),
  ('Fiche technique',     'fichier', 40),
  ('Contacts',            'texte',   50),
  ('Repas',               'texte',   60)
) as v(libelle, type, ordre)
where not exists (select 1 from public.rubriques);
