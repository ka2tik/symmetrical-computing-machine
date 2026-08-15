/* ============================================================================
 * utils.js — shared helpers, DOM shortcuts, SVG icon sprite, event bus.
 * Everything in this file is dependency-free so it can be imported anywhere.
 * ============================================================================ */

/** Create a DOM element. `h(tag, attrs, children)` */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  append(el, ...children);
  return el;
}

/** Append children (nodes, strings, arrays) to an element. */
export function append(el, ...children) {
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c.nodeType ? c : document.createTextNode(c));
  }
  return el;
}

/** Query helpers. */
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

/** Escape HTML to prevent injection in rendered strings. */
export function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

/** Return an SVG element for a named icon. Icons are minimal line glyphs. */
const ICONS = {
  dashboard: '<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/>',
  memory: '<path d="M12 3l7 4v10l-7 4-7-4V7l7-4z"/><path d="M12 7v14"/><path d="M5 7l14 8"/><path d="M19 7L5 15"/>',
  timeline: '<path d="M3 12h18"/><circle cx="7" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="17" cy="12" r="1.6"/>',
  ideas: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  thoughts: '<path d="M12 3a9 9 0 100 18h4a2 2 0 002-2v-2"/>',
  tasks: '<path d="M4 6l2 2 4-4"/><path d="M4 12h13"/><path d="M4 18h13"/><path d="M18 14l1.6 1.6L22 13"/>',
  personality: '<circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  insights: '<path d="M3 15l5-6 4 3 6-8"/><path d="M3 21h18"/><circle cx="18" cy="4" r="2"/>',
  chat: '<path d="M21 12a8 8 0 01-8 8H5l-2 2V8a6 6 0 016-6h4a8 8 0 018 8z"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 00-.1-1l2-1.5-2-3.4-2.3 1a7 7 0 00-1.7-1L14.5 4h-5l-.4 2.1a7 7 0 00-1.7 1l-2.3-1-2 3.4 2 1.5a7 7 0 000 2l-2 1.5 2 3.4 2.3-1a7 7 0 001.7 1l.4 2.1h5l.4-2.1a7 7 0 001.7-1l2.3 1 2-3.4-2-1.5c.07-.33.1-.66.1-1z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  chevron: '<path d="M9 6l6 6-6 6"/>',
  external: '<path d="M14 4h6v6M20 4L10 14M20 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V5a1 1 0 011-1h5"/>',
  edit: '<path d="M4 20h4L19.5 8.5a2.1 2.1 0 00-3-3L5 17v3z"/><path d="M14 6l3 3"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>',
  history: '<path d="M3 12a9 9 0 109-9"/><path d="M3 4v5h5"/><path d="M12 8v4l3 2"/>',
  spark: '<path d="M12 2l2.4 6.2L20 11l-5.6 2.8L12 20l-2.4-6.2L4 11l5.6-2.8L12 2z"/>',
  link: '<path d="M10 14a5 5 0 007 0l3-3a5 5 0 00-7-7l-1.5 1.5"/><path d="M14 10a5 5 0 00-7 0l-3 3a5 5 0 007 7l1.5-1.5"/>',
  check: '<path d="M5 12l4 4L19 6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  folder: '<path d="M3 6h7l2 2h9v11H3z"/>',
  code: '<path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13 5l-2 14"/>',
  tag: '<path d="M20 12l-8 8L4 12V5h7l9 7z"/><circle cx="8.5" cy="8.5" r="1"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1"/>',
  flag: '<path d="M5 21V4h11l-1 4 1 4H5"/>',
  book: '<path d="M4 5a2 2 0 012-2h14v16H6a2 2 0 00-2 2z"/><path d="M4 5v14"/>',
  music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  cart: '<circle cx="9" cy="20" r="1.6"/><circle cx="17" cy="20" r="1.6"/><path d="M3 4h2l2.5 12h10l2-8H6"/>',
  heart: '<path d="M12 20s-7-4.5-9-9a5 5 0 019-4 5 5 0 019 4c-2 4.5-9 9-9 9z"/>',
  question: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 015 0c0 1.7-2.5 2-2.5 3.5"/><path d="M12 16.5h.01"/>',
  moon: '<path d="M20 12a8 8 0 11-8-8 6 6 0 008 8z"/>',
  zap: '<path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z"/>',
  layers: '<path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5"/><path d="M3 17l9 5 9-5"/>',
  trend: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  brain: '<path d="M9 3a3 3 0 00-3 3c-2 .5-3 2-3 4a3 3 0 002.5 3A3 3 0 007 18a3 3 0 005 0 3 3 0 000-6 3 3 0 000-4 3 3 0 00-2-5z"/><circle cx="12" cy="8" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="16" r="1"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 20h16"/>',
  upload: '<path d="M12 15V3M7 8l5-5 5 5"/><path d="M4 20h16"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
  database: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 9h18M8 3v4M16 3v4"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/>',
  github: '<path d="M12 3a9 9 0 00-2.8 17.5c.5.1.6-.2.6-.4v-1.6c-2.6.6-3.1-1.3-3.1-1.3-.4-1.1-1-1.4-1-1.4-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.3 1.1 2.9.8.1-.6.3-1.1.6-1.3-2.2-.3-4.5-1.1-4.5-5a3.8 3.8 0 011-2.7 3.5 3.5 0 01.1-2.6s.8-.3 2.6 1a9 9 0 014.8 0c1.8-1.3 2.6-1 2.6-1a3.5 3.5 0 01.1 2.6 3.8 3.8 0 011 2.7c0 3.9-2.3 4.7-4.5 5 .4.3.7 1 .7 2v2.9c0 .3.1.6.6.4A9 9 0 0012 3z"/>',
  puzzle: '<path d="M12 5a2 2 0 00-2 2H5v14h14v-5a2 2 0 000-4V7h-5a2 2 0 00-2-2z"/>',
};

export function icon(name, size = 18) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', size);
  svg.setAttribute('height', size);
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.7');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('class', 'ico');
  svg.innerHTML = ICONS[name] || ICONS.spark;
  return svg;
}

/* ---------- Event bus (lightweight pub/sub) ---------- */
const listeners = {};
export const bus = {
  on(event, fn) { (listeners[event] ||= []).push(fn); return () => this.off(event, fn); },
  off(event, fn) { if (listeners[event]) listeners[event] = listeners[event].filter(f => f !== fn); },
  emit(event, data) { (listeners[event] || []).forEach(fn => { try { fn(data); } catch (e) { console.error(`[bus:${event}]`, e); } }); },
};

/* ---------- Time helpers ---------- */
export const now = () => new Date().toISOString();
export const daysAgo = (n) => new Date(Date.now() - n * 864e5).toISOString();

export function fmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}
export function fmtDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) + ' · ' +
    d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}
export function timeAgo(iso) {
  if (!iso) return '—';
  const diff = Date.now() - new Date(iso).getTime();
  const s = Math.floor(diff / 1000);
  if (s < 60) return 'just now';
  const m = Math.floor(s / 60); if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60); if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24); if (d < 30) return `${d}d ago`;
  const mo = Math.floor(d / 30); if (mo < 12) return `${mo}mo ago`;
  return `${Math.floor(mo / 12)}y ago`;
}

/* ---------- Misc ---------- */
export const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
export const pct = (n, digits = 0) => `${clamp(n, 0, 100).toFixed(digits)}%`;
export function uid(prefix = 'm') {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
export const debounce = (fn, ms = 200) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

/** Animated counter — count from 0 to target with easing. Returns element. */
export function counterEl(target, { duration = 1000, suffix = '', decimals = 0 } = {}) {
  const el = h('span', { class: 'counter' });
  const t0 = performance.now();
  (function tick(nowT) {
    const p = Math.min(1, (nowT - t0) / duration);
    const e = 1 - Math.pow(1 - p, 3); // easeOutCubic
    el.textContent = (target * e).toFixed(decimals) + suffix;
    if (p < 1) requestAnimationFrame(tick);
  })(performance.now());
  return el;
}

/** Toast notification helper. */
export function toast(message, type = 'info', ms = 3200) {
  const root = $('#toastRoot');
  const dot = h('span', { class: 'toast-dot' });
  const t = h('div', { class: `toast ${type}` }, dot, h('span', {}, message));
  root.append(t);
  setTimeout(() => { t.style.opacity = '0'; t.style.transform = 'translateY(8px)'; t.style.transition = 'all 300ms'; }, ms - 300);
  setTimeout(() => t.remove(), ms);
}

/** Download a JSON file (for export). */
export function downloadJSON(filename, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Group an array by a key function, preserving order. */
export function groupBy(arr, keyFn) {
  const out = new Map();
  for (const it of arr) {
    const k = keyFn(it);
    if (!out.has(k)) out.set(k, []);
    out.get(k).push(it);
  }
  return out;
}
