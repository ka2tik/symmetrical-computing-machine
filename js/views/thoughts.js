/* ============================================================================
 * views/thoughts.js — stream of thoughts and reflections.
 * ============================================================================ */

import { h, icon, esc, fmtDate } from '../utils.js';
import { byTypes } from '../memory.js';
import { memoryCard, emptyState, openQuickAdd } from './common.js';

export function render(container) {
  container.innerHTML = '';
  const view = h('div', { class: 'view-in' });
  view.append(h('div', { class: 'page-title' }, 'Thoughts'));
  view.append(h('div', { class: 'page-sub' }, 'A running stream of consciousness — thoughts and reflections over time.'));

  view.append(h('div', { style: 'margin-bottom:18px' },
    h('button', { class: 'btn primary', onclick: () => openQuickAdd({ type: 'Thought' }) }, icon('plus', 15), 'Log a thought')));

  const thoughts = [...byTypes(['Thought']), ...byTypes(['Reflection'])]
    .sort((a, b) => new Date(b.timelinePosition) - new Date(a.timelinePosition));

  if (!thoughts.length) {
    view.append(emptyState('thoughts', 'No thoughts logged', 'Capture fleeting thoughts so the brain can spot your patterns.', h('button', { class: 'btn primary', onclick: () => openQuickAdd({ type: 'Thought' }) }, 'Log a thought')));
  } else {
    const grid = h('div', { class: 'grid grid-2' });
    for (const t of thoughts) grid.append(memoryCard(t));
    view.append(grid);
  }
  container.append(view);
  return { refresh: render };
}

export default { render };
