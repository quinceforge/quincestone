-- Four workspaces, each with exactly two owners. In each workspace the two owners
-- try to demote each other at the same time (worker 2k-1 and worker 2k).
\ir ../../lib/race_helpers.sql

insert into auth.users (id, email, email_confirmed_at, aud, role)
select format('a3000000-0000-4000-8000-%s', lpad((pair * 10 + side)::text, 12, '0'))::uuid,
       format('race-owner-%s-%s@example.invalid', pair, side), now(), 'authenticated', 'authenticated'
from generate_series(1, 4) pair, generate_series(0, 1) side;

insert into public.workspaces (id, name, slug, created_by)
select format('c3000000-0000-4000-8000-%s', lpad(pair::text, 12, '0'))::uuid,
       format('Race owners %s', pair), format('race-owners-%s', pair),
       format('a3000000-0000-4000-8000-%s', lpad((pair * 10)::text, 12, '0'))::uuid
from generate_series(1, 4) pair;

insert into public.workspace_members (workspace_id, user_id, role)
select format('c3000000-0000-4000-8000-%s', lpad(pair::text, 12, '0'))::uuid,
       format('a3000000-0000-4000-8000-%s', lpad((pair * 10 + 1)::text, 12, '0'))::uuid,
       'owner'
from generate_series(1, 4) pair;
