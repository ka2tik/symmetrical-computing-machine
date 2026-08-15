/* ============================================================================
 * timeline.js — master chronological timeline of the whole brain.
 * ============================================================================ */

import { getFile } from './storage.js';
import { allMemories, TYPE_META } from './memory.js';
import { opinionChanges } from './personality.js';
import { h, fmtDate, icon } from './utils.js';

/** All timeline events (memories) sorted newest first. */
export function timelineEvents() {
  return allMemories()
    .filter((m) => m.timelinePosition)
    .sort((a, b) => new Date(b.timelinePosition) - new Date(a.timelinePosition));
}

/** Group timeline events by calendar month for the grouped view. */
export function groupByMonth(events) {
  const groups = [];
  for (const e of events) {
    const key = new Date(e.timelinePosition).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    let g = groups.find((x) => x.label === key);
    if (!g) { g = { label: key, items: [] }; groups.push(g); }
    g.items.push(e);
  }
  return groups;
}

/** Distinct memory types present, for the type filter bar. */
export function timelineTypes() {
  const set = new Set(allMemories().map((m) => m.type));
  return [...set].sort();
}

/** Opinion-change events synthesized as special timeline items. */
export function evolutionEvents() {
  return opinionChanges().map((c, i) => ({
    id: 'evo-' + i,
    title: `Opinion change: “${c.from.title}” → “${c.to.title}”`,
    from: c.from, to: c.to,
    timelinePosition: c.to.timelinePosition,
    type: 'Belief',
    _evolution: true,
  }));
}

/** Event class hook for styling the timeline dot. */
export function eventClass(m) {
  const type = m.type.toLowerCase().replace(/[\s]+/g, '-');
  return `ev-${type}`;
}

export { TYPE_META };
export default { timelineEvents, groupByMonth, timelineTypes, evolutionEvents, eventClass };
