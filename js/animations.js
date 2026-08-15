/* ============================================================================
 * animations.js — UI motion helpers: scroll reveal, sparklines, simple charts.
 * ============================================================================ */

import { icon, h } from './utils.js';

/** IntersectionObserver-based scroll reveal for a container's children. */
export function setupReveal(root = document) {
  const els = root.querySelectorAll('[data-reveal]');
  if (!els.length) return;
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) {
        e.target.style.opacity = '1';
        e.target.style.transform = 'none';
        io.unobserve(e.target);
      }
    }
  }, { threshold: 0.12 });
  for (const el of els) {
    el.style.opacity = '0';
    el.style.transform = 'translateY(14px)';
    el.style.transition = 'opacity 0.5s ease, transform 0.5s ease';
    io.observe(el);
  }
  return io;
}

/** Draw an SVG sparkline from an array of numbers. Returns the <svg>. */
export function sparkline(values, { width = 260, height = 56, id = 'sparkFill' } = {}) {
  const max = Math.max(...values, 1);
  const min = Math.min(...values);
  const range = max - min || 1;
  const n = values.length;
  const pts = values.map((v, i) => {
    const x = (i / Math.max(1, n - 1)) * (width - 4) + 2;
    const y = height - 6 - ((v - min) / range) * (height - 14);
    return [x, y];
  });
  const line = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
  const area = `${line} L${(width - 2).toFixed(1)},${height} L2,${height} Z`;
  const svg = h('svg', { viewBox: `0 0 ${width} ${height}`, preserveAspectRatio: 'none', class: 'sparkline' },
    h('defs', {}, h('linearGradient', { id }, h('stop', { offset: '0%', 'stop-color': '#7c8bff', 'stop-opacity': '0.5' }), h('stop', { offset: '100%', 'stop-color': '#5eead4', 'stop-opacity': '0.05' }))),
    h('path', { d: area, class: 'area' }),
    h('path', { d: line }),
  );
  svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  return svg;
}

/** Animated horizontal bar row. */
export function barRow(label, value, pct, opts = {}) {
  return h('div', { class: 'bar-row' },
    h('span', { class: 'bar-label' }, label),
    h('div', { class: 'bar-track' }, h('span', { style: `width:0%`, dataset: { w: pct + '%' }, class: opts.color })),
    h('span', { class: 'bar-val' }, String(value)),
  );
}

/** Trigger width transitions on bars inside a container after paint. */
export function animateBars(root) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    root.querySelectorAll('.bar-track > span[data-w]').forEach((s) => { s.style.width = s.dataset.w; });
  }));
}

/** Confidence ring (SVG donut) with animated stroke. */
export function confRing(percent, { size = 74, stroke = 6, color = '#7c8bff' } = {}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const wrap = h('div', { class: 'conf-ring', style: `width:${size}px;height:${size}px` });
  const svg = h('svg', { viewBox: `0 0 ${size} ${size}`, width: size, height: size });
  const ns = 'http://www.w3.org/2000/svg';
  const bg = document.createElementNS(ns, 'circle');
  const fg = document.createElementNS(ns, 'circle');
  [bg, fg].forEach((el) => { el.setAttribute('cx', size / 2); el.setAttribute('cy', size / 2); el.setAttribute('r', r); el.setAttribute('fill', 'none'); });
  bg.setAttribute('stroke', 'rgba(255,255,255,0.08)');
  bg.setAttribute('stroke-width', stroke);
  fg.setAttribute('stroke', color);
  fg.setAttribute('stroke-width', stroke);
  fg.setAttribute('stroke-linecap', 'round');
  fg.setAttribute('stroke-dasharray', c);
  fg.setAttribute('stroke-dashoffset', c);
  fg.style.transition = 'stroke-dashoffset 1.2s cubic-bezier(0.22,1,0.36,1)';
  svg.append(bg, fg);
  const val = h('div', { class: 'cr-val' }, `${percent}%`);
  wrap.append(svg, val);
  requestAnimationFrame(() => requestAnimationFrame(() => { fg.setAttribute('stroke-dashoffset', c * (1 - percent / 100)); }));
  return wrap;
}

/** Animated progress bar element. */
export function progressBar(percent, opts = {}) {
  const track = h('div', { class: 'progress ' + (opts.color || '') },
    h('span', { style: 'width:0%', dataset: { w: percent + '%' } }));
  requestAnimationFrame(() => requestAnimationFrame(() => { track.firstChild.style.width = percent + '%'; }));
  return track;
}
