/* ============================================================================
 * main.js — entry point: boot, router, keyboard-first navigation, command
 * palette, global search, and wiring of the shell chrome.
 * ============================================================================ */

import { init, getFile, setFile, getStorageInfo, allMemories } from './storage.js';
import { icon, h, esc, toast } from './utils.js';
import { bus } from './utils.js';
import { stats } from './memory.js';
import { startOnboarding } from './onboarding.js';

// ---- dynamic view loading so every screen is its own module ----
const VIEWS = {
  dashboard: () => import('./views/dashboard.js'),
  memory: () => import('./views/memory.js'),
  timeline: () => import('./views/timeline.js'),
  ideas: () => import('./views/ideas.js'),
  thoughts: () => import('./views/thoughts.js'),
  tasks: () => import('./views/tasks.js'),
  personality: () => import('./views/personality.js'),
  insights: () => import('./views/insights.js'),
  chat: () => import('./views/chat.js'),
  settings: () => import('./views/settings.js'),
};
const ROUTES = ['dashboard', 'memory', 'timeline', 'ideas', 'thoughts', 'tasks', 'personality', 'insights', 'chat', 'settings'];

let currentRoute = 'dashboard';
let viewRef = null;

function setBreadcrumb(title) {
  document.getElementById('breadcrumb').textContent = title[0].toUpperCase() + title.slice(1);
}

/** Programmatic navigation (used by views). */
export function navigate(route) {
  if (!VIEWS[route]) route = 'dashboard';
  currentRoute = route;
  setActiveNav(route);
  setBreadcrumb(route);
  loadView();
}

function setActiveNav(route) {
  document.querySelectorAll('.nav-item').forEach((n) => n.classList.toggle('active', n.dataset.route === route));
}

async function loadView() {
  const container = document.getElementById('view');
  container.innerHTML = '<div class="loading" style="height:80px"></div>';
  const mod = await VIEWS[currentRoute]();
  viewRef = mod.render(container) || null;
  window.scrollTo(0, 0);
}

function wireNav() {
  document.querySelectorAll('.nav-item').forEach((n) => n.addEventListener('click', () => navigate(n.dataset.route)));
}

/* ---------- Global keyboard shortcuts ---------- */
function wireKeyboard() {
  document.addEventListener('keydown', (e) => {
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.key === '/') { e.preventDefault(); openPalette(); }
    else if (e.key.toLowerCase() === 'n' && !e.metaKey) { e.preventDefault(); import('./views/common.js').then((c) => c.openQuickAdd()); }
    else if (e.key === 'Escape') { document.getElementById('paletteRoot').innerHTML = ''; document.getElementById('modalRoot').innerHTML = ''; }
    else if (/^[1-9]$/.test(e.key)) { navigate(ROUTES[+e.key - 1]); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { /* palette nav handled internally */ }
  });
}

/* ---------- Command palette + global search ---------- */
function openPalette() {
  const root = document.getElementById('paletteRoot');
  const bg = h('div', { class: 'palette-backdrop', onclick: () => { if (event.target === bg) root.innerHTML = ''; } });
  const pal = h('div', { class: 'palette' });
  const inp = h('input', { placeholder: 'Search memories, people, projects, dates…' });
  const list = h('div', { class: 'list' });
  const searchBox = h('div', { class: 'palette-search' }, h('span', { style: 'display:grid;place-items:center;color:var(--text-faint)' }, icon('search', 18)), inp);
  const hint = h('div', { class: 'palette-hint' }, h('span', {}, h('kbd', {}, '↑'), h('kbd', {}, '↓'), ' navigate'), h('span', {}, h('kbd', {}, '↵'), ' open'), h('span', {}, h('kbd', {}, 'esc'), ' close'), h('span', {}, 'type to search your brain'));
  pal.append(searchBox, h('div', { class: 'palette-list', id: 'palList' }, list), hint);

  let selected = 0;
  function showResults(results) {
    list.innerHTML = '';
    const items = results.slice(0, 8);
    if (!items.length) { list.append(h('div', { class: 'palette-item', style: 'color:var(--text-faint)' }, 'No results')); return; }
    items.forEach((r, i) => {
      const it = h('div', { class: 'palette-item' + (i === selected ? ' active' : ''), onclick: () => { closeAndOpen(r); } },
        h('span', { class: 'pi-ico' }, icon(r.kind === 'personality' ? 'personality' : (r.memory ? typeIcon(r.memory.type) : 'spark'), 18)),
        h('span', { style: 'flex:1' }, r.kind === 'personality' ? esc(r.label) : esc(r.memory.title)),
        h('span', { class: 'pi-type' }, r.kind === 'personality' ? 'trait' : r.memory.type));
      list.append(it);
    });
  }
  function closeAndOpen(r) {
    root.innerHTML = '';
    if (r.kind === 'memory' && r.memory) import('./views/memory-detail.js').then((m) => m.openMemoryModal(r.memory.id));
    else navigate('personality');
  }
  inp.addEventListener('input', debounced(() => {
    selected = 0;
    import('./search.js').then((s) => showResults(s.search(inp.value)));
  }));
  inp.addEventListener('keydown', (e) => {
    const count = list.querySelectorAll('.palette-item').length;
    if (e.key === 'ArrowDown') { e.preventDefault(); selected = Math.min(count - 1, selected + 1); paint(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); selected = Math.max(0, selected - 1); paint(); }
    else if (e.key === 'Enter') { const el = list.querySelectorAll('.palette-item')[selected]; if (el) el.click(); }
  });
  function paint() { list.querySelectorAll('.palette-item').forEach((el, i) => el.classList.toggle('active', i === selected)); }

  bg.append(pal);
  root.append(bg);
  // show initial content
  import('./search.js').then((s) => showResults(s.search('')));
  setTimeout(() => inp.focus(), 40);
}
function debounced(fn, ms = 120) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
function typeIcon(t) { const m = { Idea: 'ideas', Thought: 'thoughts', Goal: 'target', Project: 'folder', Task: 'tasks', Opinion: 'spark', Belief: 'brain', Fact: 'database', Conversation: 'chat', 'Coding Session': 'code', Habit: 'check', Question: 'question', Dream: 'moon' }; return m[t] || 'spark'; }

/* ---------- Sidebar health widget ---------- */
function updateHealth() {
  const st = stats();
  const bar = document.getElementById('brainHealthBar');
  const pct = document.getElementById('brainHealthPct');
  const count = document.getElementById('brainHealthCount');
  if (!bar || !pct || !count) return;
  const health = Math.min(100, Math.round((st.active * 8) + st.avgConfidence * 0.3));
  bar.style.width = health + '%';
  pct.textContent = health + '%';
  count.textContent = st.active + ' memories';
}
bus.on('storage:change', updateHealth);

/* ---------- avatar (opens profile) ---------- */
function wireAvatar() {
  const p = getFile('personality');
  const a = document.getElementById('avatarBtn');
  a.textContent = (p.name || 'You')[0].toUpperCase();
  a.title = 'Open personality';
  a.addEventListener('click', () => navigate('personality'));
}

/* ---------- topbar wiring ---------- */
function wireTopbar() {
  document.getElementById('searchTrigger').addEventListener('click', openPalette);
  document.getElementById('quickAddBtn').addEventListener('click', () => import('./views/common.js').then((c) => c.openQuickAdd()));
}

/* ---------- boot ---------- */
async function boot() {
  init();
  const meta = getFile('meta');
  wireTopbar();
  wireNav();
  wireKeyboard();
  wireAvatar();

  // seed some starter data on first ever launch (before onboarding) so the
  // dashboard is not a blank void after setup.
  if (!meta.started) {
    await seedDemoData();
  }

  if (!getFile('personality').initialized) {
    startOnboarding();
  } else {
    setBreadcrumb('dashboard');
    setActiveNav('dashboard');
    loadView();
    updateHealth();
  }
}

/** Optional starter memories so the brain is alive immediately after setup. */
async function seedDemoData() {
  const { addMemory } = await import('./memory.js');
  const { daysAgo } = await import('./utils.js');
  addMemory({ title: 'I started exploring the Personal AI Memory Engine', type: 'Thought', description: 'Wanted a system that remembers who I am, not just what I search.', confidence: 88, importance: 3, tags: ['ai', 'personal'], source: 'first-launch', timelinePosition: daysAgo(2) });
  addMemory({ title: 'Interested in robotics', type: 'Idea', description: 'Curious about building my own robot as a long-term project.', confidence: 55, importance: 3, tags: ['robotics', 'learning'], source: 'first-launch', timelinePosition: daysAgo(1) });
  addMemory({ title: 'Learn JavaScript deeply', type: 'Goal', description: 'Master the language behind the web and interactive projects.', confidence: 70, importance: 4, tags: ['learning', 'coding'], source: 'first-launch', timelinePosition: daysAgo(1) });
  addMemory({ title: 'Setup of this app', type: 'Important Event', description: 'Configured Synapse, the local personal memory engine.', confidence: 95, importance: 2, tags: ['meta'], source: 'first-launch', timelinePosition: new Date().toISOString() });
}

boot();
