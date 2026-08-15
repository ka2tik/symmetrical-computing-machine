/* ============================================================================
 * chat.js — the conversational engine. Fully local, no network.
 *
 * This is not another ChatGPT clone. It reads the owner's actual memory store
 * and answers from *their* perspective. Modes:
 *
 *   assistant    — helpful companion that cites the owner's own memories.
 *   memory-search— pulls the most relevant stored memories for the query.
 *   respond-as-me— answers as the owner would, using their vocabulary,
 *                  preferences, opinions and tone.
 *   advisor      — offers evidence-based challenge when the owner's stored
 *                  opinions conflict with other data.
 *   reflect      — poses reflective questions to deepen self-knowledge.
 * ============================================================================ */

import { allMemories, getMemory, stats } from './memory.js';
import { profile, keywordSignals, domainInterests, opinionChanges, graphNodes } from './personality.js';
import { timeAgo, fmtDate } from './utils.js';

export const MODES = ['assistant', 'memory-search', 'respond-as-me', 'advisor', 'reflect'];

/* ---------- Context retrieval ---------- */

/** Score every memory against a query by keyword + tag overlap. */
function retrieve(query, limit = 6) {
  const words = tokenize(query);
  const all = allMemories();
  const scored = all.map((m) => {
    const hay = tokenize(`${m.title} ${m.description} ${(m.tags || []).join(' ')} ${m.source}`);
    let score = 0;
    for (const w of words) if (hay.includes(w)) score += 2;
    for (const t of m.tags || []) if (query.toLowerCase().includes(t.toLowerCase())) score += 3;
    if (query.toLowerCase().includes(m.type.toLowerCase())) score += 2;
    score += m.importance * 0.5;
    if (m.type === 'Opinion' || m.type === 'Belief') score += 1;
    return { m, score };
  });
  return scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score).slice(0, limit).map((s) => s.m);
}

function tokenize(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length > 2);
}

const REF_PHRASES = [
  (m) => `You mentioned something like this in a ${lowerType(m.type)} — "${short(m.title)}" (${timeAgo(m.timelinePosition)}).`,
  (m) => `This connects to ${quote(m.title)}, which you logged ${timeAgo(m.timelinePosition)}.`,
  (m) => `I'm reminded of ${quote(m.title)} — you captured that on ${fmtDate(m.timelinePosition)}.`,
  (m) => `You touched on this before in "${short(m.title)}" (${timeAgo(m.timelinePosition)}).`,
];

function lowerType(t) { return (t === 'Important Event') ? 'important event' : t.toLowerCase(); }
function short(s) { const str = String(s || ''); return str.length > 42 ? str.slice(0, 42) + '…' : str; }
function quote(s) { return `“${String(s || '').slice(0, 60)}”`; }

/* ---------- Natural memory references ---------- */
function memoryRefs(mems, limit = 2) {
  if (!mems.length) return [];
  const refs = [];
  const pick = mems.slice(0, limit);
  for (const m of pick) refs.push(REF_PHRASES[Math.floor(Math.random() * REF_PHRASES.length)](m));
  return refs;
}

/** Detect a stated opinion change relevant to the query. */
function relevantOpinionChange(query) {
  const changes = opinionChanges();
  if (!changes.length) return null;
  const words = tokenize(query);
  for (const c of changes) {
    const hay = tokenize(`${c.from.tags.join(' ')} ${c.to.tags.join(' ')} ${c.from.title} ${c.to.title}`);
    if (words.some((w) => hay.includes(w))) {
      return { from: c.from, to: c.to, ago: timeAgo(c.to.timelinePosition) };
    }
  }
  return changes[changes.length - 1] ? { from: changes[0].from, to: changes[0].to } : null;
}

/* ---------- Respond as me ---------- */
function personalVoice() {
  const p = profile();
  const traits = p.traits || {};
  const prefs = p.preferences || {};
  const opinion = allMemories().filter((m) => m.type === 'Opinion' || m.type === 'Belief');
  const language = [
    ['communication', 75, 'I tend to keep it short and direct.', 'I usually explain things at length.'],
    ['optimism', 55, 'I lean optimistic about it.', 'I stay a bit cautious here.'],
    ['risk', 50, 'I like to weigh risks carefully.', 'I don’t mind taking a chance.'],
    ['introversion', 60, 'I work best solo.', 'I get energy from people.'],
    ['structure', 55, 'I like having a plan.', 'I go with the flow.'],
  ].map(([id, thresh, low, high]) => {
    const v = (traits[id] && traits[id].value) ?? 50;
    return v >= thresh ? high : low;
  });
  return { p, traits, prefs, opinion, language };
}

function speakAsMe(query) {
  const { p, traits, prefs, opinion, language } = personalVoice();
  const name = p.name || 'I';
  const mems = retrieve(query, 4);
  const topic = findTopic(mems);
  const parts = [];

  const opening = [
    `Hmm. If you ask me${topic ? ' about ' + topic : ''}…`,
    `Honestly?`,
    `Let me think about it from my side.`,
    `My take${topic ? ' on ' + topic : ''}, for what it's worth,`,
  ];
  parts.push(opening[Math.floor(Math.random() * opening.length)]);

  // Anchor to a relevant opinion if we have one.
  const op = mems.find((m) => m.type === 'Opinion' || m.type === 'Belief');
  if (op) {
    parts.push(`I've said before that ${lowerCase(op.title)} — ${op.description ? short(op.description) : ''} That's still mostly how I feel, ${op.confidence >= 70 ? 'pretty confidently' : "though I'm not fully sure"}.`);
  } else {
    parts.push(`I don't have a strong stored view on this yet, but off the top of my head: I'd say I lean toward ${chooseLean(query)}.`);
  }

  // Sprinkle personality traits.
  const trait = language[Math.floor(Math.random() * language.length)];
    parts.push(trait + " For me that shapes how I'd approach it.");

  // Refer to a memory if relevant.
  if (mems.length && !op) {
    parts.push(`This also reminds me of ${quote(mems[0].title)}.`);
  }
  // close
  parts.push(p.name ? `— that's me, ${p.name}, not some generic AI.` : `That's the me in my memory, anyway.`);

  const change = relevantOpinionChange(query);
  if (change) parts.push(`One thing I've noticed: my position on this has actually shifted since ${fmtDate(change.from.timelinePosition)}. I used to feel one way, now I feel another.`);

  return parts.join(' ');
}

function lowerCase(s) { const str = String(s || ''); return str ? str[0].toLowerCase() + str.slice(1) : ''; }
function findTopic(mems) { return mems[0] ? short(mems[0].title) : ''; }
function chooseLean(query) {
  const lean = /like|love|enjoy/.test(query) ? 'the practical, no-fuss option' : 'doing it myself rather than outsourcing it';
  return lean;
}

/* ---------- Advisor ---------- */
function advisor(query) {
  const mems = retrieve(query, 5);
  const changes = opinionChanges();
  const parts = [];
  parts.push(`Let me push back a little where the data supports it.`);
  if (mems.length >= 2) {
    parts.push(`You have ${mems.length} memories touching this. ${quote(mems[0].title)} (${mems[0].confidence}% confidence) and ${quote(mems[1].title)}. Consider whether you're anchored to the older one.`);
  }
  if (changes.length) {
    const c = changes[changes.length - 1];
    parts.push(`Also — your opinion here has evolved since ${fmtDate(c.from.timelinePosition)}. That's healthy, but check that your latest view is based on evidence and not just recency.`);
  }
  // Find a contradiction if any
  const contradictory = findContradiction(mems, query);
  if (contradictory) {
    parts.push(`Counter-evidence to weigh: ${quote(contradictory.title)}${contradictory.confidence < 60 ? ' — though note your own confidence in that one is only ' + contradictory.confidence + '%.' : '.'}`);
  }
  parts.push(`A good next step: set a goal or a task to validate this before committing.`);
  return parts.join(' ');
}
function findContradiction(mems, query) {
  const qLower = query.toLowerCase();
  const all = allMemories();
  const neg = /not|dislike|hate|bad|avoid/i, pos = /enjoy|love|like|good|great/i;
  for (const m of all) {
    const body = (m.description + ' ' + m.title).toLowerCase();
    if (!(new RegExp(mems.map((x) => escapeReg(x.title)).join('|')).test(''))) continue;
    if (neg.test(body) && pos.test(qLower)) return m;
    if (pos.test(body) && neg.test(qLower)) return m;
  }
  return null;
}
function escapeReg(s){return String(s).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');}

/* ---------- Reflect ---------- */
function reflect(query, mems) {
  const topics = ['what you actually value', 'what a good outcome looks like', "what you'd tell a friend in the same spot", 'which part of this is in your control'];
  const t = topics[Math.floor(Math.random() * topics.length)];
  const parts = [];
  parts.push(`I won't hand you an answer — let's dig in.`);
  if (mems.length) parts.push(`You mentioned ${quote(mems[0].title)} before.`);
  parts.push(`Thinking about ${t}, what feels true to you right now?`);
  parts.push(`And six months from now, how will you wish you'd handled this?`);
  return parts.join(' ');
}

/* ---------- Top-level responder ---------- */
export function respond(mode, text, store) {
  const mems = retrieve(text, 8);
  switch (mode) {
    case 'assistant': {
      const refs = memoryRefs(mems);
      const change = relevantOpinionChange(text);
      const parts = [assistantAnswer(text, mems)];
      parts.push(...refs);
      if (change) parts.push(`You've changed your opinion since ${fmtDate(change.from.timelinePosition)} — you used to feel differently about this.`);
      return { text: parts.join('\n'), refs: mems.slice(0, 3), mode };
    }
    case 'memory-search':
      return { text: memorySearchText(mems), refs: mems.slice(0, 6), mode };
    case 'respond-as-me':
      return { text: speakAsMe(text), refs: mems.slice(0, 2), mode };
    case 'advisor':
      return { text: advisor(text), refs: mems.slice(0, 3), mode };
    case 'reflect':
      return { text: reflect(text, mems), refs: mems.slice(0, 2), mode };
    default:
      return { text: assistantAnswer(text, mems), refs: mems.slice(0, 2), mode };
  }
}

function assistantAnswer(query, mems) {
  const st = stats();
  const p = profile();
  if (greeting(query)) {
    const name = p.name || 'there';
    return `Hi${p.name ? ', ' + p.name : ''}! I'm your memory engine. Right now I'm holding ${st.active} active memories (${st.total} total) at ~${st.avgConfidence}% average confidence. Ask me about a project, an old idea, an opinion — I can also answer as you, advise, or reflect.`;
  }
  if (/what do you (know|remember)|tell me about (yourself|me)/i.test(query)) {
    const sig = keywordSignals().slice(0, 3).map((k) => k.key).join(', ');
    return `Here's what my model of you looks like: I've captured ${st.total} memories across ${st.types} types. Your top recurring themes are ${sig || 'still forming'}. Your recent domain focus is ${domainInterests().slice(0,2).map((d) => d.label).join(' and ') || 'still emerging'}.`;
  }
  if (!mems.length) {
    return `I don't have a stored memory that clearly matches that yet. If you tell me more, I'll capture it — or add it as a new memory so it's here next time.`;
  }
  const top = mems[0];
  let ans = `Here's what's in my memory on this. Most relevant: ${quote(top.title)} (${top.type}, ${top.confidence}% confidence, ${timeAgo(top.timelinePosition)}).`;
  if (top.description) ans += ` ${short(top.description)}`;
  if (mems.length > 1) ans += ` I also have ${mems.length - 1} other related item${mems.length > 2 ? 's' : ''} I can pull up.`;
  return ans;
}

function memorySearchText(mems) {
  if (!mems.length) return `No matching memories found. Try different keywords, or save this as a new memory.`;
  return `Found ${mems.length} relevant memory${mems.length > 1 ? 'ies' : ''}:\n` + mems.map((m, i) => `${i + 1}. ${m.title} — ${m.type} (${m.confidence}%) — ${timeAgo(m.timelinePosition)}`).join('\n');
}

function greeting(q) { return /^(hi|hello|hey|yo|sup|howdy|good (morning|afternoon|evening))\b/i.test(q.trim()); }

/** Suggested starter prompts for the chat UI. */
export function suggestions(mode) {
  if (mode === 'respond-as-me') return ['What would I say about trying something new?', 'How do I feel about AI?', 'What am I working toward?'];
  if (mode === 'advisor') return ['Should I pursue the new idea?', 'Am I overthinking my current goal?'];
  if (mode === 'reflect') return ['Help me reflect on my career goals', 'What have I been avoiding?'];
  if (mode === 'memory-search') return ['What did I do last month?', 'find robotics', 'show goals'];
  return ['What do you remember about me?', 'Tell me about my recent ideas', 'How have I changed?'];
}

export default { respond, MODES, suggestions };
