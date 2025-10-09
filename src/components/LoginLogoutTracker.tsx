import { useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export function LoginLogoutTracker() {
  const { profile } = useAuth();

  useEffect(() => {
    if (!profile) return;

    // Log login activity
    const logActivity = async (type: 'login' | 'logout') => {
      try {
        await supabase.from('user_activity_logs').insert({
          user_id: profile.id,
          activity_type: type,
          activity_time: new Date().toISOString(),
        });
      } catch (error) {
        console.error('Failed to log activity:', error);
      }
    };

    // Log login on mount
    logActivity('login');

    // Log logout on unmount or page close
    const handleBeforeUnload = () => {
      logActivity('logout');
    };

    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      logActivity('logout');
    };
  }, [profile]);

  return null;
}
