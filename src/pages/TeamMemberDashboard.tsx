import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { OTPJoinTeam } from '@/components/OTPJoinTeam';
import { TaskCompletionSubmit } from '@/components/TaskCompletionSubmit';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { CheckSquare, Clock, TrendingUp, FolderKanban } from 'lucide-react';

type ProjectWithColleagues = {
  id: string;
  name: string;
  colleagues: { id: string; full_name: string | null; email: string }[];
};

export default function TeamMemberDashboard() {
  const { profile } = useAuth();
  const [taskCount, setTaskCount] = useState(0);
  const [projectsWithColleagues, setProjectsWithColleagues] = useState<ProjectWithColleagues[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile) return;
    (async () => {
      const { count } = await supabase
        .from('task_assignments')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', profile.id);
      setTaskCount(count ?? 0);
    })();
  }, [profile]);

  useEffect(() => {
    if (!profile) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const { data: myAssignments } = await supabase
          .from('task_assignments')
          .select('task_id, tasks(project_id, projects(id, name))')
          .eq('user_id', profile.id);
        const projectIds = new Set<string>();
        const projectNames: Record<string, string> = {};
        (myAssignments || []).forEach((a: any) => {
          const pid = a.tasks?.project_id || a.tasks?.projects?.id;
          const name = a.tasks?.projects?.name;
          if (pid) {
            projectIds.add(pid);
            if (name) projectNames[pid] = name;
          }
        });
        const result: ProjectWithColleagues[] = [];
        for (const projectId of projectIds) {
          const { data: tasksInProject } = await supabase
            .from('tasks')
            .select('id')
            .eq('project_id', projectId);
          const taskIds = (tasksInProject || []).map((t: any) => t.id);
          if (taskIds.length === 0) {
            result.push({
              id: projectId,
              name: projectNames[projectId] || 'Unknown',
              colleagues: [],
            });
            continue;
          }
          const { data: assignments } = await supabase
            .from('task_assignments')
            .select('user_id')
            .in('task_id', taskIds);
          const userIds = [...new Set((assignments || []).map((a: any) => a.user_id))];
          const { data: profiles } = await supabase
            .from('profiles')
            .select('id, full_name, email')
            .in('id', userIds);
          if (!cancelled) {
            result.push({
              id: projectId,
              name: projectNames[projectId] || 'Unknown',
              colleagues: (profiles || []).map((p: any) => ({
                id: p.id,
                full_name: p.full_name,
                email: p.email,
              })),
            });
          }
        }
        if (!cancelled) setProjectsWithColleagues(result);
      } catch {
        if (!cancelled) setProjectsWithColleagues([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [profile]);

  return (
    <DashboardLayout title="Team Member Dashboard">
      <div className="space-y-8">
        <div className="grid gap-4 md:grid-cols-3">
          <Card className="shadow-elevated hover:shadow-glow transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">My Tasks</CardTitle>
              <CheckSquare className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{taskCount}</div>
              <p className="text-xs text-muted-foreground">Active tasks</p>
            </CardContent>
          </Card>

          <Card className="shadow-elevated hover:shadow-glow transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Hours Logged</CardTitle>
              <Clock className="h-4 w-4 text-secondary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">0</div>
              <p className="text-xs text-muted-foreground">This week</p>
            </CardContent>
          </Card>

          <Card className="shadow-elevated hover:shadow-glow transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Completed</CardTitle>
              <TrendingUp className="h-4 w-4 text-success" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">0</div>
              <p className="text-xs text-muted-foreground">This month</p>
            </CardContent>
          </Card>
        </div>

        <Card className="shadow-elevated">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FolderKanban className="h-5 w-5" />
              My Projects & Colleagues
            </CardTitle>
            <CardDescription>
              Projects you're working on and colleagues on each project
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-muted-foreground text-center py-8">Loading…</p>
            ) : projectsWithColleagues.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">
                You're not assigned to any project tasks yet. Tasks will appear here once assigned.
              </p>
            ) : (
              <div className="space-y-5">
                {projectsWithColleagues.map((proj) => (
                  <div key={proj.id} className="rounded-xl border bg-muted/30 p-4 space-y-3">
                    <h3 className="font-semibold text-lg">{proj.name}</h3>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Colleagues on this project
                    </p>
                    {proj.colleagues.length > 0 ? (
                      <ul className="space-y-2">
                        {proj.colleagues.map((c) => (
                          <li
                            key={c.id}
                            className="flex items-center gap-2 text-sm"
                          >
                            <span className="font-medium">{c.full_name || '—'}</span>
                            <span className="text-muted-foreground">({c.email})</span>
                            {c.id === profile?.id && (
                              <Badge variant="secondary" className="text-xs">You</Badge>
                            )}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-muted-foreground">No other colleagues on this project.</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="shadow-elevated">
          <CardHeader>
            <CardTitle>Join a Team</CardTitle>
            <CardDescription>Enter an OTP code to join your team</CardDescription>
          </CardHeader>
          <CardContent>
            <OTPJoinTeam />
          </CardContent>
        </Card>

        <TaskCompletionSubmit />
      </div>
    </DashboardLayout>
  );
}
