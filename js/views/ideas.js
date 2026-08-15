/* ============================================================================
 * views/ideas.js — Ideation space. Separates Ideas, Questions, Dreams and
 * Random Notes, and lets any item graduate into a Task, Project, Research or
 * Goal.
 * ============================================================================ */

import { h, icon, esc, fmtDate } from '../utils.js';
import { byTypes, updateMemory, TYPE_META } from '../memory.js';
import { memoryCard, emptyState, openQuickAdd } from './common.js';

const SUB_TYPES = ['Idea', 'Question', 'Dream', 'Random Note'];

export function render(container) {
  container.innerHTML = '';
  const view = h('div', { class: 'view-in' });
  view.append(h('div', { class: 'page-title' }, 'Ideas'));
  view.append(h('div', { class: 'page-sub' }, 'Capture fast. Every idea can later become a task, project, research question or goal.'));

  const actions = h('div', { style: 'display:flex;gap:10px;margin-bottom:18px;flex-wrap:wrap' },
    h('button', { class: 'btn primary', onclick: () => openQuickAdd({ type: 'Idea' }) }, icon('plus', 15), 'New idea'),
    h('button', { class: 'btn', onclick: () => openQuickAdd({ type: 'Question' }) }, icon('question', 15), 'New question'),
    h('button', { class: 'btn', onclick: () => openQuickAdd({ type: 'Dream' }) }, icon('moon', 15), 'New dream'),
    h('button', { class: 'btn', onclick: () => openQuickAdd({ type: 'Random Note' }) }, icon('layers', 15), 'Random note'));
  view.append(actions);

  let any = false;
  for (const t of SUB_TYPES) {
    const items = byTypes([t]);
    if (items.length) any = true;
    const sec = h('div', { style: 'margin-bottom:26px' });
    sec.append(h('div', { class: 'section-title' }, icon(TYPE_META[t].icon, 15), t, h('span', { class: 'muted' }, `${items.length}`)));
    if (items.length) {
      const grid = h('div', { class: 'grid grid-3' });
      for (const m of items) grid.append(ideaCard(m));
      sec.append(grid);
    } else {
      sec.append(h('div', { class: 'dim', style: 'font-size:13px' }, `No ${t.toLowerCase()}s yet.`));
    }
    view.append(sec);
  }
  if (!any) view.append(h('div', { style: 'margin-top:8px' }, emptyState('ideas', 'Nothing captured yet', 'Capture an idea, question or dream to get started.')));

  container.append(view);
  return { refresh: render };
}

function ideaCard(mem) {
  const card = memoryCard(mem);
  // add graduation actions
  const grad = h('div', { style: 'display:flex;gap:6px;margin-top:12px;flex-wrap:wrap' },
    gradBtn('Task', 'tasks', mem), gradBtn('Project', 'folder', mem), gradBtn('Goal', 'target', mem));
  card.append(grad);
  return card;
}
function gradBtn(label, ico, mem) {
  return h('button', { class: 'btn sm ghost', title: `Turn into ${label}`, onclick: () => {
    updateMemory(mem.id, { type: label, status: 'active' }, `Graduated from ${mem.type} to ${label}`);
  } }, icon(ico, 13), label);
}

export default { render };
