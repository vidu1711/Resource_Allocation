import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { LogIn, LogOut } from 'lucide-react';

export function ManualLoginLogout() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);

  const logActivity = async (type: 'login' | 'logout') => {
    if (!profile) return;
    
    setLoading(true);
    try {
      await supabase.from('user_activity_logs').insert({
        user_id: profile.id,
        activity_type: type,
        activity_time: new Date().toISOString(),
      });

      toast({
        title: 'Activity Logged',
        description: `${type === 'login' ? 'Login' : 'Logout'} recorded successfully`,
      });
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to log activity',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Manual Activity Logging</CardTitle>
        <CardDescription>
          Record your login and logout times manually
        </CardDescription>
      </CardHeader>
      <CardContent className="flex gap-2">
        <Button 
          onClick={() => logActivity('login')} 
          disabled={loading}
          className="flex-1"
        >
          <LogIn className="mr-2 h-4 w-4" />
          Log Login
        </Button>
        <Button 
          onClick={() => logActivity('logout')} 
          disabled={loading}
          variant="outline"
          className="flex-1"
        >
          <LogOut className="mr-2 h-4 w-4" />
          Log Logout
        </Button>
      </CardContent>
    </Card>
  );
}
