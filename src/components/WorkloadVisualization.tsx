import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { AlertCircle, TrendingUp } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

const COLORS = ['hsl(var(--primary))', 'hsl(var(--secondary))', 'hsl(var(--accent))', 'hsl(var(--warning))'];

interface WorkloadData {
  userId: string;
  userName: string;
  activeTasks: number;
  totalHours: number;
  utilization: number;
  skills: string[];
}

interface WorkloadVisualizationProps {
  projectId?: string;
  teamId?: string;
}

export function WorkloadVisualization({ projectId, teamId }: WorkloadVisualizationProps) {
  const [workloadData, setWorkloadData] = useState<WorkloadData[]>([]);
  const [loading, setLoading] = useState(true);
  const [alerts, setAlerts] = useState<{ overAllocated: string[]; idle: string[] }>({
    overAllocated: [],
    idle: []
  });
  const { toast } = useToast();

  useEffect(() => {
    fetchWorkloadData();
  }, [projectId, teamId]);

  const fetchWorkloadData = async () => {
    try {
      // Build query based on filters
      let userIds: string[] = [];

      if (teamId) {
        const { data: teamMembers } = await supabase
          .from('team_members')
          .select('user_id')
          .eq('team_id', teamId);
        userIds = teamMembers?.map(tm => tm.user_id) || [];
      } else if (projectId) {
        const { data: project } = await supabase
          .from('projects')
          .select('team_id')
          .eq('id', projectId)
          .single();
        
        if (project?.team_id) {
          const { data: teamMembers } = await supabase
            .from('team_members')
            .select('user_id')
            .eq('team_id', project.team_id);
          userIds = teamMembers?.map(tm => tm.user_id) || [];
        }
      } else {
        const { data: allUsers } = await supabase
          .from('profiles')
          .select('id')
          .neq('role', 'admin');
        userIds = allUsers?.map(u => u.id) || [];
      }

      const workload: WorkloadData[] = [];
      const overAllocated: string[] = [];
      const idle: string[] = [];

      for (const userId of userIds) {
        // Get user info
        const { data: profile } = await supabase
          .from('profiles')
          .select('full_name')
          .eq('id', userId)
          .single();

        // Get active tasks
        const { data: assignments } = await supabase
          .from('task_assignments')
          .select(`
            task_id,
            tasks!inner(
              status,
              estimated_hours,
              actual_hours
            )
          `)
          .eq('user_id', userId)
          .in('tasks.status', ['pending', 'in_progress']);

        const activeTasks = assignments?.length || 0;

        // Get effort logs (last 30 days)
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        const { data: effortLogs } = await supabase
          .from('effort_logs')
          .select('hours')
          .eq('user_id', userId)
          .gte('log_date', thirtyDaysAgo.toISOString());

        const totalHours = effortLogs?.reduce((sum, log) => sum + Number(log.hours), 0) || 0;

        // Get skills
        const { data: userSkills } = await supabase
          .from('user_skills')
          .select('skills(name)')
          .eq('user_id', userId);

        const skills = userSkills?.map(us => us.skills?.name).filter(Boolean) || [];

        // Calculate utilization (assuming 160 hours per month as 100%)
        const utilization = Math.round((totalHours / 160) * 100);

        workload.push({
          userId,
          userName: profile?.full_name || 'Unknown',
          activeTasks,
          totalHours: Math.round(totalHours * 10) / 10,
          utilization,
          skills
        });

        // Detect alerts
        if (utilization > 100) {
          overAllocated.push(profile?.full_name || 'Unknown');
        } else if (utilization < 20 && activeTasks === 0) {
          idle.push(profile?.full_name || 'Unknown');
        }
      }

      setWorkloadData(workload.sort((a, b) => b.utilization - a.utilization));
      setAlerts({ overAllocated, idle });
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to fetch workload data',
      });
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="text-center py-8">Loading workload data...</div>;
  }

  const utilizationData = workloadData.slice(0, 10).map(w => ({
    name: w.userName.split(' ')[0],
    utilization: w.utilization,
    tasks: w.activeTasks
  }));

  const taskDistribution = workloadData.reduce((acc, w) => {
    if (w.activeTasks === 0) acc.idle++;
    else if (w.activeTasks <= 2) acc.light++;
    else if (w.activeTasks <= 5) acc.moderate++;
    else acc.heavy++;
    return acc;
  }, { idle: 0, light: 0, moderate: 0, heavy: 0 });

  const pieData = [
    { name: 'Idle (0 tasks)', value: taskDistribution.idle },
    { name: 'Light (1-2)', value: taskDistribution.light },
    { name: 'Moderate (3-5)', value: taskDistribution.moderate },
    { name: 'Heavy (6+)', value: taskDistribution.heavy },
  ].filter(d => d.value > 0);

  return (
    <div className="space-y-6">
      {/* Alerts */}
      {(alerts.overAllocated.length > 0 || alerts.idle.length > 0) && (
        <Card className="border-warning shadow-elevated">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-warning" />
              Resource Allocation Alerts
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {alerts.overAllocated.length > 0 && (
              <div>
                <Badge variant="destructive" className="mb-2">Over-Allocated</Badge>
                <p className="text-sm text-muted-foreground">
                  {alerts.overAllocated.join(', ')} - Utilization exceeds 100%
                </p>
              </div>
            )}
            {alerts.idle.length > 0 && (
              <div>
                <Badge variant="secondary" className="mb-2">Underutilized</Badge>
                <p className="text-sm text-muted-foreground">
                  {alerts.idle.join(', ')} - Low utilization with no active tasks
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        {/* Utilization Chart */}
        <Card className="shadow-elevated">
          <CardHeader>
            <CardTitle>Resource Utilization</CardTitle>
            <CardDescription>Hours logged vs capacity (last 30 days)</CardDescription>
          </CardHeader>
          <CardContent className="h-[300px]">
            {utilizationData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={utilizationData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" angle={-45} textAnchor="end" height={80} fontSize={12} />
                  <YAxis label={{ value: 'Utilization %', angle: -90, position: 'insideLeft' }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="utilization" fill="hsl(var(--primary))" name="Utilization %" />
                  <Bar dataKey="tasks" fill="hsl(var(--secondary))" name="Active Tasks" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-muted-foreground">
                No utilization data available
              </div>
            )}
          </CardContent>
        </Card>

        {/* Task Distribution */}
        <Card className="shadow-elevated">
          <CardHeader>
            <CardTitle>Workload Distribution</CardTitle>
            <CardDescription>Team members by task load</CardDescription>
          </CardHeader>
          <CardContent className="h-[300px]">
            {pieData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={(entry) => `${entry.name}: ${entry.value}`}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-muted-foreground">
                No distribution data available
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Detailed Table */}
      <Card className="shadow-elevated">
        <CardHeader>
          <CardTitle>Detailed Resource Availability</CardTitle>
          <CardDescription>Individual workload and skills breakdown</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {workloadData.map((user) => (
              <div key={user.userId} className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 transition-colors">
                <div className="flex-1">
                  <div className="font-medium">{user.userName}</div>
                  <div className="text-sm text-muted-foreground">
                    Skills: {user.skills.length > 0 ? user.skills.join(', ') : 'None specified'}
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <div className="text-sm font-medium">{user.activeTasks} tasks</div>
                    <div className="text-xs text-muted-foreground">{user.totalHours}h logged</div>
                  </div>
                  <Badge 
                    variant={user.utilization > 100 ? 'destructive' : user.utilization < 20 ? 'secondary' : 'default'}
                    className="min-w-[80px] justify-center"
                  >
                    {user.utilization}%
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}