-- A exécuter une fois dans Supabase > SQL Editor.

-- 1. Table des annonces
create table public.annonces (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  titre       text not null check (char_length(titre) between 1 and 100),
  description text not null check (char_length(description) between 1 and 3000),
  prix        numeric(10,2) check (prix >= 0),
  categorie   text check (char_length(categorie) <= 50),
  ville       text check (char_length(ville) <= 80),
  nom         text check (char_length(nom) <= 80),
  contact     text not null check (char_length(contact) between 3 and 120),
  photo_url   text check (char_length(photo_url) <= 500),
  statut      text not null default 'en_attente' check (statut in ('en_attente','publiee','refusee'))
);

-- 2. Modérateurs (comptes Supabase Auth autorisés à valider)
create table public.moderateurs (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.moderateurs enable row level security;  -- aucune policy : illisible depuis le site

create or replace function public.est_moderateur() returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from public.moderateurs where user_id = auth.uid());
$$;

-- 3. Règles d'accès (RLS)
alter table public.annonces enable row level security;

-- Tout le monde voit les annonces publiées ; les modérateurs voient tout
create policy "lecture" on public.annonces for select
  using (statut = 'publiee' or public.est_moderateur());

-- Tout le monde peut déposer, mais uniquement en attente de validation
create policy "depot" on public.annonces for insert
  with check (statut = 'en_attente');

-- Seuls les modérateurs modifient ou suppriment
create policy "moderation_maj" on public.annonces for update
  using (public.est_moderateur()) with check (public.est_moderateur());
create policy "moderation_suppr" on public.annonces for delete
  using (public.est_moderateur());

-- 4. Stockage des photos (public en lecture, 5 Mo max, images uniquement)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 5242880, array['image/jpeg','image/png','image/webp']);

create policy "photos_depot" on storage.objects for insert
  with check (
    bucket_id = 'photos'
    and exists (
      select 1 from public.annonces a
      where a.statut = 'en_attente'
        and name = a.id::text || '.jpg'
    )
  );
create policy "photos_suppr" on storage.objects for delete
  using (bucket_id = 'photos' and public.est_moderateur());
