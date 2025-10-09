import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Users, TrendingUp, Clock, Target, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Progress } from '@/components/ui/progress';

interface DashboardStats {
  totalResources: number;
  activeResources: number;
  averageUtilization: number;
  totalTasks: number;
  completedTasks: number;
  overAllocatedCount: number;
  idleCount: number;
}

export function ResourceDashboard() {
  const [stats, setStats] = useState<DashboardStats>({
    totalResources: 0,
    activeResources: 0,
    averageUtilization: 0,
    totalTasks: 0,
    completedTasks: 0,
    overAllocatedCount: 0,
    idleCount: 0
  });
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    fetchDashboardStats();

    // Set up real-time subscription
    const channel = supabase
      .channel('dashboard-updates')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'tasks'
        },
        () => {
          fetchDashboardStats();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'effort_logs'
        },
        () => {
          fetchDashboardStats();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchDashboardStats = async () => {
    try {
      // Get all non-admin users
      const { data: allUsers } = await supabase
        .from('profiles')
        .select('id')
        .neq('role', 'admin')
        .neq('role', 'manager');

      const totalResources = allUsers?.length || 0;

      // Get users with active tasks
      const { data: activeAssignments } = await supabase
        .from('task_assignments')
        .select(`
          user_id,
          tasks!inner(status)
        `)
        .in('tasks.status', ['pending', 'in_progress']);

      const activeUserIds = new Set(activeAssignments?.map(a => a.user_id) || []);
      const activeResources = activeUserIds.size;

      // Get all tasks
      const { data: allTasks } = await supabase
        .from('tasks')
        .select('status');

      const totalTasks = allTasks?.length || 0;
      const completedTasks = allTasks?.filter(t => t.status === 'completed').length || 0;

      // Calculate utilization for all resources
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      let totalUtilization = 0;
      let overAllocatedCount = 0;
      let idleCount = 0;

      for (const user of allUsers || []) {
        const { data: effortLogs } = await supabase
          .from('effort_logs')
          .select('hours')
          .eq('user_id', user.id)
          .gte('log_date', thirtyDaysAgo.toISOString());

        const totalHours = effortLogs?.reduce((sum, log) => sum + Number(log.hours), 0) || 0;
        const utilization = (totalHours / 160) * 100;

        totalUtilization += utilization;

        if (utilization > 100) overAllocatedCount++;
        if (utilization < 20 && !activeUserIds.has(user.id)) idleCount++;
      }

      const averageUtilization = totalResources > 0 ? Math.round(totalUtilization / totalResources) : 0;

      setStats({
        totalResources,
        activeResources,
        averageUtilization,
        totalTasks,
        completedTasks,
        overAllocatedCount,
        idleCount
      });
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to fetch dashboard statistics',
      });
    } finally {
      setLoading(false);
    }
  };

  const completionRate = stats.totalTasks > 0 
    ? Math.round((stats.completedTasks / stats.totalTasks) * 100) 
    : 0;

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {/* Total Resources */}
      <Card className="shadow-elevated hover:shadow-glow transition-shadow">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Total Resources</CardTitle>
          <Users className="h-4 w-4 text-primary" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{stats.totalResources}</div>
          <p className="text-xs text-muted-foreground">
            {stats.activeResources} active on tasks
          </p>
          <Progress 
            value={(stats.activeResources / stats.totalResources) * 100} 
            className="mt-2"
          />
        </CardContent>
      </Card>

      {/* Average Utilization */}
      <Card className="shadow-elevated hover:shadow-glow transition-shadow">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Utilization Rate</CardTitle>
          <TrendingUp className="h-4 w-4 text-secondary" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{stats.averageUtilization}%</div>
          <p className="text-xs text-muted-foreground">
            Average across all resources
          </p>
          <Progress 
            value={stats.averageUtilization} 
            className="mt-2"
          />
        </CardContent>
      </Card>

      {/* Task Progress */}
      <Card className="shadow-elevated hover:shadow-glow transition-shadow">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Task Progress</CardTitle>
          <Target className="h-4 w-4 text-accent" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{completionRate}%</div>
          <p className="text-xs text-muted-foreground">
            {stats.completedTasks} of {stats.totalTasks} completed
          </p>
          <Progress 
            value={completionRate} 
            className="mt-2"
          />
        </CardContent>
      </Card>

      {/* Alerts */}
      <Card className="shadow-elevated hover:shadow-glow transition-shadow">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Resource Alerts</CardTitle>
          <AlertTriangle className="h-4 w-4 text-warning" />
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm text-destructive">Over-allocated</span>
              <span className="font-bold text-destructive">{stats.overAllocatedCount}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Underutilized</span>
              <span className="font-bold">{stats.idleCount}</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}