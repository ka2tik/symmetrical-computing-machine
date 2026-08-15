/* ============================================================================
 * views/personality.js — the evolving model of the person: traits,
 * preferences, values, vocabulary, and the relationship graph.
 * ============================================================================ */

import { h, icon, esc } from '../utils.js';
import { profile, TRAIT_DEFS, setTrait, setPreference, keywordSignals, domainInterests } from '../personality.js';
import { renderGraph } from '../graph.js';
import { openMemoryModal } from './memory-detail.js';
import { emptyState } from './common.js';

export function render(container) {
  container.innerHTML = '';
  const p = profile();
  const view = h('div', { class: 'view-in' });
  view.append(h('div', { class: 'page-title' }, 'Personality'));
  view.append(h('div', { class: 'page-sub' }, 'A living profile that evolves with every memory you capture.'));

  // trait editor
  const traitCard = h('div', { class: 'card', style: 'margin-bottom:18px' });
  traitCard.append(h('div', { class: 'card-title', style: 'margin-bottom:16px' }, icon('personality', 15), 'Trait model — adjust any trait, the brain keeps the history'));
  const traits = h('div', {}, ...TRAIT_DEFS.map((def) => traitRow(def, p)));
  traitCard.append(traits);
  view.append(traitCard);

  // keyword + preferences
  const grid = h('div', { class: 'grid grid-2', style: 'margin-bottom:18px' });
  grid.append(keywordCard());
  grid.append(prefCard());
  view.append(grid);

  // relationship graph
  const graphCard = h('div', { class: 'card' });
  graphCard.append(h('div', { class: 'card-title', style: 'margin-bottom:6px' }, icon('link', 15), 'Relationship graph — click any node to navigate'));
  const graphWrap = h('div', { class: 'graph-wrap', style: 'height:440px;margin-top:12px' });
  graphCard.append(graphWrap);
  view.append(graphCard);
  container.append(view);
  requestAnimationFrame(() => renderGraph(graphWrap, (node) => {
    if (node.id.startsWith('tag:')) return;
    openMemoryModal(node.id);
  }));
  return { refresh: render };
}

function traitRow(def, p) {
  const val = p.traits[def.id]?.value ?? def.seed;
  const row = h('div', { class: 'trait' },
    h('div', { class: 'trait-label' }, def.label),
    h('div', { class: 'trait-bar' }, h('span', { style: `width:${val}%` })),
    h('div', { class: 'trait-end' }, def.high),
    h('input', { type: 'range', min: '0', max: '100', value: val, style: 'max-width:120px', oninput: (e) => {
      const v = +e.target.value;
      row.querySelector('.trait-bar span').style.width = v + '%';
      setTrait(def.id, v);
    } }));
  return row;
}

function keywordCard() {
  const sig = keywordSignals();
  const doms = domainInterests();
  return h('div', { class: 'card' },
    h('div', { class: 'card-title', style: 'margin-bottom:14px' }, icon('tag', 15), 'Signals the brain tracks'),
    h('div', { class: 'section-title', style: 'font-size:13px' }, 'Recurring themes'),
    sig.length ? h('div', { style: 'display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px' }, ...sig.slice(0, 8).map((s) => h('span', { class: 'tag' }, '#' + esc(s.key), h('span', { style: 'opacity:.6' }, s.count)))) : h('div', { class: 'dim', style: 'font-size:13px;margin-bottom:14px' }, 'No themes yet.'),
    h('div', { class: 'section-title', style: 'font-size:13px' }, 'Domain interests'),
    doms.length ? h('div', {}, ...doms.map((d) => h('div', { class: 'bar-row' },
      h('span', { class: 'bar-label' }, d.label),
      h('div', { class: 'bar-track' }, h('span', { style: `width:${Math.min(100, d.count * 15)}%` })),
      h('span', { class: 'bar-val' }, d.count)))) : h('div', { class: 'dim', style: 'font-size:13px' }, 'No domain signals yet.'));
}

function prefCard() {
  const p = profile();
  const prefs = p.preferences || {};
  const rows = [
    ['music', 'Music', 'Music taste'], ['learning', 'Learning style', 'How you learn'],
    ['technologies', 'Favorite technologies', 'Tech you love'], ['books', 'Favorite books', 'Books'],
    ['movies', 'Favorite movies', 'Movies'], ['career', 'Career goals', 'Career'],
    ['politics', 'Politics', '(optional)'], ['religion', 'Religion', '(optional)'],
  ];
  return h('div', { class: 'card' },
    h('div', { class: 'card-title', style: 'margin-bottom:14px' }, icon('user', 15), 'Preferences & background'),
    h('div', { style: 'display:flex;flex-direction:column;gap:10px' },
      ...rows.map(([key, label, hint]) => {
        const val = prefs[key];
        return h('div', { style: 'display:flex;align-items:center;gap:10px' },
          h('div', { style: 'width:150px;font-size:13px;color:var(--text-dim);flex-shrink:0' }, label),
          h('input', { class: 'input', style: 'flex:1', placeholder: hint, value: val || '', onchange: (e) => setPreference(key, e.target.value) }));
      })));
}

export default { render };
