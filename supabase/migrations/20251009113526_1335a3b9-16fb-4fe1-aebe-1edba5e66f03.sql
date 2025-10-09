-- Create table for call signaling and management
CREATE TABLE IF NOT EXISTS public.project_calls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  caller_id UUID NOT NULL,
  status TEXT NOT NULL DEFAULT 'ringing' CHECK (status IN ('ringing', 'active', 'ended', 'rejected')),
  signaling_data JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  ended_at TIMESTAMP WITH TIME ZONE
);

-- Enable RLS
ALTER TABLE public.project_calls ENABLE ROW LEVEL SECURITY;

-- Policies for project calls
CREATE POLICY "Users can view calls in their projects"
ON public.project_calls
FOR SELECT
TO authenticated
USING (
  auth.uid() IS NOT NULL AND (
    project_id IN (
      SELECT p.id FROM public.projects p
      LEFT JOIN public.team_members tm ON p.team_id = tm.team_id
      WHERE p.manager_id = auth.uid() 
        OR tm.user_id = auth.uid()
        OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
    )
  )
);

CREATE POLICY "Users can create calls in their projects"
ON public.project_calls
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() IS NOT NULL AND
  caller_id = auth.uid() AND
  project_id IN (
    SELECT p.id FROM public.projects p
    LEFT JOIN public.team_members tm ON p.team_id = tm.team_id
    WHERE p.manager_id = auth.uid() 
      OR tm.user_id = auth.uid()
      OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
  )
);

CREATE POLICY "Users can update calls in their projects"
ON public.project_calls
FOR UPDATE
TO authenticated
USING (
  auth.uid() IS NOT NULL AND
  project_id IN (
    SELECT p.id FROM public.projects p
    LEFT JOIN public.team_members tm ON p.team_id = tm.team_id
    WHERE p.manager_id = auth.uid() 
      OR tm.user_id = auth.uid()
      OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
  )
);

-- Enable realtime for project_calls
ALTER PUBLICATION supabase_realtime ADD TABLE public.project_calls;

-- Create index for better performance
CREATE INDEX idx_project_calls_project_id ON public.project_calls(project_id);
CREATE INDEX idx_project_calls_status ON public.project_calls(status);