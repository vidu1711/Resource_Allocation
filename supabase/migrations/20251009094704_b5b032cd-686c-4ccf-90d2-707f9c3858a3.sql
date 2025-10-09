-- Fix RLS policies for message updates (edit/delete operations)
DROP POLICY IF EXISTS "Users can send messages to their projects" ON public.project_messages;
DROP POLICY IF EXISTS "Users can view messages for their projects" ON public.project_messages;

-- Allow viewing messages for project members
CREATE POLICY "Users can view messages for their projects"
ON public.project_messages
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM projects p
    LEFT JOIN team_members tm ON tm.team_id = p.team_id
    WHERE p.id = project_messages.project_id
    AND (
      p.manager_id = auth.uid() 
      OR tm.user_id = auth.uid()
      OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
    )
  )
);

-- Allow sending messages
CREATE POLICY "Users can send messages to their projects"
ON public.project_messages
FOR INSERT
TO authenticated
WITH CHECK (
  (EXISTS (
    SELECT 1 FROM projects p
    LEFT JOIN team_members tm ON tm.team_id = p.team_id
    WHERE p.id = project_messages.project_id
    AND (
      p.manager_id = auth.uid() 
      OR tm.user_id = auth.uid()
      OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
    )
  )) AND (auth.uid() = user_id)
);

-- Allow updating own messages or admin/manager can update any
CREATE POLICY "Users can update their own messages"
ON public.project_messages
FOR UPDATE
TO authenticated
USING (
  auth.uid() = user_id 
  OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'manager'))
)
WITH CHECK (
  auth.uid() = user_id 
  OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'manager'))
);

-- Allow deleting for admins and managers
CREATE POLICY "Admins and managers can delete messages"
ON public.project_messages
FOR DELETE
TO authenticated
USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'manager'))
);