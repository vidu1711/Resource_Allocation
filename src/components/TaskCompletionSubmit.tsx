import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Send, CheckSquare, Clock } from 'lucide-react';

export function TaskCompletionSubmit() {
  const [myTasks, setMyTasks] = useState<any[]>([]);
  const [selectedTask, setSelectedTask] = useState<string>('');
  const [completionReport, setCompletionReport] = useState('');
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    fetchMyTasks();
  }, []);

  const fetchMyTasks = async () => {
    try {
      const { data: userData } = await supabase.auth.getUser();
      
      const { data, error } = await supabase
        .from('task_assignments')
        .select(`
          task_id,
          tasks!inner(*)
        `)
        .eq('user_id', userData.user?.id)
        .eq('tasks.status', 'in_progress');

      if (error) throw error;

      const tasksData = data?.map(assignment => {
        const task = Array.isArray(assignment.tasks) ? assignment.tasks[0] : assignment.tasks;
        return task;
      }).filter(Boolean) || [];

      setMyTasks(tasksData);
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to fetch your tasks',
      });
    }
  };

  const handleSubmit = async () => {
    if (!selectedTask || !completionReport.trim()) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Please select a task and provide a completion report',
      });
      return;
    }

    setLoading(true);
    try {
      const { data: userData } = await supabase.auth.getUser();

      const { error } = await supabase.from('task_approvals').insert({
        task_id: selectedTask,
        submitted_by: userData.user?.id,
        completion_report: completionReport,
        approval_status: 'pending',
      });

      if (error) throw error;

      // Update task status to indicate it's awaiting approval
      await supabase
        .from('tasks')
        .update({ 
          status: 'in_progress',
          completion_report: completionReport,
          submitted_for_approval_at: new Date().toISOString()
        })
        .eq('id', selectedTask);

      toast({
        title: 'Report Submitted',
        description: 'Your completion report has been sent for approval',
      });

      setSelectedTask('');
      setCompletionReport('');
      fetchMyTasks();
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to submit completion report',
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
          Submit Task Completion
        </CardTitle>
        <CardDescription>
          Report task completion and submit for manager approval
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {myTasks.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Clock className="h-12 w-12 mx-auto mb-2 opacity-50" />
            <p>No active tasks assigned to you</p>
          </div>
        ) : (
          <>
            <div className="space-y-2">
              <label className="text-sm font-medium">Select Task</label>
              <Select value={selectedTask} onValueChange={setSelectedTask}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a task to complete" />
                </SelectTrigger>
                <SelectContent>
                  {myTasks.map((task) => (
                    <SelectItem key={task.id} value={task.id}>
                      <div className="flex items-center gap-2">
                        <span>{task.title}</span>
                        <Badge variant="outline" className="text-xs">
                          {task.priority}
                        </Badge>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Completion Report</label>
              <Textarea
                placeholder="Describe what was accomplished, any challenges faced, and results achieved..."
                value={completionReport}
                onChange={(e) => setCompletionReport(e.target.value)}
                className="min-h-[120px]"
              />
            </div>

            <Button
              onClick={handleSubmit}
              disabled={!selectedTask || !completionReport.trim() || loading}
              className="w-full bg-gradient-primary hover:opacity-90"
            >
              {loading ? (
                <>
                  <Clock className="mr-2 h-4 w-4 animate-spin" />
                  Submitting...
                </>
              ) : (
                <>
                  <Send className="mr-2 h-4 w-4" />
                  Submit for Approval
                </>
              )}
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}
