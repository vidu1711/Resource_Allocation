import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Brain, Loader2, UserCheck, TrendingUp } from 'lucide-react';

interface AITaskAllocatorProps {
  projectId?: string;
}

export function AITaskAllocator({ projectId }: AITaskAllocatorProps) {
  const [tasks, setTasks] = useState<any[]>([]);
  const [selectedTask, setSelectedTask] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [recommendation, setRecommendation] = useState<any>(null);
  const { toast } = useToast();

  const fetchTasks = async () => {
    try {
      let query = supabase
        .from('tasks')
        .select(`
          *,
          projects(
            team_id,
            teams(name)
          )
        `)
        .eq('status', 'pending');
      
      if (projectId) {
        query = query.eq('project_id', projectId);
      }

      const { data, error } = await query;
      if (error) throw error;
      setTasks(data || []);
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to fetch tasks',
      });
    }
  };

  const getAllocation = async () => {
    if (!selectedTask) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Please select a task',
      });
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('ai-task-allocator', {
        body: { taskId: selectedTask },
      });

      if (error) throw error;
      setRecommendation(data);
      
      toast({
        title: 'AI Recommendation Ready',
        description: 'The best team member has been identified',
      });
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: error.message || 'Failed to get AI recommendation',
      });
    } finally {
      setLoading(false);
    }
  };

  const assignTask = async () => {
    if (!recommendation?.recommendedMember?.id || !selectedTask) return;

    try {
      // Check if task is already assigned to this user
      const { data: existing } = await supabase
        .from('task_assignments')
        .select('id')
        .eq('task_id', selectedTask)
        .eq('user_id', recommendation.recommendedMember.id)
        .maybeSingle();

      if (existing) {
        toast({
          variant: 'destructive',
          title: 'Already Assigned',
          description: 'This task is already assigned to this team member',
        });
        return;
      }

      const { error } = await supabase.from('task_assignments').insert({
        task_id: selectedTask,
        user_id: recommendation.recommendedMember.id,
        assigned_by: (await supabase.auth.getUser()).data.user?.id,
      });

      if (error) throw error;

      await supabase.from('tasks').update({ status: 'in_progress' }).eq('id', selectedTask);

      toast({
        title: 'Task Assigned',
        description: `Task assigned to ${recommendation.recommendedMember.full_name}`,
      });
      
      setRecommendation(null);
      setSelectedTask('');
      fetchTasks();
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: error.message || 'Failed to assign task',
      });
    }
  };

  return (
    <Card className="shadow-elevated border-primary/10">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Brain className="h-5 w-5 text-primary" />
          AI Task Allocator
        </CardTitle>
        <CardDescription>
          Let AI recommend the best team member for your tasks based on skills, workload, and availability
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {!tasks.length && (
          <Button onClick={fetchTasks} variant="outline" className="w-full">
            Load Available Tasks
          </Button>
        )}

        {tasks.length > 0 && (
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Select Task</label>
              <Select value={selectedTask} onValueChange={setSelectedTask}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a task" />
                </SelectTrigger>
                <SelectContent>
                  {tasks.map((task) => (
                    <SelectItem key={task.id} value={task.id}>
                      {task.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Button 
              onClick={getAllocation} 
              disabled={!selectedTask || loading}
              className="w-full bg-gradient-primary hover:opacity-90"
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Analyzing...
                </>
              ) : (
                <>
                  <Brain className="mr-2 h-4 w-4" />
                  Get AI Recommendation
                </>
              )}
            </Button>
          </div>
        )}

        {recommendation && (
          <div className="space-y-4 p-4 rounded-lg bg-gradient-accent/10 border border-primary/20">
            <div className="flex items-center justify-between">
              <h4 className="font-semibold flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-primary" />
                Recommended Team Member
              </h4>
              <Badge variant="secondary" className="bg-success">
                {Math.round(recommendation.confidence * 100)}% Match
              </Badge>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 bg-card rounded-lg border">
                <div>
                  <p className="font-medium">{recommendation.recommendedMember?.full_name}</p>
                  <p className="text-sm text-muted-foreground">
                    {recommendation.recommendedMember?.email}
                  </p>
                </div>
                <Badge variant="outline">{recommendation.recommendedMember?.role}</Badge>
              </div>

              <div className="space-y-2">
                <p className="text-sm font-medium flex items-center gap-2">
                  <TrendingUp className="h-4 w-4" />
                  Why This Member?
                </p>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {recommendation.reasoning}
                </p>
              </div>

              <Button onClick={assignTask} className="w-full bg-gradient-success">
                <UserCheck className="mr-2 h-4 w-4" />
                Assign Task
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}