import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { TeamManagement } from '@/components/TeamManagement';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { QRTeamInvite } from '@/components/QRTeamInvite';
import { QRScanJoinTeam } from '@/components/QRScanJoinTeam';
import { Users, Search, TrendingUp } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export default function Teams() {
  const { profile } = useAuth();
  const [teams, setTeams] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    fetchTeams();
  }, [profile]);

  const fetchTeams = async () => {
    try {
      let query = supabase
        .from('teams')
        .select(`
          *,
          profiles!teams_manager_id_fkey(full_name, email),
          team_members(count)
        `);

      if (profile?.role === 'admin') {
        // Admin sees all teams
      } else if (profile?.role === 'manager') {
        // Manager sees only their teams
        query = query.eq('manager_id', profile.id);
      } else if (profile?.id) {
        // Team members/leads see only teams they're part of
        const { data: memberTeams } = await supabase
          .from('team_members')
          .select('team_id')
          .eq('user_id', profile.id);
        
        const teamIds = memberTeams?.map(m => m.team_id) || [];
        if (teamIds.length > 0) {
          query = query.in('id', teamIds);
        }
      }

      const { data, error } = await query;

      if (error) throw error;
      setTeams(data || []);
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to fetch teams',
      });
    } finally {
      setLoading(false);
    }
  };

  const filteredTeams = teams.filter(team =>
    team.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    team.description?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const stats = {
    totalTeams: teams.length,
    avgMembers: teams.length > 0 
      ? Math.round(teams.reduce((acc, t) => acc + (t.team_members?.[0]?.count || 0), 0) / teams.length)
      : 0,
    activeTeams: teams.filter(t => t.team_members?.[0]?.count > 0).length,
  };

  return (
    <DashboardLayout title="Teams">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">Teams</h2>
            <p className="text-muted-foreground">Manage and view team information</p>
          </div>
          <QRScanJoinTeam />
        </div>

        {/* Stats Cards */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card className="shadow-elevated hover:shadow-glow transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Teams</CardTitle>
              <Users className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalTeams}</div>
              <p className="text-xs text-muted-foreground">Across organization</p>
            </CardContent>
          </Card>

          <Card className="shadow-elevated hover:shadow-glow transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active Teams</CardTitle>
              <TrendingUp className="h-4 w-4 text-secondary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.activeTeams}</div>
              <p className="text-xs text-muted-foreground">With members</p>
            </CardContent>
          </Card>

          <Card className="shadow-elevated hover:shadow-glow transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Avg Team Size</CardTitle>
              <Users className="h-4 w-4 text-accent" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.avgMembers}</div>
              <p className="text-xs text-muted-foreground">Members per team</p>
            </CardContent>
          </Card>
        </div>

        {/* Team Management for Managers/Admins */}
        {(profile?.role === 'manager' || profile?.role === 'admin') && (
          <TeamManagement />
        )}

        {/* Teams List */}
        <Card className="shadow-elevated">
          <CardHeader>
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <CardTitle>All Teams</CardTitle>
                <CardDescription>View and manage team information</CardDescription>
              </div>
              <div className="relative w-full md:w-64">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search teams..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8"
                />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-center py-8 text-muted-foreground">Loading teams...</div>
            ) : filteredTeams.length > 0 ? (
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Team Name</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead>Manager</TableHead>
                      <TableHead>Members</TableHead>
                      <TableHead>Created</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredTeams.map((team) => (
                      <TableRow key={team.id}>
                        <TableCell className="font-medium">{team.name}</TableCell>
                        <TableCell className="max-w-xs truncate">
                          {team.description || 'No description'}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="text-sm">{team.profiles?.full_name || 'Unknown'}</span>
                            <span className="text-xs text-muted-foreground">{team.profiles?.email}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary">
                            {team.team_members?.[0]?.count || 0} members
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {new Date(team.created_at).toLocaleDateString()}
                        </TableCell>
                        <TableCell className="text-right">
                          {(profile?.role === 'admin' || profile?.role === 'manager' || profile?.role === 'team_lead') && (
                            <QRTeamInvite teamId={team.id} teamName={team.name} />
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                {searchQuery ? 'No teams found matching your search.' : 'No teams available.'}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
