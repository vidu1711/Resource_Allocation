import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Mic, MicOff, Video, VideoOff, PhoneOff, Phone } from 'lucide-react';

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
  const [isConnecting, setIsConnecting] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const channelRef = useRef<any>(null);

  useEffect(() => {
    initializeCall();
    return () => cleanup();
  }, []);

  const initializeCall = async () => {
    try {
      setIsConnecting(true);
      
      // Get local media stream
      const stream = await navigator.mediaDevices.getUserMedia({
        video: callType === 'video',
        audio: true,
      });
      
      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }

      // Create or join call
      if (existingCallId) {
        await joinCall(existingCallId, stream);
      } else {
        await createCall(stream);
      }
    } catch (error: any) {
      console.error('Error initializing call:', error);
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to access camera/microphone',
      });
      onCallEnd();
    }
  };

  const createCall = async (stream: MediaStream) => {
    try {
      const { data: call, error } = await supabase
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
      
      setCallId(call.id);
      await setupPeerConnection(stream, true, call.id);
    } catch (error: any) {
      console.error('Error creating call:', error);
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to create call',
      });
    }
  };

  const joinCall = async (callId: string, stream: MediaStream) => {
    try {
      await supabase
        .from('project_calls')
        .update({ status: 'active' })
        .eq('id', callId);

      await setupPeerConnection(stream, false, callId);
    } catch (error: any) {
      console.error('Error joining call:', error);
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to join call',
      });
    }
  };

  const setupPeerConnection = async (stream: MediaStream, isOfferer: boolean, callId: string) => {
    const configuration = {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun2.l.google.com:19302' },
        { urls: 'stun:stun3.l.google.com:19302' },
        { urls: 'stun:stun4.l.google.com:19302' },
      ],
      iceCandidatePoolSize: 10,
    };

    const peerConnection = new RTCPeerConnection(configuration);
    peerConnectionRef.current = peerConnection;

    // Add local tracks
    stream.getTracks().forEach(track => {
      peerConnection.addTrack(track, stream);
    });

    // Handle remote tracks
    peerConnection.ontrack = (event) => {
      if (remoteVideoRef.current && event.streams[0]) {
        remoteVideoRef.current.srcObject = event.streams[0];
        setIsConnected(true);
        setIsConnecting(false);
      }
    };

    // Handle connection state changes
    peerConnection.onconnectionstatechange = () => {
      console.log('Connection state:', peerConnection.connectionState);
      if (peerConnection.connectionState === 'connected') {
        setIsConnected(true);
        setIsConnecting(false);
        toast({ title: 'Connected', description: 'Call connected successfully' });
      } else if (peerConnection.connectionState === 'failed') {
        toast({ 
          variant: 'destructive',
          title: 'Connection failed', 
          description: 'Retrying connection...' 
        });
        peerConnection.restartIce();
      }
    };

    // Handle ICE candidates
    peerConnection.onicecandidate = async (event) => {
      if (event.candidate) {
        console.log('New ICE candidate:', event.candidate);
        await addSignalingData(callId, {
          type: 'candidate',
          candidate: event.candidate.toJSON(),
          sender: profile?.id,
        });
      }
    };

    // Handle ICE connection state
    peerConnection.oniceconnectionstatechange = () => {
      console.log('ICE connection state:', peerConnection.iceConnectionState);
    };

    // Subscribe to signaling updates
    channelRef.current = supabase
      .channel(`call-${callId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'project_calls',
          filter: `id=eq.${callId}`,
        },
        async (payload) => {
          const signalingData = payload.new.signaling_data || [];
          const lastSignal = signalingData[signalingData.length - 1];
          
          if (!lastSignal || lastSignal.sender === profile?.id) return;

          if (lastSignal.type === 'offer') {
            await peerConnection.setRemoteDescription(new RTCSessionDescription(lastSignal.offer));
            const answer = await peerConnection.createAnswer();
            await peerConnection.setLocalDescription(answer);
            await addSignalingData(callId, {
              type: 'answer',
              answer: answer,
              sender: profile?.id,
            });
          } else if (lastSignal.type === 'answer') {
            await peerConnection.setRemoteDescription(new RTCSessionDescription(lastSignal.answer));
          } else if (lastSignal.type === 'candidate') {
            await peerConnection.addIceCandidate(new RTCIceCandidate(lastSignal.candidate));
          }
        }
      )
      .subscribe();

    // Create offer if initiating
    if (isOfferer) {
      const offer = await peerConnection.createOffer();
      await peerConnection.setLocalDescription(offer);
      await addSignalingData(callId, {
        type: 'offer',
        offer: offer,
        sender: profile?.id,
      });
    }
  };

  const addSignalingData = async (callId: string, data: any) => {
    const { data: currentCall } = await supabase
      .from('project_calls')
      .select('signaling_data')
      .eq('id', callId)
      .single();

    const signalingData = Array.isArray(currentCall?.signaling_data) 
      ? currentCall.signaling_data 
      : [];
    
    const updatedSignalingData = [...signalingData, data];

    await supabase
      .from('project_calls')
      .update({ signaling_data: updatedSignalingData as any })
      .eq('id', callId);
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

  const toggleVideo = async () => {
    if (callType === 'audio') {
      toast({ 
        title: 'Audio-only call', 
        description: 'This is an audio-only call. Video is not available.' 
      });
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
        .update({ 
          status: 'ended',
          ended_at: new Date().toISOString(),
        })
        .eq('id', callId);
    }
    cleanup();
    onCallEnd();
  };

  const cleanup = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(track => track.stop());
    }
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
    }
    if (channelRef.current) {
      supabase.removeChannel(channelRef.current);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-background/95 backdrop-blur-sm flex items-center justify-center p-4">
      <Card className="w-full max-w-4xl p-6 space-y-4">
        <div className="mb-2 text-center">
          <p className="text-sm font-medium">
            {callType === 'audio' ? '🎙️ Audio Call' : '📹 Video Call'}
          </p>
        </div>
        
        {callType === 'video' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Local video */}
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

            {/* Remote video */}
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
                    {isConnecting ? (
                      <>
                        <Phone className="h-12 w-12 mx-auto animate-pulse text-primary" />
                        <p className="text-sm text-muted-foreground">Connecting...</p>
                      </>
                    ) : (
                      <>
                        <Video className="h-12 w-12 mx-auto text-muted-foreground" />
                        <p className="text-sm text-muted-foreground">Waiting for others to join</p>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex justify-center items-center p-12">
            <div className="text-center space-y-4">
              {!isConnected ? (
                <>
                  <Phone className="h-24 w-24 mx-auto animate-pulse text-primary" />
                  <p className="text-lg font-medium">
                    {isConnecting ? 'Connecting...' : 'Waiting for others to join'}
                  </p>
                </>
              ) : (
                <>
                  <Mic className="h-24 w-24 mx-auto text-primary" />
                  <p className="text-lg font-medium">Audio Call in Progress</p>
                </>
              )}
            </div>
          </div>
        )}

        {/* Controls */}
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
