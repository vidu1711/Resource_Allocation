-- Add approval workflow columns to tasks table
ALTER TABLE tasks 
ADD COLUMN IF NOT EXISTS completion_report TEXT,
ADD COLUMN IF NOT EXISTS submitted_for_approval_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS approved_by UUID REFERENCES profiles(id),
ADD COLUMN IF NOT EXISTS approved_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS approval_notes TEXT;

-- Create task_approvals table for tracking approval history
CREATE TABLE IF NOT EXISTS task_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  submitted_by UUID NOT NULL REFERENCES profiles(id),
  submitted_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  completion_report TEXT NOT NULL,
  approved_by UUID REFERENCES profiles(id),
  approved_at TIMESTAMP WITH TIME ZONE,
  approval_status TEXT NOT NULL DEFAULT 'pending' CHECK (approval_status IN ('pending', 'approved', 'rejected')),
  approval_notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE task_approvals ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Users can view their submitted approvals"
ON task_approvals FOR SELECT
USING (
  auth.uid() = submitted_by 
  OR EXISTS (
    SELECT 1 FROM profiles 
    WHERE id = auth.uid() 
    AND role IN ('admin', 'manager', 'team_lead')
  )
);

CREATE POLICY "Team members can submit approvals"
ON task_approvals FOR INSERT
WITH CHECK (
  auth.uid() = submitted_by 
  AND EXISTS (
    SELECT 1 FROM task_assignments 
    WHERE task_id = task_approvals.task_id 
    AND user_id = auth.uid()
  )
);

CREATE POLICY "Managers can update approvals"
ON task_approvals FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM profiles 
    WHERE id = auth.uid() 
    AND role IN ('admin', 'manager', 'team_lead')
  )
);

-- Trigger for auto-completing tasks
CREATE OR REPLACE FUNCTION handle_task_approval()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.approval_status = 'approved' AND OLD.approval_status != 'approved' THEN
    UPDATE tasks 
    SET 
      status = 'completed',
      completed_at = NEW.approved_at,
      approved_by = NEW.approved_by,
      approval_notes = NEW.approval_notes
    WHERE id = NEW.task_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER on_task_approval_status_change
AFTER UPDATE ON task_approvals
FOR EACH ROW
WHEN (NEW.approval_status IS DISTINCT FROM OLD.approval_status)
EXECUTE FUNCTION handle_task_approval();