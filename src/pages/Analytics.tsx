import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { TrendingUp, Users, Clock, Target, AlertCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { ResourceDashboard } from '@/components/ResourceDashboard';
import { WorkloadVisualization } from '@/components/WorkloadVisualization';

const COLORS = ['hsl(var(--primary))', 'hsl(var(--secondary))', 'hsl(var(--accent))', 'hsl(var(--warning))'];

export default function Analytics() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [analytics, setAnalytics] = useState<any>({
    projectsByStatus: [],
    tasksByStatus: [],
    effortByUser: [],
    projectTimeline: [],
    teamPerformance: [],
    userActivity: [],
  });
  const { toast } = useToast();

  useEffect(() => {
    fetchAnalytics();
  }, [profile]);

  const fetchAnalytics = async () => {
    if (!profile) return;
    
    try {
      // Fetch projects by status
      const { data: projects } = await supabase
        .from('projects')
        .select('status');

      const projectsByStatus = [
        { name: 'Active', value: projects?.filter(p => p.status === 'active').length || 0 },
        { name: 'Completed', value: projects?.filter(p => p.status === 'completed').length || 0 },
        { name: 'On Hold', value: projects?.filter(p => p.status === 'on_hold').length || 0 },
      ].filter(item => item.value > 0);

      // Fetch tasks by status
      const { data: tasks } = await supabase
        .from('tasks')
        .select('status');

      const tasksByStatus = [
        { name: 'Pending', value: tasks?.filter(t => t.status === 'pending').length || 0 },
        { name: 'In Progress', value: tasks?.filter(t => t.status === 'in_progress').length || 0 },
        { name: 'Completed', value: tasks?.filter(t => t.status === 'completed').length || 0 },
        { name: 'Blocked', value: tasks?.filter(t => t.status === 'blocked').length || 0 },
      ];

      // Fetch effort logs with user info
      const { data: effortLogs } = await supabase
        .from('effort_logs')
        .select('hours, user_id, profiles(full_name)')
        .order('log_date', { ascending: false })
        .limit(50);

      // Aggregate effort by user
      const effortByUserMap = new Map();
      effortLogs?.forEach(log => {
        const userName = log.profiles?.full_name || 'Unknown';
        const current = effortByUserMap.get(userName) || 0;
        effortByUserMap.set(userName, current + Number(log.hours));
      });

      const effortByUser = Array.from(effortByUserMap.entries())
        .map(([name, hours]) => ({ name, hours: Math.round(Number(hours) * 10) / 10 }))
        .sort((a, b) => b.hours - a.hours)
        .slice(0, 10);

      // Fetch recent projects for timeline
      const { data: recentProjects } = await supabase
        .from('projects')
        .select('name, created_at, tasks(count)')
        .order('created_at', { ascending: false })
        .limit(5);

      const projectTimeline = recentProjects?.map(p => ({
        name: p.name.substring(0, 15) + (p.name.length > 15 ? '...' : ''),
        tasks: p.tasks?.[0]?.count || 0,
        month: new Date(p.created_at).toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
      })) || [];

      // Team performance data
      const { data: teams } = await supabase
        .from('teams')
        .select(`
          name,
          team_members(count),
          projects(count)
        `)
        .limit(5);

      const teamPerformance = teams?.map(t => ({
        name: t.name,
        members: t.team_members?.[0]?.count || 0,
        projects: t.projects?.[0]?.count || 0,
      })) || [];

      // Fetch user activity logs (last 7 days)
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

      const { data: activityLogs } = await supabase
        .from('user_activity_logs')
        .select('activity_type, activity_time, profiles(full_name)')
        .gte('activity_time', sevenDaysAgo.toISOString())
        .order('activity_time', { ascending: true });

      // Group activity by date
      const activityByDate = new Map();
      activityLogs?.forEach(log => {
        const date = new Date(log.activity_time).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        const current = activityByDate.get(date) || { date, logins: 0, logouts: 0 };
        if (log.activity_type === 'login') {
          current.logins++;
        } else if (log.activity_type === 'logout') {
          current.logouts++;
        }
        activityByDate.set(date, current);
      });

      const userActivity = Array.from(activityByDate.values());

      setAnalytics({
        projectsByStatus,
        tasksByStatus,
        effortByUser,
        projectTimeline,
        teamPerformance,
        userActivity,
      });
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to fetch analytics data',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <DashboardLayout title="Analytics">
      <div className="space-y-6">
        {/* Resource Dashboard */}
        <ResourceDashboard />

        {/* Summary Cards */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card className="shadow-elevated hover:shadow-glow transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Projects</CardTitle>
              <Target className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {analytics.projectsByStatus.reduce((acc: number, curr: any) => acc + curr.value, 0)}
              </div>
              <p className="text-xs text-muted-foreground">Across all statuses</p>
            </CardContent>
          </Card>

          <Card className="shadow-elevated hover:shadow-glow transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Tasks</CardTitle>
              <TrendingUp className="h-4 w-4 text-secondary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {analytics.tasksByStatus.reduce((acc: number, curr: any) => acc + curr.value, 0)}
              </div>
              <p className="text-xs text-muted-foreground">Active and completed</p>
            </CardContent>
          </Card>

          <Card className="shadow-elevated hover:shadow-glow transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Hours Logged</CardTitle>
              <Clock className="h-4 w-4 text-accent" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {analytics.effortByUser.reduce((acc: number, curr: any) => acc + curr.hours, 0).toFixed(1)}
              </div>
              <p className="text-xs text-muted-foreground">Total effort</p>
            </CardContent>
          </Card>

          <Card className="shadow-elevated hover:shadow-glow transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active Teams</CardTitle>
              <Users className="h-4 w-4 text-info" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{analytics.teamPerformance.length}</div>
              <p className="text-xs text-muted-foreground">Working teams</p>
            </CardContent>
          </Card>
        </div>

        {/* Charts */}
        <Tabs defaultValue="overview" className="space-y-4">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="tasks">Task Analytics</TabsTrigger>
            <TabsTrigger value="team">Team Performance</TabsTrigger>
            <TabsTrigger value="activity">User Activity</TabsTrigger>
            <TabsTrigger value="workload">Workload</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <Card className="shadow-elevated">
                <CardHeader>
                  <CardTitle>Projects by Status</CardTitle>
                  <CardDescription>Distribution of project statuses</CardDescription>
                </CardHeader>
                <CardContent className="h-[300px]">
                  {analytics.projectsByStatus.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={analytics.projectsByStatus}
                          cx="50%"
                          cy="50%"
                          labelLine={false}
                          label={(entry) => `${entry.name}: ${entry.value}`}
                          outerRadius={80}
                          fill="#8884d8"
                          dataKey="value"
                        >
                          {analytics.projectsByStatus.map((entry: any, index: number) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="flex items-center justify-center h-full text-muted-foreground">
                      No project data available
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="shadow-elevated">
                <CardHeader>
                  <CardTitle>Effort by Team Member</CardTitle>
                  <CardDescription>Hours logged per person (Top 10)</CardDescription>
                </CardHeader>
                <CardContent className="h-[300px]">
                  {analytics.effortByUser.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics.effortByUser}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="name" angle={-45} textAnchor="end" height={80} fontSize={12} />
                        <YAxis />
                        <Tooltip />
                        <Bar dataKey="hours" fill="hsl(var(--primary))" />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="flex items-center justify-center h-full text-muted-foreground">
                      No effort data available
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="tasks" className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <Card className="shadow-elevated">
                <CardHeader>
                  <CardTitle>Tasks by Status</CardTitle>
                  <CardDescription>Current task distribution</CardDescription>
                </CardHeader>
                <CardContent className="h-[300px]">
                  {analytics.tasksByStatus.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics.tasksByStatus}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="name" />
                        <YAxis />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="value" fill="hsl(var(--secondary))" name="Tasks" />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="flex items-center justify-center h-full text-muted-foreground">
                      No task data available
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="shadow-elevated">
                <CardHeader>
                  <CardTitle>Project Timeline</CardTitle>
                  <CardDescription>Recent projects and their task count</CardDescription>
                </CardHeader>
                <CardContent className="h-[300px]">
                  {analytics.projectTimeline.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={analytics.projectTimeline}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="name" angle={-45} textAnchor="end" height={80} fontSize={12} />
                        <YAxis />
                        <Tooltip />
                        <Legend />
                        <Line type="monotone" dataKey="tasks" stroke="hsl(var(--accent))" name="Tasks" />
                      </LineChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="flex items-center justify-center h-full text-muted-foreground">
                      No timeline data available
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="team" className="space-y-4">
            <Card className="shadow-elevated">
              <CardHeader>
                <CardTitle>Team Performance</CardTitle>
                <CardDescription>Members and projects per team</CardDescription>
              </CardHeader>
              <CardContent className="h-[400px]">
                {analytics.teamPerformance.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.teamPerformance}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" angle={-45} textAnchor="end" height={80} fontSize={12} />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="members" fill="hsl(var(--primary))" name="Members" />
                      <Bar dataKey="projects" fill="hsl(var(--secondary))" name="Projects" />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex items-center justify-center h-full text-muted-foreground">
                    No team data available
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="activity" className="space-y-4">
            <Card className="shadow-elevated">
              <CardHeader>
                <CardTitle>User Login/Logout Activity</CardTitle>
                <CardDescription>Daily login and logout patterns (Last 7 days)</CardDescription>
              </CardHeader>
              <CardContent className="h-[400px]">
                {analytics.userActivity.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={analytics.userActivity}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="date" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Line type="monotone" dataKey="logins" stroke="hsl(var(--primary))" name="Logins" />
                      <Line type="monotone" dataKey="logouts" stroke="hsl(var(--secondary))" name="Logouts" />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex items-center justify-center h-full text-muted-foreground">
                    No activity data available
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="workload" className="space-y-4">
            <WorkloadVisualization />
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
