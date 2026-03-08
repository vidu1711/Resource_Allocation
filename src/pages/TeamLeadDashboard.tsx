import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { OTPGenerator } from '@/components/OTPGenerator';
import { OTPJoinTeam } from '@/components/OTPJoinTeam';
import { AITaskAllocator } from '@/components/AITaskAllocator';
import { TaskApprovalManager } from '@/components/TaskApprovalManager';
import { EthicalTaskAssignment } from '@/components/EthicalTaskAssignment';
import { BiasDetectionAlert } from '@/components/BiasDetectionAlert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Plus, CheckSquare, Users, AlertTriangle, UserPlus } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export default function TeamLeadDashboard() {
  const { profile } = useAuth();
  const [teams, setTeams] = useState<any[]>([]);
  const [teamsWithMembers, setTeamsWithMembers] = useState<any[]>([]);
  const [taskCount, setTaskCount] = useState(0);
  const [selectedTeam, setSelectedTeam] = useState<string | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    fetchTeams();
    fetchTaskCount();
  }, [profile]);

  useEffect(() => {
    if (teams.length > 0) fetchTeamsWithMembers();
    else setTeamsWithMembers([]);
  }, [teams]);

  const fetchTaskCount = async () => {
    if (!profile) return;
    const { count } = await supabase
      .from('task_assignments')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', profile.id);
    setTaskCount(count ?? 0);
  };

  const fetchTeams = async () => {
    if (!profile) return;
    try {
      const { data: teamMemberships } = await supabase
        .from('team_members')
        .select('teams(*)')
        .eq('user_id', profile.id);
      const teamsData = teamMemberships?.map(tm => tm.teams).filter(Boolean) || [];
      setTeams(teamsData as any[]);
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to fetch teams',
      });
    }
  };

  const fetchTeamsWithMembers = async () => {
    const withMembers = await Promise.all(
      teams.map(async (team: any) => {
        const { data: members } = await supabase
          .from('team_members')
          .select('role, profiles(id, full_name, email)')
          .eq('team_id', team.id);
        return { ...team, members: members || [] };
      })
    );
    setTeamsWithMembers(withMembers);
  };

  return (
    <DashboardLayout title="Team Lead Dashboard">
      <div className="space-y-8">
        <div className="grid gap-4 md:grid-cols-3">
          <Card className="shadow-elevated hover:shadow-glow transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">My Tasks</CardTitle>
              <CheckSquare className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{taskCount}</div>
              <p className="text-xs text-muted-foreground">Assigned to me</p>
            </CardContent>
          </Card>

          <Card className="shadow-elevated hover:shadow-glow transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Team Members</CardTitle>
              <Users className="h-4 w-4 text-secondary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {teamsWithMembers.reduce((acc, t) => acc + (t.members?.length ?? 0), 0)}
              </div>
              <p className="text-xs text-muted-foreground">Across my teams</p>
            </CardContent>
          </Card>

          <Card className="shadow-elevated hover:shadow-glow transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Blockers</CardTitle>
              <AlertTriangle className="h-4 w-4 text-warning" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">0</div>
              <p className="text-xs text-muted-foreground">Needs attention</p>
            </CardContent>
          </Card>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <Card className="shadow-elevated">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserPlus className="h-5 w-5" />
                Join a Team
              </CardTitle>
              <CardDescription>Use an OTP code to join an existing team</CardDescription>
            </CardHeader>
            <CardContent>
              <OTPJoinTeam onJoinSuccess={fetchTeams} />
            </CardContent>
          </Card>

          <Card className="shadow-elevated">
            <CardHeader>
              <CardTitle>My Teams & Team Members</CardTitle>
              <CardDescription>Your teams and everyone in them</CardDescription>
            </CardHeader>
            <CardContent>
              {teamsWithMembers.length > 0 ? (
                <div className="space-y-4">
                  {teamsWithMembers.map((team: any) => (
                    <div key={team.id} className="rounded-xl border bg-muted/30 p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold">{team.name}</p>
                          {team.description && (
                            <p className="text-xs text-muted-foreground">{team.description}</p>
                          )}
                        </div>
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button onClick={() => setSelectedTeam(team.id)} size="sm" variant="outline">
                              Generate OTP
                            </Button>
                          </DialogTrigger>
                          <DialogContent>
                            <DialogHeader>
                              <DialogTitle>Generate Team Invite</DialogTitle>
                              <DialogDescription>Create an OTP for {team.name}</DialogDescription>
                            </DialogHeader>
                            {selectedTeam && (
                              <OTPGenerator teamId={selectedTeam} onOTPGenerated={() => { fetchTeams(); fetchTaskCount(); }} />
                            )}
                          </DialogContent>
                        </Dialog>
                      </div>
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                          Team members ({team.members?.length ?? 0})
                        </p>
                        {(team.members?.length ?? 0) > 0 ? (
                          <ul className="space-y-1 text-sm">
                            {(team.members || []).map((m: any) => (
                              <li key={m.profiles?.id} className="flex items-center gap-2">
                                <span className="font-medium">{m.profiles?.full_name || '—'}</span>
                                <span className="text-muted-foreground">({m.profiles?.email})</span>
                                <span className="text-xs text-muted-foreground border rounded px-1.5 py-0.5">
                                  {m.role?.replace('_', ' ')}
                                </span>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-sm text-muted-foreground">No other members yet.</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">You haven't joined any teams yet. Use OTP to join.</p>
              )}
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="tasks" className="space-y-4">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="tasks">Task Management</TabsTrigger>
            <TabsTrigger value="ethical">Ethical & Bias</TabsTrigger>
            <TabsTrigger value="ai">AI Allocation</TabsTrigger>
          </TabsList>

          <TabsContent value="tasks" className="space-y-4">
            <AITaskAllocator />
            <TaskApprovalManager />
          </TabsContent>

          <TabsContent value="ethical" className="space-y-4">
            <BiasDetectionAlert />
            <EthicalTaskAssignment />
          </TabsContent>

          <TabsContent value="ai">
            <Card className="shadow-elevated">
              <CardHeader>
                <CardTitle>AI Insights</CardTitle>
                <CardDescription>AI-powered analytics and predictions</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="rounded-xl bg-gradient-secondary p-6 text-white shadow-glow">
                  <h3 className="text-lg font-semibold mb-2">Team Lead Dashboard</h3>
                  <p className="text-sm opacity-90">
                    Use AI-powered task allocation to assign work based on team member skills and availability.
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
