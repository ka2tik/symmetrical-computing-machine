/* ============================================================================
 * views/chat.js — conversation with the brain. Five modes.
 * ============================================================================ */

import { h, icon, esc } from '../utils.js';
import { respond, MODES, suggestions } from '../chat.js';
import { profile } from '../personality.js';
import { openMemoryModal } from './memory-detail.js';
import { toast } from '../utils.js';

let mode = 'assistant';

export function render(container) {
  container.innerHTML = '';
  const p = profile();
  const view = h('div', { class: 'view-in chat-wrap' });

  // mode switcher
  const modes = h('div', { class: 'chat-modes' },
    modeBtn('assistant', 'Assistant', 'helpful companion'),
    modeBtn('memory-search', 'Memory Search', 'pull relevant memories'),
    modeBtn('respond-as-me', 'Respond As Me', 'answer as you would'),
    modeBtn('advisor', 'Advisor', 'challenge your opinions'),
    modeBtn('reflect', 'Reflect', 'deepen understanding'));
  view.append(modes);

  const log = h('div', { class: 'chat-log', id: 'chatLog' });
  view.append(log);

  // starter greeting
  addMsg(log, 'ai', `I'm your memory engine${p.name ? ', ' + p.name : ''}. I answer from what I've learned about you, not from general knowledge. Try a mode, or tap a suggestion below.`);

  // suggestions
  const sugRow = h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;margin-top:12px' });
  const drawSugs = () => {
    sugRow.innerHTML = '';
    for (const s of suggestions(mode)) {
      sugRow.append(h('button', { class: 'filter-pill', onclick: () => { input.value = s; send(); } }, s));
    }
  };
  drawSugs();
  view.append(sugRow);

  // input
  const inputWrap = h('div', { class: 'chat-input-wrap' });
  const input = h('textarea', { class: 'input chat-input', placeholder: 'Message the brain… (Enter to send, Shift+Enter for newline)' });
  const sendBtn = h('button', { class: 'btn primary chat-send', onclick: () => send() }, icon('chat', 16), 'Send');
  inputWrap.append(input, sendBtn);
  view.append(inputWrap);

  container.append(view);

  function send() {
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    addMsg(log, 'user', text);
    const typing = h('div', { class: 'msg ai' },
      h('div', { class: 'msg-avatar' }, '…'),
      h('div', {}, h('div', { class: 'msg-bubble chat-typing' }, h('span', {}), h('span', {}), h('span', {}))));
    log.append(typing);
    log.scrollTop = log.scrollHeight;
    setTimeout(() => {
      typing.remove();
      const res = respond(mode, text);
      addMsg(log, 'ai', res.text, res.refs);
    }, 500 + Math.random() * 500);
  }

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
  });

  function modeBtn(id, label, sub) {
    const btn = h('button', { class: 'chat-mode' + (mode === id ? ' active' : ''), title: sub, onclick: () => { mode = id; document.querySelectorAll('.chat-mode').forEach((x) => x.classList.remove('active')); btn.classList.add('active'); drawSugs(); toast(`Mode: ${label}`); } }, label);
    return btn;
  }

  return { refresh: render, setMode: (m) => { mode = m; } };
}

function addMsg(log, who, text, refs = []) {
  const p = profile();
  const name = (who === 'user' && p.name) ? p.name.split(' ')[0].slice(0, 1).toUpperCase() : 'S';
  const msg = h('div', { class: 'msg ' + who },
    h('div', { class: 'msg-avatar' }, name),
    h('div', {},
      h('div', { class: 'msg-bubble' }, ...text.split('\n').map((line) => h('p', {}, esc(line)))),
      refs.length ? h('div', { style: 'display:flex;flex-wrap:wrap;gap:6px;margin-top:8px' }, ...refs.map((r) => h('span', { class: 'memo-ref', onclick: () => openMemoryModal(r.id) }, '↯ ' + esc(r.title.slice(0, 26))))) : null));
  log.append(msg);
  log.scrollTop = log.scrollHeight;
}

export default { render };
