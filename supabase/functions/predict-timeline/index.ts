import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import "https://deno.land/x/xhr@0.1.0/mod.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { taskDescription, teamMembers, projectContext } = await req.json();
    
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY is not configured');
    }

    // Prepare context for AI
    const teamContext = teamMembers.map((member: any) => 
      `${member.full_name} (${member.role}) - Skills: ${member.skills?.join(', ') || 'None'}, Experience: ${member.years_experience || 0} years`
    ).join('\n');

    const prompt = `Analyze this task and predict realistic timeline based on team capabilities:

Task: ${taskDescription}

Team Members:
${teamContext}

Project Context: ${projectContext || 'General project'}

Provide a JSON response with:
1. estimated_hours: Realistic hours needed
2. recommended_member: Best team member for this task (name)
3. reasoning: Brief explanation
4. confidence: High/Medium/Low
5. review_milestones: Array of review points (e.g., ["25% complete", "50% complete", "75% complete"])

Consider:
- Team member skills and experience
- Task complexity
- Realistic work pace (not overtime)
- Review and iteration time`;

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          {
            role: 'system',
            content: 'You are an expert project manager and ML model that predicts accurate task timelines based on team capabilities. Always respond with valid JSON.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('AI API Error:', errorText);
      throw new Error(`AI API error: ${response.status}`);
    }

    const data = await response.json();
    const aiResponse = data.choices[0].message.content;
    
    // Parse JSON from AI response
    let prediction;
    try {
      // Extract JSON from markdown code blocks if present
      const jsonMatch = aiResponse.match(/```json\n?([\s\S]*?)\n?```/) || 
                       aiResponse.match(/\{[\s\S]*\}/);
      const jsonStr = jsonMatch ? (jsonMatch[1] || jsonMatch[0]) : aiResponse;
      prediction = JSON.parse(jsonStr);
    } catch (e) {
      console.error('Failed to parse AI response:', aiResponse);
      // Fallback prediction
      prediction = {
        estimated_hours: 8,
        recommended_member: teamMembers[0]?.full_name || 'Team Member',
        reasoning: 'Based on general project estimates',
        confidence: 'Medium',
        review_milestones: ['50% complete', '100% complete']
      };
    }

    return new Response(JSON.stringify(prediction), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error: any) {
    console.error('Error in predict-timeline:', error);
    return new Response(
      JSON.stringify({ 
        error: error?.message || 'Unknown error',
        estimated_hours: 8,
        recommended_member: 'Team Member',
        reasoning: 'Error occurred during prediction',
        confidence: 'Low',
        review_milestones: ['50% complete']
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
