import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { Phone, PhoneOff } from 'lucide-react';

interface IncomingCall {
  id: string;
  project_id: string;
  caller_id: string;
  caller_name?: string;
  project_name?: string;
  call_type: 'audio' | 'video';
}

interface IncomingCallNotificationProps {
  onAccept: (callId: string, callType: 'audio' | 'video') => void;
  onReject: (callId: string) => void;
}

export function IncomingCallNotification({ onAccept, onReject }: IncomingCallNotificationProps) {
  const { profile } = useAuth();
  const [incomingCall, setIncomingCall] = useState<IncomingCall | null>(null);

  useEffect(() => {
    if (!profile) return;

    const channel = supabase
      .channel('incoming-calls')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'project_calls',
          filter: `status=eq.ringing`,
        },
        async (payload) => {
          // Check if this call is for a project the user is part of
          const { data: project } = await supabase
            .from('projects')
            .select('name, team_id, manager_id')
            .eq('id', payload.new.project_id)
            .single();

          if (!project) return;

          // Check if user is part of this project
          const isManager = project.manager_id === profile.id;
          const isAdmin = profile.role === 'admin';
          
          const { data: teamMember } = await supabase
            .from('team_members')
            .select('id')
            .eq('team_id', project.team_id)
            .eq('user_id', profile.id)
            .maybeSingle();

          const isInProject = isManager || isAdmin || teamMember;
          const isNotCaller = payload.new.caller_id !== profile.id;

          if (isInProject && isNotCaller) {
            // Get caller info
            const { data: caller } = await supabase
              .from('profiles')
              .select('full_name')
              .eq('id', payload.new.caller_id)
              .single();

            setIncomingCall({
              id: payload.new.id,
              project_id: payload.new.project_id,
              caller_id: payload.new.caller_id,
              caller_name: caller?.full_name || 'Unknown',
              project_name: project.name,
              call_type: payload.new.call_type || 'video',
            });
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'project_calls',
        },
        (payload) => {
          // Clear notification if call status changes
          if (payload.new.id === incomingCall?.id && payload.new.status !== 'ringing') {
            setIncomingCall(null);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [profile, incomingCall]);

  const handleAccept = () => {
    if (incomingCall) {
      onAccept(incomingCall.id, incomingCall.call_type);
      setIncomingCall(null);
      toast.dismiss(`call-${incomingCall.id}`);
    }
  };

  const handleReject = async () => {
    if (incomingCall) {
      await supabase
        .from('project_calls')
        .update({ status: 'rejected' })
        .eq('id', incomingCall.id);
      
      onReject(incomingCall.id);
      setIncomingCall(null);
      toast.dismiss(`call-${incomingCall.id}`);
    }
  };

  useEffect(() => {
    if (incomingCall) {
      toast(
        <div className="flex flex-col gap-3 w-full">
          <div>
            <p className="font-semibold text-base">
              {incomingCall.call_type === 'audio' ? '🎙️' : '📹'} {incomingCall.caller_name}
            </p>
            <p className="text-sm text-muted-foreground">
              {incomingCall.call_type === 'audio' ? 'Audio' : 'Video'} call from {incomingCall.project_name}
            </p>
          </div>
          
          <div className="flex gap-2">
            <button
              onClick={handleAccept}
              className="flex-1 inline-flex items-center justify-center rounded-md bg-green-600 hover:bg-green-700 text-white px-3 py-2 text-sm font-medium"
            >
              <Phone className="h-4 w-4 mr-2" />
              Accept
            </button>
            <button
              onClick={handleReject}
              className="flex-1 inline-flex items-center justify-center rounded-md bg-destructive hover:bg-destructive/90 text-destructive-foreground px-3 py-2 text-sm font-medium"
            >
              <PhoneOff className="h-4 w-4 mr-2" />
              Reject
            </button>
          </div>
        </div>,
        {
          id: `call-${incomingCall.id}`,
          duration: 30000,
          position: 'top-right',
        }
      );
    }
  }, [incomingCall]);

  return null;
}
