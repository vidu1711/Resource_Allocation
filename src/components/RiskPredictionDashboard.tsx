import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import {
  runMonteCarlo,
  simulateDeveloperAbsence,
  simulateDeadlineChange,
  type SimTask,
  type MonteCarloResult,
} from '@/lib/monteCarloSimulation';
import { AlertTriangle, BarChart3, Calendar, UserX } from 'lucide-react';

interface RiskPredictionDashboardProps {
  projectId?: string;
}

export function RiskPredictionDashboard({ projectId }: RiskPredictionDashboardProps) {
  const [projects, setProjects] = useState<any[]>([]);
  const [selectedProject, setSelectedProject] = useState<string>('');
  const [tasks, setTasks] = useState<SimTask[]>([]);
  const [deadlineHours, setDeadlineHours] = useState<200 | number>(200);
  const [result, setResult] = useState<MonteCarloResult | null>(null);
  const [whatIfAbsent, setWhatIfAbsent] = useState<string>('');
  const [whatIfDeadline, setWhatIfDeadline] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [members, setMembers] = useState<{ id: string; full_name: string }[]>([]);
  const { toast } = useToast();

  useEffect(() => {
    supabase.from('projects').select('id, name, end_date, start_date').then(({ data }) => setProjects(data ?? []));
  }, []);

  useEffect(() => {
    if (!selectedProject) {
      setTasks([]);
      setMembers([]);
      return;
    }
    let cancelled = false;
    (async () => {
      const { data: proj } = await supabase
        .from('projects')
        .select('team_id')
        .eq('id', selectedProject)
        .single();
      const teamId = (proj as any)?.team_id;
      if (!teamId) return;

      const { data: t } = await supabase
        .from('tasks')
        .select('id, title, estimated_hours, project_id')
        .eq('project_id', selectedProject);
      const taskList = (t ?? []).map((x) => ({
        id: x.id,
        title: x.title,
        estimated_hours: Number(x.estimated_hours) || 20,
        module: 'Default',
      }));

      const { data: assign } = await supabase
        .from('task_assignments')
        .select('task_id, user_id')
        .in('task_id', taskList.map((x) => x.id));
      const taskToUser: Record<string, string> = {};
      (assign ?? []).forEach((a) => { taskToUser[a.task_id] = a.user_id; });

      const { data: tm } = await supabase.from('team_members').select('user_id').eq('team_id', teamId);
      const userIds = [...new Set((tm ?? []).map((m) => m.user_id))];
      const { data: prof } = await supabase.from('profiles').select('id, full_name').in('id', userIds);

      if (!cancelled) {
        setMembers(prof ?? []);
        setTasks(
          taskList.map((x) => ({
            ...x,
            assigned_to: taskToUser[x.id] ?? undefined,
          }))
        );
      }
    })();
    return () => { cancelled = true; };
  }, [selectedProject]);

  const runSimulation = async () => {
    if (tasks.length === 0) {
      toast({ variant: 'destructive', title: 'No tasks', description: 'Load a project with tasks first.' });
      return;
    }
    const deadline = Number(deadlineHours) || 200;
    setLoading(true);
    try {
      const res = runMonteCarlo(
        tasks,
        deadline,
        { absent_developer_ids: [], deadline_multiplier: 1, absence_delay_multiplier: 1.2 },
        3000
      );
      setResult(res);
    } finally {
      setLoading(false);
    }
  };

  const runWhatIfAbsent = async () => {
    if (!whatIfAbsent || tasks.length === 0) return;
    const deadline = Number(deadlineHours) || 200;
    setLoading(true);
    try {
      const res = simulateDeveloperAbsence(tasks, deadline, whatIfAbsent, 2000);
      setResult(res);
    } finally {
      setLoading(false);
    }
  };

  const runWhatIfDeadline = async () => {
    if (!whatIfDeadline || tasks.length === 0) return;
    setLoading(true);
    try {
      const res = simulateDeadlineChange(tasks, Number(whatIfDeadline), 2000);
      setResult(res);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5" />
            Risk Prediction & What-If Simulation
          </CardTitle>
          <CardDescription>
            Monte Carlo simulation: project completion probability, delay risk, and module risk heatmap. Simulate developer absence or deadline changes.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Project</Label>
              <Select value={selectedProject} onValueChange={setSelectedProject}>
                <SelectTrigger><SelectValue placeholder="Select project" /></SelectTrigger>
                <SelectContent>
                  {(projectId ? projects.filter((p) => p.id === projectId) : projects).map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Deadline (total hours)</Label>
              <Input
                type="number"
                value={deadlineHours}
                onChange={(e) => setDeadlineHours(Number(e.target.value) || 200)}
                min={1}
              />
            </div>
          </div>
          <Button onClick={runSimulation} disabled={loading || tasks.length === 0}>
            {loading ? 'Running simulation...' : 'Run Monte Carlo (completion probability)'}
          </Button>

          <div className="border-t pt-4 space-y-4">
            <h4 className="font-medium flex items-center gap-2">
              <UserX className="h-4 w-4" />
              What-If: Developer absent
            </h4>
            <div className="flex gap-2 flex-wrap">
              <Select value={whatIfAbsent} onValueChange={setWhatIfAbsent}>
                <SelectTrigger className="w-[200px]"><SelectValue placeholder="Select member" /></SelectTrigger>
                <SelectContent>
                  {members.map((m) => (
                    <SelectItem key={m.id} value={m.id}>{m.full_name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button variant="outline" onClick={runWhatIfAbsent} disabled={loading || !whatIfAbsent}>
                Simulate absence
              </Button>
            </div>
            <h4 className="font-medium flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              What-If: New deadline (hours)
            </h4>
            <div className="flex gap-2">
              <Input
                type="number"
                placeholder="e.g. 150"
                value={whatIfDeadline}
                onChange={(e) => setWhatIfDeadline(e.target.value)}
              />
              <Button variant="outline" onClick={runWhatIfDeadline} disabled={loading || !whatIfDeadline}>
                Simulate deadline
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {result && (
        <>
          <Card className="border-primary/20">
            <CardHeader>
              <CardTitle>Results</CardTitle>
              <CardDescription>Delay probability & completion forecast</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-3">
                <div className="p-4 rounded-lg bg-muted/50">
                  <p className="text-sm text-muted-foreground">Completion probability (on time)</p>
                  <p className="text-2xl font-bold text-green-600">{(result.completionProbability * 100).toFixed(1)}%</p>
                </div>
                <div className="p-4 rounded-lg bg-muted/50">
                  <p className="text-sm text-muted-foreground">Delay risk</p>
                  <p className="text-2xl font-bold text-amber-600">{(result.delayRisk * 100).toFixed(1)}%</p>
                </div>
                <div className="p-4 rounded-lg bg-muted/50">
                  <p className="text-sm text-muted-foreground">Mean duration (hours)</p>
                  <p className="text-2xl font-bold">{result.mean.toFixed(0)}h</p>
                </div>
              </div>
              <div>
                <p className="text-sm font-medium mb-2">Percentiles (total hours)</p>
                <p className="text-sm text-muted-foreground">
                  P50: {result.p50.toFixed(0)}h · P75: {result.p75.toFixed(0)}h · P90: {result.p90.toFixed(0)}h · P95: {result.p95.toFixed(0)}h
                </p>
              </div>
              <div>
                <p className="text-sm font-medium mb-2">Module risk heatmap</p>
                <div className="flex flex-wrap gap-2">
                  {result.moduleHeatmap.map((m) => (
                    <div
                      key={m.module}
                      className="px-3 py-2 rounded border bg-card"
                      title={`Risk: ${(m.riskScore * 100).toFixed(0)}%`}
                    >
                      <span className="font-medium">{m.module}</span>
                      <span className="ml-2 text-xs text-muted-foreground">{m.meanHours.toFixed(0)}h mean</span>
                      <Progress value={m.riskScore * 100} className="h-1.5 mt-1 w-24" />
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
