import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { EnhancedProjectChat } from '@/components/EnhancedProjectChat';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { MessageSquare } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export default function Chat() {
  const { profile } = useAuth();
  const [projects, setProjects] = useState<any[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    fetchProjects();
  }, [profile]);

  const fetchProjects = async () => {
    if (!profile) return;
    
    try {
      let query = supabase
        .from('projects')
        .select('id, name, teams(name)')
        .order('name');

      // Admin can see all projects
      if (profile.role === 'admin') {
        // No filter, admin sees everything
      } else if (profile.role === 'manager') {
        query = query.eq('manager_id', profile.id);
      } else if (profile.role === 'team_lead' || profile.role === 'team_member') {
        const { data: teamMemberships } = await supabase
          .from('team_members')
          .select('team_id')
          .eq('user_id', profile.id);
        
        const teamIds = teamMemberships?.map(tm => tm.team_id) || [];
        if (teamIds.length > 0) {
          query = query.in('team_id', teamIds);
        } else {
          // No teams, return empty
          setProjects([]);
          setLoading(false);
          return;
        }
      }

      const { data, error } = await query;
      if (error) throw error;
      
      setProjects(data || []);
      if (data && data.length > 0 && !selectedProjectId) {
        setSelectedProjectId(data[0].id);
      }
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to fetch projects',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <DashboardLayout title="Team Chat">
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 h-[calc(100vh-10rem)] overflow-hidden">
        {/* Project List Sidebar */}
        <Card className="lg:col-span-1 shadow-elevated h-full flex flex-col">
          <CardHeader className="flex-shrink-0">
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-primary" />
              Projects
            </CardTitle>
            <CardDescription>Select a project to chat</CardDescription>
          </CardHeader>
          <CardContent className="p-0 flex-1 overflow-hidden">
            <ScrollArea className="h-full">
              {loading ? (
                <div className="p-4 text-center text-muted-foreground">Loading...</div>
              ) : projects.length === 0 ? (
                <div className="p-4 text-center text-muted-foreground">No projects available</div>
              ) : (
                <div className="space-y-1 p-2">
                  {projects.map((project) => (
                    <button
                      key={project.id}
                      onClick={() => setSelectedProjectId(project.id)}
                      className={`w-full text-left p-3 rounded-lg transition-all ${
                        selectedProjectId === project.id
                          ? 'bg-gradient-primary text-primary-foreground shadow-glow'
                          : 'hover:bg-accent'
                      }`}
                    >
                      <div className="font-medium">{project.name}</div>
                      {project.teams && (
                        <div className="text-xs opacity-70 mt-1">
                          {project.teams.name}
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </ScrollArea>
          </CardContent>
        </Card>

        {/* Chat Area */}
        <div className="lg:col-span-3 h-full min-h-0 overflow-hidden">
          {selectedProjectId ? (
            <Card className="shadow-elevated h-full flex flex-col overflow-hidden border-primary/20">
              <CardHeader className="flex-shrink-0 border-b bg-gradient-primary/5">
                <CardTitle className="flex items-center gap-2">
                  <MessageSquare className="h-5 w-5 text-primary" />
                  Project Chat
                </CardTitle>
              </CardHeader>
              <CardContent className="flex-1 min-h-0 p-0 overflow-hidden">
                <EnhancedProjectChat projectId={selectedProjectId} />
              </CardContent>
            </Card>
          ) : (
            <Card className="shadow-elevated h-full flex items-center justify-center">
              <CardContent>
                <div className="text-center text-muted-foreground">
                  <MessageSquare className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>Select a project to start chatting</p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
