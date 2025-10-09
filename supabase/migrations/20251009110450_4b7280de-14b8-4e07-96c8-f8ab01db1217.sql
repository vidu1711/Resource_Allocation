-- Add OTP field to qr_team_invites table
ALTER TABLE public.qr_team_invites
ADD COLUMN otp text NOT NULL DEFAULT '';

-- Create index for faster OTP lookups
CREATE INDEX idx_qr_team_invites_otp ON public.qr_team_invites(otp);

-- Update the select policy to allow viewing by OTP as well
DROP POLICY IF EXISTS "Anyone can view valid QR invites" ON public.qr_team_invites;
CREATE POLICY "Anyone can view valid QR or OTP invites"
ON public.qr_team_invites
FOR SELECT
USING (expires_at > now() AND is_used = false);