import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { Copy, Key, Loader2 } from 'lucide-react';
import { OTPCountdown } from './OTPCountdown';

interface OTPGeneratorProps {
  teamId: string;
  onOTPGenerated?: () => void;
}

export function OTPGenerator({ teamId, onOTPGenerated }: OTPGeneratorProps) {
  const [loading, setLoading] = useState(false);
  const [generatedOTP, setGeneratedOTP] = useState<string | null>(null);
  const [otpExpiresAt, setOtpExpiresAt] = useState<string | null>(null);
  const [role, setRole] = useState<'team_lead' | 'team_member'>('team_member');
  const { toast } = useToast();
  const { profile } = useAuth();

  // Auto-close OTP when expired
  useEffect(() => {
    if (!otpExpiresAt) return;

    const checkExpiry = setInterval(() => {
      const now = new Date().getTime();
      const expiry = new Date(otpExpiresAt).getTime();
      
      if (now >= expiry) {
        setGeneratedOTP(null);
        setOtpExpiresAt(null);
        clearInterval(checkExpiry);
        toast({
          title: 'OTP Expired',
          description: 'Please generate a new OTP',
        });
      }
    }, 1000);

    return () => clearInterval(checkExpiry);
  }, [otpExpiresAt, toast]);

  const generateOTP = () => {
    // Generate 6-digit numeric OTP
    return Math.floor(100000 + Math.random() * 900000).toString();
  };

  const handleGenerateOTP = async () => {
    if (!profile) return;

    setLoading(true);
    try {
      const otp = generateOTP();
      const expiresAt = new Date();
      expiresAt.setSeconds(expiresAt.getSeconds() + 30); // OTP valid for 30 seconds

      const { error } = await supabase.from('team_invites').insert({
        team_id: teamId,
        otp: otp,
        role: role,
        created_by: profile.id,
        expires_at: expiresAt.toISOString(),
        is_used: false,
      });

      if (error) throw error;

      setGeneratedOTP(otp);
      setOtpExpiresAt(expiresAt.toISOString());
      toast({
        title: 'OTP Generated!',
        description: 'Share this code with team members to join.',
      });
      
      onOTPGenerated?.();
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

  const copyToClipboard = () => {
    if (generatedOTP) {
      navigator.clipboard.writeText(generatedOTP);
      toast({
        title: 'Copied!',
        description: 'OTP copied to clipboard',
      });
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Key className="h-5 w-5" />
          Generate Team Invite OTP
        </CardTitle>
        <CardDescription>
          Create a one-time password for team members to join
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="invite-role">Role for New Member</Label>
          <Select value={role} onValueChange={(value: any) => setRole(value)}>
            <SelectTrigger id="invite-role">
              <SelectValue placeholder="Select role" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="team_lead">Team Lead</SelectItem>
              <SelectItem value="team_member">Team Member</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <Button 
          onClick={handleGenerateOTP} 
          disabled={loading}
          className="w-full"
        >
          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Generate OTP
        </Button>

        {generatedOTP && otpExpiresAt && (
          <div className="p-4 bg-gradient-primary rounded-lg space-y-3">
            <div className="text-center">
              <p className="text-sm text-white/80 mb-2">Generated OTP:</p>
              <p className="text-3xl font-mono font-bold text-white tracking-wider">
                {generatedOTP}
              </p>
            </div>
            <Button 
              variant="secondary" 
              className="w-full"
              onClick={copyToClipboard}
            >
              <Copy className="mr-2 h-4 w-4" />
              Copy OTP
            </Button>
            <div className="flex items-center justify-center">
              <OTPCountdown expiresAt={otpExpiresAt} />
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
