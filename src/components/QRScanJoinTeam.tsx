import { useState, useRef } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { Loader2, QrCode, Upload, Camera, Hash } from 'lucide-react';
import jsQR from 'jsqr';

export function QRScanJoinTeam() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [otpInput, setOtpInput] = useState('');
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const processInvite = async (code: string, isOTP: boolean = false) => {
    if (!profile) return;

    setLoading(true);
    try {
      // Verify code is valid and not expired
      let query = supabase
        .from('qr_team_invites')
        .select('*, teams(name)')
        .eq('is_used', false)
        .gt('expires_at', new Date().toISOString());
      
      if (isOTP) {
        query = query.eq('otp', code);
      } else {
        query = query.eq('qr_code', code);
      }
      
      const { data: invite, error: fetchError } = await query.single();

      if (fetchError || !invite) {
        throw new Error('Invalid or expired invitation code');
      }

      // Check if already a member
      const { data: existing } = await supabase
        .from('team_members')
        .select('id')
        .eq('team_id', invite.team_id)
        .eq('user_id', profile.id)
        .single();

      if (existing) {
        throw new Error('You are already a member of this team');
      }

      // Join team
      const { error: joinError } = await supabase
        .from('team_members')
        .insert({
          team_id: invite.team_id,
          user_id: profile.id,
          role: invite.role,
        });

      if (joinError) throw joinError;

      // Mark invite as used
      await supabase
        .from('qr_team_invites')
        .update({
          is_used: true,
          used_by: profile.id,
        })
        .eq('id', invite.id);

      toast({
        title: 'Success',
        description: `Joined team: ${invite.teams.name}`,
      });

      setOpen(false);
      stopScanning();
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: error.message || 'Failed to join team',
      });
    } finally {
      setLoading(false);
    }
  };

  const startScanning = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'environment' } 
      });
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;
        setScanning(true);
        scanQRCode();
      }
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Camera Error',
        description: 'Could not access camera. Please upload an image instead.',
      });
    }
  };

  const stopScanning = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setScanning(false);
  };

  const scanQRCode = () => {
    if (!videoRef.current || !canvasRef.current || !scanning) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');

    if (!context || video.readyState !== video.HAVE_ENOUGH_DATA) {
      requestAnimationFrame(scanQRCode);
      return;
    }

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
    const code = jsQR(imageData.data, imageData.width, imageData.height);

    if (code) {
      processInvite(code.data, false);
    } else {
      requestAnimationFrame(scanQRCode);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const context = canvas.getContext('2d');
      
      if (context) {
        context.drawImage(img, 0, 0);
        const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height);
        
        if (code) {
          processInvite(code.data, false);
        } else {
          toast({
            variant: 'destructive',
            title: 'Error',
            description: 'No QR code found in image',
          });
        }
      }
    };

    img.src = URL.createObjectURL(file);
  };

  const handleOTPSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (otpInput.length !== 6) {
      toast({
        variant: 'destructive',
        title: 'Invalid OTP',
        description: 'Please enter a 6-digit OTP',
      });
      return;
    }

    await processInvite(otpInput, true);
  };

  const handleOpenChange = (newOpen: boolean) => {
    setOpen(newOpen);
    if (!newOpen) {
      stopScanning();
      setOtpInput('');
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button>
          <QrCode className="mr-2 h-4 w-4" />
          Scan QR to Join Team
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Join Team</DialogTitle>
          <DialogDescription>
            Scan QR code, upload image, or enter OTP to join a team
          </DialogDescription>
        </DialogHeader>
        
        <Tabs defaultValue="qr" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="qr">
              <QrCode className="mr-2 h-4 w-4" />
              QR Code
            </TabsTrigger>
            <TabsTrigger value="otp">
              <Hash className="mr-2 h-4 w-4" />
              Enter OTP
            </TabsTrigger>
          </TabsList>
          
          <TabsContent value="qr" className="space-y-4">
            {!scanning ? (
              <div className="flex flex-col gap-2">
                <Button onClick={startScanning} disabled={loading} className="w-full">
                  <Camera className="mr-2 h-4 w-4" />
                  Scan with Camera
                </Button>
                <Button
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={loading}
                  className="w-full"
                >
                  <Upload className="mr-2 h-4 w-4" />
                  Upload QR Image
                </Button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </div>
            ) : (
              <div className="space-y-2">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  className="w-full rounded-lg"
                />
                <canvas ref={canvasRef} className="hidden" />
                <Button variant="outline" onClick={stopScanning} className="w-full">
                  Stop Scanning
                </Button>
              </div>
            )}
          </TabsContent>
          
          <TabsContent value="otp" className="space-y-4">
            <form onSubmit={handleOTPSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="otp">6-Digit OTP</Label>
                <Input
                  id="otp"
                  type="text"
                  maxLength={6}
                  pattern="[0-9]{6}"
                  placeholder="000000"
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                  className="text-center text-2xl tracking-widest"
                  disabled={loading}
                  required
                />
                <p className="text-xs text-muted-foreground text-center">
                  Enter the 6-digit code provided by your team lead
                </p>
              </div>
              <Button type="submit" disabled={loading || otpInput.length !== 6} className="w-full">
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Joining...
                  </>
                ) : (
                  'Join Team'
                )}
              </Button>
            </form>
          </TabsContent>
        </Tabs>
        
        {loading && (
          <div className="flex items-center justify-center py-4">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
