import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.74.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { taskId } = await req.json();
    
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const lovableApiKey = Deno.env.get('LOVABLE_API_KEY')!;
    
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch task details
    const { data: task, error: taskError } = await supabase
      .from('tasks')
      .select('*, projects(*)')
      .eq('id', taskId)
      .single();

    if (taskError || !task) throw new Error('Task not found');

    // Fetch team members for the project (exclude admins and managers)
    const { data: teamMembers, error: membersError } = await supabase
      .from('team_members')
      .select(`
        user_id,
        profiles:user_id (
          id,
          full_name,
          email,
          role
        )
      `)
      .eq('team_id', task.projects.team_id);

    if (membersError) throw membersError;

    // Filter out admins and managers - they are verifiers/editors, not assignees
    const eligibleMembers = teamMembers?.filter(m => {
      const profile = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles;
      return profile?.role !== 'admin' && profile?.role !== 'manager';
    }) || [];

    // Fetch skills for eligible team members only
    const memberIds = eligibleMembers.map(m => m.user_id);
    const { data: userSkillsData } = await supabase
      .from('user_skills')
      .select(`
        user_id,
        skill_id,
        proficiency,
        years_experience,
        skills (
          name,
          category
        )
      `)
      .in('user_id', memberIds);

    // Map skills to eligible team members
    const teamMembersWithSkills = eligibleMembers.map(member => ({
      ...member,
      user_skills: userSkillsData?.filter(skill => skill.user_id === member.user_id) || []
    }));

    // Fetch current workload for each team member
    const { data: assignments } = await supabase
      .from('task_assignments')
      .select(`
        user_id,
        tasks!inner (
          id,
          status,
          estimated_hours,
          actual_hours
        )
      `)
      .in('user_id', memberIds)
      .in('tasks.status', ['pending', 'in_progress']);

    // Calculate workload for each member
    const workload: Record<string, number> = {};
    assignments?.forEach(assignment => {
      const userId = assignment.user_id;
      const taskData = Array.isArray(assignment.tasks) ? assignment.tasks[0] : assignment.tasks;
      const hours = taskData?.estimated_hours || 0;
      workload[userId] = (workload[userId] || 0) + hours;
    });

    // Prepare AI prompt with member information
    const memberInfo = teamMembersWithSkills.map(member => {
      const skillData = member.user_skills?.map(us => {
        const skillInfo = Array.isArray(us.skills) ? us.skills[0] : us.skills;
        return `${skillInfo?.name || 'Unknown'} (${us.proficiency}/10, ${us.years_experience} years)`;
      }).join(', ') || 'No skills listed';
      
      const profileData = Array.isArray(member.profiles) ? member.profiles[0] : member.profiles;
      
      return {
        id: member.user_id,
        name: profileData?.full_name || 'Unknown',
        skills: skillData,
        currentWorkload: workload[member.user_id] || 0
      };
    });

    const prompt = `You are an AI task allocation expert. Analyze the following task and recommend the best team member to assign it to.

Task Details:
- Title: ${task.title}
- Description: ${task.description || 'No description'}
- Priority: ${task.priority}
- Estimated Hours: ${task.estimated_hours || 'Not estimated'}

Team Members:
${memberInfo.map(m => `
- ${m.name} (ID: ${m.id})
  Skills: ${m.skills}
  Current Workload: ${m.currentWorkload} hours
`).join('\n')}

Based on skills match, workload balance, and experience, recommend the best team member.
Respond with ONLY a JSON object in this exact format:
{
  "recommendedMemberId": "user_id_here",
  "reason": "Brief explanation of why this member is the best fit",
  "confidence": 0.85,
  "alternativeMembers": ["user_id_2", "user_id_3"]
}`;

    // Call Lovable AI
    const aiResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${lovableApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { 
            role: 'system', 
            content: 'You are an expert at analyzing team skills and recommending optimal task assignments. Always respond with valid JSON only.' 
          },
          { role: 'user', content: prompt }
        ],
        temperature: 0.7,
      }),
    });

    if (!aiResponse.ok) {
      if (aiResponse.status === 429) {
        return new Response(JSON.stringify({ error: 'Rate limit exceeded. Please try again later.' }), {
          status: 429,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      if (aiResponse.status === 402) {
        return new Response(JSON.stringify({ error: 'AI credits exhausted. Please add funds.' }), {
          status: 402,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      throw new Error('AI service error');
    }

    const aiData = await aiResponse.json();
    const aiText = aiData.choices[0].message.content;
    
    // Parse AI response
    let recommendation;
    try {
      recommendation = JSON.parse(aiText);
    } catch (e) {
      // Try to extract JSON from markdown code blocks
      const jsonMatch = aiText.match(/```json\n([\s\S]*?)\n```/) || aiText.match(/```\n([\s\S]*?)\n```/);
      if (jsonMatch) {
        recommendation = JSON.parse(jsonMatch[1]);
      } else {
        throw new Error('Failed to parse AI response');
      }
    }

    // Get recommended member details
    const recommendedMember = teamMembersWithSkills.find(m => m.user_id === recommendation.recommendedMemberId);
    const recommendedProfile = Array.isArray(recommendedMember?.profiles) 
      ? recommendedMember.profiles[0] 
      : recommendedMember?.profiles;

    // Fetch role from profiles table
    const { data: profileData } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', recommendation.recommendedMemberId)
      .single();

    return new Response(
      JSON.stringify({
        recommendedMember: {
          id: recommendation.recommendedMemberId,
          full_name: recommendedProfile?.full_name || 'Unknown',
          email: recommendedProfile?.email || '',
          role: profileData?.role || 'team_member',
        },
        reasoning: recommendation.reason,
        confidence: recommendation.confidence,
        taskDetails: {
          title: task.title,
          priority: task.priority,
          estimatedHours: task.estimated_hours,
        },
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error: any) {
    console.error('Error in ai-task-allocator:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
