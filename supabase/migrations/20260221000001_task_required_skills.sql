-- Task required skills: links tasks to skills needed (for ethical allocation skill match)
CREATE TABLE IF NOT EXISTS public.task_required_skills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  skill_id UUID NOT NULL REFERENCES public.skills(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(task_id, skill_id)
);

ALTER TABLE public.task_required_skills ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view task required skills"
  ON public.task_required_skills FOR SELECT USING (true);

CREATE POLICY "Managers and team leads can manage task required skills"
  ON public.task_required_skills FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role IN ('admin', 'manager', 'team_lead')
    )
  );
