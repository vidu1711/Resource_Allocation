import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { format, differenceInDays, addDays } from 'date-fns';

interface Task {
  id: string;
  title: string;
  start_date: string | null;
  due_date: string | null;
  status: string;
  priority: string;
  task_assignments: Array<{
    profiles: {
      full_name: string;
    };
  }>;
}

interface GanttChartProps {
  projectId: string;
}

export function GanttChart({ projectId }: GanttChartProps) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    fetchTasks();
  }, [projectId]);

  const fetchTasks = async () => {
    try {
      const { data, error } = await supabase
        .from('tasks')
        .select(`
          id,
          title,
          start_date,
          due_date,
          status,
          priority,
          task_assignments!task_assignments_task_id_fkey(profiles!task_assignments_user_id_fkey(full_name))
        `)
        .eq('project_id', projectId)
        .not('start_date', 'is', null)
        .not('due_date', 'is', null)
        .order('start_date', { ascending: true });

      if (error) throw error;
      setTasks(data || []);
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to fetch tasks for timeline',
      });
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="text-center py-8">Loading timeline...</div>;
  }

  if (tasks.length === 0) {
    return (
      <Card>
        <CardContent className="py-8">
          <p className="text-center text-muted-foreground">
            No tasks with dates available for timeline view
          </p>
        </CardContent>
      </Card>
    );
  }

  // Calculate timeline range
  const allDates = tasks.flatMap(t => [
    new Date(t.start_date!),
    new Date(t.due_date!)
  ]);
  const minDate = new Date(Math.min(...allDates.map(d => d.getTime())));
  const maxDate = new Date(Math.max(...allDates.map(d => d.getTime())));
  const totalDays = differenceInDays(maxDate, minDate) + 1;

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'bg-green-500';
      case 'in_progress':
        return 'bg-blue-500';
      case 'pending':
        return 'bg-yellow-500';
      case 'blocked':
        return 'bg-red-500';
      default:
        return 'bg-gray-500';
    }
  };

  const calculateBarPosition = (startDate: string, dueDate: string) => {
    const start = new Date(startDate);
    const end = new Date(dueDate);
    const daysFromStart = differenceInDays(start, minDate);
    const duration = differenceInDays(end, start) + 1;
    
    const leftPercent = (daysFromStart / totalDays) * 100;
    const widthPercent = (duration / totalDays) * 100;
    
    return { left: `${leftPercent}%`, width: `${widthPercent}%` };
  };

  // Generate month markers
  const monthMarkers = [];
  let currentDate = new Date(minDate);
  while (currentDate <= maxDate) {
    const daysFromStart = differenceInDays(currentDate, minDate);
    const position = (daysFromStart / totalDays) * 100;
    monthMarkers.push({
      date: currentDate,
      position,
      label: format(currentDate, 'MMM yyyy')
    });
    currentDate = addDays(currentDate, 30);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Project Gantt Chart</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {/* Timeline Header */}
          <div className="relative h-8 border-b border-border">
            {monthMarkers.map((marker, idx) => (
              <div
                key={idx}
                className="absolute text-xs text-muted-foreground"
                style={{ left: `${marker.position}%` }}
              >
                {marker.label}
              </div>
            ))}
          </div>

          {/* Tasks */}
          <div className="space-y-3">
            {tasks.map((task) => {
              const position = calculateBarPosition(task.start_date!, task.due_date!);
              const assignee = task.task_assignments?.[0]?.profiles?.full_name || 'Unassigned';
              
              return (
                <div key={task.id} className="relative">
                  <div className="flex items-center gap-3 mb-1">
                    <div className="w-48 text-sm truncate" title={task.title}>
                      {task.title}
                    </div>
                    <div className="text-xs text-muted-foreground">{assignee}</div>
                  </div>
                  <div className="relative h-8 bg-muted/30 rounded">
                    <div
                      className={`absolute h-full rounded ${getStatusColor(task.status)} opacity-80 hover:opacity-100 transition-opacity cursor-pointer group`}
                      style={position}
                      title={`${task.title}\n${format(new Date(task.start_date!), 'MMM dd')} - ${format(new Date(task.due_date!), 'MMM dd')}\nStatus: ${task.status}\nPriority: ${task.priority}`}
                    >
                      <div className="absolute inset-0 flex items-center justify-center text-xs text-white font-medium opacity-0 group-hover:opacity-100 transition-opacity">
                        {format(new Date(task.start_date!), 'MMM dd')} - {format(new Date(task.due_date!), 'MMM dd')}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Legend */}
          <div className="flex gap-4 pt-4 border-t">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 bg-green-500 rounded"></div>
              <span className="text-xs">Completed</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 bg-blue-500 rounded"></div>
              <span className="text-xs">In Progress</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 bg-yellow-500 rounded"></div>
              <span className="text-xs">Pending</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 bg-red-500 rounded"></div>
              <span className="text-xs">Blocked</span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}