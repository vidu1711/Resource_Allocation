-- Allow admin to delete users and their related data
-- Add DELETE policy for profiles (admin only)
DROP POLICY IF EXISTS "Admins can delete users" ON public.profiles;
CREATE POLICY "Admins can delete users"
ON public.profiles
FOR DELETE
TO authenticated
USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);

-- Update team_members DELETE policy to allow admin
DROP POLICY IF EXISTS "Managers and team leads can add members" ON public.team_members;
DROP POLICY IF EXISTS "Admins can delete team members" ON public.team_members;
CREATE POLICY "Admins can delete team members"
ON public.team_members
FOR DELETE
TO authenticated
USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'manager', 'team_lead'))
);

-- Allow admin to delete user activity logs
DROP POLICY IF EXISTS "Admins can delete activity logs" ON public.user_activity_logs;
CREATE POLICY "Admins can delete activity logs"
ON public.user_activity_logs
FOR DELETE
TO authenticated
USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);

-- Allow admin to delete effort logs
DROP POLICY IF EXISTS "Admins can delete effort logs" ON public.effort_logs;
CREATE POLICY "Admins can delete effort logs"
ON public.effort_logs
FOR DELETE
TO authenticated
USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);

-- Allow admin to delete task assignments
DROP POLICY IF EXISTS "Admins can delete task assignments" ON public.task_assignments;
CREATE POLICY "Admins can delete task assignments"
ON public.task_assignments
FOR DELETE
TO authenticated
USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);