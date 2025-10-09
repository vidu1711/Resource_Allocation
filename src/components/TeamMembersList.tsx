import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { UserMinus, Users } from 'lucide-react';

interface TeamMembersListProps {
  teamId: string;
}

export function TeamMembersList({ teamId }: TeamMembersListProps) {
  const [members, setMembers] = useState<any[]>([]);
  const [removingMember, setRemovingMember] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    fetchMembers();
  }, [teamId]);

  const fetchMembers = async () => {
    try {
      const { data, error } = await supabase
        .from('team_members')
        .select('*, profiles(full_name, email, role)')
        .eq('team_id', teamId);

      if (error) throw error;
      setMembers(data || []);
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to fetch team members',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRemove = async () => {
    if (!removingMember) return;

    try {
      const { error } = await supabase
        .from('team_members')
        .delete()
        .eq('id', removingMember.id);

      if (error) throw error;

      toast({
        title: 'Success',
        description: 'Member removed from team',
      });

      setRemovingMember(null);
      fetchMembers();
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to remove member',
      });
    }
  };

  if (loading) {
    return <div className="text-center text-muted-foreground">Loading members...</div>;
  }

  if (members.length === 0) {
    return (
      <Card>
        <CardContent className="pt-6">
          <div className="text-center text-muted-foreground">
            No members yet. Generate an OTP to invite members!
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Team Members ({members.length})
          </CardTitle>
          <CardDescription>Manage your team members</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {members.map((member) => (
              <div
                key={member.id}
                className="flex items-center justify-between p-3 rounded-lg border bg-card hover:bg-accent/50 transition-colors"
              >
                <div className="flex-1">
                  <div className="font-medium">{member.profiles?.full_name || 'Unknown'}</div>
                  <div className="text-sm text-muted-foreground">{member.profiles?.email}</div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="secondary">{member.profiles?.role || member.role}</Badge>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setRemovingMember(member)}
                  >
                    <UserMinus className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <AlertDialog open={!!removingMember} onOpenChange={() => setRemovingMember(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Team Member?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove {removingMember?.profiles?.full_name} from this team?
              They will lose access to team projects.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleRemove}>Remove</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
