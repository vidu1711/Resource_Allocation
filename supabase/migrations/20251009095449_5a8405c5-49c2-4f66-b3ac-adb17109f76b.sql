-- Add skills and experience to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS bio text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS years_experience numeric;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS department text;

-- Create project timeline table
CREATE TABLE IF NOT EXISTS public.project_timeline (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  milestone_name text NOT NULL,
  milestone_date date NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  description text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS for project timeline
ALTER TABLE public.project_timeline ENABLE ROW LEVEL SECURITY;

-- RLS policies for project timeline
CREATE POLICY "Anyone can view project timeline"
ON public.project_timeline
FOR SELECT
USING (true);

CREATE POLICY "Managers and admins can manage timeline"
ON public.project_timeline
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role IN ('admin', 'manager', 'team_lead')
  )
);

-- Add trigger for updated_at
CREATE TRIGGER update_project_timeline_updated_at
BEFORE UPDATE ON public.project_timeline
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();