/**
 * Ethical & Bias-Aware Task Assignment
 * Weighted Scoring: Score = (Skill Match × w1) + (Learning Need × w2) + (Fairness Bonus × w2) − (Current Workload × w4)
 */

export const DEFAULT_WEIGHTS = {
  skillMatch: 0.35,
  learningNeed: 0.25,
  fairnessBonus: 0.25,
  workloadPenalty: 0.15,
} as const;

export interface MemberForScoring {
  id: string;
  full_name: string;
  role: string;
  /** 1-5 proficiency scale */
  skills: { skill_id: string; skill_name: string; proficiency: number; years_experience?: number }[];
  /** Total estimated hours currently assigned (pending + in_progress) */
  currentWorkloadHours: number;
  /** Count of high/critical priority tasks assigned historically (for fairness) */
  highPriorityTaskCount: number;
  /** Is junior (team_member with low experience) for learning opportunity */
  isJunior: boolean;
  /** Total tasks assigned so far (for fairness distribution) */
  totalTasksAssigned: number;
}

export interface TaskForScoring {
  id: string;
  title: string;
  priority: string;
  estimated_hours?: number | null;
  /** Skill IDs required for this task (from task_required_skills or inferred) */
  required_skill_ids: string[];
}

/**
 * Skill match: 0-1 based on required skills vs member skills (proficiency/5).
 * If no required skills, use 0.5 neutral.
 */
export function computeSkillMatch(
  member: MemberForScoring,
  task: TaskForScoring
): number {
  if (task.required_skill_ids.length === 0) return 0.5;
  let total = 0;
  let count = 0;
  for (const skillId of task.required_skill_ids) {
    const userSkill = member.skills.find((s) => s.skill_id === skillId);
    if (userSkill) {
      total += userSkill.proficiency / 5;
      count++;
    }
  }
  if (count === 0) return 0.2; // No matching skills: low match
  return Math.min(1, total / task.required_skill_ids.length);
}

/**
 * Learning need: higher for juniors when task has some skill gap (stretch assignment).
 * 0-1 scale: junior with room to grow on this task = higher.
 */
export function computeLearningNeed(
  member: MemberForScoring,
  task: TaskForScoring
): number {
  if (!member.isJunior) return 0.1; // Senior: minimal "learning" score
  if (task.required_skill_ids.length === 0) return 0.3;
  const match = computeSkillMatch(member, task);
  // Sweet spot: some match but not full (0.3–0.7 match = learning opportunity)
  if (match >= 0.2 && match <= 0.8) return 0.7;
  if (match < 0.2) return 0.4; // Too much gap
  return 0.2; // Already strong match
}

/**
 * Fairness bonus: inverse of (tasks assigned so far / max tasks any member has).
 * So less-assigned members get higher bonus. Normalized 0-1.
 */
export function computeFairnessBonus(
  member: MemberForScoring,
  allMembers: MemberForScoring[]
): number {
  const maxTasks = Math.max(...allMembers.map((m) => m.totalTasksAssigned), 1);
  const ratio = member.totalTasksAssigned / maxTasks;
  return 1 - ratio; // 0 when member has most tasks, 1 when has fewest
}

/**
 * Workload penalty: normalized 0-1 by capacity (e.g. 160 hrs/month = 100%).
 * Higher current workload = higher penalty.
 */
const HOURS_CAPACITY_PER_MONTH = 160;

export function computeWorkloadPenalty(member: MemberForScoring): number {
  const utilization = member.currentWorkloadHours / HOURS_CAPACITY_PER_MONTH;
  return Math.min(1, Math.max(0, utilization)); // 0-1
}

export interface ScoredMember {
  member: MemberForScoring;
  score: number;
  skillMatch: number;
  learningNeed: number;
  fairnessBonus: number;
  workloadPenalty: number;
  breakdown: string;
}

/**
 * Weighted score (higher = better assignee).
 * Score = (Skill Match × w1) + (Learning Need × w2) + (Fairness Bonus × w3) − (Current Workload × w4)
 */
export function scoreMember(
  member: MemberForScoring,
  task: TaskForScoring,
  allMembers: MemberForScoring[],
  weights = DEFAULT_WEIGHTS
): ScoredMember {
  const skillMatch = computeSkillMatch(member, task);
  const learningNeed = computeLearningNeed(member, task);
  const fairnessBonus = computeFairnessBonus(member, allMembers);
  const workloadPenalty = computeWorkloadPenalty(member);

  const score =
    skillMatch * weights.skillMatch +
    learningNeed * weights.learningNeed +
    fairnessBonus * weights.fairnessBonus -
    workloadPenalty * weights.workloadPenalty;

  const breakdown = `Skill: ${(skillMatch * 100).toFixed(0)}%, Learning: ${(learningNeed * 100).toFixed(0)}%, Fairness: ${(fairnessBonus * 100).toFixed(0)}%, Workload: -${(workloadPenalty * 100).toFixed(0)}%`;

  return {
    member,
    score,
    skillMatch,
    learningNeed,
    fairnessBonus,
    workloadPenalty,
    breakdown,
  };
}

/**
 * Rank all members by ethical score; return best first.
 */
export function rankCandidates(
  task: TaskForScoring,
  candidates: MemberForScoring[],
  weights = DEFAULT_WEIGHTS
): ScoredMember[] {
  const scored = candidates.map((m) => scoreMember(m, task, candidates, weights));
  return scored.sort((a, b) => b.score - a.score);
}
