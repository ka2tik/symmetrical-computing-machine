/* ============================================================================
 * views/memory-detail.js — full detail modal for a single memory.
 * Shows description, confidence, importance, tags, source, related memories,
 * timeline position, version history, and (for beliefs/opinions) evolution.
 * ============================================================================ */

import { h, icon, esc, fmtDate, fmtDateTime, timeAgo } from '../utils.js';
import { getMemory, TYPE_META, TYPE_COLLECTION, updateMemory, deleteMemory, getAll } from '../memory.js';
import { TYPE_META as META } from '../memory.js';
import { openQuickAdd } from './common.js';
import { confRing } from '../animations.js';

export function openMemoryModal(id) {
  const mem = getMemory(id);
  if (!mem) return;
  const meta = META[mem.type] || { icon: 'spark' };

  const modal = document.createElement('div');
  modal.className = 'modal-backdrop';
  modal.append(buildModalBody(mem));
  document.getElementById('modalRoot').append(modal);
  modal.addEventListener('click', (e) => { if (e.target === modal) modal.remove(); });
}

function buildModalBody(mem) {
  const meta = META[mem.type] || { icon: 'spark' };
  const related = (mem.related || []).map(getMemory).filter(Boolean);
  const all = getAll();
  const body = h('div', { class: 'modal wide' });

  // header
  body.append(h('div', { class: 'modal-head' },
    h('div', { style: 'display:flex;align-items:center;gap:12px' },
      h('div', { class: 'ri-ico', style: 'background:rgba(124,139,255,.14)' }, icon(meta.icon, 16)),
      h('div', {},
        h('div', { class: 'modal-title' }, esc(mem.title)),
        h('div', { class: 'dim', style: 'font-size:12px;margin-top:2px' }, `${mem.type} · ${timeAgo(mem.timelinePosition)} · v${mem.version}`))),
    h('button', { class: 'modal-close', onclick: () => body.closest('.modal-backdrop').remove() }, '✕')));

  // description
  if (mem.description) body.append(h('p', { style: 'font-size:14px;line-height:1.7;color:var(--text-dim)' }, esc(mem.description)));

  // stats row
  const stats = h('div', { class: 'grid grid-4', style: 'margin-top:18px' });
  stats.append(statTile('Confidence', confRing(mem.confidence), 'evolves with evidence'));
  stats.append(statTile('Importance', h('div', { class: 'card-val', style: 'color:var(--accent-3)' }, '★'.repeat(mem.importance || 1)), `${mem.importance || 1}/5`));
  stats.append(statTile('Created', h('div', { style: 'font-size:15px;font-weight:600' }, fmtDate(mem.createdDate)), 'first recorded'));
  stats.append(statTile('Updated', h('div', { style: 'font-size:15px;font-weight:600' }, fmtDate(mem.updatedDate)), timeAgo(mem.updatedDate)));
  body.append(stats);

  // tags + source
  body.append(h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;margin-top:16px;align-items:center' },
    ...(mem.tags || []).map((t) => h('span', { class: 'tag' }, '#' + esc(t))),
    h('span', { class: 'tag neutral' }, 'source: ' + esc(mem.source)),
    h('span', { class: 'tag neutral' }, 'status: ' + esc(mem.status))));

  // belief evolution (if opinion/belief and there are related opinion changes)
  const evolution = evolutionBlock(mem);
  if (evolution) body.append(evolution);

  // related memories
  const relBlock = h('div', { style: 'margin-top:24px' });
  relBlock.append(h('div', { class: 'section-title' }, icon('link', 15), 'Related memories'));
  if (related.length) {
    const grid = h('div', { class: 'grid grid-2' });
    for (const r of related) {
      grid.append(h('div', { class: 'row-item', style: 'cursor:pointer', onclick: () => openMemoryModal(r.id) },
        h('div', { class: 'ri-ico' }, icon(META[r.type]?.icon || 'spark', 16)),
        h('div', { class: 'ri-main' },
          h('div', { class: 'ri-title' }, esc(r.title)),
          h('div', { class: 'ri-sub' }, `${r.type} · ↯${r.confidence}%`))));
    }
    relBlock.append(grid);
  } else {
    relBlock.append(h('div', { class: 'dim', style: 'font-size:13px' }, 'No linked memories yet. Link this to another memory to grow the graph.'));
  }
  const addLink = h('button', { class: 'btn sm mt-8', onclick: () => pickRelation(mem.id) }, '+ Link memory');
  relBlock.append(addLink);
  body.append(relBlock);

  // version history
  const versions = mem.versions || [];
  if (versions.length) {
    const vBlock = h('div', { style: 'margin-top:24px' });
    vBlock.append(h('div', { class: 'section-title' }, icon('history', 15), `Version history (${versions.length})`));
    const list = h('div', { style: 'display:flex;flex-direction:column;gap:6px' });
    for (const v of [...versions].reverse()) {
      list.append(h('div', { style: 'display:flex;align-items:center;gap:12px;font-size:13px;padding:8px 12px;border-radius:10px;background:rgba(255,255,255,.02)' },
        h('span', { class: 'version-chip' }, 'v' + v.version),
        h('span', { style: 'flex:1;color:var(--text-dim)' }, esc(v.note || 'Updated')),
        h('span', { class: 'muted', style: 'font-size:11px' }, fmtDateTime(v.changedAt)),
        h('button', { class: 'btn sm ghost', onclick: () => restoreVersion(mem.id, v, modal) }, 'Restore')));
    }
    vBlock.append(list);
    body.append(vBlock);
  }

  // actions
  const actions = h('div', { class: 'modal-foot' });
  actions.append(h('button', { class: 'btn danger', onclick: () => { if (confirm(`Delete "${mem.title}"?`)) { deleteMemory(mem.id); body.closest('.modal-backdrop').remove(); } } }, icon('trash', 15), 'Delete'));
  actions.append(h('button', { class: 'btn', onclick: () => openEdit(mem.id, body.closest('.modal-backdrop')) }, icon('edit', 15), 'Edit'));
  actions.append(h('button', { class: 'btn primary', onclick: () => openQuickAdd({ related: [mem.id] }) }, icon('plus', 15), 'New linked memory'));
  body.append(actions);

  return body;
}

function statTile(label, val, sub) {
  return h('div', { class: 'card', style: 'padding:16px' },
    h('div', { class: 'card-title', style: 'margin-bottom:10px' }, label),
    val,
    h('div', { class: 'card-sub' }, sub));
}

function evolutionBlock(mem) {
  if (mem.type !== 'Opinion' && mem.type !== 'Belief') return null;
  const all = getAll();
  const sameTopic = all.filter((m) =>
    (m.type === 'Opinion' || m.type === 'Belief') && m.id !== mem.id &&
    ((mem.tags || []).some((t) => (m.tags || []).includes(t)) || m.meta?.topic === mem.meta?.topic));
  if (!sameTopic.length) return null;
  const block = h('div', { style: 'margin-top:24px' });
  block.append(h('div', { class: 'section-title' }, icon('spark', 15), 'Belief evolution'));
  const chain = [mem, ...sameTopic].sort((a, b) => new Date(a.createdDate) - new Date(b.createdDate));
  const rows = h('div', { style: 'display:flex;flex-direction:column;gap:4px' });
  for (let i = 0; i < chain.length; i++) {
    const c = chain[i];
    const row = h('div', { class: 'evolve-row' },
      h('span', { class: 'evolve-dot' }),
      h('div', { style: 'flex:1' },
        h('div', { style: 'font-size:13px;font-weight:500' }, esc(c.title)),
        h('div', { class: 'evolve-date' }, `v${c.version} · ${c.confidence}% confidence · ${fmtDate(c.createdDate)}`)),
      h('span', { class: 'tag neutral' }, `${Math.abs(c.confidence)}%`));
    if (i < chain.length - 1) row.style.marginBottom = '6px';
    rows.append(row);
  }
  block.append(rows);
  block.append(h('div', { style: 'font-size:12px;color:var(--text-faint);margin-top:8px' },
    'Beliefs evolve — the old view is preserved, never overwritten.'));
  return block;
}

function pickRelation(id) {
  const modal = document.createElement('div');
  modal.className = 'modal-backdrop';
  const candidates = getAll().filter((m) => m.id !== id && !(m.related || []).includes(id));
  const list = h('div', { class: 'modal', style: 'width:min(520px,100%)' },
    h('div', { class: 'modal-head' },
      h('div', { class: 'modal-title' }, 'Link to another memory'),
      h('button', { class: 'modal-close', onclick: () => modal.remove() }, '✕')));
  const search = h('input', { class: 'input', placeholder: 'Search memories…', style: 'margin-bottom:12px' });
  const box = h('div', { style: 'max-height:340px;overflow-y:auto;display:flex;flex-direction:column;gap:6px' });
  function render(q) {
    box.innerHTML = '';
    const src = candidates.filter((m) => !q || `${m.title} ${m.description}`.toLowerCase().includes(q));
    for (const c of src) {
      box.append(h('div', { class: 'row-item', style: 'cursor:pointer', onclick: () => { updateMemory(id, { related: [...new Set([...(getMemory(id).related || []), c.id])] }, 'Linked to ' + c.title); modal.remove(); } },
        h('div', { class: 'ri-ico' }, icon(META[c.type]?.icon || 'spark', 16)),
        h('div', { class: 'ri-main' },
          h('div', { class: 'ri-title' }, esc(c.title)),
          h('div', { class: 'ri-sub' }, `${c.type}`))));
    }
  }
  search.oninput = () => render(search.value.toLowerCase().trim());
  render('');
  list.append(search, box);
  modal.append(list);
  document.getElementById('modalRoot').append(modal);
  modal.addEventListener('click', (e) => { if (e.target === modal) modal.remove(); });
}

function restoreVersion(id, version, modalEl) {
  if (confirm(`Restore to version ${version.version}? The current version will be kept as history.`)) {
    const snap = version.snapshot;
    updateMemory(id, { title: snap.title, description: snap.description, confidence: snap.confidence, importance: snap.importance, tags: snap.tags, status: snap.status }, `Restored to v${version.version}`);
    modalEl.remove();
  }
}

function openEdit(id, modalBackdrop) {
  const mem = getMemory(id);
  const types = Object.keys(META).sort();
  const body = h('div', { class: 'modal wide' });
  body.append(h('div', { class: 'modal-head' },
    h('div', { class: 'modal-title' }, 'Edit memory'),
    h('button', { class: 'modal-close', onclick: () => body.closest('.modal-backdrop').remove() }, '✕')));
  const title = h('input', { class: 'input', value: mem.title });
  const type = h('select', { class: 'select' }, ...types.map((t) => h('option', { value: t, selected: t === mem.type ? '' : null }, t)));
  const desc = h('textarea', { class: 'textarea' }, mem.description);
  const conf = h('input', { type: 'range', min: '5', max: '100', value: mem.confidence });
  const imp = h('input', { type: 'range', min: '1', max: '5', value: mem.importance });
  const tags = h('input', { class: 'input', value: (mem.tags || []).join(', ') });
  body.append(
    h('div', { class: 'field' }, h('label', {}, 'Title'), title),
    h('div', { class: 'form-row' },
      h('div', { class: 'field' }, h('label', {}, 'Type'), type),
      h('div', { class: 'field' }, h('label', {}, 'Confidence: ' + mem.confidence + '%'), conf)),
    h('div', { class: 'field' }, h('label', {}, 'Description'), desc),
    h('div', { class: 'field' }, h('label', {}, 'Tags (comma separated)'), tags),
    h('div', { class: 'modal-foot' },
      h('button', { class: 'btn ghost', onclick: () => body.closest('.modal-backdrop').remove() }, 'Cancel'),
      h('button', { class: 'btn primary', onclick: () => {
        updateMemory(id, {
          title: title.value.trim() || mem.title,
          type: type.value,
          description: desc.value,
          confidence: +conf.value,
          importance: +imp.value,
          tags: tags.value.split(',').map((t) => t.trim()).filter(Boolean),
        }, 'Manual edit');
        body.closest('.modal-backdrop').remove();
        openMemoryModal(id);
      } }, 'Save changes')));
  modalBackdrop.innerHTML = '';
  modalBackdrop.append(body);
}

export { TYPE_META };
