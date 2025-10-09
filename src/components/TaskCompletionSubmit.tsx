import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Send, CheckSquare, Clock, CheckCircle } from 'lucide-react';

export function TaskCompletionSubmit() {
  const [assignedTasks, setAssignedTasks] = useState<any[]>([]);
  const [approvals, setApprovals] = useState<any[]>([]);
  const [completionReport, setCompletionReport] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    fetchAssignedTasks();
    fetchTaskApprovals();
  }, []);

  const fetchTaskApprovals = async () => {
    try {
      const { data: userData } = await supabase.auth.getUser();
      
      const { data, error } = await supabase
        .from('task_approvals')
        .select(`
          *,
          task:tasks(title, priority)
        `)
        .eq('submitted_by', userData.user?.id)
        .order('submitted_at', { ascending: false });

      if (error) throw error;
      setApprovals(data || []);
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to fetch approvals',
      });
    }
  };

  const fetchAssignedTasks = async () => {
    try {
      const { data: userData } = await supabase.auth.getUser();
      
      const { data, error } = await supabase
        .from('task_assignments')
        .select(`
          task:tasks(*)
        `)
        .eq('user_id', userData.user?.id);

      if (error) throw error;
      
      const tasks = data?.map((item: any) => item.task).filter(Boolean) || [];
      setAssignedTasks(tasks);
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to fetch assigned tasks',
      });
    }
  };

  const handleSubmit = async (taskId: string, isResubmit: boolean = false, existingApprovalId?: string) => {
    if (!completionReport[taskId]?.trim()) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Please provide a completion report',
      });
      return;
    }

    setLoading(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      
      if (isResubmit && existingApprovalId) {
        const { error } = await supabase
          .from('task_approvals')
          .update({
            completion_report: completionReport[taskId],
            approval_status: 'pending',
            submitted_at: new Date().toISOString(),
            approved_by: null,
            approved_at: null,
          })
          .eq('id', existingApprovalId);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('task_approvals')
          .insert({
            task_id: taskId,
            submitted_by: userData.user?.id,
            completion_report: completionReport[taskId],
            approval_status: 'pending',
          });

        if (error) throw error;
      }

      toast({
        title: isResubmit ? 'Resubmitted' : 'Submitted',
        description: `Task completion ${isResubmit ? 'resubmitted' : 'submitted'} for approval`,
      });

      setCompletionReport((prev) => {
        const updated = { ...prev };
        delete updated[taskId];
        return updated;
      });
      
      fetchTaskApprovals();
      fetchAssignedTasks();
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to submit task completion',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="shadow-elevated border-primary/10">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CheckSquare className="h-5 w-5 text-primary" />
          Task Completion
        </CardTitle>
        <CardDescription>
          Submit task completions and track approval status
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="submit" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="submit">Submit Tasks</TabsTrigger>
            <TabsTrigger value="status">Approval Status</TabsTrigger>
          </TabsList>
          
          <TabsContent value="submit" className="space-y-4 mt-4">
            {assignedTasks.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Clock className="h-12 w-12 mx-auto mb-2 opacity-50" />
                <p>No tasks assigned to you</p>
              </div>
            ) : (
              assignedTasks.map((task) => (
                <div key={task.id} className="p-4 border rounded-lg bg-gradient-accent/5 space-y-3">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h4 className="font-semibold flex items-center gap-2">
                        {task.title}
                        <Badge variant="outline" className="text-xs">
                          {task.priority}
                        </Badge>
                      </h4>
                      <p className="text-sm text-muted-foreground mt-1">
                        {task.description}
                      </p>
                    </div>
                  </div>

                  <Textarea
                    placeholder="Describe what was accomplished, challenges faced, and results..."
                    value={completionReport[task.id] || ''}
                    onChange={(e) =>
                      setCompletionReport((prev) => ({
                        ...prev,
                        [task.id]: e.target.value,
                      }))
                    }
                    className="min-h-[100px]"
                  />
                  
                  <Button
                    onClick={() => handleSubmit(task.id)}
                    disabled={loading || !completionReport[task.id]?.trim()}
                    className="w-full"
                  >
                    <Send className="h-4 w-4 mr-2" />
                    Submit for Approval
                  </Button>
                </div>
              ))
            )}
          </TabsContent>

          <TabsContent value="status" className="space-y-4 mt-4">
            {approvals.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <CheckCircle className="h-12 w-12 mx-auto mb-2 opacity-50" />
                <p>No submitted approvals</p>
              </div>
            ) : (
              approvals.map((approval) => {
                const task = Array.isArray(approval.task) ? approval.task[0] : approval.task;
                const isRejected = approval.approval_status === 'rejected';
                
                return (
                  <div
                    key={approval.id}
                    className="p-4 border rounded-lg bg-gradient-accent/5 space-y-3"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h4 className="font-semibold">{task?.title}</h4>
                        <p className="text-sm text-muted-foreground">
                          Submitted on {new Date(approval.submitted_at).toLocaleDateString()}
                        </p>
                      </div>
                      <Badge
                        variant={
                          approval.approval_status === 'approved'
                            ? 'default'
                            : approval.approval_status === 'rejected'
                            ? 'destructive'
                            : 'secondary'
                        }
                      >
                        {approval.approval_status}
                      </Badge>
                    </div>

                    <div className="bg-card p-3 rounded border">
                      <p className="text-xs font-medium mb-1">Completion Report:</p>
                      <p className="text-sm">{approval.completion_report}</p>
                    </div>

                    {approval.approval_notes && (
                      <div className="bg-muted/50 p-3 rounded border">
                        <p className="text-xs font-medium mb-1">Manager Notes:</p>
                        <p className="text-sm">{approval.approval_notes}</p>
                      </div>
                    )}

                    {isRejected && (
                      <div className="space-y-2 pt-2 border-t">
                        <Textarea
                          placeholder="Update your completion report..."
                          value={completionReport[approval.task_id] || ''}
                          onChange={(e) =>
                            setCompletionReport((prev) => ({
                              ...prev,
                              [approval.task_id]: e.target.value,
                            }))
                          }
                          className="min-h-[80px]"
                        />
                        <Button
                          onClick={() => handleSubmit(approval.task_id, true, approval.id)}
                          disabled={loading || !completionReport[approval.task_id]?.trim()}
                          className="w-full"
                        >
                          <Send className="h-4 w-4 mr-2" />
                          Resubmit for Approval
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}