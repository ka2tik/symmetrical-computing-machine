/* ============================================================================
 * memory.js — the unified memory model.
 *
 * Everything the brain stores is a "memory" conforming to one schema. Each
 * memory carries id, title, description, type, created/updated dates,
 * confidence, importance, tags, source, related ids, timeline position, status
 * and a versioned history. Memories are routed to separate JSON files by type
 * (facts.json, beliefs.json, …) through the storage layer.
 *
 * Never overwrite: updating a memory snapshots the old value into both the
 * memory's own `versions` array and the global history file.
 * ============================================================================ */

import { getFile, setFile, getList, addToList, updateInList, removeFromList, allMemories, rebuildDerived, appendHistory } from './storage.js';
import { uid, now } from './utils.js';

/* ---------- Type registry ---------- */

/** Memory type → its JSON collection file. */
export const TYPE_COLLECTION = {
  'Fact': 'facts',
  'Preference': 'facts',
  'Skill': 'facts',
  'Purchase': 'facts',
  'Music': 'facts',
  'Important Event': 'facts',
  'Opinion': 'beliefs',
  'Belief': 'beliefs',
  'Goal': 'goals',
  'Idea': 'ideas',
  'Question': 'ideas',
  'Dream': 'ideas',
  'Random Note': 'ideas',
  'Thought': 'thoughts',
  'Reflection': 'thoughts',
  'Task': 'tasks',
  'Project': 'projects',
  'Conversation': 'conversations',
  'Coding Session': 'conversations',
  'Meeting Notes': 'conversations',
  'Habit': 'habits',
  'Relationship': 'relationships',
};

export const TYPES = Object.keys(TYPE_COLLECTION);

/** Metadata used by the UI: icon name + default confidence + default importance. */
export const TYPE_META = {
  'Fact':           { icon: 'database',  conf: 85, imp: 3 },
  'Preference':     { icon: 'heart',     conf: 78, imp: 2 },
  'Skill':          { icon: 'code',      conf: 70, imp: 3 },
  'Purchase':       { icon: 'cart',      conf: 90, imp: 1 },
  'Music':          { icon: 'music',     conf: 75, imp: 1 },
  'Important Event':{ icon: 'calendar',  conf: 88, imp: 4 },
  'Opinion':        { icon: 'spark',     conf: 60, imp: 3 },
  'Belief':         { icon: 'brain',     conf: 62, imp: 4 },
  'Goal':           { icon: 'target',    conf: 70, imp: 4 },
  'Idea':           { icon: 'ideas',     conf: 50, imp: 2 },
  'Question':       { icon: 'question',  conf: 45, imp: 2 },
  'Dream':          { icon: 'moon',      conf: 40, imp: 1 },
  'Random Note':    { icon: 'layers',    conf: 35, imp: 1 },
  'Thought':        { icon: 'thoughts',  conf: 55, imp: 2 },
  'Reflection':     { icon: 'history',   conf: 55, imp: 2 },
  'Task':           { icon: 'tasks',     conf: 90, imp: 3 },
  'Project':        { icon: 'folder',    conf: 65, imp: 4 },
  'Conversation':   { icon: 'chat',      conf: 75, imp: 3 },
  'Coding Session': { icon: 'code',      conf: 85, imp: 3 },
  'Meeting Notes':  { icon: 'mail',      conf: 80, imp: 3 },
  'Habit':          { icon: 'check',     conf: 70, imp: 2 },
  'Relationship':   { icon: 'heart',     conf: 70, imp: 4 },
};

/**
 * Full schema for a memory.
 * @param {Object} partial  any subset of fields
 */
export function createMemory(partial = {}) {
  const nowISO = now();
  const meta = TYPE_META[partial.type] || { icon: 'spark', conf: 70, imp: 3 };
  return {
    id: uid('m'),
    title: partial.title || 'Untitled',
    description: partial.description || '',
    type: partial.type || 'Thought',
    createdDate: partial.createdDate || nowISO,
    updatedDate: nowISO,
    timelinePosition: partial.timelinePosition || partial.createdDate || nowISO,
    confidence: partial.confidence ?? meta.conf,
    importance: partial.importance ?? meta.imp,      // 1-5
    tags: partial.tags || [],
    source: partial.source || 'manual',
    related: partial.related || [],
    status: partial.status || 'active',              // active | archived | draft
    version: 1,
    versions: [],                                    // [{ snapshot, changedAt, note }]
    meta: partial.meta || {},                        // type-specific extras
  };
}

/** Get the list for a given memory type. */
function listForType(type) {
  return TYPE_COLLECTION[type] || 'thoughts';
}

/** Read the array for a type, handling the special relationships file. */
function readType(type) {
  const file = listForType(type);
  if (file === 'relationships') {
    const f = getFile('relationships');
    return f.relationships || [];
  }
  return getList(file);
}
function writeType(type, arr) {
  const file = listForType(type);
  if (file === 'relationships') {
    const f = getFile('relationships');
    setFile('relationships', { ...f, relationships: arr });
  } else {
    setFile(file, arr);
  }
}

/* ---------- CRUD ---------- */

/** Add a memory to its collection. */
export function addMemory(partial) {
  const mem = createMemory(partial);
  const arr = readType(mem.type).slice();
  arr.push(mem);
  writeType(mem.type, arr);
  syncRelations(mem);
  rebuildDerived();
  return mem;
}

/** Update a memory, preserving the previous version. `note` describes the change. */
export function updateMemory(id, changes, note = '') {
  for (const type of new Set(Object.values(TYPE_COLLECTION))) {
    const arr = readTypeForFile(type);
    const idx = arr.findIndex((m) => m.id === id);
    if (idx !== -1) {
      const prev = { ...arr[idx] };
      const next = { ...prev, ...changes, updatedDate: now(), version: prev.version + 1 };
      next.versions = (prev.versions || []).slice();
      next.versions.push({
        snapshot: prev,
        changedAt: now(),
        note: note || 'Updated',
        version: prev.version,
      });
      if (next.versions.length > 20) next.versions = next.versions.slice(-20);
      arr[idx] = next;
      writeTypeForFile(type, arr);
      appendHistory({ memoryId: id, action: 'update', note: note || 'Updated', prevVersion: prev.version, nextVersion: next.version });
      syncRelations(next);
      rebuildDerived();
      return next;
    }
  }
  return null;
}

/** Delete a memory (kept in history file for provenance). */
export function deleteMemory(id) {
  for (const type of new Set(Object.values(TYPE_COLLECTION))) {
    const arr = readTypeForFile(type);
    const idx = arr.findIndex((m) => m.id === id);
    if (idx !== -1) {
      const removed = arr[idx];
      arr.splice(idx, 1);
      writeTypeForFile(type, arr);
      appendHistory({ memoryId: id, action: 'delete', note: `Deleted "${removed.title}"`, removed });
      rebuildDerived();
      return removed;
    }
  }
  return null;
}

function readTypeForFile(file) {
  if (file === 'relationships') {
    const f = getFile('relationships');
    return (f.relationships || []).slice();
  }
  return getList(file);
}
function writeTypeForFile(file, arr) {
  if (file === 'relationships') {
    const f = getFile('relationships');
    setFile('relationships', { ...f, relationships: arr });
  } else {
    setFile(file, arr);
  }
}

/** Find a single memory by id across all collections. */
export function getMemory(id) {
  return allMemories().find((m) => m.id === id) || null;
}

/** All memories. */
export function getAll() { return allMemories(); }

/** Memories of one or more types. */
export function byTypes(types) {
  const set = new Set(types);
  return allMemories().filter((m) => set.has(m.type));
}

/** Memories by collection file name. */
export function byCollection(file) {
  const want = new Set(Object.entries(TYPE_COLLECTION).filter(([, f]) => f === file).map(([t]) => t));
  return allMemories().filter((m) => want.has(m.type));
}

/** When a memory's `related` is set, ensure edges exist on the partner side. */
function syncRelations(mem) {
  if (!mem.related || !mem.related.length) return;
  for (const rid of mem.related) {
    const other = getMemory(rid);
    if (other && !(other.related || []).includes(mem.id)) {
      updateMemory(rid, { related: [...(other.related || []), mem.id] }, 'Auto-linked from related memory');
    }
  }
}

/* ---------- Confidence system ---------- */

/** Strength of confidence a new memory should lend to an existing related one. */
export const CONFIDENCE = {
  BASE: {
    'Fact': 85, 'Preference': 78, 'Skill': 70, 'Purchase': 90, 'Music': 75,
    'Important Event': 88, 'Opinion': 60, 'Belief': 62, 'Goal': 70, 'Idea': 50,
    'Question': 45, 'Dream': 40, 'Random Note': 35, 'Thought': 55, 'Reflection': 55,
    'Task': 90, 'Project': 65, 'Conversation': 75, 'Coding Session': 85, 'Habit': 70,
    'Relationship': 70, 'Meeting Notes': 80,
  },
  DELTA: {   // how much each new related memory shifts confidence
    small: 2, medium: 5, large: 9,
  },
};

/**
 * Adjust a memory's confidence based on new evidence.
 * direction: +1 (supports) or -1 (contradicts); strength: small|medium|large.
 * Confidence drifts toward 100 with support and away with contradiction, and is
 * dampened by age so stale information counts less.
 */
export function adjustConfidence(memoryId, { direction = 1, strength = 'medium', note = 'New evidence' } = {}) {
  const mem = getMemory(memoryId);
  if (!mem) return null;
  const delta = CONFIDENCE.DELTA[strength] ?? 5;
  const decay = clamp(1 - ageFactor(mem.updatedDate), 0.2, 1);
  let next = mem.confidence + direction * delta * decay;
  next = clamp(next, 5, 98);
  return updateMemory(memoryId, { confidence: Math.round(next) }, `Confidence ${direction > 0 ? 'increased' : 'decreased'} (${note})`);
}

/** Factor (0..1) describing how "aged" a memory is — for confidence decay. */
export function ageFactor(iso) {
  const ageDays = (Date.now() - new Date(iso).getTime()) / 864e5;
  return Math.min(ageDays / 540, 1);
}

/* ---------- Summary stats ---------- */

export function stats() {
  const all = allMemories();
  const active = all.filter((m) => m.status !== 'archived');
  const avgConf = active.length ? active.reduce((s, m) => s + m.confidence, 0) / active.length : 0;
  return {
    total: all.length,
    active: active.length,
    avgConfidence: Math.round(avgConf),
    types: TYPES.length,
    byType: TYPES.reduce((acc, t) => { acc[t] = all.filter((m) => m.type === t).length; return acc; }, {}),
    lastUpdated: all.reduce((s, m) => (new Date(m.updatedDate) > s ? new Date(m.updatedDate) : s), new Date(0)),
  };
}

export function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }

/* ---------- Re-export shared accessors ---------- */
export { allMemories, getList };

/* ---------- Default export for consistent imports ---------- */
export default { createMemory, addMemory, updateMemory, deleteMemory, getMemory, getAll, byTypes, byCollection, adjustConfidence, stats };
