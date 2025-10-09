import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { OTPGenerator } from '@/components/OTPGenerator';
import { OTPJoinTeam } from '@/components/OTPJoinTeam';
import { AITaskAllocator } from '@/components/AITaskAllocator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Plus, CheckSquare, Users, AlertTriangle, UserPlus } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export default function TeamLeadDashboard() {
  const { profile } = useAuth();
  const [teams, setTeams] = useState<any[]>([]);
  const [selectedTeam, setSelectedTeam] = useState<string | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    fetchTeams();
  }, [profile]);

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
              <div className="text-2xl font-bold">0</div>
              <p className="text-xs text-muted-foreground">Assigned to me</p>
            </CardContent>
          </Card>

          <Card className="shadow-elevated hover:shadow-glow transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Team Members</CardTitle>
              <Users className="h-4 w-4 text-secondary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">0</div>
              <p className="text-xs text-muted-foreground">In my team</p>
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
              <CardTitle>My Teams</CardTitle>
              <CardDescription>Generate OTP codes for new members</CardDescription>
            </CardHeader>
            <CardContent>
              {teams.length > 0 ? (
                <div className="space-y-3">
                  {teams.map((team) => (
                    <div key={team.id} className="p-3 border rounded-lg">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-semibold">{team.name}</p>
                          <p className="text-xs text-muted-foreground">{team.description}</p>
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
                              <OTPGenerator teamId={selectedTeam} onOTPGenerated={fetchTeams} />
                            )}
                          </DialogContent>
                        </Dialog>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">You haven't joined any teams yet.</p>
              )}
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="tasks" className="space-y-4">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="tasks">Task Management</TabsTrigger>
            <TabsTrigger value="ai">AI Allocation</TabsTrigger>
          </TabsList>

          <TabsContent value="tasks">
            <Card className="shadow-elevated">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Team Management</CardTitle>
                    <CardDescription>Assign tasks and track team performance</CardDescription>
                  </div>
                  <Button className="bg-gradient-primary hover:opacity-90">
                    <Plus className="h-4 w-4 mr-2" />
                    Add Task
                  </Button>
                </div>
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

          <TabsContent value="ai">
            <AITaskAllocator />
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
