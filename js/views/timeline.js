/* ============================================================================
 * views/timeline.js — the master chronological timeline with filtering.
 * ============================================================================ */

import { h, icon, esc, fmtDate } from '../utils.js';
import { timelineEvents, timelineTypes, evolutionEvents, eventClass } from '../timeline.js';
import { TYPE_META } from '../memory.js';
import { openMemoryModal } from './memory-detail.js';
import { emptyState } from './common.js';

let currentType = 'All';

export function render(container) {
  container.innerHTML = '';
  const view = h('div', { class: 'view-in' });
  view.append(h('div', { class: 'page-title' }, 'Timeline'));
  view.append(h('div', { class: 'page-sub' }, 'Every idea, project, conversation, purchase and opinion change — on one master line.'));

  const types = timelineTypes();
  const filter = h('div', { class: 'filter-bar' },
    pill('All', 'All'),
    ...types.map((t) => pill(t, t)));
  view.append(filter);

  const body = h('div', {}, '');
  view.append(body);
  container.append(view);
  viewsTimelineBody = body;
  draw(body);
  return { refresh: () => draw(body) };
}

function pill(label, value) {
  const p = h('button', { class: 'filter-pill' + (currentType === value ? ' active' : ''), onclick: () => { currentType = value; document.querySelectorAll('.filter-pill').forEach((x) => x.classList.remove('active')); p.classList.add('active'); renderContent(); } }, label);
  return p;
}
/** Render into the active body — stored on the module. */
function renderContent() { if (viewsTimelineBody) draw(viewsTimelineBody); }
let viewsTimelineBody = null;

function draw(container) {
  container.innerHTML = '';
  const events = timelineEvents();
  const evolutions = evolutionEvents();
  let items = events;
  if (currentType !== 'All') items = items.filter((m) => m.type === currentType);
  const allItems = [...items, ...(currentType === 'All' ? evolutions : [])]
    .sort((a, b) => new Date(b.timelinePosition) - new Date(a.timelinePosition));

  if (!allItems.length) {
    container.append(emptyState('timeline', 'Nothing here yet', currentType === 'All' ? 'Capture any memory and it will appear on this timeline.' : `No ${currentType} memories yet.`));
    return;
  }
  const tl = h('div', { class: 'timeline' });
  for (const it of allItems) {
    if (it._evolution) {
      tl.append(h('div', { class: 'tl-item ev-belief' },
        h('div', { class: 'tl-date' }, fmtDate(it.timelinePosition) + ' · opinion change'),
        h('div', { class: 'tl-card card' },
          h('div', { style: 'display:flex;align-items:center;gap:10px' }, icon('spark', 16), h('div', { style: 'font-weight:600' }, esc(it.title)),
            h('span', { class: 'tag' }, `↯${it.from.confidence}% → ↯${it.to.confidence}%`)),
          h('div', { style: 'font-size:12px;color:var(--text-faint);margin-top:6px' }, 'Old view preserved · ' + fmtDate(it.from.timelinePosition) + ' → ' + fmtDate(it.to.timelinePosition)))));
      continue;
    }
    const meta = TYPE_META[it.type] || {};
    tl.append(h('div', { class: 'tl-item ' + eventClass(it) },
      h('div', { class: 'tl-date' }, fmtDate(it.timelinePosition) + ' · ' + it.type + ' · ↯' + it.confidence + '%'),
      h('div', { class: 'tl-card card interactive', onclick: () => openMemoryModal(it.id) },
        h('div', { style: 'display:flex;align-items:center;gap:10px' },
          h('div', { class: 'ri-ico' }, icon(meta.icon || 'spark', 16)),
          h('div', { style: 'font-weight:600;font-size:14px' }, esc(it.title))),
        it.description ? h('div', { style: 'font-size:13px;color:var(--text-dim);margin-top:6px' }, esc(it.description.slice(0, 140))) : null)));
  }
  container.append(tl);
}

export default { render };
