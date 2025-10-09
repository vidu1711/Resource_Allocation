import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { CheckCircle, XCircle, Clock, FileText } from 'lucide-react';

export function TaskApprovalManager() {
  const [pendingApprovals, setPendingApprovals] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [approvalNotes, setApprovalNotes] = useState<Record<string, string>>({});
  const { toast } = useToast();

  useEffect(() => {
    fetchPendingApprovals();
  }, []);

  const fetchPendingApprovals = async () => {
    try {
      const { data, error } = await supabase
        .from('task_approvals')
        .select(`
          *,
          task:tasks(title, description, priority),
          submitter:submitted_by(full_name, email)
        `)
        .eq('approval_status', 'pending')
        .order('submitted_at', { ascending: false });

      if (error) throw error;
      setPendingApprovals(data || []);
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to fetch pending approvals',
      });
    }
  };

  const handleApproval = async (approvalId: string, status: 'approved' | 'rejected') => {
    setLoading(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      
      const { error } = await supabase
        .from('task_approvals')
        .update({
          approval_status: status,
          approved_by: userData.user?.id,
          approved_at: new Date().toISOString(),
          approval_notes: approvalNotes[approvalId] || null,
        })
        .eq('id', approvalId);

      if (error) throw error;

      toast({
        title: status === 'approved' ? 'Task Approved' : 'Task Rejected',
        description: `Task completion has been ${status}`,
      });

      fetchPendingApprovals();
      setApprovalNotes((prev) => {
        const updated = { ...prev };
        delete updated[approvalId];
        return updated;
      });
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to update approval status',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="shadow-elevated border-primary/10">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Clock className="h-5 w-5 text-primary" />
          Pending Task Approvals
        </CardTitle>
        <CardDescription>
          Review and approve task completions from your team members
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {pendingApprovals.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <CheckCircle className="h-12 w-12 mx-auto mb-2 opacity-50" />
            <p>No pending approvals</p>
          </div>
        ) : (
          pendingApprovals.map((approval) => {
            const task = Array.isArray(approval.task) ? approval.task[0] : approval.task;
            const submitter = Array.isArray(approval.submitter) ? approval.submitter[0] : approval.submitter;
            
            return (
              <div
                key={approval.id}
                className="p-4 border rounded-lg bg-gradient-accent/5 space-y-3"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h4 className="font-semibold flex items-center gap-2">
                      {task?.title}
                      <Badge variant="outline" className="text-xs">
                        {task?.priority}
                      </Badge>
                    </h4>
                    <p className="text-sm text-muted-foreground mt-1">
                      Submitted by {submitter?.full_name} on{' '}
                      {new Date(approval.submitted_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>

                <div className="bg-card p-3 rounded border">
                  <p className="text-xs font-medium mb-1 flex items-center gap-1">
                    <FileText className="h-3 w-3" />
                    Completion Report:
                  </p>
                  <p className="text-sm">{approval.completion_report}</p>
                </div>

                <div className="space-y-2">
                  <Textarea
                    placeholder="Add approval notes (optional)"
                    value={approvalNotes[approval.id] || ''}
                    onChange={(e) =>
                      setApprovalNotes((prev) => ({
                        ...prev,
                        [approval.id]: e.target.value,
                      }))
                    }
                    className="min-h-[60px]"
                  />
                  
                  <div className="flex gap-2">
                    <Button
                      onClick={() => handleApproval(approval.id, 'approved')}
                      disabled={loading}
                      className="flex-1 bg-success hover:bg-success/90"
                    >
                      <CheckCircle className="h-4 w-4 mr-2" />
                      Approve
                    </Button>
                    <Button
                      onClick={() => handleApproval(approval.id, 'rejected')}
                      disabled={loading}
                      variant="destructive"
                      className="flex-1"
                    >
                      <XCircle className="h-4 w-4 mr-2" />
                      Reject
                    </Button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}
