/* ============================================================================
 * views/dashboard.js — the home screen of the digital brain.
 * A grid of animated, insight-dense cards summarising the whole model.
 * ============================================================================ */

import { h, icon, counterEl, fmtDate, timeAgo } from '../utils.js';
import { stats, getAll } from '../memory.js';
import { computeInsights, dashboardMetrics, heatmapData, weeklyActivity } from '../insights.js';
import { profile, domainInterests } from '../personality.js';
import { openQuickAdd, emptyState, sectionHeader } from './common.js';
import { confRing, sparkline, progressBar, animateBars } from '../animations.js';
import { openMemoryModal } from './memory-detail.js';
import { navigate } from '../main.js';

export function render(container) {
  container.innerHTML = '';
  const view = h('div', { class: 'view-in' });

  view.append(hero());

  // metrics
  view.append(metricsRow());

  const grid = h('div', { class: 'grid grid-dash', style: 'margin-top:18px' });
  grid.append(leftCol());
  grid.append(rightCol());
  view.append(grid);

  // bottom row: activity + growth
  const bottom = h('div', { class: 'grid grid-2', style: 'margin-top:18px' });
  bottom.append(activityCard());
  bottom.append(growthCard());
  view.append(bottom);

  container.append(view);
  animateBars(view);
}

function hero() {
  const p = profile();
  const name = p.name || 'you';
  const st = stats();
  return h('div', { class: 'hero' },
    h('div', { class: 'hero-card' },
      h('div', { class: 'hero-greet' }, 'Good ' + timeOfDay() + '.'),
      h('div', { class: 'hero-title' }, `This is ${name}'s brain`),
      h('div', { class: 'hero-desc' }, `A living model built from ${st.active} memories across ${st.types} types. It remembers what you tell it — and keeps learning how you think, feel and change.`),
      h('div', { class: 'hero-chips' },
        h('span', { class: 'tag' }, `↯ ${st.avgConfidence}% avg confidence`),
        h('span', { class: 'tag' }, `updated ${timeAgo(st.lastUpdated)}`),
      ),
      h('div', { class: 'mt-16', style: 'display:flex;gap:10px' },
        h('button', { class: 'btn primary', onclick: () => openQuickAdd() }, icon('plus', 15), 'Capture memory'),
        h('button', { class: 'btn', onclick: () => navigate('chat') }, icon('chat', 15), 'Ask the brain'))),
    h('div', { class: 'card', style: 'display:flex;flex-direction:column;justify-content:center' },
      h('div', { style: 'display:flex;align-items:center;gap:16px' },
        confRing(st.avgConfidence, { color: '#5eead4' }),
        h('div', {},
          h('div', { style: 'font-size:13px;color:var(--text-dim);margin-bottom:4px' }, 'Model confidence'),
          h('div', { style: 'font-size:22px;font-weight:700' }, counterEl(st.total, {}), ' memories'),
          h('div', { style: 'font-size:12px;color:var(--text-faint);margin-top:4px' }, `${st.byType['Belief'] || 0} beliefs · ${st.byType['Opinion'] || 0} opinions · ${st.byType['Goal'] || 0} goals`)))));
}

function timeOfDay() {
  const hh = new Date().getHours();
  if (hh < 5) return 'late night';
  if (hh < 12) return 'morning';
  if (hh < 18) return 'afternoon';
  return 'evening';
}

function metricsRow() {
  const m = dashboardMetrics();
  const tiles = [
    { lbl: 'Memories', val: m.total, sub: `${m.memoryGrowth30} in last 30 days`, ico: 'database', color: 'var(--accent)' },
    { lbl: 'Avg confidence', val: m.avgConfidence + '%', sub: 'weighted by evidence', ico: 'target', color: 'var(--green)' },
    { lbl: 'Insights', val: m.insights, sub: 'trends detected', ico: 'insights', color: 'var(--accent-3)' },
    { lbl: 'Core focus', val: (m.topFocus?.tag || '—').slice(0, 12), sub: m.topFocus ? `${m.topFocus.count} mentions` : 'still forming', ico: 'tag', color: 'var(--pink)' },
  ];
  return h('div', { class: 'ins-metrics', style: 'margin-top:18px' },
    ...tiles.map((t) => h('div', { class: 'card ins-metric' },
      h('div', { style: 'color:' + t.color, display: 'grid', placeItems: 'center', marginBottom: '6px' }, icon(t.ico, 22)),
      h('div', { class: 'im-val' }, t.val),
      h('div', { class: 'im-lbl' }, t.lbl),
      h('div', { style: 'font-size:11px;color:var(--text-faint);margin-top:2px' }, t.sub))));
}

function leftCol() {
  const col = h('div', { style: 'display:flex;flex-direction:column;gap:18px' });
  col.append(recentMemoriesCard());
  col.append(insightsPreview());
  col.append(activityTimelineCard());
  return col;
}
function rightCol() {
  const col = h('div', { style: 'display:flex;flex-direction:column;gap:18px' });
  col.append(todaySummary());
  col.append(goalsCard());
  col.append(personalityCard());
  col.append(habitCard());
  return col;
}

function recentMemoriesCard() {
  const recent = getAll().sort((a, b) => new Date(b.updatedDate) - new Date(a.updatedDate)).slice(0, 5);
  return h('div', { class: 'card' },
    sectionHeader('Recent memories', h('button', { class: 'btn sm ghost', onclick: () => navigate('memory') }, 'All →')),
    recent.length ? h('div', { class: 'row-list' }, ...recent.map((m) => memoryRowMini(m)))
      : emptyState('memory', 'No memories yet', 'Capture your first memory to start building the model.'));
}

function memoryRowMini(m) {
  return h('div', { class: 'row-item', style: 'cursor:pointer', onclick: () => openMemoryModal(m.id) },
    h('div', { class: 'ri-ico' }, icon(typeIcon(m.type), 16)),
    h('div', { class: 'ri-main' },
      h('div', { class: 'ri-title' }, m.title),
      h('div', { class: 'ri-sub' }, `${m.type} · ↯${m.confidence}% · ${timeAgo(m.updatedDate)}`)));
}
function typeIcon(t) { const m = { Idea: 'ideas', Thought: 'thoughts', Goal: 'target', Project: 'folder', Task: 'tasks', Opinion: 'spark', Belief: 'brain', Fact: 'database', Conversation: 'chat', 'Coding Session': 'code', Habit: 'check' }; return m[t] || 'spark'; }

function insightsPreview() {
  const ins = computeInsights().slice(0, 3);
  return h('div', { class: 'card' },
    sectionHeader('Insights', h('button', { class: 'btn sm ghost', onclick: () => navigate('insights') }, 'All →')),
    ins.length ? h('div', { style: 'display:flex;flex-direction:column;gap:10px' }, ...ins.map((i) => h('div', { class: 'insight' },
      h('div', { class: 'ins-ico' }, icon(i.icon, 18)),
      h('div', {},
        h('div', { class: 'ins-title' }, i.title),
        h('div', { class: 'ins-body' }, i.body)))))
      : emptyState('insights', 'No insights yet', 'The brain learns your patterns from your memories.'));
}

function activityTimelineCard() {
  const recent = getAll().filter((m) => m.timelinePosition).sort((a, b) => new Date(b.timelinePosition) - new Date(a.timelinePosition)).slice(0, 6);
  return h('div', { class: 'card' },
    sectionHeader('Activity timeline', h('button', { class: 'btn sm ghost', onclick: () => navigate('timeline') }, 'Timeline →')),
    recent.length ? h('div', { class: 'timeline' }, ...recent.map((m) => h('div', { class: 'tl-item', style: 'padding-bottom:12px' },
      h('div', { class: 'tl-date' }, fmtDate(m.timelinePosition) + ' · ' + m.type),
      h('div', { style: 'font-size:14px;font-weight:500;cursor:pointer', onclick: () => openMemoryModal(m.id) }, m.title))))
      : emptyState('timeline', 'Timeline is empty', 'Every memory is placed on the master timeline automatically.'));
}

function todaySummary() {
  const todayCount = getAll().filter((m) => new Date(m.timelinePosition).toDateString() === new Date().toDateString()).length;
  const p = profile();
  const topTrait = Object.entries(p.traits || {})[0];
  return h('div', { class: 'card' },
    h('div', { class: 'card-title', style: 'margin-bottom:12px' }, icon('calendar', 15), "Today's summary"),
    h('div', { style: 'display:flex;flex-direction:column;gap:12px' },
      h('div', { class: 'quick-stat' },
        h('div', { class: 'qs-val' }, counterEl(todayCount)),
        h('div', { class: 'qs-lbl' }, 'captured today')),
      h('div', { style: 'font-size:13px;color:var(--text-dim);line-height:1.6' },
        p.name ? `${p.name}, your brain is ${Math.round(modelHealth())}% full of signal.` : 'Feed your brain to see today\'s summary.',
        topTrait ? h('div', { class: 'mt-8' }, `Strongest trait: ${topTrait[1].label}`) : null)));
}

function goalsCard() {
  const goals = getAll().filter((g) => g.type === 'Goal' && g.status !== 'done').slice(0, 4);
  return h('div', { class: 'card' },
    sectionHeader('Current goals', h('button', { class: 'btn sm ghost', onclick: () => navigate('tasks') }, 'Tasks →')),
    goals.length ? h('div', { class: 'row-list' }, ...goals.map((g) => h('div', { class: 'row-item' },
      h('div', { class: 'ri-ico' }, icon('target', 16)),
      h('div', { class: 'ri-main' },
        h('div', { class: 'ri-title' }, g.title),
        h('div', { class: 'ri-sub' }, `↯${g.confidence}% · ${g.status}`)),
      h('button', { class: 'btn sm ghost', onclick: () => openMemoryModal(g.id) }, 'Open'))))
      : emptyState('target', 'No active goals', 'Set a goal and it will appear here.'));
}

function personalityCard() {
  const p = profile();
  const traits = Object.entries(p.traits || {});
  const shown = traits.slice(0, 4);
  return h('div', { class: 'card' },
    sectionHeader('Personality evolution', h('button', { class: 'btn sm ghost', onclick: () => navigate('personality') }, 'Profile →')),
    shown.length ? h('div', {}, ...shown.map(([id, t]) => h('div', { class: 'trait' },
      h('div', { class: 'trait-label' }, t.label),
      h('div', { class: 'trait-bar' }, h('span', { style: `width:${t.value}%` })),
      h('div', { class: 'trait-end' }, t.high)))) 
      : emptyState('personality', 'No profile yet', 'Complete onboarding to seed your personality model.'));
}

function habitCard() {
  const habits = getAll().filter((m) => m.type === 'Habit').slice(0, 4);
  return h('div', { class: 'card' },
    sectionHeader('Habit tracking', h('button', { class: 'btn sm ghost', onclick: () => navigate('memory') }, 'All →')),
    habits.length ? h('div', { class: 'row-list' }, ...habits.map((hb) => h('div', { class: 'row-item' },
      h('div', { class: 'ri-ico' }, icon('check', 16)),
      h('div', { class: 'ri-main' },
        h('div', { class: 'ri-title' }, hb.title),
        h('div', { class: 'ri-sub' }, `↯${hb.confidence}% consistency`)),
      progressBar(hb.confidence, { color: 'cool' }))))
      : emptyState('check', 'No habits tracked', 'Log habits to see consistency over time.'));
}

function activityCard() {
  const heat = heatmapData();
  return h('div', { class: 'card' },
    sectionHeader('Confidence & activity heatmap', h('span', { class: 'muted', style: 'font-weight:500;font-size:12px' }, 'last 14 weeks')),
    h('div', { class: 'heatmap' }, ...heat.map((c) => h('div', { class: 'hm-cell s' + c.level, title: `${c.date.toDateString()}: ${c.count}` }))),
    h('div', { class: 'hm-legend' }, h('span', {}, 'Less'), h('div', { class: 'hm-cell s1' }), h('div', { class: 'hm-cell s2' }), h('div', { class: 'hm-cell s3' }), h('div', { class: 'hm-cell s4' }), h('span', {}, 'More')));
}

function growthCard() {
  const weekly = weeklyActivity();
  const total = weekly.reduce((a, b) => a + b, 0);
  const doms = domainInterests().slice(0, 4);
  return h('div', { class: 'card' },
    sectionHeader('Memory growth', h('span', { class: 'muted', style: 'font-weight:500;font-size:12px' }, `${total} memories · 12 weeks`)),
    sparkline(weekly),
    h('div', { class: 'divider' }),
    h('div', { class: 'section-title', style: 'font-size:13px' }, 'Learning progress'),
    doms.length ? h('div', {}, ...doms.map((d) => h('div', { class: 'bar-row' },
      h('span', { class: 'bar-label' }, d.label),
      h('div', { class: 'bar-track' }, h('span', { style: 'width:0', dataset: { w: Math.min(100, d.count * 12) + '%' } })),
      h('span', { class: 'bar-val' }, d.count))))
      : h('div', { class: 'dim', style: 'font-size:13px' }, 'No domain signals yet.'));
}

function modelHealth() {
  const st = stats();
  const m = dashboardMetrics();
  return Math.min(100, (st.total * 6) + m.avgConfidence * 0.3);
}

export default { render };
