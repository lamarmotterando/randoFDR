-- Mise à jour du 29/11/2026 : annonces réservées aux membres de La Marmotte
-- + droits d'accès explicites. A exécuter une fois dans Supabase > SQL Editor.

-- 1. Clé club (même principe que les autres pages randoFDR : #k= dans l'iframe de la zone membres Webnode)
create table if not exists public.cle_club (cle text primary key);
alter table public.cle_club enable row level security;  -- aucune policy : illisible depuis le site

-- REMPLACER par la clé de ton choix (ou celle déjà utilisée dans les iframes membres) :
insert into public.cle_club (cle) values ('CHANGE-MOI') on conflict do nothing;

create or replace function public.cle_ok() returns boolean
language sql security definer stable set search_path = public as $$
  select exists (
    select 1 from public.cle_club
    where cle = coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'x-cle-club', '')
  );
$$;

-- 2. Lecture et dépôt réservés aux porteurs de la clé (les modérateurs gardent l'accès complet)
drop policy if exists "lecture" on public.annonces;
create policy "lecture" on public.annonces for select
  using ((statut = 'publiee' and public.cle_ok()) or public.est_moderateur());

drop policy if exists "depot" on public.annonces;
create policy "depot" on public.annonces for insert
  with check (statut = 'en_attente' and public.cle_ok());

-- 3. Droits explicites (les projets Supabase récents ne les donnent plus automatiquement)
grant usage on schema public to anon, authenticated;
grant select, insert on public.annonces to anon, authenticated;
grant update, delete on public.annonces to authenticated;
grant execute on function public.est_moderateur() to anon, authenticated;
grant execute on function public.cle_ok() to anon, authenticated;
