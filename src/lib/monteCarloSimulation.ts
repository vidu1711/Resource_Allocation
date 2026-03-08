/**
 * AI What-If Simulation Engine
 * Monte Carlo: run project schedule many times with random task durations and compute completion probability.
 */

export interface SimTask {
  id: string;
  title: string;
  estimated_hours: number;
  /** Min hours (e.g. 0.8 * estimated) */
  min_hours?: number;
  /** Max hours (e.g. 1.5 * estimated) */
  max_hours?: number;
  /** Assignee user_id; if absent in a run, task may be delayed */
  assigned_to?: string | null;
  /** Optional: module/category for heatmap */
  module?: string;
}

export interface SimScenario {
  /** Developer user_ids to treat as absent (their tasks get delay multiplier) */
  absent_developer_ids: string[];
  /** Deadline change: multiplier for deadline (e.g. 1.2 = 20% later) */
  deadline_multiplier: number;
  /** Delay risk multiplier when assignee is absent (e.g. 1.5 = 50% longer) */
  absence_delay_multiplier: number;
}

const DEFAULT_ITERATIONS = 5000;

/**
 * Single run: for each task, sample duration from [min_hours, max_hours], apply absence if needed.
 */
function runSingle(
  tasks: SimTask[],
  scenario: SimScenario,
  random = Math.random
): { totalHours: number; taskHours: Record<string, number> } {
  const taskHours: Record<string, number> = {};

  for (const t of tasks) {
    const min = t.min_hours ?? t.estimated_hours * 0.8;
    const max = t.max_hours ?? t.estimated_hours * 1.5;
    let duration = min + random() * (max - min);

    if (scenario.absent_developer_ids.length && t.assigned_to && scenario.absent_developer_ids.includes(t.assigned_to)) {
      duration *= scenario.absence_delay_multiplier;
    }

    taskHours[t.id] = duration;
  }

  const totalHours = Object.values(taskHours).reduce((a, b) => a + b, 0);
  return { totalHours, taskHours };
}

/**
 * Monte Carlo: run many times, return distribution of total duration and per-task contribution to variance.
 */
export interface MonteCarloResult {
  /** Probability of completing within deadline (hours) */
  completionProbability: number;
  /** Deadline used (hours) */
  deadlineHours: number;
  /** Percentiles of total project duration (hours) */
  p50: number;
  p75: number;
  p90: number;
  p95: number;
  mean: number;
  /** Delay risk: P(total > deadline) */
  delayRisk: number;
  /** By module: mean hours and risk (share of runs where this module exceeded expected) */
  moduleHeatmap: { module: string; meanHours: number; riskScore: number }[];
  /** Number of iterations run */
  iterations: number;
}

export function runMonteCarlo(
  tasks: SimTask[],
  deadlineHours: number,
  scenario: SimScenario,
  iterations: number = DEFAULT_ITERATIONS
): MonteCarloResult {
  const totals: number[] = [];
  const byTask: Record<string, number[]> = {};
  const byModule: Record<string, number[]> = {};

  for (const t of tasks) {
    byTask[t.id] = [];
    const mod = t.module ?? 'Default';
    if (!byModule[mod]) byModule[mod] = [];
  }

  const adjustedDeadline = deadlineHours * scenario.deadline_multiplier;

  for (let i = 0; i < iterations; i++) {
    const { totalHours, taskHours } = runSingle(tasks, scenario);
    totals.push(totalHours);
    for (const [tid, h] of Object.entries(taskHours)) {
      byTask[tid].push(h);
    }
    // Module-level: sum hours per module for this run
    const moduleSums: Record<string, number> = {};
    for (const t of tasks) {
      const mod = t.module ?? 'Default';
      moduleSums[mod] = (moduleSums[mod] ?? 0) + (taskHours[t.id] ?? 0);
    }
    for (const [mod, sum] of Object.entries(moduleSums)) {
      byModule[mod].push(sum);
    }
  }

  totals.sort((a, b) => a - b);
  const completionProbability = totals.filter((t) => t <= adjustedDeadline).length / iterations;
  const delayRisk = 1 - completionProbability;

  const p = (q: number) => totals[Math.min(Math.floor((q / 100) * iterations), iterations - 1)] ?? 0;
  const mean = totals.reduce((a, b) => a + b, 0) / iterations;

  const moduleHeatmap = Object.entries(byModule).map(([module, hours]) => {
    const meanHours = hours.reduce((a, b) => a + b, 0) / iterations;
    const expectedModule = tasks.filter((t) => (t.module ?? 'Default') === module).reduce((s, t) => s + t.estimated_hours, 0);
    const overRuns = hours.filter((h) => h > expectedModule * 1.2).length;
    const riskScore = overRuns / iterations;
    return { module, meanHours, riskScore };
  });

  return {
    completionProbability,
    deadlineHours: adjustedDeadline,
    p50: p(50),
    p75: p(75),
    p90: p(90),
    p95: p(95),
    mean,
    delayRisk,
    moduleHeatmap,
    iterations,
  };
}

/**
 * Simulate "developer absent": set scenario to one dev absent, run Monte Carlo.
 */
export function simulateDeveloperAbsence(
  tasks: SimTask[],
  deadlineHours: number,
  absentUserId: string,
  iterations: number = 2000
): MonteCarloResult {
  return runMonteCarlo(
    tasks,
    deadlineHours,
    {
      absent_developer_ids: [absentUserId],
      deadline_multiplier: 1,
      absence_delay_multiplier: 1.5,
    },
    iterations
  );
}

/**
 * Simulate "deadline change": same schedule, new deadline (e.g. 0.8 = 20% earlier).
 */
export function simulateDeadlineChange(
  tasks: SimTask[],
  newDeadlineHours: number,
  iterations: number = 2000
): MonteCarloResult {
  return runMonteCarlo(
    tasks,
    newDeadlineHours,
    {
      absent_developer_ids: [],
      deadline_multiplier: 1,
      absence_delay_multiplier: 1,
    },
    iterations
  );
}
