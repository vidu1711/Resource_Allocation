import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { QRCodeSVG } from 'qrcode.react';
import { Loader2, QrCode, Timer } from 'lucide-react';

interface QRTeamInviteProps {
  teamId: string;
  teamName: string;
}

export function QRTeamInvite({ teamId, teamName }: QRTeamInviteProps) {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [qrData, setQrData] = useState<string | null>(null);
  const [role, setRole] = useState<string>('team_member');
  const [timeLeft, setTimeLeft] = useState(30);

  const generateQR = async () => {
    if (!profile) return;

    setLoading(true);
    try {
      // Generate unique code
      const code = `TEAM_${teamId}_${Date.now()}_${Math.random().toString(36).substring(7)}`;
      
      // Insert QR invite
      const { data, error } = await supabase
        .from('qr_team_invites')
        .insert({
          team_id: teamId,
          qr_code: code,
          created_by: profile.id,
          role: role as any,
        })
        .select()
        .single();

      if (error) throw error;

      setQrData(code);
      
      // Start countdown
      let time = 30;
      const interval = setInterval(() => {
        time--;
        setTimeLeft(time);
        if (time <= 0) {
          clearInterval(interval);
          setQrData(null);
          toast({
            title: 'QR Code Expired',
            description: 'Please generate a new QR code',
          });
        }
      }, 1000);

      toast({
        title: 'QR Code Generated',
        description: 'Valid for 30 seconds',
      });
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: error.message || 'Failed to generate QR code',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleOpenChange = (newOpen: boolean) => {
    setOpen(newOpen);
    if (!newOpen) {
      setQrData(null);
      setTimeLeft(30);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <QrCode className="mr-2 h-4 w-4" />
          QR Invite
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Generate QR Code Invite</DialogTitle>
          <DialogDescription>
            Create a QR code for {teamName} (valid for 30 seconds)
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {!qrData ? (
            <>
              <div className="space-y-2">
                <Label htmlFor="role">Role for New Member</Label>
                <Select value={role} onValueChange={setRole}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="team_member">Team Member</SelectItem>
                    <SelectItem value="team_lead">Team Lead</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={generateQR} disabled={loading} className="w-full">
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <QrCode className="mr-2 h-4 w-4" />
                    Generate QR Code
                  </>
                )}
              </Button>
            </>
          ) : (
            <div className="flex flex-col items-center space-y-4">
              <div className="bg-white p-4 rounded-lg">
                <QRCodeSVG value={qrData} size={256} />
              </div>
              <div className="flex items-center gap-2 text-sm">
                <Timer className="h-4 w-4" />
                <span>Expires in {timeLeft} seconds</span>
              </div>
              <p className="text-xs text-muted-foreground text-center">
                Scan this QR code to join {teamName}
              </p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
