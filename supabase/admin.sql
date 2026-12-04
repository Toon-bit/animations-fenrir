-- À lancer UNE fois, après avoir créé votre propre compte dans
-- Authentication > Users. Remplacez l'adresse par la vôtre.
update public.profiles set is_admin = true
where id = (select id from auth.users where email = 'VOTRE-ADRESSE@exemple.fr');
