-- Fix RLS policy on team_members to allow OTP-based joins
-- Drop the existing restrictive INSERT policy
DROP POLICY IF EXISTS "Managers and team leads can add members" ON public.team_members;

-- Create new INSERT policy that allows:
-- 1. Managers/team leads/admins to add members directly
-- 2. Anyone with a valid OTP to join
CREATE POLICY "Allow team joins via OTP or by managers"
ON public.team_members
FOR INSERT
TO authenticated
WITH CHECK (
  -- Either user has manager/team_lead/admin role
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = ANY (ARRAY['admin'::app_role, 'manager'::app_role, 'team_lead'::app_role])
  )
  OR
  -- Or user has a valid OTP for this team
  EXISTS (
    SELECT 1 FROM team_invites
    WHERE team_invites.team_id = team_members.team_id
    AND team_invites.is_used = false
    AND team_invites.expires_at > now()
    AND team_invites.role = team_members.role
  )
);

-- Add new columns to project_messages for WhatsApp-like features
ALTER TABLE public.project_messages
ADD COLUMN IF NOT EXISTS reactions jsonb DEFAULT '[]'::jsonb,
ADD COLUMN IF NOT EXISTS attachments jsonb DEFAULT '[]'::jsonb,
ADD COLUMN IF NOT EXISTS is_forwarded boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS forwarded_from_id uuid REFERENCES public.project_messages(id),
ADD COLUMN IF NOT EXISTS read_by uuid[] DEFAULT ARRAY[]::uuid[];

-- Create table for typing indicators
CREATE TABLE IF NOT EXISTS public.typing_indicators (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  is_typing boolean NOT NULL DEFAULT true,
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(project_id, user_id)
);

-- Enable RLS on typing_indicators
ALTER TABLE public.typing_indicators ENABLE ROW LEVEL SECURITY;

-- RLS policies for typing_indicators
CREATE POLICY "Users can view typing indicators for their projects"
ON public.typing_indicators
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM projects p
    LEFT JOIN team_members tm ON tm.team_id = p.team_id
    WHERE p.id = typing_indicators.project_id
    AND (p.manager_id = auth.uid() OR tm.user_id = auth.uid())
  )
);

CREATE POLICY "Users can update their own typing status"
ON public.typing_indicators
FOR ALL
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Enable realtime for typing indicators
ALTER PUBLICATION supabase_realtime ADD TABLE public.typing_indicators;