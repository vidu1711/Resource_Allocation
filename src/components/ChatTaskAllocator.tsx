import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Brain, Loader2, UserCheck, Zap, AlertCircle } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

interface ChatTaskAllocatorProps {
  projectId: string;
  onTaskAssigned?: () => void;
}

export function ChatTaskAllocator({ projectId, onTaskAssigned }: ChatTaskAllocatorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDescription, setTaskDescription] = useState('');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [loading, setLoading] = useState(false);
  const [recommendation, setRecommendation] = useState<any>(null);
  const [createdTaskId, setCreatedTaskId] = useState<string | null>(null);
  const { toast } = useToast();

  const handleAllocateTask = async () => {
    if (!taskTitle.trim()) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Please enter a task title',
      });
      return;
    }

    setLoading(true);
    try {
      // First create the task
      const { data: userData } = await supabase.auth.getUser();
      const { data: taskData, error: taskError } = await supabase
        .from('tasks')
        .insert({
          project_id: projectId,
          title: taskTitle.trim(),
          description: taskDescription.trim() || null,
          priority,
          status: 'pending',
          created_by: userData.user?.id,
        })
        .select()
        .single();

      if (taskError) throw taskError;
      setCreatedTaskId(taskData.id);

      // Get AI recommendation
      const { data: aiData, error: aiError } = await supabase.functions.invoke('ai-task-allocator', {
        body: { taskId: taskData.id },
      });

      if (aiError) throw aiError;
      setRecommendation(aiData);

      toast({
        title: 'AI Recommendation Ready',
        description: 'Best team member identified for this task',
      });
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: error.message || 'Failed to allocate task',
      });
      setLoading(false);
    } finally {
      setLoading(false);
    }
  };

  const confirmAssignment = async () => {
    if (!recommendation?.recommendedMember?.id || !createdTaskId) return;

    try {
      const { data: userData } = await supabase.auth.getUser();
      
      const { error: assignError } = await supabase.from('task_assignments').insert({
        task_id: createdTaskId,
        user_id: recommendation.recommendedMember.id,
        assigned_by: userData.user?.id,
      });

      if (assignError) throw assignError;

      await supabase.from('tasks').update({ status: 'in_progress' }).eq('id', createdTaskId);

      // Send notification message
      await supabase.from('project_messages').insert({
        project_id: projectId,
        user_id: userData.user?.id,
        message: `🤖 AI Task Allocated: "${taskTitle}" has been assigned to ${recommendation.recommendedMember.full_name} (${Math.round(recommendation.confidence * 100)}% match)`,
        reactions: [],
        read_by: [userData.user?.id || ''],
      });

      toast({
        title: 'Task Assigned Successfully',
        description: `${recommendation.recommendedMember.full_name} will be notified`,
      });

      // Reset form
      setTaskTitle('');
      setTaskDescription('');
      setPriority('medium');
      setRecommendation(null);
      setCreatedTaskId(null);
      setIsOpen(false);
      
      onTaskAssigned?.();
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to assign task',
      });
    }
  };

  const cancelAllocation = async () => {
    if (createdTaskId) {
      await supabase.from('tasks').delete().eq('id', createdTaskId);
    }
    setTaskTitle('');
    setTaskDescription('');
    setPriority('medium');
    setRecommendation(null);
    setCreatedTaskId(null);
    setIsOpen(false);
  };

  return (
    <>
      <Button
        onClick={() => setIsOpen(true)}
        variant="outline"
        size="sm"
        className="gap-2 border-primary/20 hover:bg-primary/10"
      >
        <Brain className="h-4 w-4" />
        AI Allocate Task
      </Button>

      <Dialog open={isOpen} onOpenChange={(open) => !open && cancelAllocation()}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Brain className="h-5 w-5 text-primary" />
              AI-Powered Task Allocation
            </DialogTitle>
            <DialogDescription>
              Enter task details and let AI recommend the best team member based on skills and availability
            </DialogDescription>
          </DialogHeader>

          {!recommendation ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Task Title *</label>
                <Input
                  placeholder="e.g., Implement user authentication"
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  disabled={loading}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Description</label>
                <Textarea
                  placeholder="Add more details about the task..."
                  value={taskDescription}
                  onChange={(e) => setTaskDescription(e.target.value)}
                  disabled={loading}
                  rows={4}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Priority</label>
                <Select value={priority} onValueChange={(v: any) => setPriority(v)} disabled={loading}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low Priority</SelectItem>
                    <SelectItem value="medium">Medium Priority</SelectItem>
                    <SelectItem value="high">High Priority</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={cancelAllocation} disabled={loading}>
                  Cancel
                </Button>
                <Button
                  onClick={handleAllocateTask}
                  disabled={loading || !taskTitle.trim()}
                  className="bg-gradient-primary"
                >
                  {loading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Analyzing...
                    </>
                  ) : (
                    <>
                      <Zap className="mr-2 h-4 w-4" />
                      Get AI Recommendation
                    </>
                  )}
                </Button>
              </DialogFooter>
            </div>
          ) : (
            <div className="space-y-4">
              <Card className="border-primary/20 bg-gradient-primary/5">
                <CardHeader>
                  <CardTitle className="text-lg flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <UserCheck className="h-5 w-5 text-primary" />
                      Recommended Assignment
                    </span>
                    <Badge variant="secondary" className="bg-success text-success-foreground">
                      {Math.round(recommendation.confidence * 100)}% Match
                    </Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="p-4 bg-card rounded-lg border">
                    <div className="flex items-center justify-between mb-2">
                      <div>
                        <p className="font-semibold text-lg">{recommendation.recommendedMember?.full_name}</p>
                        <p className="text-sm text-muted-foreground">{recommendation.recommendedMember?.email}</p>
                      </div>
                      <Badge variant="outline" className="text-primary">
                        {recommendation.recommendedMember?.role}
                      </Badge>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-sm font-medium">
                      <AlertCircle className="h-4 w-4 text-primary" />
                      AI Analysis
                    </div>
                    <p className="text-sm text-muted-foreground leading-relaxed p-3 bg-muted rounded-lg">
                      {recommendation.reasoning}
                    </p>
                  </div>

                  <div className="p-3 bg-muted/50 rounded-lg border-l-4 border-primary">
                    <p className="text-sm">
                      <span className="font-semibold">Task:</span> {taskTitle}
                    </p>
                    {taskDescription && (
                      <p className="text-sm text-muted-foreground mt-1">{taskDescription}</p>
                    )}
                  </div>
                </CardContent>
              </Card>

              <DialogFooter className="flex-row gap-2 sm:justify-between">
                <Button 
                  variant="outline" 
                  onClick={cancelAllocation}
                  className="flex-1 sm:flex-initial"
                >
                  Cancel & Delete Task
                </Button>
                <Button 
                  onClick={confirmAssignment} 
                  className="flex-1 sm:flex-initial bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white"
                >
                  <UserCheck className="mr-2 h-4 w-4" />
                  Confirm Assignment
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
