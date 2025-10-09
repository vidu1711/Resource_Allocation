import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { UserPlus, Loader2 } from 'lucide-react';

interface OTPJoinTeamProps {
  onJoinSuccess?: () => void;
}

export function OTPJoinTeam({ onJoinSuccess }: OTPJoinTeamProps) {
  const [loading, setLoading] = useState(false);
  const [otp, setOtp] = useState('');
  const { toast } = useToast();
  const { profile, refreshProfile } = useAuth();

  const handleJoinTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;

    setLoading(true);
    try {
      // Find valid OTP
      const { data: invite, error: inviteError } = await supabase
        .from('team_invites')
        .select('*')
        .eq('otp', otp)
        .eq('is_used', false)
        .gt('expires_at', new Date().toISOString())
        .single();

      if (inviteError || !invite) {
        throw new Error('Invalid or expired OTP');
      }

      // Check if already a member
      const { data: existingMember } = await supabase
        .from('team_members')
        .select('id')
        .eq('team_id', invite.team_id)
        .eq('user_id', profile.id)
        .single();

      if (existingMember) {
        throw new Error('You are already a member of this team');
      }

      // Add user to team
      const { error: memberError } = await supabase
        .from('team_members')
        .insert({
          team_id: invite.team_id,
          user_id: profile.id,
          role: invite.role,
        });

      if (memberError) throw memberError;

      // Mark OTP as used
      const { error: updateError } = await supabase
        .from('team_invites')
        .update({ 
          is_used: true,
          used_by: profile.id 
        })
        .eq('id', invite.id);

      if (updateError) throw updateError;

      toast({
        title: 'Success!',
        description: 'You have joined the team successfully.',
      });

      setOtp('');
      await refreshProfile();
      onJoinSuccess?.();
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: error.message,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <UserPlus className="h-5 w-5" />
          Join Team with OTP
        </CardTitle>
        <CardDescription>
          Enter the OTP code shared by your team manager
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleJoinTeam} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="otp">Enter OTP Code</Label>
            <Input
              id="otp"
              type="text"
              placeholder="123456"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="font-mono text-lg tracking-wider text-center"
              maxLength={6}
              required
            />
          </div>

          <Button 
            type="submit" 
            disabled={loading || otp.length !== 6}
            className="w-full"
          >
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Join Team
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
