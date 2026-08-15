/* ============================================================================
 * graph.js — relationship graph renderer.
 *
 * Draws every memory (and topic clusters derived from tags) as an interactive
 * force-directed graph. Clicking a node navigates to that memory's detail.
 * ============================================================================ */

import { graphNodes } from './personality.js';
import { icon } from './utils.js';

const NS = 'http://www.w3.org/2000/svg';

/**
 * Render the graph into a container. `onNodeClick(id)` is called when a node
 * is selected (the id is either a memory id or a synthetic "tag:..." id).
 */
export function renderGraph(container, onNodeClick) {
  const { nodes, edges } = graphNodes();
  if (!nodes.length) {
    container.innerHTML = '';
    container.append(emptyGraph());
    return;
  }

  const width = container.clientWidth || 800;
  const height = container.clientHeight || 460;
  container.innerHTML = '';

  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.classList.add('graph-svg');

  // color per type cluster
  const colorFor = (type) => ({
    'Opinion': '#b08cff', 'Belief': '#b08cff', 'Fact': '#7c8bff', 'Goal': '#5ce38b',
    'Idea': '#f7b955', 'Project': '#5eead4', 'Task': '#ff6bb5', 'Conversation': '#7c8bff',
    'Coding Session': '#5eead4', 'Thought': '#ff6bb5', 'Habit': '#5ce38b', 'Topic': '#8b93a7',
  }[type] || '#8b93a7');

  // ---- layout: simple deterministic physics so it feels stable ----
  const positions = new Map();
  const n = nodes.length;
  const cx = width / 2, cy = height / 2;
  const radius = Math.min(width, height) * 0.34;
  nodes.forEach((node, i) => {
    const ang = (i / Math.max(1, n)) * Math.PI * 2 - Math.PI / 2;
    const r = radius * (0.6 + (node.importance || 2) / 5 * 0.6);
    positions.set(node.id, { x: cx + Math.cos(ang) * r + (Math.random() - 0.5) * 20, y: cy + Math.sin(ang) * r + (Math.random() - 0.5) * 20 });
  });
  // connected nodes pulled together
  for (let iter = 0; iter < 80; iter++) {
    for (const e of edges) {
      const a = positions.get(e.source), b = positions.get(e.target);
      if (!a || !b) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      const pull = (d - 90) * 0.04;
      const ux = dx / d, uy = dy / d;
      a.x += ux * pull * 0.5; a.y += uy * pull * 0.5;
      b.x -= ux * pull * 0.5; b.y -= uy * pull * 0.5;
    }
  }

  const linkEls = new Map();
  for (const e of edges) {
    const a = positions.get(e.source), b = positions.get(e.target);
    if (!a || !b) continue;
    const line = document.createElementNS(NS, 'line');
    line.classList.add('link');
    line.setAttribute('x1', a.x); line.setAttribute('y1', a.y);
    line.setAttribute('x2', b.x); line.setAttribute('y2', b.y);
    svg.append(line);
    linkEls.set(e.source + '::' + e.target, line);
  }

  const nodeEls = [];
  for (const node of nodes) {
    const p = positions.get(node.id);
    if (!p) continue;
    const g = document.createElementNS(NS, 'g');
    g.classList.add('node');
    const size = 5 + (node.importance || 2) * 2.4;
    const circle = document.createElementNS(NS, 'circle');
    circle.setAttribute('r', size);
    circle.setAttribute('fill', colorFor(node.type));
    circle.setAttribute('fill-opacity', 0.85);
    circle.setAttribute('stroke', 'rgba(255,255,255,0.4)');
    circle.setAttribute('stroke-width', '1.2');
    circle.setAttribute('cx', p.x); circle.setAttribute('cy', p.y);
    const text = document.createElementNS(NS, 'text');
    text.setAttribute('x', p.x + size + 5); text.setAttribute('y', p.y + 3);
    text.textContent = node.label;
    g.append(circle, text);
    g.addEventListener('click', () => onNodeClick && onNodeClick(node));
    svg.append(g);
    nodeEls.push({ g, node, circle, p });
  }

  container.append(svg);
  return { svg, nodes, nodeEls };
}

function emptyGraph() {
  const box = document.createElement('div');
  box.className = 'empty';
  box.append(icon('link', 44));
  box.append(Object.assign(document.createElement('div'), { className: 'empty-title', textContent: 'No connections yet' }));
  box.append(Object.assign(document.createElement('div'), { textContent: 'Link memories to each other to build your relationship graph.' }));
  return box;
}

export default { renderGraph };
