/* ============================================================================
 * views/memory.js — browse and search the full memory store, grouped by type.
 * ============================================================================ */

import { h, icon, esc } from '../utils.js';
import { getAll, stats, TYPE_META, TYPES } from '../memory.js';
import { memoryCard, memoryRow, emptyState, openQuickAdd } from './common.js';

let query = '';
let typeFilter = 'All';

export function render(container) {
  container.innerHTML = '';
  const view = h('div', { class: 'view-in' });
  view.append(h('div', { class: 'page-title' }, 'Memory'));
  view.append(h('div', { class: 'page-sub' }, 'Everything the brain remembers, organized and versioned. Nothing is ever overwritten.'));

  // toolbar
  const toolbar = h('div', { style: 'display:flex;gap:12px;align-items:center;margin-bottom:18px' },
    h('input', { class: 'input', placeholder: 'Filter memories…', style: 'max-width:320px', value: query, oninput: (e) => { query = e.target.value; draw(view); } }),
    h('select', { class: 'select', style: 'max-width:200px', onchange: (e) => { typeFilter = e.target.value; draw(view); } },
      h('option', { value: 'All' }, 'All types'),
      ...TYPES.map((t) => h('option', { value: t }, t))),
    h('button', { class: 'btn primary', onclick: () => openQuickAdd() }, icon('plus', 15), 'New memory'));
  view.append(toolbar);

  const body = h('div', {});
  view.append(body);
  container.append(view);
  draw(view);
  return { refresh: () => draw(view) };
}

function draw(view) {
  let body = view.querySelector('#memBody');
  if (!body) { body = h('div', { id: 'memBody' }); view.append(body); }
  body.innerHTML = '';
  let all = getAll();
  if (typeFilter !== 'All') all = all.filter((m) => m.type === typeFilter);
  if (query.trim()) {
    const q = query.toLowerCase();
    all = all.filter((m) => `${m.title} ${m.description} ${(m.tags || []).join(' ')} ${m.type}`.toLowerCase().includes(q));
  }
  const st = stats();
  const groups = new Map();
  for (const m of all) {
    if (!groups.has(m.type)) groups.set(m.type, []);
    groups.get(m.type).push(m);
  }
  const order = [...groups.keys()].sort((a, b) => groups.get(b).length - groups.get(a).length);
  if (!order.length) {
    body.append(emptyState('memory', query ? 'No matching memories' : 'Memory is empty', query ? 'Try a different search.' : 'Capture your first memory to begin.', h('button', { class: 'btn primary', onclick: () => openQuickAdd() }, 'Capture memory')));
    return;
  }
  for (const type of order) {
    const items = groups.get(type);
    const meta = TYPE_META[type] || {};
    const grp = h('div', { style: 'margin-bottom:26px' });
    grp.append(h('div', { class: 'section-title' },
      icon(meta.icon || 'spark', 15), `${type} `,
      h('span', { class: 'muted' }, `${items.length} · ${Math.round(items.reduce((s, m) => s + m.confidence, 0) / items.length)}% avg`)));
    const grid = h('div', { class: 'grid grid-3' });
    for (const m of items) grid.append(memoryCard(m));
    grp.append(grid);
    body.append(grp);
  }
}

export default { render };
