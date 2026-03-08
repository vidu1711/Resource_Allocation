-- Seed: 20 team members in 4 teams, 4 managers, 1 admin; plus VIDU@EX1: 1 manager, 1 team (VIDU-EX1), 3 team leads, 18 members (6 per lead) with job titles. All with skills.
-- Password for all seeded users: Password123!

-- Enable extensions if needed
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 25 users: 1 admin, 4 managers, 20 team_members (5 per team)
DO $$
DECLARE
  uids UUID[] := ARRAY[
    'a0000001-0000-4000-8000-000000000001'::UUID,  -- admin
    'a0000002-0000-4000-8000-000000000002'::UUID,  -- manager 1
    'a0000003-0000-4000-8000-000000000003'::UUID,  -- manager 2
    'a0000004-0000-4000-8000-000000000004'::UUID,  -- manager 3
    'a0000005-0000-4000-8000-000000000005'::UUID,  -- manager 4
    'a0000006-0000-4000-8000-000000000006'::UUID,
    'a0000007-0000-4000-8000-000000000007'::UUID,
    'a0000008-0000-4000-8000-000000000008'::UUID,
    'a0000009-0000-4000-8000-000000000009'::UUID,
    'a000000a-0000-4000-8000-00000000000a'::UUID,
    'a000000b-0000-4000-8000-00000000000b'::UUID,
    'a000000c-0000-4000-8000-00000000000c'::UUID,
    'a000000d-0000-4000-8000-00000000000d'::UUID,
    'a000000e-0000-4000-8000-00000000000e'::UUID,
    'a000000f-0000-4000-8000-00000000000f'::UUID,
    'a0000010-0000-4000-8000-000000000010'::UUID,
    'a0000011-0000-4000-8000-000000000011'::UUID,
    'a0000012-0000-4000-8000-000000000012'::UUID,
    'a0000013-0000-4000-8000-000000000013'::UUID,
    'a0000014-0000-4000-8000-000000000014'::UUID,
    'a0000015-0000-4000-8000-000000000015'::UUID,
    'a0000016-0000-4000-8000-000000000016'::UUID,
    'a0000017-0000-4000-8000-000000000017'::UUID,
    'a0000018-0000-4000-8000-000000000018'::UUID,
    'a0000019-0000-4000-8000-000000000019'::UUID
  ];
  names TEXT[] := ARRAY[
    'Alex Admin', 'Morgan Manager', 'Sam Manager', 'Jordan Manager', 'Casey Manager',
    'Riley Dev', 'Quinn Dev', 'Avery Dev', 'Parker Dev', 'Blake Dev',
    'Cameron Dev', 'Dakota Dev', 'Emery Dev', 'Finley Dev', 'Hayden Dev',
    'Jamie Dev', 'Kendall Dev', 'Logan Dev', 'Morgan Dev', 'Reese Dev',
    'Sage Dev', 'Taylor Dev', 'Val Dev', 'Winter Dev', 'River Dev'
  ];
  roles TEXT[] := ARRAY[
    'admin', 'manager', 'manager', 'manager', 'manager',
    'team_member', 'team_member', 'team_member', 'team_member', 'team_member',
    'team_member', 'team_member', 'team_member', 'team_member', 'team_member',
    'team_member', 'team_member', 'team_member', 'team_member', 'team_member',
    'team_member', 'team_member', 'team_member', 'team_member', 'team_member'
  ];
  i INT;
  uid UUID;
BEGIN
  FOR i IN 1..25 LOOP
    uid := uids[i];
    INSERT INTO auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at
    ) VALUES (
      '00000000-0000-0000-0000-000000000000',
      uid,
      'authenticated',
      'authenticated',
      'user' || i || '@planitbright.local',
      crypt('Password123!', gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('full_name', names[i], 'role', roles[i]),
      now(),
      now()
    ) ON CONFLICT (id) DO NOTHING;

    INSERT INTO auth.identities (
      id, user_id, provider_id, identity_data, provider,
      last_sign_in_at, created_at, updated_at
    ) VALUES (
      gen_random_uuid(),
      uid,
      uid::text,
      jsonb_build_object('sub', uid::text, 'email', 'user' || i || '@planitbright.local'),
      'email',
      now(),
      now(),
      now()
    ) ON CONFLICT (provider, provider_id) DO NOTHING;
  END LOOP;
END $$;

-- Ensure profiles exist (trigger may have created them; upsert by id)
INSERT INTO public.profiles (id, email, full_name, role)
VALUES
  ('a0000001-0000-4000-8000-000000000001', 'user1@planitbright.local', 'Alex Admin', 'admin'),
  ('a0000002-0000-4000-8000-000000000002', 'user2@planitbright.local', 'Morgan Manager', 'manager'),
  ('a0000003-0000-4000-8000-000000000003', 'user3@planitbright.local', 'Sam Manager', 'manager'),
  ('a0000004-0000-4000-8000-000000000004', 'user4@planitbright.local', 'Jordan Manager', 'manager'),
  ('a0000005-0000-4000-8000-000000000005', 'user5@planitbright.local', 'Casey Manager', 'manager'),
  ('a0000006-0000-4000-8000-000000000006', 'user6@planitbright.local', 'Riley Dev', 'team_member'),
  ('a0000007-0000-4000-8000-000000000007', 'user7@planitbright.local', 'Quinn Dev', 'team_member'),
  ('a0000008-0000-4000-8000-000000000008', 'user8@planitbright.local', 'Avery Dev', 'team_member'),
  ('a0000009-0000-4000-8000-000000000009', 'user9@planitbright.local', 'Parker Dev', 'team_member'),
  ('a000000a-0000-4000-8000-00000000000a', 'user10@planitbright.local', 'Blake Dev', 'team_member'),
  ('a000000b-0000-4000-8000-00000000000b', 'user11@planitbright.local', 'Cameron Dev', 'team_member'),
  ('a000000c-0000-4000-8000-00000000000c', 'user12@planitbright.local', 'Dakota Dev', 'team_member'),
  ('a000000d-0000-4000-8000-00000000000d', 'user13@planitbright.local', 'Emery Dev', 'team_member'),
  ('a000000e-0000-4000-8000-00000000000e', 'user14@planitbright.local', 'Finley Dev', 'team_member'),
  ('a000000f-0000-4000-8000-00000000000f', 'user15@planitbright.local', 'Hayden Dev', 'team_member'),
  ('a0000010-0000-4000-8000-000000000010', 'user16@planitbright.local', 'Jamie Dev', 'team_member'),
  ('a0000011-0000-4000-8000-000000000011', 'user17@planitbright.local', 'Kendall Dev', 'team_member'),
  ('a0000012-0000-4000-8000-000000000012', 'user18@planitbright.local', 'Logan Dev', 'team_member'),
  ('a0000013-0000-4000-8000-000000000013', 'user19@planitbright.local', 'Morgan Dev', 'team_member'),
  ('a0000014-0000-4000-8000-000000000014', 'user20@planitbright.local', 'Reese Dev', 'team_member'),
  ('a0000015-0000-4000-8000-000000000015', 'user21@planitbright.local', 'Sage Dev', 'team_member'),
  ('a0000016-0000-4000-8000-000000000016', 'user22@planitbright.local', 'Taylor Dev', 'team_member'),
  ('a0000017-0000-4000-8000-000000000017', 'user23@planitbright.local', 'Val Dev', 'team_member'),
  ('a0000018-0000-4000-8000-000000000018', 'user24@planitbright.local', 'Winter Dev', 'team_member'),
  ('a0000019-0000-4000-8000-000000000019', 'user25@planitbright.local', 'River Dev', 'team_member')
ON CONFLICT (id) DO UPDATE SET
  email = EXCLUDED.email,
  full_name = EXCLUDED.full_name,
  role = EXCLUDED.role;

-- 4 teams (managers 2–5)
INSERT INTO public.teams (id, name, description, manager_id)
VALUES
  (gen_random_uuid(), 'Alpha Squad', 'Frontend & UX', 'a0000002-0000-4000-8000-000000000002'),
  (gen_random_uuid(), 'Beta Brigade', 'Backend & API', 'a0000003-0000-4000-8000-000000000003'),
  (gen_random_uuid(), 'Gamma Team', 'DevOps & Infra', 'a0000004-0000-4000-8000-000000000004'),
  (gen_random_uuid(), 'Delta Force', 'Data & Analytics', 'a0000005-0000-4000-8000-000000000005')
ON CONFLICT DO NOTHING;

-- VIDU@EX1: 1 manager, 1 team (short name VIDU-EX1), 3 team leads, 18 members (6 per lead) with unique names and job titles
DO $$
DECLARE
  uid_manager CONSTANT UUID := 'a000001a-0000-4000-8000-00000000001a';
  uid_lead1   CONSTANT UUID := 'a000001b-0000-4000-8000-00000000001b';
  uid_lead2   CONSTANT UUID := 'a000001c-0000-4000-8000-00000000001c';
  uid_lead3   CONSTANT UUID := 'a000001d-0000-4000-8000-00000000001d';
  uid_team    CONSTANT UUID := 'b0000001-0000-4000-8000-000000000001';
  uids_members UUID[] := ARRAY[
    'a000001e-0000-4000-8000-00000000001e'::UUID,'a000001f-0000-4000-8000-00000000001f'::UUID,
    'a0000020-0000-4000-8000-000000000020'::UUID,'a0000021-0000-4000-8000-000000000021'::UUID,
    'a0000022-0000-4000-8000-000000000022'::UUID,'a0000023-0000-4000-8000-000000000023'::UUID,
    'a0000024-0000-4000-8000-000000000024'::UUID,'a0000025-0000-4000-8000-000000000025'::UUID,
    'a0000026-0000-4000-8000-000000000026'::UUID,'a0000027-0000-4000-8000-000000000027'::UUID,
    'a0000028-0000-4000-8000-000000000028'::UUID,'a0000029-0000-4000-8000-000000000029'::UUID,
    'a000002a-0000-4000-8000-00000000002a'::UUID,'a000002b-0000-4000-8000-00000000002b'::UUID,
    'a000002c-0000-4000-8000-00000000002c'::UUID,'a000002d-0000-4000-8000-00000000002d'::UUID,
    'a000002e-0000-4000-8000-00000000002e'::UUID,'a000002f-0000-4000-8000-00000000002f'::UUID
  ];
  emails_members TEXT[] := ARRAY[
    'devin.eng@planitbright.local','sam.senior@planitbright.local','jay.junior@planitbright.local',
    'cloudy.arc@planitbright.local','uma.ux@planitbright.local','dex.ops@planitbright.local',
    'fran.dev@planitbright.local','morgan.sr@planitbright.local','casey.jr@planitbright.local',
    'alex.cloud@planitbright.local','quinn.ui@planitbright.local','riley.devops@planitbright.local',
    'parker.eng@planitbright.local','avery.sr@planitbright.local','blake.jr@planitbright.local',
    'cameron.cloud@planitbright.local','dakota.ui@planitbright.local','emery.devops@planitbright.local'
  ];
  names_members TEXT[] := ARRAY[
    'Devin Eng','Sam Senior','Jay Junior','Cloudy Arc','Uma UX','Dex Ops',
    'Fran Dev','Morgan Sr','Casey Jr','Alex Cloud','Quinn UI','Riley DevOps',
    'Parker Eng','Avery Sr','Blake Jr','Cameron Cloud','Dakota UI','Emery DevOps'
  ];
  dept_members TEXT[] := ARRAY[
    'Developer Engineer','Senior Software Engineer','Junior Software Engineer','Cloud Architect','UI/UX Designer','DevOps Engineer',
    'Developer Engineer','Senior Software Engineer','Junior Software Engineer','Cloud Architect','UI/UX Designer','DevOps Engineer',
    'Developer Engineer','Senior Software Engineer','Junior Software Engineer','Cloud Architect','UI/UX Designer','DevOps Engineer'
  ];
  i INT;
  uid UUID;
BEGIN
  -- Auth + identity: VIDU@EX1 manager
  INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  VALUES ('00000000-0000-0000-0000-000000000000', uid_manager, 'authenticated', 'authenticated', 'vidu.ex1.manager@planitbright.local', crypt('Password123!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('full_name', 'Vidu Ex1 Manager', 'role', 'manager'), now(), now())
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  VALUES (gen_random_uuid(), uid_manager, uid_manager::text, jsonb_build_object('sub', uid_manager::text, 'email', 'vidu.ex1.manager@planitbright.local'), 'email', now(), now(), now())
  ON CONFLICT (provider, provider_id) DO NOTHING;

  -- Auth + identity: 3 team leads
  INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  VALUES
    ('00000000-0000-0000-0000-000000000000', uid_lead1, 'authenticated', 'authenticated', 'skyler.reed@planitbright.local', crypt('Password123!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('full_name', 'Skyler Reed', 'role', 'team_lead'), now(), now()),
    ('00000000-0000-0000-0000-000000000000', uid_lead2, 'authenticated', 'authenticated', 'jordan.blake@planitbright.local', crypt('Password123!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('full_name', 'Jordan Blake', 'role', 'team_lead'), now(), now()),
    ('00000000-0000-0000-0000-000000000000', uid_lead3, 'authenticated', 'authenticated', 'reese.morgan@planitbright.local', crypt('Password123!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('full_name', 'Reese Morgan', 'role', 'team_lead'), now(), now())
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  VALUES (gen_random_uuid(), uid_lead1, uid_lead1::text, jsonb_build_object('sub', uid_lead1::text, 'email', 'skyler.reed@planitbright.local'), 'email', now(), now(), now()),
         (gen_random_uuid(), uid_lead2, uid_lead2::text, jsonb_build_object('sub', uid_lead2::text, 'email', 'jordan.blake@planitbright.local'), 'email', now(), now(), now()),
         (gen_random_uuid(), uid_lead3, uid_lead3::text, jsonb_build_object('sub', uid_lead3::text, 'email', 'reese.morgan@planitbright.local'), 'email', now(), now(), now())
  ON CONFLICT (provider, provider_id) DO NOTHING;

  -- Auth + identity: 18 members
  FOR i IN 1..18 LOOP
    uid := uids_members[i];
    INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
    VALUES ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', emails_members[i], crypt('Password123!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('full_name', names_members[i], 'role', 'team_member'), now(), now())
    ON CONFLICT (id) DO NOTHING;
    INSERT INTO auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    VALUES (gen_random_uuid(), uid, uid::text, jsonb_build_object('sub', uid::text, 'email', emails_members[i]), 'email', now(), now(), now())
    ON CONFLICT (provider, provider_id) DO NOTHING;
  END LOOP;
END $$;

-- Profiles for VIDU@EX1 (manager, 3 leads, 18 members with department = job title)
INSERT INTO public.profiles (id, email, full_name, role, department)
VALUES
  ('a000001a-0000-4000-8000-00000000001a', 'vidu.ex1.manager@planitbright.local', 'Vidu Ex1 Manager', 'manager', NULL),
  ('a000001b-0000-4000-8000-00000000001b', 'skyler.reed@planitbright.local', 'Skyler Reed', 'team_lead', NULL),
  ('a000001c-0000-4000-8000-00000000001c', 'jordan.blake@planitbright.local', 'Jordan Blake', 'team_lead', NULL),
  ('a000001d-0000-4000-8000-00000000001d', 'reese.morgan@planitbright.local', 'Reese Morgan', 'team_lead', NULL),
  ('a000001e-0000-4000-8000-00000000001e', 'devin.eng@planitbright.local', 'Devin Eng', 'team_member', 'Developer Engineer'),
  ('a000001f-0000-4000-8000-00000000001f', 'sam.senior@planitbright.local', 'Sam Senior', 'team_member', 'Senior Software Engineer'),
  ('a0000020-0000-4000-8000-000000000020', 'jay.junior@planitbright.local', 'Jay Junior', 'team_member', 'Junior Software Engineer'),
  ('a0000021-0000-4000-8000-000000000021', 'cloudy.arc@planitbright.local', 'Cloudy Arc', 'team_member', 'Cloud Architect'),
  ('a0000022-0000-4000-8000-000000000022', 'uma.ux@planitbright.local', 'Uma UX', 'team_member', 'UI/UX Designer'),
  ('a0000023-0000-4000-8000-000000000023', 'dex.ops@planitbright.local', 'Dex Ops', 'team_member', 'DevOps Engineer'),
  ('a0000024-0000-4000-8000-000000000024', 'fran.dev@planitbright.local', 'Fran Dev', 'team_member', 'Developer Engineer'),
  ('a0000025-0000-4000-8000-000000000025', 'morgan.sr@planitbright.local', 'Morgan Sr', 'team_member', 'Senior Software Engineer'),
  ('a0000026-0000-4000-8000-000000000026', 'casey.jr@planitbright.local', 'Casey Jr', 'team_member', 'Junior Software Engineer'),
  ('a0000027-0000-4000-8000-000000000027', 'alex.cloud@planitbright.local', 'Alex Cloud', 'team_member', 'Cloud Architect'),
  ('a0000028-0000-4000-8000-000000000028', 'quinn.ui@planitbright.local', 'Quinn UI', 'team_member', 'UI/UX Designer'),
  ('a0000029-0000-4000-8000-000000000029', 'riley.devops@planitbright.local', 'Riley DevOps', 'team_member', 'DevOps Engineer'),
  ('a000002a-0000-4000-8000-00000000002a', 'parker.eng@planitbright.local', 'Parker Eng', 'team_member', 'Developer Engineer'),
  ('a000002b-0000-4000-8000-00000000002b', 'avery.sr@planitbright.local', 'Avery Sr', 'team_member', 'Senior Software Engineer'),
  ('a000002c-0000-4000-8000-00000000002c', 'blake.jr@planitbright.local', 'Blake Jr', 'team_member', 'Junior Software Engineer'),
  ('a000002d-0000-4000-8000-00000000002d', 'cameron.cloud@planitbright.local', 'Cameron Cloud', 'team_member', 'Cloud Architect'),
  ('a000002e-0000-4000-8000-00000000002e', 'dakota.ui@planitbright.local', 'Dakota UI', 'team_member', 'UI/UX Designer'),
  ('a000002f-0000-4000-8000-00000000002f', 'emery.devops@planitbright.local', 'Emery DevOps', 'team_member', 'DevOps Engineer')
ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email, full_name = EXCLUDED.full_name, role = EXCLUDED.role, department = EXCLUDED.department;

-- Team VIDU-EX1 (short name of project title VIDU@EX1) under Vidu Ex1 Manager
INSERT INTO public.teams (id, name, description, manager_id)
VALUES ('b0000001-0000-4000-8000-000000000001', 'VIDU-EX1', 'Project VIDU@EX1 – Engineering', 'a000001a-0000-4000-8000-00000000001a')
ON CONFLICT (id) DO NOTHING;

-- Team members: 3 team leads + 18 members in VIDU-EX1
INSERT INTO public.team_members (team_id, user_id, role)
VALUES
  ('b0000001-0000-4000-8000-000000000001', 'a000001b-0000-4000-8000-00000000001b', 'team_lead'),
  ('b0000001-0000-4000-8000-000000000001', 'a000001c-0000-4000-8000-00000000001c', 'team_lead'),
  ('b0000001-0000-4000-8000-000000000001', 'a000001d-0000-4000-8000-00000000001d', 'team_lead'),
  ('b0000001-0000-4000-000000000001', 'a000001e-0000-4000-8000-00000000001e', 'team_member'),
  ('b0000001-0000-4000-8000-000000000001', 'a000001f-0000-4000-8000-00000000001f', 'team_member'),
  ('b0000001-0000-4000-8000-000000000001', 'a0000020-0000-4000-8000-000000000020', 'team_member'),
  ('b0000001-0000-4000-8000-000000000001', 'a0000021-0000-4000-8000-000000000021', 'team_member'),
  ('b0000001-0000-4000-8000-000000000001', 'a0000022-0000-4000-8000-000000000022', 'team_member'),
  ('b0000001-0000-4000-8000-000000000001', 'a0000023-0000-4000-8000-000000000023', 'team_member'),
  ('b0000001-0000-4000-8000-000000000001', 'a0000024-0000-4000-8000-000000000024', 'team_member'),
  ('b0000001-0000-4000-8000-000000000001', 'a0000025-0000-4000-8000-000000000025', 'team_member'),
  ('b0000001-0000-4000-8000-000000000001', 'a0000026-0000-4000-8000-000000000026', 'team_member'),
  ('b0000001-0000-4000-8000-000000000001', 'a0000027-0000-4000-8000-000000000027', 'team_member'),
  ('b0000001-0000-4000-8000-000000000001', 'a0000028-0000-4000-8000-000000000028', 'team_member'),
  ('b0000001-0000-4000-8000-000000000001', 'a0000029-0000-4000-8000-000000000029', 'team_member'),
  ('b0000001-0000-4000-8000-000000000001', 'a000002a-0000-4000-8000-00000000002a', 'team_member'),
  ('b0000001-0000-4000-8000-000000000001', 'a000002b-0000-4000-8000-00000000002b', 'team_member'),
  ('b0000001-0000-4000-8000-000000000001', 'a000002c-0000-4000-8000-00000000002c', 'team_member'),
  ('b0000001-0000-4000-8000-000000000001', 'a000002d-0000-4000-8000-00000000002d', 'team_member'),
  ('b0000001-0000-4000-8000-000000000001', 'a000002e-0000-4000-8000-00000000002e', 'team_member'),
  ('b0000001-0000-4000-8000-000000000001', 'a000002f-0000-4000-8000-00000000002f', 'team_member')
ON CONFLICT (team_id, user_id) DO NOTHING;

-- Team members: 5 per team (users 6–25 mapped to teams 1–4)
-- We need team IDs; get them by name
DO $$
DECLARE
  t_alpha UUID; t_beta UUID; t_gamma UUID; t_delta UUID;
  member_roles app_role := 'team_member';
BEGIN
  SELECT id INTO t_alpha FROM public.teams WHERE name = 'Alpha Squad' LIMIT 1;
  SELECT id INTO t_beta  FROM public.teams WHERE name = 'Beta Brigade' LIMIT 1;
  SELECT id INTO t_gamma FROM public.teams WHERE name = 'Gamma Team' LIMIT 1;
  SELECT id INTO t_delta FROM public.teams WHERE name = 'Delta Force' LIMIT 1;

  IF t_alpha IS NOT NULL THEN
    INSERT INTO public.team_members (team_id, user_id, role) VALUES
      (t_alpha, 'a0000006-0000-4000-8000-000000000006', member_roles),
      (t_alpha, 'a0000007-0000-4000-8000-000000000007', member_roles),
      (t_alpha, 'a0000008-0000-4000-8000-000000000008', member_roles),
      (t_alpha, 'a0000009-0000-4000-8000-000000000009', member_roles),
      (t_alpha, 'a000000a-0000-4000-8000-00000000000a', member_roles)
    ON CONFLICT (team_id, user_id) DO NOTHING;
  END IF;
  IF t_beta IS NOT NULL THEN
    INSERT INTO public.team_members (team_id, user_id, role) VALUES
      (t_beta, 'a000000b-0000-4000-8000-00000000000b', member_roles),
      (t_beta, 'a000000c-0000-4000-8000-00000000000c', member_roles),
      (t_beta, 'a000000d-0000-4000-8000-00000000000d', member_roles),
      (t_beta, 'a000000e-0000-4000-8000-00000000000e', member_roles),
      (t_beta, 'a000000f-0000-4000-8000-00000000000f', member_roles)
    ON CONFLICT (team_id, user_id) DO NOTHING;
  END IF;
  IF t_gamma IS NOT NULL THEN
    INSERT INTO public.team_members (team_id, user_id, role) VALUES
      (t_gamma, 'a0000010-0000-4000-8000-000000000010', member_roles),
      (t_gamma, 'a0000011-0000-4000-8000-000000000011', member_roles),
      (t_gamma, 'a0000012-0000-4000-8000-000000000012', member_roles),
      (t_gamma, 'a0000013-0000-4000-8000-000000000013', member_roles),
      (t_gamma, 'a0000014-0000-4000-8000-000000000014', member_roles)
    ON CONFLICT (team_id, user_id) DO NOTHING;
  END IF;
  IF t_delta IS NOT NULL THEN
    INSERT INTO public.team_members (team_id, user_id, role) VALUES
      (t_delta, 'a0000015-0000-4000-8000-000000000015', member_roles),
      (t_delta, 'a0000016-0000-4000-8000-000000000016', member_roles),
      (t_delta, 'a0000017-0000-4000-8000-000000000017', member_roles),
      (t_delta, 'a0000018-0000-4000-8000-000000000018', member_roles),
      (t_delta, 'a0000019-0000-4000-8000-000000000019', member_roles)
    ON CONFLICT (team_id, user_id) DO NOTHING;
  END IF;
END $$;

-- User skills: assign 2–4 skills per user from existing skills (JavaScript, React, etc.)
DO $$
DECLARE
  s RECORD;
  uids UUID[] := ARRAY[
    'a0000001-0000-4000-8000-000000000001','a0000002-0000-4000-8000-000000000002',
    'a0000003-0000-4000-8000-000000000003','a0000004-0000-4000-8000-000000000004',
    'a0000005-0000-4000-8000-000000000005','a0000006-0000-4000-8000-000000000006',
    'a0000007-0000-4000-8000-000000000007','a0000008-0000-4000-8000-000000000008',
    'a0000009-0000-4000-8000-000000000009','a000000a-0000-4000-8000-00000000000a',
    'a000000b-0000-4000-8000-00000000000b','a000000c-0000-4000-8000-00000000000c',
    'a000000d-0000-4000-8000-00000000000d','a000000e-0000-4000-8000-00000000000e',
    'a000000f-0000-4000-8000-00000000000f','a0000010-0000-4000-8000-000000000010',
    'a0000011-0000-4000-8000-000000000011','a0000012-0000-4000-8000-000000000012',
    'a0000013-0000-4000-8000-000000000013','a0000014-0000-4000-8000-000000000014',
    'a0000015-0000-4000-8000-000000000015','a0000016-0000-4000-8000-000000000016',
    'a0000017-0000-4000-8000-000000000017','a0000018-0000-4000-8000-000000000018',
    'a0000019-0000-4000-8000-000000000019',
    'a000001a-0000-4000-8000-00000000001a','a000001b-0000-4000-8000-00000000001b',
    'a000001c-0000-4000-8000-00000000001c','a000001d-0000-4000-8000-00000000001d',
    'a000001e-0000-4000-8000-00000000001e','a000001f-0000-4000-8000-00000000001f',
    'a0000020-0000-4000-8000-000000000020','a0000021-0000-4000-8000-000000000021',
    'a0000022-0000-4000-8000-000000000022','a0000023-0000-4000-8000-000000000023',
    'a0000024-0000-4000-8000-000000000024','a0000025-0000-4000-8000-000000000025',
    'a0000026-0000-4000-8000-000000000026','a0000027-0000-4000-8000-000000000027',
    'a0000028-0000-4000-8000-000000000028','a0000029-0000-4000-8000-000000000029',
    'a000002a-0000-4000-8000-00000000002a','a000002b-0000-4000-8000-00000000002b',
    'a000002c-0000-4000-8000-00000000002c','a000002d-0000-4000-8000-00000000002d',
    'a000002e-0000-4000-8000-00000000002e','a000002f-0000-4000-8000-00000000002f'
  ];
  uid UUID;
  skill_ids UUID[];
  sk_id UUID;
  i INT; j INT; prof INT; yrs NUMERIC;
BEGIN
  SELECT ARRAY_AGG(id) INTO skill_ids FROM public.skills;
  IF skill_ids IS NULL OR array_length(skill_ids, 1) < 2 THEN
    RETURN;
  END IF;
  FOREACH uid IN ARRAY uids LOOP
    FOR j IN 1..(2 + floor(random() * 3)::int) LOOP
      sk_id := skill_ids[1 + floor(random() * array_length(skill_ids, 1))::int];
      prof := 1 + floor(random() * 5)::int;
      yrs := (random() * 8)::numeric(4,1);
      INSERT INTO public.user_skills (user_id, skill_id, proficiency, years_experience)
      VALUES (uid, sk_id, prof, yrs)
      ON CONFLICT (user_id, skill_id) DO NOTHING;
    END LOOP;
  END LOOP;
END $$;
