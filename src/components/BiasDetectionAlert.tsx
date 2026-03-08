import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { supabase } from '@/integrations/supabase/client';
import { AlertTriangle, ShieldAlert } from 'lucide-react';
import {
  buildAllocationRecordsFromAssignments,
  detectBias,
  type BiasAlert,
  DEFAULT_HIGH_PRIORITY_THRESHOLD,
} from '@/lib/biasDetection';

interface BiasDetectionAlertProps {
  teamId?: string;
  projectId?: string;
  threshold?: number;
}

export function BiasDetectionAlert({ teamId, projectId, threshold = DEFAULT_HIGH_PRIORITY_THRESHOLD }: BiasDetectionAlertProps) {
  const [alerts, setAlerts] = useState<BiasAlert[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function run() {
      try {
        let assignQuery = supabase.from('task_assignments').select('user_id, task_id');
        if (teamId) {
          const { data: teamMembers } = await supabase.from('team_members').select('user_id').eq('team_id', teamId);
          const userIds = (teamMembers ?? []).map((m) => m.user_id);
          assignQuery = assignQuery.in('user_id', userIds);
        }
        const { data: assignments } = await assignQuery;
        if (cancelled || !assignments?.length) {
          setAlerts([]);
          setLoading(false);
          return;
        }

        const userIds = [...new Set(assignments.map((a) => a.user_id))];
        const { data: profiles } = await supabase.from('profiles').select('id, full_name').in('id', userIds);
        const nameMap = new Map((profiles ?? []).map((p) => [p.id, p.full_name ?? 'Unknown']));

        const taskIds = [...new Set(assignments.map((a) => a.task_id))];
        let taskQuery = supabase.from('tasks').select('id, priority').in('id', taskIds);
        if (projectId) taskQuery = taskQuery.eq('project_id', projectId);
        const { data: tasks } = await taskQuery;
        const taskIdToPriority: Record<string, string> = {};
        (tasks ?? []).forEach((t) => { taskIdToPriority[t.id] = t.priority; });

        const withNames = assignments.map((a) => ({
          user_id: a.user_id,
          task_id: a.task_id,
          full_name: nameMap.get(a.user_id) ?? 'Unknown',
        }));
        const records = buildAllocationRecordsFromAssignments(withNames, taskIdToPriority);
        const biasAlerts = detectBias(records, threshold);
        if (!cancelled) setAlerts(biasAlerts);
      } catch {
        if (!cancelled) setAlerts([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    run();
    return () => { cancelled = true; };
  }, [teamId, projectId, threshold]);

  if (loading) return null;
  if (alerts.length === 0) return null;

  return (
    <Card className="border-amber-500/50 bg-amber-500/5">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
          <ShieldAlert className="h-5 w-5" />
          Bias Detection
        </CardTitle>
        <CardDescription>
          Historical task allocation checked for favoritism (threshold: {(threshold * 100).toFixed(0)}% of high-priority tasks per person).
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {alerts.map((a) => (
          <Alert key={a.user_id} variant={a.severity === 'critical' ? 'destructive' : 'default'} className="border-amber-500/30">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>{a.full_name}</AlertTitle>
            <AlertDescription>{a.message}</AlertDescription>
          </Alert>
        ))}
      </CardContent>
    </Card>
  );
}
