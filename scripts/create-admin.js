/**
 * One-time script to create an admin user that can sign in on Supabase Cloud.
 * Run from project root: node scripts/create-admin.js
 *
 * Add to your .env (get from Supabase Dashboard → Settings → API):
 *   SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
 *
 * Uses VITE_SUPABASE_URL from .env for the project URL.
 */

import { createClient } from '@supabase/supabase-js';
import { readFileSync, existsSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = process.cwd();
const envPath = join(rootDir, '.env');

if (existsSync(envPath)) {
  const env = readFileSync(envPath, 'utf8');
  env.split(/\r?\n/).forEach((line) => {
    const trimmed = line.trim();
    const m = trimmed.match(/^([^#=]+)=(.*)$/);
    if (m) {
      const val = m[2].trim().replace(/^["']|["']$/g, '');
      process.env[m[1].trim()] = val;
    }
  });
}

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

const ADMIN_EMAIL = 'admin@planitbright.local';
const ADMIN_PASSWORD = 'Password123!';

if (!SUPABASE_URL) {
  console.error('Missing VITE_SUPABASE_URL or SUPABASE_URL in .env');
  process.exit(1);
}
if (!SUPABASE_SERVICE_ROLE_KEY) {
  console.error(
    'Missing SUPABASE_SERVICE_ROLE_KEY in .env. Get it from Supabase Dashboard → Settings → API → service_role (secret).'
  );
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function main() {
  try {
    const { data: existing } = await supabase.auth.admin.listUsers();
    const found = existing?.users?.find((u) => u.email === ADMIN_EMAIL);

    if (found) {
      await supabase.auth.admin.updateUserById(found.id, {
        password: ADMIN_PASSWORD,
        user_metadata: { full_name: 'Admin', role: 'admin' },
      });
      await supabase.from('profiles').upsert(
        {
          id: found.id,
          email: ADMIN_EMAIL,
          full_name: 'Admin',
          role: 'admin',
        },
        { onConflict: 'id' }
      );
      console.log('Admin user already existed. Password and profile updated.');
    } else {
      const { data, error } = await supabase.auth.admin.createUser({
        email: ADMIN_EMAIL,
        password: ADMIN_PASSWORD,
        email_confirm: true,
        user_metadata: { full_name: 'Admin', role: 'admin' },
      });
      if (error) throw error;
      console.log('Admin user created. Profile created by trigger.');
    }

    console.log('\nYou can now sign in with:');
    console.log('  Email:    ' + ADMIN_EMAIL);
    console.log('  Password: ' + ADMIN_PASSWORD);
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  }
}

main();
