-- Bahn-Bingo: table rights for logged-in users.
-- Newer Supabase projects don't grant table access automatically. This lets logged-in team
-- members use the tables; WHAT exactly each person may do is still decided by the
-- Row Level Security policies from 001_init.sql. Not logged in = no access at all.
-- How to use: Supabase dashboard -> SQL Editor -> New query -> paste this file -> Run.

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles      to authenticated;
grant select, insert, delete         on public.claims        to authenticated;
grant select, insert, update, delete on public.confirmations to authenticated;
grant select, insert, delete         on public.reactions     to authenticated;
grant select, insert, delete         on public.comments      to authenticated;
grant select, insert, update, delete on public.tips          to authenticated;
