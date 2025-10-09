import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.74.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface UserData {
  email: string;
  full_name: string;
  role: 'admin' | 'manager' | 'team_lead' | 'team_member';
  department?: string;
  years_experience?: number;
  bio?: string;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      }
    );

    const { users } = await req.json() as { users: UserData[] };

    if (!Array.isArray(users) || users.length === 0) {
      return new Response(
        JSON.stringify({ error: 'Invalid users array' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const results = [];

    for (const user of users) {
      try {
        // Validate required fields
        if (!user.email || !user.full_name || !user.role) {
          results.push({
            email: user.email || 'unknown',
            status: 'error',
            message: 'Missing required fields (email, full_name, or role)',
          });
          continue;
        }

        // Validate role
        const validRoles = ['admin', 'manager', 'team_lead', 'team_member'];
        if (!validRoles.includes(user.role)) {
          results.push({
            email: user.email,
            status: 'error',
            message: `Invalid role: ${user.role}`,
          });
          continue;
        }

        // Create user
        const { data: authData, error: authError } = await supabaseClient.auth.admin.createUser({
          email: user.email,
          email_confirm: true,
          user_metadata: {
            full_name: user.full_name,
            role: user.role,
          },
        });

        if (authError) {
          results.push({
            email: user.email,
            status: 'error',
            message: authError.message,
          });
          continue;
        }

        // Update profile with additional information
        if (authData.user) {
          const { error: profileError } = await supabaseClient
            .from('profiles')
            .update({
              department: user.department,
              years_experience: user.years_experience,
              bio: user.bio,
            })
            .eq('id', authData.user.id);

          if (profileError) {
            results.push({
              email: user.email,
              status: 'error',
              message: `User created but profile update failed: ${profileError.message}`,
            });
            continue;
          }
        }

        results.push({
          email: user.email,
          status: 'success',
          message: 'User created successfully',
        });
      } catch (error: any) {
        results.push({
          email: user.email,
          status: 'error',
          message: error.message,
        });
      }
    }

    return new Response(
      JSON.stringify({ results }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error: any) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
