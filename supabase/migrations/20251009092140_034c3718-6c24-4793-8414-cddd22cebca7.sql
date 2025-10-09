-- Create user activity log table for tracking login/logout
CREATE TABLE IF NOT EXISTS public.user_activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  activity_type TEXT NOT NULL CHECK (activity_type IN ('login', 'logout')),
  activity_time TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.user_activity_logs ENABLE ROW LEVEL SECURITY;

-- Allow users to insert their own activity
CREATE POLICY "Users can log their own activity"
ON public.user_activity_logs
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Allow users to view their own activity
CREATE POLICY "Users can view their own activity"
ON public.user_activity_logs
FOR SELECT
USING (auth.uid() = user_id);

-- Managers and admins can view all activity
CREATE POLICY "Managers and admins can view all activity"
ON public.user_activity_logs
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role IN ('admin', 'manager')
  )
);

-- Add message metadata columns for edit/reply functionality
ALTER TABLE public.project_messages 
ADD COLUMN IF NOT EXISTS edited_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS deleted_for_me UUID[] DEFAULT ARRAY[]::UUID[],
ADD COLUMN IF NOT EXISTS deleted_for_everyone BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS reply_to_id UUID REFERENCES public.project_messages(id) ON DELETE SET NULL;

-- Create reports table
CREATE TABLE IF NOT EXISTS public.project_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  submitted_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  report_title TEXT NOT NULL,
  report_content TEXT NOT NULL,
  report_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Enable RLS on reports
ALTER TABLE public.project_reports ENABLE ROW LEVEL SECURITY;

-- Users can view reports for their projects
CREATE POLICY "Users can view reports for their projects"
ON public.project_reports
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM projects p
    LEFT JOIN team_members tm ON tm.team_id = p.team_id
    WHERE p.id = project_reports.project_id
    AND (p.manager_id = auth.uid() OR tm.user_id = auth.uid())
  )
);

-- Users can submit reports for their projects
CREATE POLICY "Users can submit reports for their projects"
ON public.project_reports
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM projects p
    LEFT JOIN team_members tm ON tm.team_id = p.team_id
    WHERE p.id = project_reports.project_id
    AND (p.manager_id = auth.uid() OR tm.user_id = auth.uid())
  )
  AND auth.uid() = submitted_by
);

-- Create trigger for report updates
CREATE TRIGGER update_project_reports_updated_at
BEFORE UPDATE ON public.project_reports
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Enable realtime for activity logs
ALTER PUBLICATION supabase_realtime ADD TABLE public.user_activity_logs;