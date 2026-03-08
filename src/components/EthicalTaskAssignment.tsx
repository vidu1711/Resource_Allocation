import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Scale, Loader2, UserCheck } from 'lucide-react';
import { getEthicalRecommendation } from '@/lib/ethicalAllocationService';

interface EthicalTaskAssignmentProps {
  projectId?: string;
  teamId?: string;
}

export function EthicalTaskAssignment({ projectId, teamId }: EthicalTaskAssignmentProps) {
  const [tasks, setTasks] = useState<any[]>([]);
  const [selectedTask, setSelectedTask] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ task: any; ranked: any[] } | null>(null);
  const { toast } = useToast();

  const fetchTasks = async () => {
    try {
      let query = supabase
        .from('tasks')
        .select('*, projects(team_id, teams(name))')
        .eq('status', 'pending');
      if (projectId) query = query.eq('project_id', projectId);
      const { data, error } = await query;
      if (error) throw error;
      setTasks(data || []);
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Error', description: 'Failed to fetch tasks' });
    }
  };

  useEffect(() => {
    fetchTasks();
  }, [projectId]);

  const getRecommendation = async () => {
    if (!selectedTask) {
      toast({ variant: 'destructive', title: 'Error', description: 'Please select a task' });
      return;
    }
    const tid = teamId ?? tasks.find((t) => t.id === selectedTask)?.projects?.team_id;
    if (!tid) {
      toast({ variant: 'destructive', title: 'Error', description: 'Team not found for this task' });
      return;
    }
    setLoading(true);
    try {
      const res = await getEthicalRecommendation(selectedTask, tid);
      setResult(res ?? null);
      if (!res) toast({ variant: 'destructive', title: 'Error', description: 'No candidates found' });
    } catch (e) {
      toast({ variant: 'destructive', title: 'Error', description: 'Failed to compute ethical assignment' });
    } finally {
      setLoading(false);
    }
  };

  const assignTask = async (userId: string) => {
    if (!selectedTask || !result) return;
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const { error } = await supabase.from('task_assignments').insert({
        task_id: selectedTask,
        user_id: userId,
        assigned_by: user?.id,
      });
      if (error) throw error;
      await supabase.from('tasks').update({ status: 'in_progress' }).eq('id', selectedTask);
      toast({ title: 'Task Assigned', description: 'Assigned using fair distribution.' });
      setResult(null);
      setSelectedTask('');
      fetchTasks();
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Error', description: error.message });
    }
  };

  return (
    <Card className="shadow-elevated border-secondary/20">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Scale className="h-5 w-5 text-secondary" />
          Ethical (Bias-Aware) Task Assignment
        </CardTitle>
        <CardDescription>
          Weighted scoring: skill match, learning opportunity, fairness, and workload balance. Prevents overloading and favors fair distribution.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {tasks.length === 0 && (
          <Button onClick={fetchTasks} variant="outline" className="w-full">
            Load Pending Tasks
          </Button>
        )}
        {tasks.length > 0 && (
          <>
            <div className="space-y-2">
              <label className="text-sm font-medium">Select Task</label>
              <Select value={selectedTask} onValueChange={(v) => { setSelectedTask(v); setResult(null); }}>
                <SelectTrigger><SelectValue placeholder="Choose a task" /></SelectTrigger>
                <SelectContent>
                  {tasks.map((t) => (
                    <SelectItem key={t.id} value={t.id}>{t.title}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button onClick={getRecommendation} disabled={!selectedTask || loading} className="w-full bg-gradient-to-r from-secondary to-accent">
              {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Computing...</> : <><Scale className="mr-2 h-4 w-4" /> Get Ethical Recommendation</>}
            </Button>
          </>
        )}
        {result && result.ranked.length > 0 && (
          <div className="space-y-3 p-4 rounded-lg bg-muted/50 border">
            <h4 className="font-semibold flex items-center gap-2">
              <UserCheck className="h-4 w-4" />
              Recommended (best first)
            </h4>
            <ul className="space-y-2">
              {result.ranked.slice(0, 5).map((s, i) => (
                <li key={s.member.id} className="flex items-center justify-between p-2 rounded border bg-card">
                  <div>
                    <span className="font-medium">{s.member.full_name}</span>
                    <span className="text-xs text-muted-foreground ml-2">Score: {s.score.toFixed(2)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground max-w-[180px] truncate" title={s.breakdown}>{s.breakdown}</span>
                    <Button size="sm" onClick={() => assignTask(s.member.id)}>
                      Assign
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
