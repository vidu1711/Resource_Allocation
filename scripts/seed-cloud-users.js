/**
 * Create the same 25 seed users (from seed.sql) via Supabase Admin API so they can
 * sign in on Supabase Cloud. Also creates profiles, teams, team_members, user_skills.
 *
 * Run: npm run seed-cloud-users
 * Requires in .env: VITE_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
 *
 * Sign in with: user1@planitbright.local ... user25@planitbright.local / Password123!
 */

import { createClient } from '@supabase/supabase-js';
import { readFileSync, existsSync } from 'fs';
import { join } from 'path';

const rootDir = process.cwd();
const envPath = join(rootDir, '.env');
if (existsSync(envPath)) {
  readFileSync(envPath, 'utf8').split(/\r?\n/).forEach((line) => {
    const trimmed = line.trim();
    const m = trimmed.match(/^([^#=]+)=(.*)$/);
    if (m) process.env[m[1].trim()] = m[2].trim().replace(/^["']|["']$/g, '');
  });
}

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const PASSWORD = 'Password123!';

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env');
  process.exit(1);
}

const NAMES = [
  'Alex Admin', 'Morgan Manager', 'Sam Manager', 'Jordan Manager', 'Casey Manager',
  'Riley Dev', 'Quinn Dev', 'Avery Dev', 'Parker Dev', 'Blake Dev',
  'Cameron Dev', 'Dakota Dev', 'Emery Dev', 'Finley Dev', 'Hayden Dev',
  'Jamie Dev', 'Kendall Dev', 'Logan Dev', 'Morgan Dev', 'Reese Dev',
  'Sage Dev', 'Taylor Dev', 'Val Dev', 'Winter Dev', 'River Dev',
];
const ROLES = [
  'admin', 'manager', 'manager', 'manager', 'manager',
  'team_member', 'team_member', 'team_member', 'team_member', 'team_member',
  'team_member', 'team_member', 'team_member', 'team_member', 'team_member',
  'team_member', 'team_member', 'team_member', 'team_member', 'team_member',
  'team_member', 'team_member', 'team_member', 'team_member', 'team_member',
];

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function main() {
  const emailToId = {};
  const emails = Array.from({ length: 25 }, (_, i) => `user${i + 1}@planitbright.local`);

  // 1) Get or create auth users
  const { data: listData } = await supabase.auth.admin.listUsers({ perPage: 1000 });
  const existingByEmail = {};
  (listData?.users || []).forEach((u) => { existingByEmail[u.email] = u; });

  for (let i = 0; i < 25; i++) {
    const email = emails[i];
    const fullName = NAMES[i];
    const role = ROLES[i];
    const existing = existingByEmail[email];

    if (existing) {
      await supabase.auth.admin.updateUserById(existing.id, {
        password: PASSWORD,
        user_metadata: { full_name: fullName, role },
      });
      emailToId[email] = existing.id;
      console.log('Updated:', email);
    } else {
      const { data, error } = await supabase.auth.admin.createUser({
        email,
        password: PASSWORD,
        email_confirm: true,
        user_metadata: { full_name: fullName, role },
      });
      if (error) throw new Error(`Create ${email}: ${error.message}`);
      emailToId[email] = data.user.id;
      console.log('Created:', email);
    }
  }

  // 2) Upsert profiles (trigger may have created; ensure role/name)
  const profiles = emails.map((email, i) => ({
    id: emailToId[email],
    email,
    full_name: NAMES[i],
    role: ROLES[i],
  }));
  const { error: pe } = await supabase.from('profiles').upsert(profiles, { onConflict: 'id' });
  if (pe) throw new Error('Profiles: ' + pe.message);
  console.log('Profiles upserted.');

  // 3) Teams (managers 2–5) – create or get existing by name
  const managerIds = [2, 3, 4, 5].map((n) => emailToId[`user${n}@planitbright.local`]);
  const teams = [
    { name: 'Alpha Squad', description: 'Frontend & UX', manager_id: managerIds[0] },
    { name: 'Beta Brigade', description: 'Backend & API', manager_id: managerIds[1] },
    { name: 'Gamma Team', description: 'DevOps & Infra', manager_id: managerIds[2] },
    { name: 'Delta Force', description: 'Data & Analytics', manager_id: managerIds[3] },
  ];
  for (const t of teams) {
    const { data: existing } = await supabase.from('teams').select('id').eq('name', t.name).maybeSingle();
    if (existing) {
      await supabase.from('teams').update({ manager_id: t.manager_id }).eq('id', existing.id);
    } else {
      await supabase.from('teams').insert(t);
      console.log('Team created:', t.name);
    }
  }

  // 4) Team IDs by name
  const { data: teamRows } = await supabase.from('teams').select('id, name');
  const teamIdByName = {};
  (teamRows || []).forEach((r) => { teamIdByName[r.name] = r.id; });

  const alphaId = teamIdByName['Alpha Squad'];
  const betaId = teamIdByName['Beta Brigade'];
  const gammaId = teamIdByName['Gamma Team'];
  const deltaId = teamIdByName['Delta Force'];

  const memberRoles = [
    [6, 7, 8, 9, 10],
    [11, 12, 13, 14, 15],
    [16, 17, 18, 19, 20],
    [21, 22, 23, 24, 25],
  ];
  const teamIds = [alphaId, betaId, gammaId, deltaId];
  for (let t = 0; t < 4; t++) {
    if (!teamIds[t]) continue;
    const userIds = memberRoles[t].map((n) => emailToId[`user${n}@planitbright.local`]);
    for (const uid of userIds) {
      await supabase.from('team_members').upsert(
        { team_id: teamIds[t], user_id: uid, role: 'team_member' },
        { onConflict: 'team_id,user_id' }
      );
    }
  }
  console.log('Team members assigned.');

  // 5) User skills (2–4 skills per user from existing skills)
  const { data: skills } = await supabase.from('skills').select('id');
  const skillIds = (skills || []).map((s) => s.id);
  if (skillIds.length >= 2) {
    for (const email of emails) {
      const uid = emailToId[email];
      const n = 2 + Math.floor(Math.random() * 3);
      const used = new Set();
      for (let k = 0; k < n; k++) {
        const sk = skillIds[Math.floor(Math.random() * skillIds.length)];
        if (used.has(sk)) continue;
        used.add(sk);
        await supabase.from('user_skills').upsert(
          {
            user_id: uid,
            skill_id: sk,
            proficiency: 1 + Math.floor(Math.random() * 5),
            years_experience: Math.round(Math.random() * 80) / 10,
          },
          { onConflict: 'user_id,skill_id' }
        );
      }
    }
    console.log('User skills assigned.');
  }

  console.log('\n--- Seed users (sign in with these) ---');
  console.log('Password for all: ' + PASSWORD);
  emails.forEach((e, i) => console.log(`  ${i + 1}. ${e} (${NAMES[i]}, ${ROLES[i]})`));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
