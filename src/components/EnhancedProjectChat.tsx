import { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { Send, MessageCircle, Edit, Trash2, Reply, MoreVertical, Check, CheckCheck, Forward, Video, Phone, Calendar } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { MessageReactions } from './MessageReactions';
import { MessageAttachment, AttachmentDisplay } from './MessageAttachment';
import { ChatTaskAllocator } from './ChatTaskAllocator';
import { VideoCall } from './VideoCall';
import { IncomingCallNotification } from './IncomingCallNotification';

interface Reaction {
  emoji: string;
  user_id: string;
  user_name: string;
}

interface Attachment {
  type: 'image' | 'file';
  url: string;
  name: string;
  size?: number;
}

interface Message {
  id: string;
  project_id: string;
  user_id: string;
  message: string;
  created_at: string;
  edited_at: string | null;
  deleted_for_me: string[];
  deleted_for_everyone: boolean;
  reply_to_id: string | null;
  reactions?: Reaction[];
  attachments?: Attachment[];
  is_forwarded?: boolean;
  read_by?: string[];
  profiles: {
    full_name: string;
    role: string;
  };
  reply_to?: {
    message: string;
    profiles: { full_name: string };
  } | null;
}

interface ProjectChatProps {
  projectId: string;
}

export function EnhancedProjectChat({ projectId }: ProjectChatProps) {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [editingMessage, setEditingMessage] = useState<Message | null>(null);
  const [editedContent, setEditedContent] = useState('');
  const [replyingTo, setReplyingTo] = useState<Message | null>(null);
  const [selectedAttachment, setSelectedAttachment] = useState<Attachment | null>(null);
  const [isTyping, setIsTyping] = useState(false);
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const [activeCall, setActiveCall] = useState<string | null>(null);
  const [isInCall, setIsInCall] = useState(false);
  const [callType, setCallType] = useState<'audio' | 'video'>('video');
  const [showScheduleDialog, setShowScheduleDialog] = useState(false);
  const [scheduledDate, setScheduledDate] = useState('');
  const [scheduledTime, setScheduledTime] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout>();

  useEffect(() => {
    fetchMessages();
    
    const channel = supabase
      .channel(`project-chat-${projectId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'project_messages',
          filter: `project_id=eq.${projectId}`,
        },
        () => fetchMessages()
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'typing_indicators',
          filter: `project_id=eq.${projectId}`,
        },
        async () => {
          const { data } = await supabase
            .from('typing_indicators')
            .select('user_id, profiles:user_id(full_name)')
            .eq('project_id', projectId)
            .eq('is_typing', true)
            .neq('user_id', profile?.id);
          
          setTypingUsers(data?.map((d: any) => d.profiles?.full_name).filter(Boolean) || []);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
      updateTypingStatus(false);
    };
  }, [projectId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  };

  const updateTypingStatus = async (typing: boolean) => {
    if (!profile) return;
    
    try {
      if (typing) {
        await supabase
          .from('typing_indicators')
          .upsert({
            project_id: projectId,
            user_id: profile.id,
            is_typing: true,
            updated_at: new Date().toISOString(),
          });
      } else {
        await supabase
          .from('typing_indicators')
          .delete()
          .eq('project_id', projectId)
          .eq('user_id', profile.id);
      }
    } catch (error) {
      console.error('Error updating typing status:', error);
    }
  };

  const handleTyping = () => {
    if (!isTyping) {
      setIsTyping(true);
      updateTypingStatus(true);
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      setIsTyping(false);
      updateTypingStatus(false);
    }, 2000);
  };

  const fetchMessages = async () => {
    try {
      const { data, error } = await supabase
        .from('project_messages')
        .select(`
          *,
          profiles:user_id (full_name, role)
        `)
        .eq('project_id', projectId)
        .eq('deleted_for_everyone', false)
        .order('created_at', { ascending: true });

      if (error) throw error;
      
      const filtered = (data || []).filter(
        (msg: any) => !msg.deleted_for_me?.includes(profile?.id)
      );

      const messagesWithReplies = await Promise.all(
        filtered.map(async (msg: any) => {
          if (msg.reply_to_id) {
            const { data: replyData } = await supabase
              .from('project_messages')
              .select('message, profiles:user_id(full_name)')
              .eq('id', msg.reply_to_id)
              .single();
            
            return { ...msg, reply_to: replyData };
          }
          return msg;
        })
      );

      setMessages(messagesWithReplies as Message[]);

      // Mark messages as read
      if (profile) {
        const unreadMessages = messagesWithReplies.filter(
          (msg: any) => msg.user_id !== profile.id && !msg.read_by?.includes(profile.id)
        );
        
        for (const msg of unreadMessages) {
          await supabase
            .from('project_messages')
            .update({ read_by: [...(msg.read_by || []), profile.id] })
            .eq('id', msg.id);
        }
      }
    } catch (error: any) {
      console.error('Error fetching messages:', error);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || (!newMessage.trim() && !selectedAttachment)) return;

    setLoading(true);
    try {
      const { error } = await supabase.from('project_messages').insert({
        project_id: projectId,
        user_id: profile.id,
        message: newMessage.trim() || (selectedAttachment ? 'Attachment' : ''),
        reply_to_id: replyingTo?.id || null,
        attachments: selectedAttachment ? [selectedAttachment] : [],
        reactions: [],
        read_by: [profile.id],
      } as any);

      if (error) throw error;

      setNewMessage('');
      setReplyingTo(null);
      setSelectedAttachment(null);
      updateTypingStatus(false);
      setIsTyping(false);
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to send message',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = async () => {
    if (!editingMessage || !editedContent.trim()) return;

    try {
      const { error } = await supabase
        .from('project_messages')
        .update({
          message: editedContent.trim(),
          edited_at: new Date().toISOString(),
        })
        .eq('id', editingMessage.id);

      if (error) throw error;

      toast({ title: 'Message updated' });
      setEditingMessage(null);
      setEditedContent('');
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to edit message',
      });
    }
  };

  const handleDeleteForMe = async (messageId: string) => {
    if (!profile) return;

    try {
      const message = messages.find(m => m.id === messageId);
      const updatedDeletedForMe = [...(message?.deleted_for_me || []), profile.id];

      const { error } = await supabase
        .from('project_messages')
        .update({ deleted_for_me: updatedDeletedForMe })
        .eq('id', messageId);

      if (error) throw error;
      
      fetchMessages();
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to delete message',
      });
    }
  };

  const handleDeleteForEveryone = async (messageId: string) => {
    try {
      const { error } = await supabase
        .from('project_messages')
        .update({ deleted_for_everyone: true })
        .eq('id', messageId);

      if (error) throw error;
      
      toast({ title: 'Message deleted for everyone' });
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to delete message',
      });
    }
  };

  const handleReaction = async (messageId: string, emoji: string) => {
    if (!profile) return;

    try {
      const message = messages.find(m => m.id === messageId);
      const reactions = message?.reactions || [];
      
      const existingReactionIndex = reactions.findIndex(
        r => r.user_id === profile.id && r.emoji === emoji
      );

      let updatedReactions;
      if (existingReactionIndex >= 0) {
        // Remove reaction
        updatedReactions = reactions.filter((_, i) => i !== existingReactionIndex);
      } else {
        // Add reaction
        updatedReactions = [
          ...reactions,
          {
            emoji,
            user_id: profile.id,
            user_name: profile.full_name || 'Unknown',
          },
        ];
      }

      const { error } = await supabase
        .from('project_messages')
        .update({ reactions: updatedReactions })
        .eq('id', messageId);

      if (error) throw error;
      
      fetchMessages();
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to add reaction',
      });
    }
  };

  const handleForward = async (messageId: string) => {
    if (!profile) return;

    try {
      const message = messages.find(m => m.id === messageId);
      if (!message) return;

      const { error } = await supabase.from('project_messages').insert({
        project_id: projectId,
        user_id: profile.id,
        message: message.message,
        is_forwarded: true,
        forwarded_from_id: messageId,
        attachments: message.attachments || [],
        reactions: [],
        read_by: [profile.id],
      } as any);

      if (error) throw error;

      toast({ title: 'Message forwarded' });
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to forward message',
      });
    }
  };

  const canDeleteForEveryone = (msg: Message) => {
    return profile?.role === 'admin' || profile?.role === 'manager' || msg.user_id === profile?.id;
  };

  const isMessageRead = (msg: Message) => {
    return msg.read_by && msg.read_by.length > 1; // More than just sender
  };

  const canAllocateTasks = profile?.role === 'admin' || profile?.role === 'manager' || profile?.role === 'team_lead';

  const startCall = (type: 'audio' | 'video') => {
    setCallType(type);
    setIsInCall(true);
  };

  const handleAcceptCall = (callId: string, type: 'audio' | 'video') => {
    setActiveCall(callId);
    setCallType(type);
    setIsInCall(true);
  };

  const handleScheduleCall = async () => {
    if (!scheduledDate || !scheduledTime || !profile) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Please select date and time',
      });
      return;
    }

    try {
      const scheduledFor = new Date(`${scheduledDate}T${scheduledTime}`);
      
      const { error } = await supabase.from('project_calls').insert({
        project_id: projectId,
        caller_id: profile.id,
        status: 'scheduled',
        call_type: callType,
        scheduled_for: scheduledFor.toISOString(),
      });

      if (error) throw error;

      toast({
        title: 'Call scheduled',
        description: `${callType === 'audio' ? 'Audio' : 'Video'} call scheduled for ${scheduledFor.toLocaleString()}`,
      });

      setShowScheduleDialog(false);
      setScheduledDate('');
      setScheduledTime('');
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to schedule call',
      });
    }
  };

  const handleRejectCall = (callId: string) => {
    toast({
      title: 'Call rejected',
      description: 'You rejected the incoming call',
    });
  };

  const handleCallEnd = () => {
    setIsInCall(false);
    setActiveCall(null);
  };

  return (
    <>
      <IncomingCallNotification onAccept={handleAcceptCall} onReject={handleRejectCall} />
      
      {isInCall && (
        <VideoCall 
          projectId={projectId} 
          callId={activeCall || undefined} 
          callType={callType}
          onCallEnd={handleCallEnd} 
        />
      )}
      
      <div className="h-full flex flex-col">
        <div className="flex-shrink-0 p-3 border-b bg-gradient-primary/5 flex flex-wrap items-center gap-2">
          <Button
            onClick={() => startCall('video')}
            variant="default"
            size="sm"
            className="gap-2"
          >
            <Video className="h-4 w-4" />
            Video Call
          </Button>
          
          <Button
            onClick={() => startCall('audio')}
            variant="secondary"
            size="sm"
            className="gap-2"
          >
            <Phone className="h-4 w-4" />
            Audio Call
          </Button>
          
          <Button
            onClick={() => setShowScheduleDialog(true)}
            variant="outline"
            size="sm"
            className="gap-2"
          >
            <Calendar className="h-4 w-4" />
            Schedule
          </Button>
          
          {canAllocateTasks && (
            <ChatTaskAllocator projectId={projectId} onTaskAssigned={fetchMessages} />
          )}
        </div>
      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4" ref={scrollRef}>
        <div className="space-y-4">
          {messages.length === 0 ? (
            <div className="text-center text-muted-foreground py-8">
              No messages yet. Start the conversation!
            </div>
          ) : (
            messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.user_id === profile?.id ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[70%] rounded-lg p-3 ${
                      msg.user_id === profile?.id
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted'
                    }`}
                  >
                    {msg.is_forwarded && (
                      <div className="text-xs opacity-70 mb-1 flex items-center gap-1">
                        <Forward className="h-3 w-3" />
                        Forwarded
                      </div>
                    )}
                    {msg.reply_to && (
                      <div className="text-xs opacity-70 mb-2 p-2 bg-background/20 rounded">
                        <Reply className="h-3 w-3 inline mr-1" />
                        Replying to {msg.reply_to.profiles?.full_name}: {msg.reply_to.message.slice(0, 50)}
                        {msg.reply_to.message.length > 50 && '...'}
                      </div>
                    )}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <p className="text-xs font-semibold mb-1">
                          {msg.profiles?.full_name || 'Unknown'} ({msg.profiles?.role || 'member'})
                        </p>
                        {msg.attachments && msg.attachments.length > 0 && (
                          <div className="mb-2">
                            {msg.attachments.map((att, i) => (
                              <AttachmentDisplay key={i} attachment={att} />
                            ))}
                          </div>
                        )}
                        <p className="text-sm whitespace-pre-wrap">{msg.message}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <p className="text-xs opacity-70">
                            {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            {msg.edited_at && ' (edited)'}
                          </p>
                          {msg.user_id === profile?.id && (
                            <span className="opacity-70">
                              {isMessageRead(msg) ? (
                                <CheckCheck className="h-3 w-3 text-blue-500" />
                              ) : (
                                <Check className="h-3 w-3" />
                              )}
                            </span>
                          )}
                        </div>
                        <MessageReactions
                          reactions={msg.reactions || []}
                          onReact={(emoji) => handleReaction(msg.id, emoji)}
                          currentUserId={profile?.id}
                        />
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm" className="h-6 w-6 p-0">
                            <MoreVertical className="h-3 w-3" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => setReplyingTo(msg)}>
                            <Reply className="mr-2 h-4 w-4" />
                            Reply
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleForward(msg.id)}>
                            <Forward className="mr-2 h-4 w-4" />
                            Forward
                          </DropdownMenuItem>
                          {msg.user_id === profile?.id && (
                            <DropdownMenuItem onClick={() => {
                              setEditingMessage(msg);
                              setEditedContent(msg.message);
                            }}>
                              <Edit className="mr-2 h-4 w-4" />
                              Edit
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuItem onClick={() => handleDeleteForMe(msg.id)}>
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete for me
                          </DropdownMenuItem>
                          {canDeleteForEveryone(msg) && (
                            <DropdownMenuItem
                              onClick={() => handleDeleteForEveryone(msg.id)}
                              className="text-destructive"
                            >
                              <Trash2 className="mr-2 h-4 w-4" />
                              Delete for everyone
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                </div>
              ))
            )}
          {typingUsers.length > 0 && (
            <div className="text-sm text-muted-foreground italic mt-2">
              {typingUsers.join(', ')} {typingUsers.length === 1 ? 'is' : 'are'} typing...
            </div>
          )}
        </div>
      </div>

      {/* Input Area */}
      <form onSubmit={handleSend} className="border-t p-4 space-y-2 flex-shrink-0 bg-card">
          {replyingTo && (
            <div className="flex items-center gap-2 text-xs bg-primary/10 p-2 rounded-lg border border-primary/20">
              <Reply className="h-3 w-3 text-primary" />
              <span>Replying to {replyingTo.profiles?.full_name}</span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setReplyingTo(null)}
                className="ml-auto h-5 w-5 p-0"
              >
                ×
              </Button>
            </div>
          )}
          
        {selectedAttachment && (
          <div className="p-2 bg-muted rounded-lg">
            <AttachmentDisplay
              attachment={selectedAttachment}
              onRemove={() => setSelectedAttachment(null)}
            />
          </div>
        )}

        <div className="flex items-center gap-2">
            <MessageAttachment onAttachmentSelect={setSelectedAttachment} />
            <Input
              value={newMessage}
              onChange={(e) => {
                setNewMessage(e.target.value);
                handleTyping();
              }}
              placeholder="Type a message..."
              className="flex-1"
            />
            <Button 
              type="submit" 
              disabled={loading || (!newMessage.trim() && !selectedAttachment)} 
              size="icon"
              className="bg-gradient-primary hover:opacity-90"
            >
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </form>

      <Dialog open={!!editingMessage} onOpenChange={() => setEditingMessage(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Message</DialogTitle>
          </DialogHeader>
          <Textarea
            value={editedContent}
            onChange={(e) => setEditedContent(e.target.value)}
            rows={4}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingMessage(null)}>
              Cancel
            </Button>
            <Button onClick={handleEdit}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showScheduleDialog} onOpenChange={setShowScheduleDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Schedule Call</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Call Type</label>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant={callType === 'audio' ? 'default' : 'outline'}
                  onClick={() => setCallType('audio')}
                  className="flex-1"
                >
                  <Phone className="h-4 w-4 mr-2" />
                  Audio
                </Button>
                <Button
                  type="button"
                  variant={callType === 'video' ? 'default' : 'outline'}
                  onClick={() => setCallType('video')}
                  className="flex-1"
                >
                  <Video className="h-4 w-4 mr-2" />
                  Video
                </Button>
              </div>
            </div>
            
            <div className="space-y-2">
              <label htmlFor="date" className="text-sm font-medium">Date</label>
              <Input
                id="date"
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                min={new Date().toISOString().split('T')[0]}
              />
            </div>
            
            <div className="space-y-2">
              <label htmlFor="time" className="text-sm font-medium">Time</label>
              <Input
                id="time"
                type="time"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
              />
            </div>
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowScheduleDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleScheduleCall}>
              Schedule Call
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      </div>
    </>
  );
}
