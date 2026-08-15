/* ============================================================================
 * tasks.js — task helpers: dependencies, progress, deadlines, priorities.
 * ============================================================================ */

import { getList } from './storage.js';
import { updateMemory } from './memory.js';
import { now } from './utils.js';

/** All tasks, optionally filtered to the active set. */
export function allTasks(includeDone = false) {
  return getList('tasks')
    .filter((t) => includeDone || t.status !== 'done')
    .sort((a, b) => priorityWeight(b) - priorityWeight(a));
}

function priorityWeight(t) {
  const prio = { high: 3, medium: 2, low: 1 }[t.meta?.priority] || 0;
  const overdue = t.meta?.deadline && new Date(t.meta.deadline) < new Date() ? 1 : 0;
  return prio * 10 + (t.importance || 0) + overdue;
}

export function setProgress(id, pct) {
  const clamped = Math.max(0, Math.min(100, pct));
  return updateMemory(id, { meta: { ...(getList('tasks').find((t) => t.id === id)?.meta || {}), progress: clamped } }, `Progress → ${clamped}%`);
}

export function toggleDone(id) {
  const t = getList('tasks').find((x) => x.id === id);
  if (!t) return;
  const done = t.status === 'done';
  return updateMemory(id, { status: done ? 'active' : 'done', meta: { ...(t.meta || {}), progress: done ? 0 : 100, completedAt: done ? null : now() } }, done ? 'Reopened task' : 'Completed task');
}

export function taskStats() {
  const all = getList('tasks');
  const open = all.filter((t) => t.status !== 'done');
  const done = all.length - open.length;
  const overdue = open.filter((t) => t.meta?.deadline && new Date(t.meta.deadline) < new Date());
  const high = open.filter((t) => t.meta?.priority === 'high');
  return { total: all.length, open: open.length, done, overdue: overdue.length, high: high.length };
}

export default { allTasks, setProgress, toggleDone, taskStats };
