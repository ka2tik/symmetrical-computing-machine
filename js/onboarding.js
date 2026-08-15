/* ============================================================================
 * onboarding.js — first-launch questionnaire that seeds the personality model.
 * Each answer maps onto a trait measurement or a stored preference.
 * ============================================================================ */

import { h, icon, esc } from './utils.js';
import { profile, setTrait, setPreference, addValue } from './personality.js';
import { setFile, getFile } from './storage.js';

const STEPS = [
  {
    id: 'name', kind: 'text', question: 'What should I call you?', hint: 'This seeds your identity in the model.',
  },
  {
    id: 'communication', kind: 'single', question: 'How do you usually communicate?', hint: 'Shapes how "respond as me" sounds.',
    options: [{ v: 35, label: 'Short & direct', sub: 'Get to the point' }, { v: 60, label: 'Balanced', sub: 'Depends on the topic' }, { v: 85, label: 'Expressive', sub: 'Explain in detail' }],
  },
  {
    id: 'humor', kind: 'single', question: 'How much humor shows up in your conversations?', hint: '',
    options: [{ v: 30, label: 'Mostly serious', sub: 'Focused on the task' }, { v: 60, label: 'Sarcastic wit', sub: 'Depends who I\'m with' }, { v: 88, label: 'Very playful', sub: 'Humor is part of how I think' }],
  },
  {
    id: 'introversion', kind: 'single', question: 'Where do you recharge?', hint: '',
    options: [{ v: 20, label: 'I\'m an introvert', sub: 'Solo time recharges me' }, { v: 50, label: 'In between', sub: 'Depends on the week' }, { v: 82, label: 'I\'m an extrovert', sub: 'People give me energy' }],
  },
  {
    id: 'optimism', kind: 'single', question: 'How optimistic are you by default?', hint: 'The brain tracks whether this drifts over time.',
    options: [{ v: 25, label: 'Pessimistic', sub: 'Assume the worst, be prepared' }, { v: 55, label: 'Realistic', sub: 'Hope for the best, plan for worst' }, { v: 85, label: 'Optimistic', sub: 'Assume things will work out' }],
  },
  {
    id: 'risk', kind: 'single', question: 'How do you feel about risk?', hint: '',
    options: [{ v: 25, label: 'Risk-averse', sub: 'Stability matters most' }, { v: 55, label: 'Calculated', sub: 'Risk if the upside is clear' }, { v: 85, label: 'Risk-seeking', sub: 'Big bets, big returns' }],
  },
  {
    id: 'decision', kind: 'single', question: 'How do you make decisions?', hint: '',
    options: [{ v: 25, label: 'Emotional', sub: 'Follow my gut' }, { v: 55, label: 'Balanced', sub: 'Heart and head together' }, { v: 85, label: 'Analytical', sub: 'Data and tradeoffs first' }],
  },
  {
    id: 'creativity', kind: 'single', question: 'How do you approach new problems?', hint: '',
    options: [{ v: 30, label: 'Conventional', sub: 'Proven methods work' }, { v: 60, label: 'Adaptive', sub: 'Mix of known and new' }, { v: 88, label: 'Inventive', sub: 'Break the pattern' }],
  },
  {
    id: 'leadership', kind: 'single', question: 'What role do you naturally take?', hint: '',
    options: [{ v: 25, label: 'Follower', sub: 'I support the team' }, { v: 55, label: 'Collaborator', sub: 'Shared ownership' }, { v: 85, label: 'Leader', sub: 'I drive direction' }],
  },
  {
    id: 'stress', kind: 'single', question: 'How do you handle stress?', hint: '',
    options: [{ v: 25, label: 'Anxious', sub: 'I feel it strongly' }, { v: 55, label: 'Steady', sub: 'I cope, sometimes with help' }, { v: 85, label: 'Calm', sub: 'I thrive under pressure' }],
  },
  {
    id: 'structure', kind: 'single', question: 'How structured is your life?', hint: '',
    options: [{ v: 25, label: 'Flexible', sub: 'Plans change often' }, { v: 55, label: 'Balanced', sub: 'Routine with flexibility' }, { v: 85, label: 'Rigid', sub: 'I love a clear plan' }],
  },
  {
    id: 'values', kind: 'multi', question: 'What do you value most?', hint: 'Pick any that resonate.',
    options: ['Growth', 'Family', 'Freedom', 'Health', 'Creativity', 'Knowledge', 'Wealth', 'Community', 'Adventure', 'Simplicity', 'Impact', 'Integrity'].map((v) => ({ v, label: v })),
  },
  {
    id: 'learning', kind: 'text', question: 'How do you learn best?', hint: 'e.g. "by doing", "reading deeply", "videos", "mentors"', pref: 'learning',
  },
  {
    id: 'career', kind: 'text', question: 'What are your career goals?', hint: 'Short phrase — this becomes a goal signal', pref: 'career',
  },
  {
    id: 'music', kind: 'text', question: 'What music do you listen to?', hint: 'e.g. "lo-fi hip-hop", "jazz", "metal"', pref: 'music',
  },
  {
    id: 'tech', kind: 'text', question: 'Favorite technologies or tools?', hint: 'e.g. "Python", "React", "neovim"', pref: 'technologies',
  },
  {
    id: 'books', kind: 'text', question: 'Favorite books or authors?', hint: 'Optional', pref: 'books',
  },
  {
    id: 'movies', kind: 'text', question: 'Favorite movies or shows?', hint: 'Optional', pref: 'movies',
  },
  {
    id: 'politics', kind: 'text', question: 'Political views (optional)', hint: 'Only what you\'re comfortable sharing', pref: 'politics', optional: true,
  },
  {
    id: 'religion', kind: 'text', question: 'Religious or spiritual views (optional)', hint: 'Only what you\'re comfortable sharing', pref: 'religion', optional: true,
  },
  {
    id: 'interests', kind: 'text', question: 'Other interests or hobbies?', hint: 'Comma-separated — helps the brain spot trends', pref: 'interests',
  },
];

export function startOnboarding() {
  const root = document.getElementById('onboardRoot');
  const p = profile();
  root.innerHTML = '';
  const wrap = h('div', { class: 'onboard' },
    h('div', { class: 'onboard-inner' }, (() => {
      const progress = h('div', { class: 'onboard-progress' });
      let step = 0;

      const content = h('div', {}, '');
      const nav = h('div', { class: 'ob-nav' },
        h('button', { class: 'btn', id: 'obBack', onclick: () => go(step - 1) }, icon('chevron', 15), 'Back'),
        h('button', { class: 'btn primary', id: 'obNext', onclick: next }, 'Continue →'));
      const holder = h('div', {}, progress, content, nav);

      function renderProgress() {
        progress.innerHTML = '';
        for (let i = 0; i < STEPS.length; i++) progress.append(h('div', { class: 'op' + (i < step ? ' done' : (i === step ? ' done' : '')) }));
      }

      function go(i) {
        step = Math.max(0, Math.min(STEPS.length - 1, i));
        renderProgress();
        renderStep();
      }

      const answers = {};
      function renderStep() {
        const s = STEPS[step];
        content.innerHTML = '';
        const q = h('div', {}, 
          h('div', { class: 'ob-q' }, `${step + 1}. ${esc(s.question)}`),
          s.hint ? h('div', { class: 'ob-hint' }, esc(s.hint)) : null);
        content.append(q);
        nav.querySelector('#obBack').style.visibility = step === 0 ? 'hidden' : 'visible';
        const nextBtn = nav.querySelector('#obNext');
        nextBtn.textContent = step === STEPS.length - 1 ? 'Finish' : 'Continue →';

        if (s.kind === 'single') {
          const grid = h('div', { class: 'ob-opt-grid' });
          for (const o of s.options) {
            const opt = h('button', { class: 'ob-opt' + (answers[s.id] === o.v ? ' selected' : ''), onclick: () => { answers[s.id] = o.v; grid.querySelectorAll('.ob-opt').forEach((x) => x.classList.remove('selected')); opt.classList.add('selected'); } },
              h('div', { class: 'ob-opt-title' }, o.label),
              o.sub ? h('div', { class: 'ob-opt-sub' }, o.sub) : null);
            grid.append(opt);
          }
          content.append(grid);
        } else if (s.kind === 'multi') {
          const grid = h('div', { class: 'ob-opt-grid' });
          const selected = answers[s.id] || [];
          for (const o of s.options) {
            const opt = h('button', { class: 'ob-opt' + (selected.includes(o.v) ? ' selected' : ''), onclick: () => { const arr = answers[s.id] || []; const i = arr.indexOf(o.v); if (i >= 0) arr.splice(i, 1); else arr.push(o.v); answers[s.id] = arr; opt.classList.toggle('selected'); } },
              h('div', { class: 'ob-opt-title' }, o.label));
            grid.append(opt);
          }
          content.append(grid);
        } else {
          const inp = h('textarea', { class: 'input textarea', placeholder: 'Type here…', rows: 2 });
          if (answers[s.id]) inp.value = answers[s.id];
          inp.oninput = () => answers[s.id] = inp.value;
          content.append(h('div', { class: 'mt-16' }, inp));
          setTimeout(() => inp.focus(), 50);
        }
      }

      function next() {
        const s = STEPS[step];
        if (s.kind === 'single' && answers[s.id] == null) { toast('Please pick an option to continue'); return; }
        if (step < STEPS.length - 1) { go(step + 1); }
        else finish();
      }

      function finish() {
        const p = profile();
        p.initialized = true;
        p.name = (answers.name || '').trim() || 'Me';
        for (const s of STEPS) {
          if (s.kind === 'single' && answers[s.id] != null) setTrait(s.id, answers[s.id]);
          else if (s.kind === 'multi' && answers[s.id]) for (const v of answers[s.id]) addValue(v);
          else if (s.kind === 'text' && s.pref && answers[s.id]) setPreference(s.pref, answers[s.id].trim());
        }
        p.summary = `The model of ${p.name}, built from first principles.`;
        p.updatedAt = new Date().toISOString();
        setFile('personality', p);
        const meta = getFile('meta');
        meta.started = true;
        meta.createdAt = meta.createdAt || new Date().toISOString();
        meta.name = p.name;
        setFile('meta', meta);
        wrap.remove();
        document.getElementById('view').innerHTML = '';
        location.reload();
      }

      function toast(msg) { const t = h('div', { class: 'toast' }, h('span', { class: 'toast-dot' }), h('span', {}, msg)); document.getElementById('toastRoot').append(t); setTimeout(() => t.remove(), 1800); }

      go(0);
      return holder;
    })()));
  root.append(wrap);
}

export default { startOnboarding };
