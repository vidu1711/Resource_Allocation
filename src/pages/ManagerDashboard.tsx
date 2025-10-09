import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { OTPGenerator } from '@/components/OTPGenerator';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Plus, FolderKanban, Users as UsersIcon, TrendingUp } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export default function ManagerDashboard() {
  const { profile } = useAuth();
  const [stats, setStats] = useState({
    myProjects: 0,
    myTeams: 0,
    activeTasks: 0,
    teamMembers: 0,
  });
  const [teams, setTeams] = useState<any[]>([]);
  const [selectedTeam, setSelectedTeam] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    fetchStats();
    fetchTeams();
  }, [profile]);

  const fetchStats = async () => {
    if (!profile) return;
    
    try {
      const [projectsRes, teamsRes, tasksRes, membersRes] = await Promise.all([
        supabase
          .from('projects')
          .select('id', { count: 'exact', head: true })
          .eq('manager_id', profile.id),
        supabase
          .from('teams')
          .select('id', { count: 'exact', head: true })
          .eq('manager_id', profile.id),
        supabase
          .from('tasks')
          .select('id', { count: 'exact', head: true })
          .eq('created_by', profile.id)
          .neq('status', 'completed'),
        supabase
          .from('team_members')
          .select('id, team_id!inner(manager_id)', { count: 'exact', head: true })
          .eq('team_id.manager_id', profile.id),
      ]);

      setStats({
        myProjects: projectsRes.count || 0,
        myTeams: teamsRes.count || 0,
        activeTasks: tasksRes.count || 0,
        teamMembers: membersRes.count || 0,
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

  const fetchTeams = async () => {
    if (!profile) return;

    try {
      const { data, error } = await supabase
        .from('teams')
        .select('*')
        .eq('manager_id', profile.id);

      if (error) throw error;
      setTeams(data || []);
    } catch (error: any) {
      console.error('Error fetching teams:', error);
    }
  };

  return (
    <DashboardLayout title="Manager Dashboard">
      <div className="space-y-8">
        {/* Stats Cards */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card className="shadow-elevated hover:shadow-glow transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">My Projects</CardTitle>
              <FolderKanban className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.myProjects}</div>
              <p className="text-xs text-muted-foreground">Active projects</p>
            </CardContent>
          </Card>

          <Card className="shadow-elevated hover:shadow-glow transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">My Teams</CardTitle>
              <UsersIcon className="h-4 w-4 text-secondary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.myTeams}</div>
              <p className="text-xs text-muted-foreground">Teams managed</p>
            </CardContent>
          </Card>

          <Card className="shadow-elevated hover:shadow-glow transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active Tasks</CardTitle>
              <TrendingUp className="h-4 w-4 text-accent" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.activeTasks}</div>
              <p className="text-xs text-muted-foreground">In progress</p>
            </CardContent>
          </Card>

          <Card className="shadow-elevated hover:shadow-glow transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Team Members</CardTitle>
              <UsersIcon className="h-4 w-4 text-info" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.teamMembers}</div>
              <p className="text-xs text-muted-foreground">Under management</p>
            </CardContent>
          </Card>
        </div>

        {/* Main Content Tabs */}
        <Tabs defaultValue="teams" className="space-y-4">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="teams">Teams</TabsTrigger>
            <TabsTrigger value="projects">Projects</TabsTrigger>
            <TabsTrigger value="tasks">Tasks</TabsTrigger>
            <TabsTrigger value="forecast">AI Forecast</TabsTrigger>
          </TabsList>

          <TabsContent value="teams" className="space-y-4">
            <Card className="shadow-elevated">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>My Teams</CardTitle>
                    <CardDescription>Manage team members and generate invite codes</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {teams.length > 0 ? (
                  <div className="grid gap-4">
                    {teams.map((team) => (
                      <div key={team.id} className="p-4 border rounded-lg space-y-3">
                        <div className="flex items-center justify-between">
                          <div>
                            <h3 className="font-semibold text-lg">{team.name}</h3>
                            <p className="text-sm text-muted-foreground">{team.description}</p>
                          </div>
                          <Dialog>
                            <DialogTrigger asChild>
                              <Button onClick={() => setSelectedTeam(team.id)} variant="outline">
                                Generate OTP
                              </Button>
                            </DialogTrigger>
                            <DialogContent>
                              <DialogHeader>
                                <DialogTitle>Generate Team Invite</DialogTitle>
                                <DialogDescription>
                                  Create an OTP code for {team.name}
                                </DialogDescription>
                              </DialogHeader>
                              {selectedTeam && (
                                <OTPGenerator teamId={selectedTeam} onOTPGenerated={fetchTeams} />
                              )}
                            </DialogContent>
                          </Dialog>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-lg bg-gradient-accent p-6 text-white">
                    <h3 className="text-lg font-semibold mb-2">Create Your First Team</h3>
                    <p className="text-sm opacity-90 mb-4">
                      Start building your team to collaborate on projects and manage tasks effectively.
                    </p>
                    <Button variant="secondary">
                      <Plus className="h-4 w-4 mr-2" />
                      Create Team
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="projects" className="space-y-4">
            <Card className="shadow-elevated">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>My Projects</CardTitle>
                    <CardDescription>Manage and track your projects</CardDescription>
                  </div>
                  <Button className="bg-gradient-primary hover:opacity-90">
                    <Plus className="h-4 w-4 mr-2" />
                    New Project
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="rounded-lg bg-gradient-secondary p-6 text-white">
                  <h3 className="text-lg font-semibold mb-2">Project Management</h3>
                  <p className="text-sm opacity-90">
                    Create new projects, assign teams, and track progress with AI-powered insights.
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="tasks" className="space-y-4">
            <Card className="shadow-elevated">
              <CardHeader>
                <CardTitle>Task Overview</CardTitle>
                <CardDescription>Monitor all tasks across your projects</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">Task management interface coming soon...</p>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="forecast" className="space-y-4">
            <Card className="shadow-elevated">
              <CardHeader>
                <CardTitle>AI-Powered Forecasting</CardTitle>
                <CardDescription>Predictive insights for resource planning</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="rounded-lg border border-primary/20 bg-primary/5 p-4">
                    <h4 className="font-semibold mb-2">Effort Prediction</h4>
                    <p className="text-sm text-muted-foreground">
                      AI analyzes historical data to predict task completion times and optimal team member allocation.
                    </p>
                  </div>
                  
                  <div className="rounded-lg border border-secondary/20 bg-secondary/5 p-4">
                    <h4 className="font-semibold mb-2">Smart Task Assignment</h4>
                    <p className="text-sm text-muted-foreground">
                      The AI allocator recommends the best team member for each task based on skills, workload, and experience.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
