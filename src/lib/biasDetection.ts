/**
 * Bias Detection System
 * Statistical Threshold Check: If any developer receives more than a defined percentage
 * (e.g. 40%) of high-priority tasks → mark as bias / favoritism.
 */

export const DEFAULT_HIGH_PRIORITY_THRESHOLD = 0.4; // 40%

export interface AllocationRecord {
  user_id: string;
  full_name: string;
  high_priority_count: number;
  total_assigned_count: number;
  critical_count: number;
}

export interface BiasAlert {
  user_id: string;
  full_name: string;
  highPriorityShare: number;
  criticalShare: number;
  totalAssigned: number;
  message: string;
  severity: 'warning' | 'critical';
}

/**
 * Compute each developer's share of high/critical priority tasks.
 * If high_priority_share > threshold → bias.
 */
export function detectBias(
  records: AllocationRecord[],
  threshold: number = DEFAULT_HIGH_PRIORITY_THRESHOLD
): BiasAlert[] {
  const totalHigh = records.reduce((s, r) => s + r.high_priority_count, 0);
  const totalCritical = records.reduce((s, r) => s + r.critical_count, 0);
  const totalAssigned = records.reduce((s, r) => s + r.total_assigned_count, 0);
  if (totalAssigned === 0) return [];

  const alerts: BiasAlert[] = [];

  for (const r of records) {
    if (r.total_assigned_count === 0) continue;

    const highShare = totalHigh > 0 ? r.high_priority_count / totalHigh : 0;
    const criticalShare = totalCritical > 0 ? r.critical_count / totalCritical : 0;

    if (highShare > threshold || criticalShare > threshold) {
      const severity = highShare > 0.5 || criticalShare > 0.5 ? 'critical' : 'warning';
      const message =
        highShare > threshold && criticalShare > threshold
          ? `Receiving ${(highShare * 100).toFixed(0)}% of high-priority and ${(criticalShare * 100).toFixed(0)}% of critical tasks — possible favoritism.`
          : highShare > threshold
            ? `Receiving ${(highShare * 100).toFixed(0)}% of high-priority tasks (threshold ${(threshold * 100).toFixed(0)}%).`
            : `Receiving ${(criticalShare * 100).toFixed(0)}% of critical tasks (threshold ${(threshold * 100).toFixed(0)}%).`;

      alerts.push({
        user_id: r.user_id,
        full_name: r.full_name,
        highPriorityShare: highShare,
        criticalShare,
        totalAssigned: r.total_assigned_count,
        message,
        severity,
      });
    }
  }

  return alerts;
}

/**
 * Build allocation records from raw task_assignments + tasks (e.g. from Supabase).
 */
export function buildAllocationRecords(
  assignments: { user_id: string; full_name?: string }[],
  taskPriorities: Record<string, string> // task_id -> priority
): AllocationRecord[] {
  const byUser: Record<string, { high: number; critical: number; total: number; full_name: string }> = {};

  for (const a of assignments) {
    const uid = a.user_id;
    if (!byUser[uid]) {
      byUser[uid] = { high: 0, critical: 0, total: 0, full_name: a.full_name || 'Unknown' };
    }
    byUser[uid].total += 1;
    const priority = taskPriorities[a.user_id]; // Note: need task_id in assignment; see below
  }

  // If assignments include task_id and we have taskPriorities by task_id:
  // for (const a of assignments) { const p = taskPriorities[a.task_id]; if (p === 'high') byUser[a.user_id].high++; ... }
  // For now return structure expected by detectBias; caller can pass pre-aggregated records.
  return Object.entries(byUser).map(([user_id, v]) => ({
    user_id,
    full_name: v.full_name,
    high_priority_count: v.high,
    total_assigned_count: v.total,
    critical_count: v.critical,
  }));
}

/**
 * Build records from (assignment[], task[]): each assignment has task_id, each task has priority.
 */
export function buildAllocationRecordsFromAssignments(
  assignments: { user_id: string; task_id: string; full_name?: string }[],
  taskIdToPriority: Record<string, string>
): AllocationRecord[] {
  const byUser: Record<string, { high: number; critical: number; total: number; full_name: string }> = {};

  for (const a of assignments) {
    const uid = a.user_id;
    if (!byUser[uid]) {
      byUser[uid] = { high: 0, critical: 0, total: 0, full_name: a.full_name || 'Unknown' };
    }
    byUser[uid].total += 1;
    const priority = taskIdToPriority[a.task_id] || 'medium';
    if (priority === 'high') byUser[uid].high += 1;
    if (priority === 'critical') byUser[uid].critical += 1;
  }

  return Object.entries(byUser).map(([user_id, v]) => ({
    user_id,
    full_name: v.full_name,
    high_priority_count: v.high,
    total_assigned_count: v.total,
    critical_count: v.critical,
  }));
}
