/* ============================================================================
 * views/settings.js — preferences, storage health, backup/restore, and a
 * future-ready integrations panel.
 * ============================================================================ */

import { h, icon, esc, downloadJSON, toast } from '../utils.js';
import { getFile, setFile, getStorageInfo, exportBrain, importBrain, wipeAll, FILE_NAMES } from '../storage.js';
import { stats } from '../memory.js';

export function render(container) {
  container.innerHTML = '';
  const settings = getFile('settings');
  const view = h('div', { class: 'view-in' });

  view.append(h('div', { class: 'page-title' }, 'Settings'));
  view.append(h('div', { class: 'page-sub' }, 'Preferences, storage health, backups, and integration slots for the future.'));

  // Storage health
  const info = getStorageInfo();
  const st = stats();
  view.append(h('div', { class: 'card', style: 'margin-bottom:18px' },
    h('div', { class: 'card-title', style: 'margin-bottom:14px' }, icon('database', 15), 'Storage health'),
    h('div', { class: 'quick-stats' },
      stat('Data files', FILE_NAMES.length + ' files', 'var(--accent)'),
      stat('Memories', st.total, 'var(--accent-2)'),
      stat('History entries', getFile('history').length, 'var(--green)'),
      stat('Size', info.kb + ' KB', 'var(--accent-3)'))));

  // Backup
  view.append(h('div', { class: 'card', style: 'margin-bottom:18px' },
    h('div', { class: 'card-title', style: 'margin-bottom:14px' }, icon('download', 15), 'Backup & restore'),
    h('div', { style: 'font-size:13px;color:var(--text-dim);margin-bottom:14px' }, 'Everything lives in your browser as separate JSON files with full version history. Export a backup, or restore one anytime.'),
    h('div', { style: 'display:flex;gap:10px;flex-wrap:wrap' },
      h('button', { class: 'btn primary', onclick: () => { downloadJSON('synapse-brain.json', exportBrain()); toast('Backup exported', 'success'); } }, icon('download', 15), 'Export backup'),
      h('button', { class: 'btn', onclick: () => importFile() }, icon('upload', 15), 'Restore backup'),
      h('button', { class: 'btn danger', onclick: () => { if (confirm('Wipe the entire brain? This cannot be undone.')) { wipeAll(); toast('Brain wiped'); setTimeout(() => location.reload(), 600); } } }, icon('trash', 15), 'Wipe all data'))));

  // Chat default mode
  view.append(h('div', { class: 'card', style: 'margin-bottom:18px' },
    h('div', { class: 'card-title', style: 'margin-bottom:14px' }, icon('chat', 15), 'Preferences'),
    h('div', { style: 'display:flex;flex-direction:column;gap:14px' },
      field('Default chat mode', h('select', { class: 'select', style: 'max-width:240px', onchange: (e) => { settings.chatMode = e.target.value; setFile('settings', settings); toast('Saved', 'success'); } },
        ['assistant', 'memory-search', 'respond-as-me', 'advisor', 'reflect'].map((m) => h('option', { value: m, selected: settings.chatMode === m ? '' : null }, m))))),
      field('App theme', h('div', { style: 'display:flex;gap:10px' },
        h('button', { class: 'btn' + (settings.theme === 'dark' ? ' primary' : ''), onclick: () => { settings.theme = 'dark'; setFile('settings', settings); } }, 'Dark'),
        h('button', { class: 'btn', onclick: () => toast('Light theme coming soon') }, 'Light')))));

  // Future integrations
  view.append(h('div', { class: 'card' },
    h('div', { class: 'card-title', style: 'margin-bottom:6px' }, icon('puzzle', 15), 'Future integrations'),
    h('div', { style: 'font-size:12px;color:var(--text-faint);margin-bottom:16px' }, 'Designed so data sources can plug in later — Spotify, GitHub, Calendar, Email, Voice, Local LLM, browser extension and more.'),
    h('div', { class: 'quick-stats' },
      ...['github', 'music', 'calendar', 'mail', 'mic', 'zap'].map((ic) => h('div', { class: 'quick-stat', style: 'opacity:.7' },
        h('div', { style: 'display:flex;align-items:center;gap:8px;color:var(--text-dim)' }, icon(ic, 18), 'Available'))))));

  container.append(view);
  return { refresh: render };
}
function stat(lbl, v, color) { return h('div', { class: 'quick-stat' }, h('div', { class: 'qs-val', style: 'color:' + color }, v), h('div', { class: 'qs-lbl' }, lbl)); }
function field(label, control) { return h('div', { style: 'display:flex;align-items:center;gap:16px' }, h('div', { style: 'width:160px;font-size:13px;color:var(--text-dim)' }, label), control); }

function importFile() {
  const inp = h('input', { type: 'file', accept: '.json', style: 'display:none' });
  inp.onchange = async () => {
    const file = inp.files[0];
    if (!file) return;
    const text = await file.text();
    try {
      importBrain(JSON.parse(text));
      toast('Backup restored', 'success');
      setTimeout(() => location.reload(), 500);
    } catch { toast('Invalid backup file', 'error'); }
  };
  document.body.append(inp);
  inp.click();
  inp.remove();
}

export default { render };
