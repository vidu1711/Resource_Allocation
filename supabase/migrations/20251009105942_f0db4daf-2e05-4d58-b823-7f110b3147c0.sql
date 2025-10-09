-- Fix foreign key constraint for team_invites.used_by
ALTER TABLE public.team_invites 
DROP CONSTRAINT IF EXISTS team_invites_used_by_fkey;

ALTER TABLE public.team_invites
ADD CONSTRAINT team_invites_used_by_fkey 
FOREIGN KEY (used_by) 
REFERENCES public.profiles(id) 
ON DELETE SET NULL;

-- Update RLS policies for projects to allow admin full access
DROP POLICY IF EXISTS "Managers and admins can update projects" ON public.projects;
CREATE POLICY "Admins can manage all projects"
ON public.projects
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = 'admin'
  )
);

CREATE POLICY "Managers can update their projects"
ON public.projects
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = 'manager'
    AND profiles.id = projects.manager_id
  )
);

-- Update RLS policies for teams to allow admin full access
DROP POLICY IF EXISTS "Managers and admins can update teams" ON public.teams;
CREATE POLICY "Admins can manage all teams"
ON public.teams
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = 'admin'
  )
);

CREATE POLICY "Managers can update their teams"
ON public.teams
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = 'manager'
    AND profiles.id = teams.manager_id
  )
);

-- Allow admins to delete projects and teams
CREATE POLICY "Admins can delete projects"
ON public.projects
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = 'admin'
  )
);

CREATE POLICY "Admins can delete teams"
ON public.teams
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = 'admin'
  )
);

-- Allow admins to update any profile
CREATE POLICY "Admins can update all profiles"
ON public.profiles
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = auth.uid()
    AND p.role = 'admin'
  )
);

-- Create table for QR code team invites with 30-second expiry
CREATE TABLE IF NOT EXISTS public.qr_team_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  qr_code text NOT NULL,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '30 seconds'),
  is_used boolean NOT NULL DEFAULT false,
  used_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  role app_role NOT NULL DEFAULT 'team_member'
);

ALTER TABLE public.qr_team_invites ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view valid QR invites"
ON public.qr_team_invites
FOR SELECT
USING (expires_at > now() AND is_used = false);

CREATE POLICY "Team managers can create QR invites"
ON public.qr_team_invites
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role IN ('admin', 'manager', 'team_lead')
  )
);

CREATE POLICY "Users can update QR invites when joining"
ON public.qr_team_invites
FOR UPDATE
USING (auth.uid() IS NOT NULL);