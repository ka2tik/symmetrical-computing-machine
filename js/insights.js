/* ============================================================================
 * insights.js — automatic trend detection.
 *
 * Reads the raw memories and derives meaningful human observations: rising
 * interests, opinion drift, productivity patterns, mood changes, engagement
 * with topics, keyword growth, etc. Each insight is generated from real data
 * with a computed confidence and a direction for the UI.
 * ============================================================================ */

import { allMemories } from './memory.js';
import { getFile, getList } from './storage.js';
import { timeAgo, daysAgo } from './utils.js';
import { profile, domainInterests, TRAIT_DEFS, traitById } from './personality.js';

const day = 864e5;
const nowMs = () => Date.now();

/** Return the master set of computed insights (each: {title, body, trend, icon, strength}). */
export function computeInsights() {
  const out = [];
  const all = allMemories();

  // -- 1. Confidence in AI / a topic over time --------------------------------
  const aiMems = all.filter((m) => /(ai|ml|model|gpt|llm|neural|chatbot|robot)/i.test(m.title + ' ' + m.description + ' ' + (m.tags||[]).join(' ')));
  if (aiMems.length >= 2) {
    const first = earliest(aiMems), last = latest(aiMems);
    const delta = (last.confidence || 0) - (first.confidence || 0);
    if (Math.abs(delta) >= 8) {
      out.push(make('Confidence in AI', `Your confidence in AI-related topics ${delta > 0 ? 'increased' : 'decreased'} ${Math.abs(delta)}% since ${shortDate(first.createdDate)}.`,
        delta, 'spark', strength(delta)));
    }
  }

  // -- 2. Productive time of day ----------------------------------------------
  const productHr = productiveHour(all);
  if (productHr) {
    out.push(make('Peak productivity', `You tend to capture your most important work around ${productHr.label} (${productHr.pct}% of your high-importance memories).`, 8, 'clock', 3));
  }

  // -- 3. Procrastination pattern on weekends ---------------------------------
  const weekend = weekendRatio(all);
  if (weekend.total >= 3) {
    const proc = weekend.pct > 52 ? 1 : -1;
    out.push(make('Weekend rhythm', proc > 0
      ? `You log ${Math.round(weekend.pct)}% of your low-priority items on weekends — a sign you push lighter tasks to Saturday/Sunday.`
      : `Only ${Math.round(weekend.pct)}% of your work happens on weekends. Weekdays carry your focus.`,
      proc * 10, 'calendar', 3));
  }

  // -- 4. Optimism drift -------------------------------------------------------
  const optimism = traitDrift('optimism');
  if (optimism && Math.abs(optimism.delta) >= 5) {
    const dir = optimism.delta > 0 ? 'more optimistic' : 'less optimistic';
    out.push(make('Mood trend', `You are becoming ${dir}. Your optimism score moved from ${optimism.from} to ${optimism.to} since ${shortDate(optimism.at)}.`, optimism.delta, 'trend', 4));
  }

  // -- 5. Simplicity vs perfection ---------------------------------------------
  const simp = traitDrift('simplicity');
  if (simp && Math.abs(simp.delta) >= 5) {
    out.push(make('Taste shift', simp.to > simp.from
      ? `You now prioritize simplicity over complexity (${simp.from} → ${simp.to}).`
      : `You now lean toward complexity/detail (${simp.from} → ${simp.to}).`, simp.delta, 'layers', 3));
  }

  // -- 6. Rising interests -----------------------------------------------------
  const doms = domainInterests();
  const rising = doms[0];
  if (rising && rising.count >= 2) {
    out.push(make(`Interest: ${rising.label}`, `Your engagement with ${rising.label} is prominent — ${rising.count} signals across memories.`, 10, 'spark', 2));
  }

  // -- 7. Startup mentions growth ----------------------------------------------
  const startup = mentionGrowth(['startup', 'founder', 'venture', 'company']);
  if (startup && startup.growth >= 1) {
    out.push(make('Startup mindset', `Conversations mention startups ${Math.round(startup.growth * 100)}% more in recent memory.`, 12, 'trend', 3));
  }

  // -- 8. Ideas after coding ----------------------------------------------------
  const ideasAfterCode = sequentialPattern(all, ['Coding Session', 'Idea']);
  if (ideasAfterCode) {
    out.push(make('Creative trigger', `Most of your ideas (${Math.round(ideasAfterCode.pct)}%) surface shortly after coding sessions.`, 9, 'spark', 3));
  }

  // -- 9. Opinion changes -------------------------------------------------------
  const p = profile();
  const evolutions = p.evolution || [];
  if (evolutions.length >= 1) {
    const lastEv = evolutions[evolutions.length - 1];
    const def = traitById(lastEv.trait);
    if (def) {
      out.push(make('Personality evolution', `Your ${def.label} shifted ${lastEv.from} → ${lastEv.to} — ${def.low} toward ${def.high}.`, lastEv.to - lastEv.from, 'brain', 4));
    }
  }

  // -- 10. Memory growth rate ---------------------------------------------------
  const growth = memoryGrowth(all);
  if (growth.total >= 5) {
    out.push(make('Memory growth', `You recorded ${growth.recent} memories in the last 30 days (${growth.total} total). ${growth.trend === 'up' ? 'Your capture rate is climbing.' : 'Your capture rate is steady.'}`, growth.trend === 'up' ? 12 : 4, 'database', 3));
  }

  // -- 11. Goal momentum ---------------------------------------------------------
  const goals = all.filter((m) => m.type === 'Goal');
  const doneGoals = goals.filter((g) => g.status === 'done').length;
  if (goals.length) {
    out.push(make('Goal momentum', `You've completed ${doneGoals} of ${goals.length} tracked goals (${Math.round(doneGoals/goals.length*100)}%).`, doneGoals >= goals.length/2 ? 10 : 3, 'target', 3));
  }

  // -- 12. Keyword / focus drift -------------------------------------------------
  const topTags = tagFrequencies(all);
  if (topTags.length) {
    out.push(make('Core focus', `Your most consistent focus is "${topTags[0].tag}" (${topTags[0].count} mentions)${topTags[1] ? `, followed by "${topTags[1].tag}".` : '.'}`, 6, 'tag', 2));
  }

  // Rank by strength, always keep at least a couple even if weak.
  return out.sort((a, b) => b.strength - a.strength);
}

/* ---------- signal calculators ---------- */

function make(title, body, trend, icon, strength) {
  return { title, body, trend: trend > 0 ? 'up' : (trend < 0 ? 'down' : 'flat'), icon, strength, created: new Date().toISOString() };
}
function strength(n) { return Math.min(5, Math.max(1, Math.round(Math.abs(n) / 8) + 1)); }

function earliest(arr) { return arr.reduce((a, b) => new Date(a.createdDate) < new Date(b.createdDate) ? a : b); }
function latest(arr) { return arr.reduce((a, b) => new Date(a.updatedDate || a.createdDate) > new Date(b.updatedDate || b.createdDate) ? a : b); }
function shortDate(iso) { const d = new Date(iso); return d.toLocaleDateString('en-US', { month: 'short' }); }

function productiveHour(all) {
  const imp = all.filter((m) => (m.importance || 0) >= 4 && m.timelinePosition);
  if (imp.length < 2) return null;
  const buckets = Array.from({ length: 24 }, () => 0);
  for (const m of imp) {
    const hr = new Date(m.timelinePosition).getHours();
    buckets[hr]++;
  }
  const max = Math.max(...buckets);
  if (max === 0) return null;
  const hr = buckets.indexOf(max);
  const h12 = ((hr + 11) % 12) + 1;
  return { label: `${h12}${hr >= 12 ? 'pm' : 'am'}`, pct: Math.round((max / imp.length) * 100) };
}

function weekendRatio(all) {
  let w = 0, total = 0;
  for (const m of all) {
    if (!m.timelinePosition) continue;
    const d = new Date(m.timelinePosition).getDay();
    total++;
    if (d === 0 || d === 6) w++;
  }
  return { total, pct: total ? (w / total) * 100 : 0 };
}

function traitDrift(id) {
  const p = profile();
  const ev = (p.evolution || []).filter((e) => e.trait === id);
  if (!ev.length) return null;
  return { from: ev[0].from, to: ev[ev.length - 1].to, at: ev[ev.length - 1].at, delta: ev[ev.length - 1].to - ev[0].from };
}

function mentionGrowth(terms) {
  const all = allMemories();
  const inWindow = (m, days) => m.timelinePosition && (nowMs() - new Date(m.timelinePosition).getTime()) <= days * day;
  const recent = all.filter((m) => inWindow(m, 45));
  const older = all.filter((m) => m.timelinePosition && !inWindow(m, 45));
  const mentions = (arr) => arr.reduce((s, m) => s + (new RegExp(terms.join('|'), 'i').test(m.title + ' ' + m.description) ? 1 : 0), 0);
  const r = mentions(recent), o = mentions(older);
  if (!o && r) return { growth: 4 };
  if (!o || !r) return null;
  const rateRecent = r / Math.max(1, recent.length), rateOld = o / Math.max(1, older.length);
  const growth = rateOld ? (rateRecent - rateOld) / rateOld : 0;
  return { growth, r, o };
}

function sequentialPattern(all, [beforeType, afterType]) {
  const before = all.filter((m) => m.type === beforeType && m.timelinePosition)
    .sort((a, b) => new Date(a.timelinePosition) - new Date(b.timelinePosition));
  const after = all.filter((m) => m.type === afterType && m.timelinePosition)
    .sort((a, b) => new Date(a.timelinePosition) - new Date(b.timelinePosition));
  if (before.length < 1 || after.length < 1) return null;
  let count = 0;
  for (const a of after) {
    const beforeIt = before.find((b) => new Date(b.timelinePosition) < new Date(a.timelinePosition) && (new Date(a.timelinePosition) - new Date(b.timelinePosition)) <= 6 * 3600e3);
    if (beforeIt) count++;
  }
  return { pct: (count / after.length) * 100 };
}

function memoryGrowth(all) {
  const recent = all.filter((m) => m.timelinePosition && (nowMs() - new Date(m.timelinePosition).getTime()) <= 30 * day).length;
  const prev = all.filter((m) => m.timelinePosition && (nowMs() - new Date(m.timelinePosition).getTime()) > 30 * day && (nowMs() - new Date(m.timelinePosition).getTime()) <= 60 * day).length;
  return { total: all.length, recent, trend: recent >= prev && prev > 0 ? 'up' : 'steady' };
}

function tagFrequencies(all) {
  const counts = {};
  for (const m of all) for (const t of m.tags || []) counts[t] = (counts[t] || 0) + 1;
  return Object.entries(counts).map(([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count).slice(0, 3);
}

/* ---------- Dashboard metrics bundle ---------- */
export function dashboardMetrics() {
  const all = allMemories();
  const insights = computeInsights();
  const p = profile();
  return {
    total: all.length,
    active: all.filter((m) => m.status !== 'archived').length,
    avgConfidence: all.length ? Math.round(all.reduce((s, m) => s + m.confidence, 0) / all.length) : 0,
    insights: insights.length,
    traits: p.traits,
    topFocus: tagFrequencies(all)[0],
    memoryGrowth30: all.filter((m) => m.timelinePosition && (nowMs() - new Date(m.timelinePosition).getTime()) <= 30 * day).length,
  };
}

/** Confidence heatmap: last 14 weeks of activity (memory count per day cell). */
export function heatmapData() {
  const cells = [];
  const weeks = 14;
  const colCount = 7;
  for (let i = 0; i < weeks * colCount; i++) {
    const date = new Date(nowMs() - (weeks * colCount - 1 - i) * day);
    cells.push({ date, count: 0 });
  }
  const byDay = {};
  for (const m of allMemories()) {
    if (!m.timelinePosition) continue;
    const key = new Date(m.timelinePosition).toDateString();
    byDay[key] = (byDay[key] || 0) + 1;
  }
  let max = 1;
  for (const c of cells) {
    const key = c.date.toDateString();
    c.count = byDay[key] || 0;
    max = Math.max(max, c.count);
  }
  return cells.map((c) => ({ ...c, level: c.count ? 1 + Math.round((c.count / max) * 3) : 0 }));
}

/** Weekly memory counts for a growth sparkline (last ~12 weeks). */
export function weeklyActivity() {
  const weeks = 12;
  const out = [];
  for (let w = weeks - 1; w >= 0; w--) {
    const start = nowMs() - (w + 1) * 7 * day;
    const end = nowMs() - w * 7 * day;
    const count = allMemories().filter((m) => m.timelinePosition && new Date(m.timelinePosition).getTime() >= start && new Date(m.timelinePosition).getTime() < end).length;
    out.push(count);
  }
  return out;
}

/** Conversations over time for chat-relevant memory recall. */
export function recentActivity(days = 7) {
  return allMemories()
    .filter((m) => m.timelinePosition && (nowMs() - new Date(m.timelinePosition).getTime()) <= days * day)
    .sort((a, b) => new Date(b.timelinePosition) - new Date(a.timelinePosition));
}

export default { computeInsights, dashboardMetrics, heatmapData, weeklyActivity, recentActivity };
