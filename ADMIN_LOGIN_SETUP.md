# Sign in with seed users (Supabase Cloud)

The SQL seed inserts users into `auth.users` in a way that works only for **local** Supabase. On **Supabase Cloud**, use the script below to create the same 25 users so you can sign in with them.

## One-time setup: create seed users on Cloud

### 1. Add service role key to `.env`

1. [Supabase Dashboard](https://supabase.com/dashboard) → your project → **Settings** → **API**.
2. Copy the **service_role** key (keep it secret).
3. In the project root, add to `.env`:
   ```
   SUPABASE_SERVICE_ROLE_KEY=your_pasted_service_role_key
   ```

### 2. Run the seed script

From the project root:

```bash
npm run seed-cloud-users
```

This creates (or updates) all 25 users from the seed, plus their profiles, teams, team members, and skills.

### 3. Sign in with seed users

Use **Sign In** with any of these (password for all: **Password123!**):

| # | Email | Name | Role |
|---|--------|------|------|
| 1 | user1@planitbright.local | Alex Admin | admin |
| 2 | user2@planitbright.local | Morgan Manager | manager |
| 3 | user3@planitbright.local | Sam Manager | manager |
| 4 | user4@planitbright.local | Jordan Manager | manager |
| 5 | user5@planitbright.local | Casey Manager | manager |
| 6–25 | user6@planitbright.local … user25@planitbright.local | Riley Dev … River Dev | team_member |

**Password for all:** `Password123!`

---

**Optional:** In **Authentication** → **Providers**, ensure **Email** is enabled.
