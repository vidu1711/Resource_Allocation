import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Users, Loader2 } from 'lucide-react';

type Profile = {
  id: string;
  full_name: string | null;
  email: string;
  role: string;
  created_at?: string;
};

export function EmployeesList() {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [teamMap, setTeamMap] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    fetchEmployees();
  }, []);

  const fetchEmployees = async () => {
    try {
      const { data: profilesData, error: profilesError } = await supabase
        .from('profiles')
        .select('id, full_name, email, role, created_at')
        .order('full_name', { ascending: true, nullsFirst: false });

      if (profilesError) throw profilesError;

      const { data: membersData } = await supabase
        .from('team_members')
        .select('user_id, teams(name)');

      const map: Record<string, string[]> = {};
      (membersData || []).forEach((m: any) => {
        const uid = m.user_id;
        const name = m.teams?.name;
        if (uid && name) {
          if (!map[uid]) map[uid] = [];
          if (!map[uid].includes(name)) map[uid].push(name);
        }
      });
      setTeamMap(map);
      setProfiles(profilesData || []);
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: error.message || 'Failed to load employees',
      });
    } finally {
      setLoading(false);
    }
  };

  const getRoleBadge = (role: string) => {
    const variants: Record<string, string> = {
      admin: 'bg-red-500/15 text-red-600 border-red-500/30',
      manager: 'bg-blue-500/15 text-blue-600 border-blue-500/30',
      team_lead: 'bg-purple-500/15 text-purple-600 border-purple-500/30',
      team_member: 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30',
    };
    return (
      <Badge variant="outline" className={variants[role] || ''}>
        {role.replace('_', ' ')}
      </Badge>
    );
  };

  if (loading) {
    return (
      <Card className="shadow-elevated">
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="shadow-elevated">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="h-5 w-5" />
          All Employees
        </CardTitle>
        <CardDescription>
          Organization-wide directory ({profiles.length} people)
        </CardDescription>
      </CardHeader>
      <CardContent>
        {profiles.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            No employees found. Run the seed or add users.
          </div>
        ) : (
          <div className="rounded-lg border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="font-semibold">Name</TableHead>
                  <TableHead className="font-semibold">Email</TableHead>
                  <TableHead className="font-semibold">Role</TableHead>
                  <TableHead className="font-semibold">Team(s)</TableHead>
                  <TableHead className="font-semibold text-right">Joined</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {profiles.map((p) => (
                  <TableRow key={p.id} className="hover:bg-muted/30">
                    <TableCell className="font-medium">
                      {p.full_name || '—'}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{p.email}</TableCell>
                    <TableCell>{getRoleBadge(p.role)}</TableCell>
                    <TableCell>
                      {(teamMap[p.id] || []).length > 0
                        ? (teamMap[p.id] || []).join(', ')
                        : '—'}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground text-sm">
                      {p.created_at
                        ? new Date(p.created_at).toLocaleDateString()
                        : '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
