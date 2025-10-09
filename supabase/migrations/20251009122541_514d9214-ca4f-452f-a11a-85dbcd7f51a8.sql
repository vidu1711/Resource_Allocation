-- Add call_type column to project_calls table
ALTER TABLE project_calls ADD COLUMN call_type TEXT NOT NULL DEFAULT 'video';

-- Add scheduled_for column for scheduled calls
ALTER TABLE project_calls ADD COLUMN scheduled_for TIMESTAMP WITH TIME ZONE;

-- Create index for scheduled calls
CREATE INDEX idx_project_calls_scheduled ON project_calls(scheduled_for) WHERE scheduled_for IS NOT NULL;