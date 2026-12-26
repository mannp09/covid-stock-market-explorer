// A small SVG chart kit: line charts with a crosshair, and diverging bars.

import { time, monthDate, longDate, percent, signed } from '../core/facts.js';

const SVG = 'http://www.w3.org/2000/svg';

export function svg(name, attributes = {}, text) {
  const node = document.createElementNS(SVG, name);
  for (const [k, v] of Object.entries(attributes)) node.setAttribute(k, v);
  if (text !== undefined) node.textContent = text;
  return node;
}

export function html(tag, className = '', text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export const scale = (d0, d1, r0, r1) => (v) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);

/** Round tick values covering [lo, hi]. */
export function ticks(lo, hi, count = 5) {
  const rough = (hi - lo) / count;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= rough);
  const out = [];
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + 1e-9; v += step) out.push(Number(v.toFixed(6)));
  return out;
}

const MONTH = 30.44 * 86400000;

/** Date ticks that fall on the first of a month, spaced to fit. */
export function dateTicks(t0, t1, max) {
  const every = [1, 2, 3, 6, 12, 24].find((m) => (t1 - t0) / (m * MONTH) <= max) ?? 24;
  const out = [];
  const d = new Date(t0);
  let year = d.getUTCFullYear();
  let month = 0;
  for (;;) {
    const t = Date.UTC(year, month, 1);
    if (t > t1) break;
    if (t >= t0) out.push(t);
    month += every;
    if (month >= 12) {
      year += Math.floor(month / 12);
      month %= 12;
    }
  }
  return out;
}

/** The last point at or before time t. */
export function pointAt(points, t) {
  let lo = 0;
  let hi = points.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (time(points[mid][0]) <= t) lo = mid;
    else hi = mid - 1;
  }
  return points[lo];
}

/**
 * A responsive line chart.
 * lines: [{ name, points: [[date, value]], color, step?, format }]
 * marks: [{ date, label }] vertical notes. refs: [{ value, label }] level notes.
 */
export function lineChart(host, { label, lines, y: [y0, y1], from, to, height = 260, tick, marks = [], refs = [], notes = [], band, yCount = 4, group }) {
  const tip = html('div', 'tip');
  const t0 = time(from);
  const t1 = time(to);
  const self = {}; // how charts in the same group move together
  group?.push(self);
  const all = (what, ...rest) => (group ?? [self]).forEach((chart) => chart[what]?.(...rest));

  const draw = () => {
    const W = host.clientWidth;
    if (!W) return;
    const H = W < 480 ? Math.round(height * 0.88) : height;
    const pad = { top: 28, right: 16, bottom: 28, left: 46 };
    const x = scale(t0, t1, pad.left, W - pad.right);
    const y = scale(y0, y1, H - pad.bottom, pad.top);
    const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, height: H, role: 'img', 'aria-label': label });

    if (band) {
      const left = x(time(band[0]));
      root.append(svg('rect', { x: left, y: pad.top, width: x(time(band[1])) - left, height: H - pad.bottom - pad.top, class: 'band' }));
    }
    for (const v of ticks(y0, y1, yCount)) {
      root.append(svg('line', { x1: pad.left, x2: W - pad.right, y1: y(v), y2: y(v), class: 'grid' }));
      root.append(svg('text', { x: pad.left - 8, y: y(v) + 4, 'text-anchor': 'end' }, tick(v)));
    }
    const longest = (t1 - t0) / MONTH;
    for (const t of dateTicks(t0, t1, W / 90)) {
      const text = longest > 30 ? String(new Date(t).getUTCFullYear()) : monthDate(t);
      if (longest > 30 && new Date(t).getUTCMonth() !== 0) continue;
      root.append(svg('text', { x: x(t), y: H - 6, 'text-anchor': W - pad.right - x(t) < 30 ? 'end' : 'middle' }, text));
    }
    for (const m of marks) {
      const at = x(time(m.date));
      root.append(svg('line', { x1: at, x2: at, y1: pad.top - 24, y2: H - pad.bottom, class: 'mark' }));
      const right = at > W * 0.72;
      root.append(svg('text', { x: right ? at - 6 : at + 6, y: pad.top - 12, 'text-anchor': right ? 'end' : 'start', class: 'mark-text' }, m.label));
    }
    for (const r of refs) {
      root.append(svg('line', { x1: pad.left, x2: W - pad.right, y1: y(r.value), y2: y(r.value), class: 'ref' }));
      root.append(svg('text', { x: W - pad.right, y: y(r.value) - 7, 'text-anchor': 'end', class: 'mark-text' }, r.label));
    }
    for (const line of lines) {
      let d = '';
      let last;
      for (const [date, value] of line.points) {
        const t = time(date);
        if (t < t0 || t > t1) continue;
        const px = x(t).toFixed(1);
        const py = y(value).toFixed(1);
        d += last === undefined ? `M${px} ${py}` : line.step ? `H${px}V${py}` : `L${px} ${py}`;
        last = py;
      }
      if (line.step) d += `H${W - pad.right}`;
      root.append(svg('path', { d, class: 'line', stroke: line.color }));
    }

    for (const n of notes) {
      const [px, py] = [x(time(n.date)), y(n.value)];
      root.append(svg('circle', { cx: px, cy: py, r: 4, fill: 'var(--blue)', class: 'dot' }));
      root.append(svg('text', { x: n.end ? W - pad.right : px, y: py - 11, 'text-anchor': n.end ? 'end' : 'middle', class: 'mark-text' }, n.text));
    }

    const cross = svg('line', { y1: pad.top, y2: H - pad.bottom, class: 'cross', opacity: 0 });
    const dots = lines.map((l) => svg('circle', { r: 5, fill: l.color, class: 'dot', opacity: 0 }));
    root.append(cross, ...dots);

    self.show = (t) => {
      const points = lines.map((l) => pointAt(l.points, t));
      const lead = time(points[0][0]);
      const px = x(Math.max(t0, lead));
      cross.setAttribute('x1', px);
      cross.setAttribute('x2', px);
      cross.setAttribute('opacity', 1);
      const rows = lines.map((l, k) => {
        const [, value] = lines.length > 1 ? pointAt(l.points, lead) : points[k];
        dots[k].setAttribute('cx', px);
        dots[k].setAttribute('cy', y(value));
        dots[k].setAttribute('opacity', 1);
        const row = html('div');
        const key = html('i');
        key.style.background = l.color;
        row.append(key, html('b', '', l.format(value)), html('span', '', l.name));
        return row;
      });
      tip.replaceChildren(html('strong', '', longDate(points[0][0])), ...rows);
      tip.classList.add('on');
      const w = tip.offsetWidth;
      const left = px + 14 + w > W ? px - 14 - w : px + 14;
      tip.style.transform = `translate(${Math.max(0, left)}px, ${pad.top}px)`;
    };
    self.hide = () => {
      tip.classList.remove('on');
      for (const node of [cross, ...dots]) node.setAttribute('opacity', 0);
    };
    const follow = (event) => {
      const at = event.clientX - host.getBoundingClientRect().left;
      all('show', Math.min(t1, Math.max(t0, t0 + ((at - pad.left) / (W - pad.left - pad.right)) * (t1 - t0))));
    };
    root.addEventListener('pointermove', follow);
    root.addEventListener('pointerdown', follow);
    root.addEventListener('pointerleave', () => all('hide'));
    host.replaceChildren(root, tip);
  };
  new ResizeObserver(draw).observe(host);
  draw();
}

/** Horizontal bars from a shared zero. rows: [{ name, note, value, format, soft }] */
export function bars(host, rows, { signedColor = false, format = signed } = {}) {
  const lo = Math.min(0, ...rows.map((r) => r.value));
  const hi = Math.max(0, ...rows.map((r) => r.value));
  const span = hi - lo;
  const list = html('ul', 'bars');
  for (const row of rows) {
    const item = html('li');
    const name = html('span', 'bar-name');
    name.append(row.link ? link(row.name, row.link) : row.name);
    if (row.note) name.append(html('small', '', row.note));
    const track = html('span', 'track');
    const bar = html('span', `bar${row.soft ? ' soft' : ''}${signedColor ? (row.value < 0 ? ' down' : ' up') : ''}${row.value < 0 ? ' left' : ''}`);
    bar.style.left = `${((Math.min(0, row.value) - lo) / span) * 100}%`;
    bar.style.width = `${(Math.abs(row.value) / span) * 100}%`;
    track.append(bar);
    item.append(name, track, html('b', 'bar-value', format(row.value)));
    list.append(item);
  }
  host.replaceChildren(list);
}

/** Two paths per color, however many candles there are. */
export function candleMarks(list, x, y) {
  const paths = { up: { wick: '', body: '' }, down: { wick: '', body: '' } };
  for (const c of list) {
    const p = paths[c.close >= c.open ? 'up' : 'down'];
    const slot = x(c.last + 0.5) - x(c.first - 0.5);
    const width = Math.max(1, Math.min(slot * 0.72, slot - 1, 22));
    const middle = x((c.first + c.last) / 2);
    const top = y(Math.max(c.open, c.close));
    const height = Math.max(1.5, y(Math.min(c.open, c.close)) - top);
    p.wick += `M${middle.toFixed(1)} ${y(c.high).toFixed(1)}V${y(c.low).toFixed(1)}`;
    p.body += `M${(middle - width / 2).toFixed(1)} ${top.toFixed(1)}h${width.toFixed(1)}v${height.toFixed(1)}h${(-width).toFixed(1)}z`;
  }
  return Object.entries(paths).flatMap(([side, p]) => [
    svg('path', { d: p.wick, class: `wick ${side}` }),
    svg('path', { d: p.body, class: `candle ${side}` }),
  ]);
}

export function link(text, href) {
  const a = html('a', '', text);
  a.href = href;
  a.rel = 'noopener';
  return a;
}

export { percent, signed };
