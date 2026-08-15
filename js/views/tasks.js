/* ============================================================================
 * views/tasks.js — task board: priority, deadline, progress, dependencies,
 * related memories/ideas.
 * ============================================================================ */

import { h, icon, esc, fmtDate } from '../utils.js';
import { allTasks, setProgress, toggleDone, taskStats } from '../tasks.js';
import { byTypes, getMemory, updateMemory } from '../memory.js';
import { openQuickAdd, emptyState, memoryRow } from './common.js';
import { openMemoryModal } from './memory-detail.js';

let filter = 'open';

export function render(container) {
  container.innerHTML = '';
  const view = h('div', { class: 'view-in' });
  view.append(h('div', { class: 'page-title' }, 'Tasks'));
  view.append(h('div', { class: 'page-sub' }, 'Prioritized work with deadlines, progress, dependencies and linked memories.'));

  view.append(h('div', { style: 'display:flex;gap:10px;margin-bottom:18px' },
    h('button', { class: 'btn primary', onclick: () => openQuickAdd({ type: 'Task' }) }, icon('plus', 15), 'New task')));

  const stats = taskStats();
  view.append(h('div', { class: 'quick-stats', style: 'margin-bottom:20px' },
    stat('Open', stats.open, 'var(--accent-3)'), stat('Done', stats.done, 'var(--green)'),
    stat('High priority', stats.high, 'var(--pink)'), stat('Overdue', stats.overdue, 'var(--red)')));

  const body = h('div', {});
  view.append(body);
  container.append(view);
  draw(body);
  return { refresh: () => draw(body) };
}
function stat(lbl, v, color) {
  return h('div', { class: 'quick-stat' }, h('div', { class: 'qs-val', style: 'color:' + color }, v), h('div', { class: 'qs-lbl' }, lbl));
}

function draw(body) {
  body.innerHTML = '';
  const tasks = allTasks();
  if (!tasks.length) { body.append(emptyState('tasks', 'No tasks', 'Create a task with priority and deadline.', h('button', { class: 'btn primary', onclick: () => openQuickAdd({ type: 'Task' }) }, 'New task'))); return; }
  const grid = h('div', { class: 'grid grid-2' });
  for (const t of tasks) grid.append(taskCard(t));
  body.append(grid);
}

function taskCard(t) {
  const prio = t.meta?.priority || 'medium';
  const deadline = t.meta?.deadline;
  const progress = t.meta?.progress ?? 0;
  const overdue = deadline && new Date(deadline) < new Date() && t.status !== 'done';
  const deps = (t.meta?.dependencies || []).map(getMemory).filter(Boolean);
  const linkedIdeas = (t.related || []).map(getMemory).filter(Boolean);
  const card = h('div', { class: 'card', dataset: { reveal: '' } },
    h('div', { style: 'display:flex;align-items:center;justify-content:space-between' },
      h('span', { class: 'type-badge t-task' }, prio.toUpperCase() + ' priority'),
      h('div', { style: 'display:flex;gap:8px' },
        h('button', { class: 'btn sm ghost', onclick: () => setProgress(t.id, progress >= 100 ? 0 : 100) }, icon('check', 13), t.status === 'done' ? 'Reopen' : 'Complete'),
        h('button', { class: 'btn sm ghost', onclick: () => openMemoryModal(t.id) }, icon('external', 13), 'Open'))),
    h('div', { class: 'ri-title', style: 'font-size:16px;font-weight:600;margin-top:10px' }, esc(t.title)),
    t.description ? h('div', { style: 'font-size:13px;color:var(--text-dim);margin-top:6px' }, esc(t.description.slice(0, 90))) : null,
    h('div', { style: 'display:flex;gap:16px;margin-top:12px;font-size:12px;color:var(--text-faint)' },
      h('span', {}, icon('clock', 13), ' ', deadline ? fmtDate(deadline) : 'no deadline'),
      overdue ? h('span', { style: 'color:var(--red);font-weight:600' }, '⚠ overdue') : null),
    h('div', { style: 'margin-top:12px' },
      h('div', { class: 'progress' + (progress >= 100 ? ' warm' : ''), style: 'margin-bottom:4px' }, h('span', { style: `width:${progress}%` })),
      h('div', { style: 'display:flex;justify-content:space-between;font-size:11px;color:var(--text-faint)' }, h('span', {}, 'Progress'), h('span', {}, progress + '%'))),
    deps.length ? h('div', { style: 'margin-top:12px' },
      h('div', { style: 'font-size:11px;color:var(--text-faint);margin-bottom:4px' }, 'Depends on'),
      h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' }, ...deps.map((d) => h('span', { class: 'tag neutral' }, d.title)))) : null,
    linkedIdeas.length ? h('div', { style: 'margin-top:10px' },
      h('div', { style: 'font-size:11px;color:var(--text-faint);margin-bottom:4px' }, 'Related memories'),
      h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' }, ...linkedIdeas.map((d) => h('span', { class: 'tag', style: 'cursor:pointer', onclick: () => openMemoryModal(d.id) }, d.title)))) : null);
  return card;
}

export default { render };
