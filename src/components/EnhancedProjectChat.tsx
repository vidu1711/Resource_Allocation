import { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { Send, MessageCircle, Edit, Trash2, Reply, MoreVertical } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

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
  profiles: {
    full_name: string;
    role: string;
  };
  reply_to?: {
    message: string;
    profiles: { full_name: string };
  };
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
  const scrollRef = useRef<HTMLDivElement>(null);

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
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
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

  const fetchMessages = async () => {
    try {
      const { data, error } = await supabase
        .from('project_messages')
        .select(`
          *,
          profiles:user_id (full_name, role),
          reply_to:reply_to_id (
            message,
            profiles:user_id (full_name)
          )
        `)
        .eq('project_id', projectId)
        .eq('deleted_for_everyone', false)
        .order('created_at', { ascending: true });

      if (error) throw error;
      
      const filtered = (data || []).filter(
        (msg: any) => !msg.deleted_for_me?.includes(profile?.id)
      );
      setMessages(filtered);
    } catch (error: any) {
      console.error('Error fetching messages:', error);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !newMessage.trim()) return;

    setLoading(true);
    try {
      const { error } = await supabase.from('project_messages').insert({
        project_id: projectId,
        user_id: profile.id,
        message: newMessage.trim(),
        reply_to_id: replyingTo?.id || null,
      });

      if (error) throw error;

      setNewMessage('');
      setReplyingTo(null);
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

  const canDeleteForEveryone = (msg: Message) => {
    return profile?.role === 'admin' || profile?.role === 'manager' || msg.user_id === profile?.id;
  };

  return (
    <Card className="h-full flex flex-col">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MessageCircle className="h-5 w-5" />
          Project Chat
        </CardTitle>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col p-0">
        <ScrollArea className="flex-1 px-4" ref={scrollRef}>
          <div className="space-y-4 py-4">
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
                    {msg.reply_to && (
                      <div className="text-xs opacity-70 mb-2 p-2 bg-background/20 rounded">
                        <Reply className="h-3 w-3 inline mr-1" />
                        Replying to {msg.reply_to.profiles?.full_name}: {msg.reply_to.message.slice(0, 50)}...
                      </div>
                    )}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <p className="text-xs font-semibold mb-1">
                          {msg.profiles?.full_name || 'Unknown'} ({msg.profiles?.role})
                        </p>
                        <p className="text-sm">{msg.message}</p>
                        <p className="text-xs opacity-70 mt-1">
                          {new Date(msg.created_at).toLocaleTimeString()}
                          {msg.edited_at && ' (edited)'}
                        </p>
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
          </div>
        </ScrollArea>

        {replyingTo && (
          <div className="px-4 py-2 bg-muted border-t flex items-center justify-between">
            <div className="text-sm">
              <Reply className="h-3 w-3 inline mr-1" />
              Replying to {replyingTo.profiles?.full_name}
            </div>
            <Button variant="ghost" size="sm" onClick={() => setReplyingTo(null)}>
              Cancel
            </Button>
          </div>
        )}

        <form onSubmit={handleSend} className="p-4 border-t flex gap-2">
          <Input
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder="Type your message..."
            disabled={loading}
          />
          <Button type="submit" disabled={loading || !newMessage.trim()}>
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </CardContent>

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
    </Card>
  );
}
