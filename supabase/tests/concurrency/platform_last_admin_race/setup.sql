-- Two active administrators race to deactivate each other from 8 sessions (4 each way).
-- Without serialisation both deactivations could commit and leave no administrator.
-- The guard trigger from 20261207042000 must leave exactly one active administrator.
insert into auth.users(id) values
  ('c3a00000-0000-4000-8000-000000000001'),
  ('c3a00000-0000-4000-8000-000000000002');
insert into public.platform_admins(user_id, role, active) values
  ('c3a00000-0000-4000-8000-000000000001', 'admin', true),
  ('c3a00000-0000-4000-8000-000000000002', 'admin', true);
