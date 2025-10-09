-- Fix search_path for handle_task_approval function
CREATE OR REPLACE FUNCTION handle_task_approval()
RETURNS TRIGGER 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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
$$;