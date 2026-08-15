/* ============================================================================
 * views/common.js — shared building blocks for all views:
 * memory cards, the memory detail modal, the quick-add modal, empty states.
 * ============================================================================ */

import { h, icon, fmtDate, timeAgo, esc } from '../utils.js';
import { TYPE_META, TYPE_COLLECTION, deleteMemory } from '../memory.js';
import { openMemoryModal } from './memory-detail.js';

/** Render a compact memory card. `onOpen(id)` customizes navigation. */
export function memoryCard(mem, opts = {}) {
  const meta = TYPE_META[mem.type] || { icon: 'spark', imp: 3 };
  const card = h('div', { class: 'card interactive', dataset: { reveal: '' }, onclick: () => (opts.onOpen || openMemoryModal)(mem.id) },
    h('div', { class: 'card-head' },
      h('span', { class: 'type-badge ' + typeClass(mem.type) }, mem.type),
      h('span', { class: 'muted', style: 'font-size:11px' }, fmtDate(mem.timelinePosition))),
    h('div', { style: 'display:flex;gap:12px;align-items:center;margin-top:4px' },
      h('div', { class: 'ri-ico' }, icon(meta.icon, 16)),
      h('div', { style: 'min-width:0' },
        h('div', { class: 'ri-title' }, esc(mem.title)),
        h('div', { class: 'ri-sub' }, esc((mem.description || '').slice(0, 80) + (mem.description && mem.description.length > 80 ? '…' : ''))))),
    h('div', { style: 'display:flex;align-items:center;justify-content:space-between;margin-top:14px' },
      h('span', { class: 'tag neutral' }, `↯ ${mem.confidence}%`),
      h('span', { class: 'muted', style: 'font-size:11px' }, '★'.repeat(Math.max(1, mem.importance || 1)) + '·'.repeat(5 - Math.max(1, mem.importance || 1)))),
  );
  return card;
}

export function typeClass(t) {
  const map = {
    'Idea': 't-idea', 'Thought': 't-thought', 'Reflection': 't-thought',
    'Opinion': 't-opinion', 'Belief': 't-belief', 'Goal': 't-goal', 'Task': 't-task',
    'Project': 't-project', 'Fact': 't-fact',
  };
  return map[t] || 'neutral';
}

/** Clickable row-style memory list item. */
export function memoryRow(mem) {
  const meta = TYPE_META[mem.type] || { icon: 'spark' };
  return h('div', { class: 'row-item', onclick: () => openMemoryModal(mem.id), dataset: { reveal: '' } },
    h('div', { class: 'ri-ico' }, icon(meta.icon, 16)),
    h('div', { class: 'ri-main' },
      h('div', { class: 'ri-title' }, esc(mem.title)),
      h('div', { class: 'ri-sub' }, `${mem.type} · ${timeAgo(mem.timelinePosition)}${mem.description ? ' · ' + esc(mem.description.slice(0, 60)) : ''}`)),
    h('span', { class: 'tag neutral' }, `↯${mem.confidence}%`),
  );
}

/** A generic clickable tile for dashboard grids. */
export function dashboardTile({ title, icon: ico, value, sub, color = '', onClick }) {
  return h('div', { class: 'card interactive', onclick: onClick, dataset: { reveal: '' } },
    h('div', { class: 'card-head' },
      h('span', { class: 'card-title' }, icon(ico, 15), title),
      h('span', { style: 'color:' + color, fontSize: '13px' }, '→')),
    h('div', { class: 'card-val' }, value),
    h('div', { class: 'card-sub' }, sub));
}

export function emptyState(ico, title, sub, action) {
  const box = h('div', { class: 'empty' },
    h('div', { class: 'empty-ico' }, icon(ico, 44)),
    h('div', { class: 'empty-title' }, title),
    h('div', {}, sub));
  if (action) box.append(h('div', { class: 'mt-16' }, action));
  return box;
}

export function sectionHeader(title, right, hint) {
  return h('div', { style: 'display:flex;align-items:center;justify-content:space-between;margin-bottom:16px' },
    h('div', { style: 'display:flex;align-items:baseline;gap:10px' },
      h('h2', { class: 'section-title' }, title),
      hint ? h('span', { class: 'muted', style: 'font-weight:500;font-size:13px' }, hint) : null),
    right || null);
}

/** Open the quick-add memory modal. */
export function openQuickAdd({ type = 'Thought', related = [] } = {}) {
  const modal = document.createElement('div');
  modal.className = 'modal-backdrop';
  const types = Object.keys(TYPE_META).sort();
  modal.innerHTML = `
    <div class="modal">
      <div class="modal-head">
        <div class="modal-title">Capture a memory</div>
        <button class="modal-close" data-close>✕</button>
      </div>
      <div class="form-row">
        <div class="field" style="grid-column:1/-1">
          <label>Title *</label>
          <input class="input" id="qTitle" placeholder="e.g. Project Mango idea" />
        </div>
        <div class="field">
          <label>Type</label>
          <select class="select" id="qType">${types.map((t) => `<option value="${esc(t)}" ${t === type ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
        </div>
        <div class="field">
          <label>Importance (1–5)</label>
          <div class="range-wrap"><input type="range" id="qImportance" min="1" max="5" value="3" /><output id="qImpOut">3</output></div>
        </div>
        <div class="field" style="grid-column:1/-1">
          <label>Description</label>
          <textarea class="textarea" id="qDesc" placeholder="Add detail…"></textarea>
        </div>
        <div class="field">
          <label>Confidence %</label>
          <div class="range-wrap"><input type="range" id="qConf" min="5" max="100" value="70" /><output id="qConfOut">70%</output></div>
        </div>
        <div class="field">
          <label>Tags (comma separated)</label>
          <input class="input" id="qTags" placeholder="work, robotics, 2026" />
        </div>
      </div>
      <div class="modal-foot">
        <button class="btn ghost" data-close>Cancel</button>
        <button class="btn primary" id="qSave">Save memory</button>
      </div>
    </div>`;
  document.getElementById('modalRoot').append(modal);
  modal.querySelector('#qClose');
  const imp = modal.querySelector('#qImportance'), impOut = modal.querySelector('#qImpOut');
  const conf = modal.querySelector('#qConf'), confOut = modal.querySelector('#qConfOut');
  imp.oninput = () => impOut.textContent = imp.value;
  conf.oninput = () => confOut.textContent = conf.value + '%';
  modal.addEventListener('click', (e) => { if (e.target === modal || e.target.closest('[data-close]')) modal.remove(); });
  const { addMemory } = requireMemory();
  modal.querySelector('#qSave').onclick = () => {
    const title = modal.querySelector('#qTitle').value.trim();
    if (!title) { modal.querySelector('#qTitle').focus(); return; }
    const type = modal.querySelector('#qType').value;
    addMemory({
      title,
      type,
      description: modal.querySelector('#qDesc').value.trim(),
      importance: +imp.value,
      confidence: +conf.value,
      tags: modal.querySelector('#qTags').value.split(',').map((t) => t.trim()).filter(Boolean),
      related,
    });
    modal.remove();
  };
  setTimeout(() => modal.querySelector('#qTitle').focus(), 50);
}

function requireMemory() { return import('../memory.js'); }
