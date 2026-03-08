import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { OTPGenerator } from '@/components/OTPGenerator';
import { CreateTeamDialog } from '@/components/CreateTeamDialog';
import { CreateProjectDialog } from '@/components/CreateProjectDialog';
import { TeamManagement } from '@/components/TeamManagement';
import { AITaskAllocator } from '@/components/AITaskAllocator';
import { TaskApprovalManager } from '@/components/TaskApprovalManager';
import { EthicalTaskAssignment } from '@/components/EthicalTaskAssignment';
import { BiasDetectionAlert } from '@/components/BiasDetectionAlert';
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
  const [teamsWithMembers, setTeamsWithMembers] = useState<any[]>([]);
  const [selectedTeam, setSelectedTeam] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    fetchStats();
    fetchTeams();
    fetchTeamsWithMembers();
  }, [profile]);

  const fetchTeamsWithMembers = async () => {
    if (!profile) return;
    try {
      const { data: teamsData, error: teamsError } = await supabase
        .from('teams')
        .select('id, name, description')
        .eq('manager_id', profile.id);
      if (teamsError || !teamsData?.length) {
        setTeamsWithMembers([]);
        return;
      }
      const withMembers = await Promise.all(
        teamsData.map(async (team) => {
          const { data: members } = await supabase
            .from('team_members')
            .select('role, profiles(id, full_name, email)')
            .eq('team_id', team.id);
          return { ...team, members: members || [] };
        })
      );
      setTeamsWithMembers(withMembers);
    } catch {
      setTeamsWithMembers([]);
    }
  };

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
        <Tabs defaultValue="teams-people" className="space-y-4">
          <TabsList className="grid w-full grid-cols-6">
            <TabsTrigger value="teams-people">Teams & People</TabsTrigger>
            <TabsTrigger value="teams">Teams</TabsTrigger>
            <TabsTrigger value="projects">Projects</TabsTrigger>
            <TabsTrigger value="tasks">Tasks</TabsTrigger>
            <TabsTrigger value="ethical">Ethical & Bias</TabsTrigger>
            <TabsTrigger value="forecast">AI Forecast</TabsTrigger>
          </TabsList>

          <TabsContent value="teams-people" className="space-y-4">
            <Card className="shadow-elevated">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <UsersIcon className="h-5 w-5" />
                  My Teams, Team Leads & Employees
                </CardTitle>
                <CardDescription>
                  Teams you manage and everyone in them
                </CardDescription>
              </CardHeader>
              <CardContent>
                {teamsWithMembers.length === 0 ? (
                  <p className="text-muted-foreground text-center py-8">No teams yet. Create teams and add members.</p>
                ) : (
                  <div className="space-y-6">
                    {teamsWithMembers.map((team) => {
                      const leads = team.members.filter((m: any) => m.role === 'team_lead');
                      const members = team.members.filter((m: any) => m.role === 'team_member');
                      return (
                        <div key={team.id} className="rounded-xl border bg-card p-5 space-y-4">
                          <div>
                            <h3 className="font-semibold text-lg">{team.name}</h3>
                            {team.description && (
                              <p className="text-sm text-muted-foreground">{team.description}</p>
                            )}
                          </div>
                          <div className="grid gap-4 sm:grid-cols-2">
                            <div className="rounded-lg bg-muted/50 p-4">
                              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                                Team lead(s)
                              </h4>
                              {leads.length > 0 ? (
                                <ul className="space-y-1.5">
                                  {leads.map((m: any) => (
                                    <li key={m.profiles?.id} className="text-sm">
                                      <span className="font-medium">{m.profiles?.full_name || '—'}</span>
                                      <span className="text-muted-foreground ml-1">({m.profiles?.email})</span>
                                    </li>
                                  ))}
                                </ul>
                              ) : (
                                <p className="text-sm text-muted-foreground">None assigned</p>
                              )}
                            </div>
                            <div className="rounded-lg bg-muted/50 p-4">
                              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                                Team members
                              </h4>
                              {members.length > 0 ? (
                                <ul className="space-y-1.5">
                                  {members.map((m: any) => (
                                    <li key={m.profiles?.id} className="text-sm">
                                      <span className="font-medium">{m.profiles?.full_name || '—'}</span>
                                      <span className="text-muted-foreground ml-1">({m.profiles?.email})</span>
                                    </li>
                                  ))}
                                </ul>
                              ) : (
                                <p className="text-sm text-muted-foreground">None yet</p>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="teams" className="space-y-4">
            <TeamManagement />
          </TabsContent>

          <TabsContent value="projects" className="space-y-4">
            <Card className="shadow-elevated">
               <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>My Projects</CardTitle>
                    <CardDescription>Manage and track your projects</CardDescription>
                  </div>
                  <CreateProjectDialog onProjectCreated={fetchStats} />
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
            <AITaskAllocator />
            <TaskApprovalManager />
          </TabsContent>

          <TabsContent value="ethical" className="space-y-4">
            <BiasDetectionAlert />
            <EthicalTaskAssignment />
          </TabsContent>

          <TabsContent value="forecast" className="space-y-4">
            <AITaskAllocator />
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
