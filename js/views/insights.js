/* ============================================================================
 * views/insights.js — auto-generated findings about the person.
 * ============================================================================ */

import { h, icon, esc } from '../utils.js';
import { computeInsights, dashboardMetrics } from '../insights.js';
import { stats } from '../memory.js';

export function render(container) {
  container.innerHTML = '';
  const view = h('div', { class: 'view-in' });
  view.append(h('div', { class: 'page-title' }, 'Insights'));
  view.append(h('div', { class: 'page-sub' }, 'Patterns the brain has discovered about you — generated automatically from your memories.'));

  const m = dashboardMetrics();
  view.append(h('div', { class: 'ins-metrics' },
    metric('Memories', m.total), metric('Avg confidence', m.avgConfidence + '%'),
    metric('Insights', m.insights), metric('Focus', m.topFocus?.tag || '—')));

  const insights = computeInsights();
  const grid = h('div', { class: 'grid grid-2', style: 'margin-top:18px' });
  if (!insights.length) {
    grid.append(h('div', { class: 'card', style: 'grid-column:1/-1' },
      h('div', { style: 'text-align:center;padding:40px;color:var(--text-faint)' }, 'Capture more memories — ideas, opinions, goals, coding sessions — and the brain will start finding your patterns here.')));
  } else {
    for (const ins of insights) grid.append(insightCard(ins));
  }
  view.append(grid);
  container.append(view);
  return { refresh: render };
}

function metric(lbl, val) {
  return h('div', { class: 'card ins-metric' },
    h('div', { class: 'im-val' }, val),
    h('div', { class: 'im-lbl' }, lbl));
}

function insightCard(ins) {
  const trendClass = ins.trend === 'up' ? 'trend-up' : (ins.trend === 'down' ? 'trend-down' : 'trend-flat');
  return h('div', { class: 'insight', dataset: { reveal: '' } },
    h('div', { class: 'ins-ico' }, icon(ins.icon, 18)),
    h('div', { style: 'flex:1' },
      h('div', { class: 'ins-title' }, esc(ins.title)),
      h('div', { class: 'ins-body' }, esc(ins.body)),
      h('div', { class: 'ins-trend ' + trendClass },
        ins.trend === 'up' ? '▲ rising' : (ins.trend === 'down' ? '▼ declining' : '◆ steady'),
        ' · strength ' + '●'.repeat(Math.min(5, ins.strength || 1)))));
}

export default { render };
