/* ============================================================================
 * personality.js — the evolving digital model of a human.
 *
 * Holds trait measurements (0-100 on a spectrum), preferences, values, goals
 * and the person's distinctive vocabulary. Traits start from the onboarding
 * questionnaire and drift continuously as new memories are captured and
 * insights are computed (see insights.js).
 * ============================================================================ */

import { getFile, setFile, getList } from './storage.js';
import { clamp } from './utils.js';
import { allMemories } from './memory.js';

/* ---------- Trait definitions ---------- */

/**
 * Each trait is a bipolar spectrum. `low`/`high` describe each pole so we can
 * render "Optimistic ⟷ Pessimistic" style bars and write natural sentences.
 */
export const TRAIT_DEFS = [
  { id: 'communication',  label: 'Communication',  low: 'Reserved',   high: 'Expressive',  seed: 50 },
  { id: 'humor',          label: 'Humor',          low: 'Serious',    high: 'Playful',     seed: 50 },
  { id: 'introversion',   label: 'Introversion',   low: 'Introvert',  high: 'Extrovert',   seed: 50 },
  { id: 'optimism',       label: 'Optimism',       low: 'Pessimistic',high: 'Optimistic',  seed: 50 },
  { id: 'risk',           label: 'Risk tolerance', low: 'Risk-averse',high: 'Risk-seeking',seed: 50 },
  { id: 'decision',       label: 'Decision making',low: 'Emotional',  high: 'Analytical',  seed: 50 },
  { id: 'creativity',     label: 'Creativity',     low: 'Conventional',high: 'Inventive',  seed: 50 },
  { id: 'leadership',     label: 'Leadership',     low: 'Follower',   high: 'Leader',      seed: 50 },
  { id: 'stress',         label: 'Stress handling',low: 'Anxious',    high: 'Calm',        seed: 50 },
  { id: 'sociability',    label: 'Social energy',  low: 'Recharges alone', high: 'Recharges with people', seed: 50 },
  { id: 'structure',      label: 'Structure',      low: 'Flexible',   high: 'Rigid',       seed: 50 },
  { id: 'simplicity',     label: 'Taste',          low: 'Complex',    high: 'Minimalist',  seed: 50 },
];

export const traitById = (id) => TRAIT_DEFS.find((t) => t.id === id);

export function profile() { return getFile('personality'); }

/** Set a trait value and record the change for evolution tracking. */
export function setTrait(id, value) {
  const p = profile();
  const def = traitById(id);
  if (!def) return;
  const prev = p.traits[id] ? p.traits[id].value : def.seed;
  p.traits[id] = { label: def.label, value: clamp(value, 0, 100), low: def.low, high: def.high, updatedAt: new Date().toISOString() };
  if (prev !== clamp(value, 0, 100)) p.evolution = [...(p.evolution || []), { trait: id, from: prev, to: clamp(value, 0, 100), at: new Date().toISOString() }];
  p.updatedAt = new Date().toISOString();
  setFile('personality', p);
  return p;
}

export function setPreference(key, value) {
  const p = profile();
  p.preferences[key] = value;
  p.updatedAt = new Date().toISOString();
  setFile('personality', p);
}

export function addValue(v) {
  const p = profile();
  if (!p.values.includes(v)) { p.values.push(v); p.updatedAt = new Date().toISOString(); setFile('personality', p); }
}

/* ---------- Keyword / vocabulary learning ---------- */

/** Learn distinctive vocabulary from a block of the owner's text. */
export function learnKeywords(text, { limit = 3 } = {}) {
  if (!text) return;
  const words = String(text).toLowerCase()
    .replace(/[^a-z\s']/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 4)
    .filter((w) => !STOPWORDS.has(w));
  const counts = {};
  for (const w of words) counts[w] = (counts[w] || 0) + 1;
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, limit).map(([w]) => w);
  if (!top.length) return;
  const p = profile();
  const merged = [...new Set([...top, ...(p.keywords || [])])].slice(0, 40);
  p.keywords = merged;
  p.updatedAt = new Date().toISOString();
  setFile('personality', p);
}

const STOPWORDS = new Set(('the,and,that,this,with,your,have,been,were,would,could,should,about,their,there,these,those,from,they,them,into,over,very,just,like,some,such,also,than,then,when,what,where,which,while,think,really,always,never,because,people,thing,things,going,good,great').split(','));

/* ---------- Inference helpers for insights/chat ---------- */

/** Keyword frequency across all memories → what matters to the person. */
export function keywordSignals() {
  const all = allMemories();
  const counts = {};
  for (const m of all) {
    for (const t of m.tags || []) { counts[t] = (counts[t] || 0) + 1; }
    if (m.meta && Array.isArray(m.meta.people)) for (const p of m.meta.people) counts['@' + p] = (counts['@' + p] || 0) + 1;
  }
  return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, v]) => ({ key: k, count: v }));
}

/** What technology subjects is the person engaging with? */
export function domainInterests() {
  const domains = [
    { key: 'robotics',  match: ['robot', 'ros', 'arduino', 'embedded'] },
    { key: 'AI',        match: ['ai', 'ml', 'model', 'gpt', 'llm', 'neural'] },
    { key: 'web',       match: ['javascript', 'react', 'frontend', 'web', 'css'] },
    { key: 'coding',    match: ['code', 'program', 'git', 'python', 'software'] },
    { key: 'startups',  match: ['startup', 'founder', 'venture', 'product'] },
    { key: 'music',     match: ['music', 'band', 'album', 'song'] },
    { key: 'fitness',   match: ['run', 'gym', 'workout', 'fitness', 'exercise'] },
    { key: 'reading',   match: ['book', 'read', 'novel', 'author'] },
    { key: 'finance',   match: ['invest', 'crypto', 'stock', 'saving', 'money'] },
  ];
  const all = allMemories();
  const hay = all.map((m) => `${m.title} ${m.description} ${(m.tags || []).join(' ')}`.toLowerCase()).join(' ');
  const out = [];
  for (const d of domains) {
    let c = 0;
    for (const w of d.match) c += (hay.match(new RegExp(w, 'g')) || []).length;
    if (c > 0) out.push({ key: d.key, count: c, label: d.key[0].toUpperCase() + d.key.slice(1) });
  }
  return out.sort((a, b) => b.count - a.count);
}

/* ---------- Opinion change detection ---------- */

/**
 * Find pairs of beliefs/opinions that contradict each other (created at
 * different times) → belief evolution events.
 */
export function opinionChanges() {
  const beliefs = allMemories().filter((m) => m.type === 'Opinion' || m.type === 'Belief');
  const changes = [];
  for (let i = 0; i < beliefs.length; i++) {
    for (let j = i + 1; j < beliefs.length; j++) {
      const a = beliefs[i], b = beliefs[j];
      const sameTopic = tagsOverlap(a.tags, b.tags) || a.meta?.topic === b.meta?.topic;
      if (sameTopic && a.id !== b.id) {
        const [old, newer] = new Date(a.createdDate) <= new Date(b.createdDate) ? [a, b] : [b, a];
        if (contradict(old, newer)) {
          changes.push({ from: old, to: newer });
        }
      }
    }
  }
  return changes;
}

function tagsOverlap(a, b) {
  a = a || []; b = b || [];
  return a.some((t) => b.includes(t)) || a.length === 0 || b.length === 0;
}
/** Cheap heuristic: negative vs positive sentiment on the same topic. */
function contradict(a, b) {
  const neg = /not|dislike|hate|don't|do not|avoid|no longer|struggle|bad|hard/i;
  const pos = /enjoy|love|like|good|great|favorite|now i/i;
  const aNeg = neg.test(a.description + ' ' + a.title), aPos = pos.test(a.description + ' ' + a.title);
  const bNeg = neg.test(b.description + ' ' + b.title), bPos = pos.test(b.description + ' ' + b.title);
  return (aNeg && bPos) || (aPos && bNeg);
}

/** Relationship graph nodes for the current brain. */
export function graphNodes() {
  const all = allMemories();
  const nodes = all.map((m) => ({ id: m.id, label: m.title.slice(0, 26), type: m.type, importance: m.importance, confidence: m.confidence }));
  // aggregate by tags too, so clusters form around topics
  const tagMap = {};
  for (const m of all) for (const t of (m.tags || []).slice(0, 4)) {
    if (!tagMap[t]) tagMap[t] = { id: 'tag:' + t, label: '#' + t, type: 'Topic', importance: 2, confidence: 80, tag: true, members: [] };
    tagMap[t].members.push(m.id);
  }
  const nodesOut = nodes.concat(Object.values(tagMap));
  const nodeIds = new Set(nodesOut.map((n) => n.id));
  const edges = [];
  for (const m of all) {
    for (const r of m.related || []) if (nodeIds.has(r)) edges.push({ source: m.id, target: r });
  }
  for (const tg of Object.values(tagMap)) {
    for (const mid of tg.members) edges.push({ source: mid, target: tg.id });
  }
  return { nodes: nodesOut, edges };
}

export default { profile, setTrait, setPreference, addValue, learnKeywords, keywordSignals, domainInterests, opinionChanges, graphNodes };
