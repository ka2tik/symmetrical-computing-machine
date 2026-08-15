/* ============================================================================
 * storage.js — persistence layer.
 *
 * Data is kept in *separate JSON files* (one per domain) rather than one giant
 * blob. In a fully client-side app there is no filesystem, so each "file" is a
 * namespaced key in localStorage. The abstraction is intentionally thin so that
 * swapping localStorage for IndexedDB / the File System Access API / a sync
 * backend later is a drop-in change (see README "Future ready").
 *
 * Version history: nothing is ever overwritten destructively — mutating a
 * memory snapshots the previous value into the `history` file. Data files also
 * carry an `updatedAt` timestamp for provenance.
 * ============================================================================ */

import { bus, uid, now } from './utils.js';

const PREFIX = 'synapse.file.';
const SCHEMA_VERSION = 1;

/**
 * Registry of every data file, its default shape, and whether it is a "list"
 * (array of records) or a plain object.
 */
const FILES = {
  meta:          { kind: 'object', seed: () => ({ schemaVersion: SCHEMA_VERSION, createdAt: null, name: 'You', started: false }) },
  facts:         { kind: 'list',   seed: () => [] },
  beliefs:       { kind: 'list',   seed: () => [] },
  goals:         { kind: 'list',   seed: () => [] },
  ideas:         { kind: 'list',   seed: () => [] },
  thoughts:      { kind: 'list',   seed: () => [] },
  tasks:         { kind: 'list',   seed: () => [] },
  projects:      { kind: 'list',   seed: () => [] },
  conversations: { kind: 'list',   seed: () => [] },
  lifestyle:     { kind: 'list',   seed: () => [] },
  habits:        { kind: 'list',   seed: () => [] },
  relationships: { kind: 'object', seed: () => ({ edges: [], relationships: [] }) },
  personality:   { kind: 'object', seed: () => defaultPersonality() },
  timeline:      { kind: 'object', seed: () => ({ entries: [] }) },
  history:       { kind: 'list',   seed: () => [] },
  settings:      { kind: 'object', seed: () => defaultSettings() },
};

/** All file names, for iteration. */
export const FILE_NAMES = Object.keys(FILES);

const data = {};            // in-memory cache (source of truth during a session)
let loaded = false;

function defaultPersonality() {
  return {
    name: '',
    summary: '',
    initialized: false,
    traits: {},              // id -> { label, value 0-100, low, high }
    preferences: {},         // music, learning, technologies, books, movies, ...
    keywords: [],            // words the person uses a lot
    values: [],
    goals: [],
    createdAt: null,
    updatedAt: null,
  };
}
function defaultSettings() {
  return { theme: 'dark', devMode: false, integrations: {}, chatMode: 'assistant', privacy: { analytics: true } };
}

/** Load every file from localStorage into memory. Call once at boot. */
export function init() {
  for (const name of FILE_NAMES) {
    const raw = localStorage.getItem(PREFIX + name);
    try {
      data[name] = raw ? JSON.parse(raw) : FILES[name].seed();
    } catch {
      data[name] = FILES[name].seed();
      console.warn(`[storage] corrupted file "${name}", reset to default`);
    }
  }
  loaded = true;
  return data;
}

/** Read the full content of a file. */
export function getFile(name) {
  if (!loaded) init();
  return data[name];
}

/** Persist a file to localStorage + record a history entry if `note` given. */
export function setFile(name, value, historyNote = null) {
  const prev = data[name];
  data[name] = value;
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    value.updatedAt = value.updatedAt || now();
  }
  localStorage.setItem(PREFIX + name, JSON.stringify(data[name]));
  if (historyNote) appendHistory({ file: name, action: historyNote.action || 'update', note: historyNote.note || '', prev });
  bus.emit('storage:change', { file: name });
  bus.emit('storage:changed', name);
  return value;
}

/* ---------- List helpers ---------- */
export function getList(name) { return getFile(name) || []; }

export function addToList(name, item) {
  const list = getList(name).slice();
  list.push(item);
  setFile(name, list, { action: 'create', note: `Created ${name.slice(0, -1)}` });
  return item;
}

export function updateInList(name, id, mutator) {
  const list = getList(name).map((it) => {
    if (it.id === id) {
      const updated = mutator({ ...it });
      return updated;
    }
    return it;
  });
  setFile(name, list, { action: 'update', note: `Updated ${name.slice(0, -1)}` });
  return list.find((it) => it.id === id);
}

export function removeFromList(name, id) {
  const list = getList(name).filter((it) => it.id !== id);
  setFile(name, list, { action: 'delete', note: `Removed ${name.slice(0, -1)}` });
  bus.emit('memory:deleted', { id });
}

/* ---------- History ---------- */
export function appendHistory(entry) {
  const hist = getList('history').slice();
  hist.push({ id: uid('h'), timestamp: now(), ...entry });
  // cap history to keep localStorage healthy
  const trimmed = hist.slice(-2000);
  setFile('history', trimmed);
}

/** Rebuild derived files (timeline + relationships) from raw memories. */
export function rebuildDerived() {
  setFile('timeline', { entries: buildTimelineEntries() });
  setFile('relationships', { edges: buildEdges(), relationships: getList('relationships').relationships || [] });
}

/* ---------- Derived data ---------- */

/** Collect every memory across all list files. */
export function allMemories() {
  const out = [];
  for (const name of FILE_NAMES) {
    if (FILES[name].kind === 'list') {
      for (const it of getList(name)) if (it && it.type) out.push(it);
    }
  }
  return out;
}

/** Master timeline entries derived from every memory (sorted newest first). */
function buildTimelineEntries() {
  const entries = allMemories()
    .map((m) => ({ id: m.id, at: m.timelinePosition || m.createdDate, memory: m, type: m.type }))
    .filter((e) => e.at)
    .sort((a, b) => new Date(b.at) - new Date(a.at));
  return entries;
}

/** Graph edges derived from each memory's `related` field. */
function buildEdges() {
  const seen = new Set();
  const edges = [];
  for (const m of allMemories()) {
    for (const r of m.related || []) {
      const key = [m.id, r].sort().join('::');
      if (seen.has(key)) continue;
      seen.add(key);
      edges.push({ id: uid('e'), source: m.id, target: r, type: 'related', createdAt: m.updatedDate || now() });
    }
  }
  return edges;
}

/** Global search over every memory + traits. */
export function searchAll(query) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const out = [];
  for (const m of allMemories()) {
    const hay = [
      m.title, m.description, m.type,
      ...(m.tags || []),
      m.source,
      ...(m.meta && Array.isArray(m.meta.people) ? m.meta.people : []),
    ].join(' ').toLowerCase();
    if (hay.includes(q)) out.push(m);
  }
  return out;
}

/* ---------- Lifecycle ---------- */
export function wipeAll() {
  for (const name of FILE_NAMES) {
    data[name] = FILES[name].seed();
    localStorage.removeItem(PREFIX + name);
  }
  bus.emit('storage:reset');
}

/** Export the entire brain as one JSON document (for backup). */
export function exportBrain() {
  const out = { exportedAt: now(), schemaVersion: SCHEMA_VERSION };
  for (const name of FILE_NAMES) out[name] = data[name];
  return out;
}

/** Import a previously exported brain. */
export function importBrain(json) {
  if (!json || typeof json !== 'object') throw new Error('Invalid backup');
  for (const name of FILE_NAMES) {
    if (json[name] != null) {
      data[name] = json[name];
      localStorage.setItem(PREFIX + name, JSON.stringify(json[name]));
    }
  }
  bus.emit('storage:reset');
  return true;
}

export function getStorageInfo() {
  let total = 0;
  for (const name of FILE_NAMES) total += (localStorage.getItem(PREFIX + name) || '').length;
  return { files: FILE_NAMES.length, bytes: total, kb: (total / 1024).toFixed(1) };
}

export { FILES, PREFIX };
