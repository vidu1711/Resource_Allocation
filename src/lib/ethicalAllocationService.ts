/**
 * Fetches data from Supabase and runs ethical (weighted scoring) allocation.
 */
import { supabase } from '@/integrations/supabase/client';
import type { MemberForScoring, TaskForScoring, ScoredMember } from './ethicalAllocation';
import { rankCandidates } from './ethicalAllocation';

export async function fetchTaskForScoring(taskId: string): Promise<TaskForScoring | null> {
  const { data: task, error } = await supabase
    .from('tasks')
    .select('id, title, priority, estimated_hours')
    .eq('id', taskId)
    .single();
  if (error || !task) return null;

  let required_skill_ids: string[] = [];
  const { data: trs } = await supabase
    .from('task_required_skills')
    .select('skill_id')
    .eq('task_id', taskId);
  if (trs?.length) required_skill_ids = trs.map((r) => r.skill_id);

  return {
    id: task.id,
    title: task.title,
    priority: task.priority,
    estimated_hours: task.estimated_hours,
    required_skill_ids,
  };
}

export async function fetchCandidatesForTask(
  taskId: string,
  teamId: string
): Promise<MemberForScoring[]> {
  const { data: task } = await supabase
    .from('tasks')
    .select('project_id, projects(team_id)')
    .eq('id', taskId)
    .single();
  const tid = (task as any)?.projects?.team_id ?? teamId;

  const { data: members } = await supabase
    .from('team_members')
    .select('user_id')
    .eq('team_id', tid);
  const userIds = (members ?? []).map((m) => m.user_id);

  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, full_name, role')
    .in('id', userIds);
  const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));

  const { data: userSkills } = await supabase
    .from('user_skills')
    .select('user_id, skill_id, proficiency, years_experience, skills(name)')
    .in('user_id', userIds);
  const skillsByUser: Record<string, { skill_id: string; skill_name: string; proficiency: number; years_experience?: number }[]> = {};
  for (const us of userSkills ?? []) {
    const skillName = (us as any).skills?.name ?? 'Skill';
    if (!skillsByUser[us.user_id]) skillsByUser[us.user_id] = [];
    skillsByUser[us.user_id].push({
      skill_id: us.skill_id,
      skill_name: skillName,
      proficiency: us.proficiency,
      years_experience: us.years_experience ?? 0,
    });
  }

  const { data: assignments } = await supabase
    .from('task_assignments')
    .select('user_id, task_id')
    .in('user_id', userIds);
  const taskIds = [...new Set((assignments ?? []).map((a) => a.task_id))];
  const { data: tasksForWorkload } = await supabase
    .from('tasks')
    .select('id, estimated_hours, priority, status')
    .in('id', taskIds)
    .in('status', ['pending', 'in_progress']);
  const taskMap = new Map((tasksForWorkload ?? []).map((t) => [t.id, t]));

  const workloadByUser: Record<string, number> = {};
  const highPriorityByUser: Record<string, number> = {};
  const totalTasksByUser: Record<string, number> = {};
  for (const a of assignments ?? []) {
    const t = taskMap.get(a.task_id);
    if (!t) continue;
    const uid = a.user_id;
    const hours = Number(t.estimated_hours ?? 0);
    workloadByUser[uid] = (workloadByUser[uid] ?? 0) + hours;
    totalTasksByUser[uid] = (totalTasksByUser[uid] ?? 0) + 1;
    if (t.priority === 'high' || t.priority === 'critical') {
      highPriorityByUser[uid] = (highPriorityByUser[uid] ?? 0) + 1;
    }
  }

  const candidates: MemberForScoring[] = userIds
    .filter((id) => {
      const p = profileMap.get(id);
      return p && p.role !== 'admin' && p.role !== 'manager';
    })
    .map((id) => {
      const p = profileMap.get(id)!;
      const skills = skillsByUser[id] ?? [];
      const totalExp = skills.reduce((s, sk) => s + (sk.years_experience ?? 0), 0);
      const isJunior = p.role === 'team_member' && totalExp < 3 && skills.length <= 3;
      return {
        id: p.id,
        full_name: p.full_name ?? 'Unknown',
        role: p.role,
        skills,
        currentWorkloadHours: workloadByUser[id] ?? 0,
        highPriorityTaskCount: highPriorityByUser[id] ?? 0,
        isJunior,
        totalTasksAssigned: totalTasksByUser[id] ?? 0,
      };
    });

  return candidates;
}

export async function getEthicalRecommendation(
  taskId: string,
  teamId: string
): Promise<{ task: TaskForScoring; ranked: ScoredMember[] } | null> {
  const task = await fetchTaskForScoring(taskId);
  if (!task) return null;
  const candidates = await fetchCandidatesForTask(taskId, teamId);
  if (candidates.length === 0) return null;
  const ranked = rankCandidates(task, candidates);
  return { task, ranked };
}
