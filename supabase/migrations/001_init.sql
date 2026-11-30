-- Bahn-Bingo: database schema with Row Level Security.
-- How to use: Supabase dashboard -> SQL Editor -> New query -> paste this file -> Run.
--
-- Privacy rules (from the concept):
--   * A trip only exists when the person taps "Ich steige ein" (opt-in). Others only see "Name ist unterwegs".
--   * No times, no routes, no locations, no trip history in tables others can read. Only the month.
--   * Everybody may only create their own claims; confirmations/reactions only on other people's claims.
--   * Photos are only visible to logged-in team members.
--   * "Daten löschen": delete_my_data() removes everything of the calling person.

-- ---------- profiles ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 24),
  avatar text not null default 'pendlerin',
  on_trip boolean not null default false          -- "Name ist unterwegs" (no time, no route)
);
alter table public.profiles enable row level security;
create policy "profiles readable by team" on public.profiles for select to authenticated using (true);
create policy "own profile insert" on public.profiles for insert to authenticated with check (id = auth.uid());
create policy "own profile update" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- ---------- claims (a field played free) ----------
create table if not exists public.claims (
  id uuid primary key,                              -- created on the device (works offline)
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  field_id text not null,
  period text not null,                             -- board year, e.g. '2026'
  month text not null,                              -- '2026-11' (no day, no time)
  type text not null check (type in ('photo', 'creative', 'jump', 'free')),
  text_content text check (char_length(text_content) <= 280),
  photo_path text,                                  -- path in the private "photos" bucket
  run jsonb,                                        -- mini-game result { level, ms, attempts, score }
  dead_zone_bonus int not null default 0 check (dead_zone_bonus between 0 and 30),
  unique (user_id, field_id, period)
);
alter table public.claims enable row level security;
create policy "claims readable by team" on public.claims for select to authenticated using (true);
create policy "own claims insert" on public.claims for insert to authenticated with check (user_id = auth.uid());
create policy "own claims delete" on public.claims for delete to authenticated using (user_id = auth.uid());

-- ---------- confirmations: "Glaub ich dir" / "Fake?" (only on other people's claims) ----------
create table if not exists public.confirmations (
  claim_id uuid not null references public.claims (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  verdict text not null check (verdict in ('glaub', 'fake')),
  primary key (claim_id, user_id)
);
alter table public.confirmations enable row level security;
create policy "confirmations readable by team" on public.confirmations for select to authenticated using (true);
create policy "confirm others only" on public.confirmations for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.claims c where c.id = claim_id and c.user_id <> auth.uid()));
create policy "own confirmation update" on public.confirmations for update to authenticated using (user_id = auth.uid());
create policy "own confirmation delete" on public.confirmations for delete to authenticated using (user_id = auth.uid());

-- ---------- comfort reactions (coffee, hug, "seat in the meeting") ----------
create table if not exists public.reactions (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null references public.claims (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  kind text not null check (kind in ('kaffee', 'umarmung', 'meetingplatz'))
);
alter table public.reactions enable row level security;
create policy "reactions readable by team" on public.reactions for select to authenticated using (true);
create policy "react to others only" on public.reactions for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.claims c where c.id = claim_id and c.user_id <> auth.uid()));
create policy "own reaction delete" on public.reactions for delete to authenticated using (user_id = auth.uid());

-- ---------- comments (the friendly "Fake?" thread) ----------
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null references public.claims (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  body text not null check (char_length(body) between 1 and 280)
);
alter table public.comments enable row level security;
create policy "comments readable by team" on public.comments for select to authenticated using (true);
create policy "own comments insert" on public.comments for insert to authenticated with check (user_id = auth.uid());
create policy "own comments delete" on public.comments for delete to authenticated using (user_id = auth.uid());

-- ---------- tips on a colleague's trip ----------
create table if not exists public.tips (
  id uuid primary key default gen_random_uuid(),
  tipper_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  traveller_id uuid not null references auth.users (id) on delete cascade,
  month text not null,
  kind text not null check (kind in ('verspaetung', 'erstes_feld')),
  value text not null,                              -- e.g. '10-30' minutes or a field id
  correct boolean                                   -- filled in when the traveller resolves it
);
alter table public.tips enable row level security;
create policy "tips readable by team" on public.tips for select to authenticated using (true);
create policy "tip on others only" on public.tips for insert to authenticated with check (tipper_id = auth.uid() and traveller_id <> auth.uid());
create policy "traveller resolves tips" on public.tips for update to authenticated using (traveller_id = auth.uid());
create policy "own tip delete" on public.tips for delete to authenticated using (tipper_id = auth.uid());

-- ---------- photos: private bucket, only logged-in team members can see them ----------
insert into storage.buckets (id, name, public) values ('photos', 'photos', false) on conflict (id) do nothing;
create policy "team can view photos" on storage.objects for select to authenticated using (bucket_id = 'photos');
create policy "upload into own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "delete own photos" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- "Daten löschen": removes everything of the calling person ----------
create or replace function public.delete_my_data() returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from storage.objects where bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text;
  delete from public.tips where tipper_id = auth.uid() or traveller_id = auth.uid();
  delete from public.comments where user_id = auth.uid();
  delete from public.reactions where user_id = auth.uid();
  delete from public.confirmations where user_id = auth.uid();
  delete from public.claims where user_id = auth.uid();
  delete from public.profiles where id = auth.uid();
end $$;
revoke all on function public.delete_my_data() from public;
grant execute on function public.delete_my_data() to authenticated;
