import { useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface AIForecastUpdaterProps {
  projectId: string;
}

export function AIForecastUpdater({ projectId }: AIForecastUpdaterProps) {
  const { toast } = useToast();

  useEffect(() => {
    // Subscribe to task changes for real-time forecast updates
    const channel = supabase
      .channel(`project-${projectId}-forecast`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'tasks',
          filter: `project_id=eq.${projectId}`
        },
        async (payload) => {
          if (payload.eventType === 'UPDATE' && payload.new.status === 'completed') {
            await updateForecast(payload.new);
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'effort_logs'
        },
        async (payload) => {
          await updateForecastFromEffort(payload.new);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [projectId]);

  const updateForecast = async (completedTask: any) => {
    try {
      // Get actual vs predicted hours
      const actualHours = Number(completedTask.actual_hours);
      const predictedHours = Number(completedTask.predicted_hours);

      if (predictedHours && actualHours) {
        const accuracy = Math.abs(1 - (actualHours / predictedHours));
        
        if (accuracy > 0.3) {
          // If prediction was off by more than 30%, show notification
          toast({
            title: 'Forecast Updated',
            description: `Task "${completedTask.title}" completed. Actual effort was ${accuracy > 0 ? 'higher' : 'lower'} than predicted. Adjusting future forecasts...`,
          });

          // Update remaining tasks in the same project
          const { data: remainingTasks } = await supabase
            .from('tasks')
            .select('id, predicted_hours')
            .eq('project_id', completedTask.project_id)
            .in('status', ['pending', 'in_progress'])
            .not('predicted_hours', 'is', null);

          // Adjust predictions based on actual performance
          const adjustmentFactor = actualHours / predictedHours;
          
          for (const task of remainingTasks || []) {
            const adjustedHours = Number(task.predicted_hours) * adjustmentFactor;
            await supabase
              .from('tasks')
              .update({ 
                predicted_hours: adjustedHours,
                estimated_hours: adjustedHours 
              })
              .eq('id', task.id);
          }
        }
      }
    } catch (error) {
      console.error('Error updating forecast:', error);
    }
  };

  const updateForecastFromEffort = async (effortLog: any) => {
    try {
      // Get the task associated with this effort log
      const { data: task } = await supabase
        .from('tasks')
        .select('id, project_id, predicted_hours, actual_hours')
        .eq('id', effortLog.task_id)
        .single();

      if (task) {
        // Update actual hours
        const newActualHours = Number(task.actual_hours || 0) + Number(effortLog.hours);
        await supabase
          .from('tasks')
          .update({ actual_hours: newActualHours })
          .eq('id', task.id);

        // Check if task is approaching predicted hours
        if (task.predicted_hours && newActualHours > Number(task.predicted_hours) * 0.8) {
          toast({
            title: 'Effort Alert',
            description: `Task is approaching predicted hours (${newActualHours}/${task.predicted_hours}h)`,
            variant: 'default',
          });
        }
      }
    } catch (error) {
      console.error('Error updating forecast from effort:', error);
    }
  };

  return null; // This is a background component
}