-- Create project_messages table for chat functionality
CREATE TABLE IF NOT EXISTS public.project_messages (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.project_messages ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can view messages for their projects"
ON public.project_messages
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.projects p
    LEFT JOIN public.team_members tm ON tm.team_id = p.team_id
    WHERE p.id = project_messages.project_id
    AND (p.manager_id = auth.uid() OR tm.user_id = auth.uid())
  )
);

CREATE POLICY "Users can send messages to their projects"
ON public.project_messages
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.projects p
    LEFT JOIN public.team_members tm ON tm.team_id = p.team_id
    WHERE p.id = project_messages.project_id
    AND (p.manager_id = auth.uid() OR tm.user_id = auth.uid())
  )
  AND auth.uid() = user_id
);

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.project_messages;