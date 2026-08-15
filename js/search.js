/* ============================================================================
 * search.js — global intelligent search across the whole brain.
 *
 * Matches memory titles, descriptions, tags, sources, people, types and dates.
 * Also surfaces personality keywords and trait matches.
 * ============================================================================ */

import { allMemories } from './memory.js';
import { getList } from './storage.js';
import { profile } from './personality.js';

/** Search every memory + personality signal. Returns ranked results. */
export function search(query) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const results = [];

  // Date parsing: "last month", "january", "2024", "yesterday"
  const dateFilter = parseDateQuery(q);

  for (const m of allMemories()) {
    if (dateFilter && !dateFilter(m)) continue;
    const title = (m.title || '').toLowerCase();
    const desc = (m.description || '').toLowerCase();
    const tags = (m.tags || []).map((t) => t.toLowerCase());
    const source = (m.source || '').toLowerCase();
    const people = ((m.meta && m.meta.people) || []).map((p) => p.toLowerCase());
    const type = (m.type || '').toLowerCase();
    const hay = [title, desc, ...tags, source, ...people, type].join(' ');

    let score = 0;
    if (title.includes(q)) score += 12;
    if (tags.some((t) => t.includes(q))) score += 9;
    if (people.some((p) => p.includes(q))) score += 9;
    if (type.includes(q)) score += 8;
    if (desc.includes(q)) score += 5;
    if (source.includes(q)) score += 4;
    for (const w of q.split(/\s+/)) if (w && hay.includes(w)) score += 2;

    if (score > 0) results.push({ kind: 'memory', score, memory: m });
  }

  // Personality signal matches
  const p = profile();
  for (const kw of p.keywords || []) {
    if (kw.toLowerCase().includes(q)) results.push({ kind: 'personality', score: 6, label: `Personality keyword: ${kw}` });
  }
  for (const [id, t] of Object.entries(p.traits || {})) {
    if (t.label.toLowerCase().includes(q) || id.includes(q)) results.push({ kind: 'personality', score: 5, label: `Trait: ${t.label} → ${t.value}/100` });
  }
  for (const v of p.values || []) if (v.toLowerCase().includes(q)) results.push({ kind: 'personality', score: 6, label: `Core value: ${v}` });

  return results.sort((a, b) => b.score - a.score).slice(0, 30);
}

function parseDateQuery(q) {
  const now = new Date();
  if (q.includes('last month')) {
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    return (m) => { const d = new Date(m.timelinePosition); return d >= start && d < new Date(now.getFullYear(), now.getMonth(), 1); };
  }
  if (/yesterday/.test(q)) {
    const y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    return (m) => new Date(m.timelinePosition).toDateString() === y.toDateString();
  }
  if (/^(202[0-9])$/.test(q.trim())) {
    const yr = +q.trim();
    return (m) => new Date(m.timelinePosition).getFullYear() === yr;
  }
  const monthMatch = q.match(/\b(january|february|march|april|may|june|july|august|september|october|november|december)\b/i);
  if (monthMatch) {
    const months = ['january','february','march','april','may','june','july','august','september','october','november','december'];
    const mi = months.indexOf(monthMatch[1].toLowerCase());
    return (m) => new Date(m.timelinePosition).getMonth() === mi;
  }
  return null;
}

export default { search };
