import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Mic, MicOff, Video, VideoOff, PhoneOff, Phone } from 'lucide-react';
import { RealtimeChannel } from '@supabase/supabase-js';

interface VideoCallProps {
  projectId: string;
  callId?: string;
  callType: 'audio' | 'video';
  onCallEnd: () => void;
}

export function VideoCall({ projectId, callId: existingCallId, callType, onCallEnd }: VideoCallProps) {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [callId, setCallId] = useState<string | null>(existingCallId || null);
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const [isVideoEnabled, setIsVideoEnabled] = useState(callType === 'video');
  const [isConnected, setIsConnected] = useState(false);
  const [connectionState, setConnectionState] = useState<string>('connecting');
  
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const isInitiatorRef = useRef(!existingCallId);

  useEffect(() => {
    initCall();
    return () => cleanup();
  }, []);

  const initCall = async () => {
    try {
      // Get media first
      const stream = await navigator.mediaDevices.getUserMedia({
        video: callType === 'video',
        audio: true,
      });
      
      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }

      // Create or get call ID
      let activeCallId = callId;
      if (!activeCallId) {
        const { data, error } = await supabase
          .from('project_calls')
          .insert({
            project_id: projectId,
            caller_id: profile?.id,
            status: 'ringing',
            call_type: callType,
          })
          .select()
          .single();

        if (error) throw error;
        activeCallId = data.id;
        setCallId(activeCallId);
      } else {
        await supabase
          .from('project_calls')
          .update({ status: 'active' })
          .eq('id', activeCallId);
      }

      // Setup WebRTC
      setupWebRTC(stream, activeCallId);
    } catch (error: any) {
      console.error('Init error:', error);
      toast({
        variant: 'destructive',
        title: 'Error',
        description: error.message || 'Failed to initialize call',
      });
      onCallEnd();
    }
  };

  const setupWebRTC = (stream: MediaStream, callId: string) => {
    // Create peer connection
    const pc = new RTCPeerConnection({
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'turn:openrelay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' },
        { urls: 'turn:openrelay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' },
      ],
    });

    pcRef.current = pc;

    // Add tracks
    stream.getTracks().forEach(track => pc.addTrack(track, stream));

    // Handle remote stream
    pc.ontrack = (event) => {
      console.log('Remote track received');
      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = event.streams[0];
        setIsConnected(true);
        setConnectionState('connected');
      }
    };

    // Handle connection state
    pc.onconnectionstatechange = () => {
      console.log('Connection state:', pc.connectionState);
      setConnectionState(pc.connectionState);
      if (pc.connectionState === 'connected') {
        setIsConnected(true);
        toast({ title: 'Connected', description: 'Call connected successfully' });
      } else if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
        setIsConnected(false);
        toast({ variant: 'destructive', title: 'Connection lost' });
      }
    };

    // Setup signaling channel
    const channel = supabase.channel(`call:${callId}`, {
      config: { presence: { key: profile?.id } }
    });

    channelRef.current = channel;

    // Handle signaling messages
    channel
      .on('broadcast', { event: 'offer' }, async ({ payload }) => {
        if (payload.from === profile?.id) return;
        console.log('Received offer');
        
        await pc.setRemoteDescription(new RTCSessionDescription(payload.offer));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        
        channel.send({
          type: 'broadcast',
          event: 'answer',
          payload: { answer, from: profile?.id }
        });
      })
      .on('broadcast', { event: 'answer' }, async ({ payload }) => {
        if (payload.from === profile?.id) return;
        console.log('Received answer');
        
        await pc.setRemoteDescription(new RTCSessionDescription(payload.answer));
      })
      .on('broadcast', { event: 'ice-candidate' }, async ({ payload }) => {
        if (payload.from === profile?.id) return;
        console.log('Received ICE candidate');
        
        if (payload.candidate) {
          await pc.addIceCandidate(new RTCIceCandidate(payload.candidate));
        }
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          console.log('Channel subscribed, initiator:', isInitiatorRef.current);
          
          // If initiator, create offer
          if (isInitiatorRef.current) {
            const offer = await pc.createOffer({
              offerToReceiveAudio: true,
              offerToReceiveVideo: callType === 'video',
            });
            await pc.setLocalDescription(offer);
            
            channel.send({
              type: 'broadcast',
              event: 'offer',
              payload: { offer, from: profile?.id }
            });
          }
        }
      });

    // Send ICE candidates
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        console.log('Sending ICE candidate');
        channel.send({
          type: 'broadcast',
          event: 'ice-candidate',
          payload: { candidate: event.candidate, from: profile?.id }
        });
      }
    };
  };

  const toggleAudio = () => {
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsAudioEnabled(audioTrack.enabled);
      }
    }
  };

  const toggleVideo = () => {
    if (callType === 'audio') {
      toast({ title: 'Audio-only call', description: 'Video not available' });
      return;
    }
    
    if (localStreamRef.current) {
      const videoTrack = localStreamRef.current.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setIsVideoEnabled(videoTrack.enabled);
      }
    }
  };

  const endCall = async () => {
    if (callId) {
      await supabase
        .from('project_calls')
        .update({ status: 'ended', ended_at: new Date().toISOString() })
        .eq('id', callId);
    }
    cleanup();
    onCallEnd();
  };

  const cleanup = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(track => track.stop());
    }
    if (pcRef.current) {
      pcRef.current.close();
    }
    if (channelRef.current) {
      supabase.removeChannel(channelRef.current);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-background/95 backdrop-blur-sm flex items-center justify-center p-4">
      <Card className="w-full max-w-4xl p-6 space-y-4">
        <div className="text-center">
          <p className="text-sm font-medium">
            {callType === 'audio' ? '🎙️ Audio Call' : '📹 Video Call'}
          </p>
          <p className="text-xs text-muted-foreground">{connectionState}</p>
        </div>
        
        {callType === 'video' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="relative aspect-video bg-muted rounded-lg overflow-hidden">
              <video
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
                className="w-full h-full object-cover mirror"
              />
              <div className="absolute bottom-2 left-2 bg-background/80 px-2 py-1 rounded text-xs">
                You
              </div>
              {!isVideoEnabled && (
                <div className="absolute inset-0 flex items-center justify-center bg-muted">
                  <VideoOff className="h-12 w-12 text-muted-foreground" />
                </div>
              )}
            </div>

            <div className="relative aspect-video bg-muted rounded-lg overflow-hidden">
              <video
                ref={remoteVideoRef}
                autoPlay
                playsInline
                className="w-full h-full object-cover"
              />
              {!isConnected && (
                <div className="absolute inset-0 flex items-center justify-center bg-muted">
                  <div className="text-center space-y-2">
                    <Phone className="h-12 w-12 mx-auto animate-pulse text-primary" />
                    <p className="text-sm text-muted-foreground">
                      {connectionState === 'connecting' ? 'Connecting...' : 'Waiting for others...'}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex justify-center items-center p-12">
            <div className="text-center space-y-4">
              {isConnected ? (
                <>
                  <Mic className="h-24 w-24 mx-auto text-primary" />
                  <p className="text-lg font-medium">Audio Call in Progress</p>
                </>
              ) : (
                <>
                  <Phone className="h-24 w-24 mx-auto animate-pulse text-primary" />
                  <p className="text-lg font-medium">{connectionState === 'connecting' ? 'Connecting...' : 'Waiting...'}</p>
                </>
              )}
            </div>
          </div>
        )}

        <div className="flex items-center justify-center gap-4">
          <Button
            variant={isAudioEnabled ? 'default' : 'destructive'}
            size="lg"
            onClick={toggleAudio}
            className="rounded-full h-14 w-14"
          >
            {isAudioEnabled ? <Mic className="h-6 w-6" /> : <MicOff className="h-6 w-6" />}
          </Button>
          
          {callType === 'video' && (
            <Button
              variant={isVideoEnabled ? 'default' : 'destructive'}
              size="lg"
              onClick={toggleVideo}
              className="rounded-full h-14 w-14"
            >
              {isVideoEnabled ? <Video className="h-6 w-6" /> : <VideoOff className="h-6 w-6" />}
            </Button>
          )}
          
          <Button
            variant="destructive"
            size="lg"
            onClick={endCall}
            className="rounded-full h-14 w-14"
          >
            <PhoneOff className="h-6 w-6" />
          </Button>
        </div>
      </Card>
    </div>
  );
}
