import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { Users, FolderKanban, AlertTriangle, TrendingUp } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { UserManagement } from '@/components/UserManagement';
import { EmployeesList } from '@/components/EmployeesList';
import { AITaskAllocator } from '@/components/AITaskAllocator';
import { TaskApprovalManager } from '@/components/TaskApprovalManager';

export default function AdminDashboard() {
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalProjects: 0,
    totalTeams: 0,
    activeRisks: 0,
  });
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const [usersRes, projectsRes, teamsRes, risksRes] = await Promise.all([
        supabase.from('profiles').select('id', { count: 'exact', head: true }),
        supabase.from('projects').select('id', { count: 'exact', head: true }),
        supabase.from('teams').select('id', { count: 'exact', head: true }),
        supabase.from('risk_alerts').select('id', { count: 'exact', head: true }).eq('is_resolved', false),
      ]);

      setStats({
        totalUsers: usersRes.count || 0,
        totalProjects: projectsRes.count || 0,
        totalTeams: teamsRes.count || 0,
        activeRisks: risksRes.count || 0,
      });
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to fetch statistics',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <DashboardLayout title="Admin Dashboard">
      <div className="space-y-8">
        {/* Stats Cards */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card className="shadow-elevated hover:shadow-glow transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Users</CardTitle>
              <Users className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalUsers}</div>
              <p className="text-xs text-muted-foreground">Across all roles</p>
            </CardContent>
          </Card>

          <Card className="shadow-elevated hover:shadow-glow transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Projects</CardTitle>
              <FolderKanban className="h-4 w-4 text-secondary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalProjects}</div>
              <p className="text-xs text-muted-foreground">Active and completed</p>
            </CardContent>
          </Card>

          <Card className="shadow-elevated hover:shadow-glow transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Teams</CardTitle>
              <TrendingUp className="h-4 w-4 text-accent" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalTeams}</div>
              <p className="text-xs text-muted-foreground">Organization-wide</p>
            </CardContent>
          </Card>

          <Card className="shadow-elevated hover:shadow-glow transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active Risks</CardTitle>
              <AlertTriangle className="h-4 w-4 text-warning" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.activeRisks}</div>
              <p className="text-xs text-muted-foreground">Requiring attention</p>
            </CardContent>
          </Card>
        </div>

        {/* Main Content Tabs */}
        <Tabs defaultValue="employees" className="space-y-4">
          <TabsList className="grid w-full grid-cols-6">
            <TabsTrigger value="employees">Employees</TabsTrigger>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="users">Users</TabsTrigger>
            <TabsTrigger value="projects">Projects</TabsTrigger>
            <TabsTrigger value="tasks">Tasks</TabsTrigger>
            <TabsTrigger value="risks">Risks</TabsTrigger>
          </TabsList>

          <TabsContent value="employees" className="space-y-4">
            <EmployeesList />
          </TabsContent>

          <TabsContent value="overview" className="space-y-4">
            <div className="grid gap-6 md:grid-cols-2">
              <Card className="shadow-elevated border-primary/10">
                <CardHeader>
                  <CardTitle>System Overview</CardTitle>
                  <CardDescription>
                    Complete visibility into all system activities
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="rounded-xl bg-gradient-primary p-6 text-white shadow-glow">
                    <h3 className="text-lg font-semibold mb-2">Admin Control Panel</h3>
                    <p className="text-sm opacity-90">
                      As an administrator, you have full access to manage users, teams, projects, and system-wide settings.
                      Use the tabs above to navigate to different sections.
                    </p>
                  </div>
                  
                  <div className="grid gap-4">
                    <div className="rounded-lg border border-primary/20 p-4 bg-gradient-accent/5">
                      <h4 className="font-semibold mb-2">User Management</h4>
                      <p className="text-sm text-muted-foreground">
                        View, edit, and manage all user accounts and roles across the system.
                      </p>
                    </div>
                    <div className="rounded-lg border border-secondary/20 p-4 bg-secondary/5">
                      <h4 className="font-semibold mb-2">Project Oversight</h4>
                      <p className="text-sm text-muted-foreground">
                        Monitor all projects, track progress, and analyze resource utilization.
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="users">
            <UserManagement />
          </TabsContent>

          <TabsContent value="projects">
            <Card className="shadow-elevated">
              <CardHeader>
                <CardTitle>Project Management</CardTitle>
                <CardDescription>Oversee all projects across the organization</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">Project management interface coming soon...</p>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="tasks" className="space-y-4">
            <AITaskAllocator />
            <TaskApprovalManager />
          </TabsContent>

          <TabsContent value="risks">
            <Card className="shadow-elevated">
              <CardHeader>
                <CardTitle>Risk Monitoring</CardTitle>
                <CardDescription>Track and resolve active risk alerts</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">Risk monitoring interface coming soon...</p>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
