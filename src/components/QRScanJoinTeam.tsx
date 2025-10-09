import { useState, useRef } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { Loader2, QrCode, Upload, Camera } from 'lucide-react';
import jsQR from 'jsqr';

export function QRScanJoinTeam() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const processQRCode = async (qrCode: string) => {
    if (!profile) return;

    setLoading(true);
    try {
      // Verify QR code is valid and not expired
      const { data: invite, error: fetchError } = await supabase
        .from('qr_team_invites')
        .select('*, teams(name)')
        .eq('qr_code', qrCode)
        .eq('is_used', false)
        .gt('expires_at', new Date().toISOString())
        .single();

      if (fetchError || !invite) {
        throw new Error('Invalid or expired QR code');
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
      processQRCode(code.data);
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
          processQRCode(code.data);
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

  const handleOpenChange = (newOpen: boolean) => {
    setOpen(newOpen);
    if (!newOpen) {
      stopScanning();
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
          <DialogTitle>Join Team via QR Code</DialogTitle>
          <DialogDescription>
            Scan a QR code or upload an image to join a team
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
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
          {loading && (
            <div className="flex items-center justify-center py-4">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
