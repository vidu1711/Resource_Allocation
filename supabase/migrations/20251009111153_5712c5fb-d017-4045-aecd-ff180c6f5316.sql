-- Allow all authenticated users to create QR team invites
DROP POLICY IF EXISTS "Team managers can create QR invites" ON public.qr_team_invites;

CREATE POLICY "All authenticated users can create QR invites"
ON public.qr_team_invites
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = created_by);