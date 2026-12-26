// The scrolling chapter: one chart that moves through time as you read.

import { svg, html, link, scale, ticks, dateTicks, pointAt } from './charts.js';
import { time, longDate, shortDate, monthDate, dayDate, signed } from './facts.js';
import { CHAPTERS, EVENTS } from './events.js';

const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);

export class Story {
  constructor({ chart, steps, series, facts }) {
    this.chart = chart;
    this.series = series.index;
    this.points = this.series.map(([d, v]) => [time(d), v]);
    this.f = facts;
    this.fall = this.points.filter(([t]) => t >= time(facts.HIGH) && t <= time(facts.LOW));
    this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.tip = html('div', 'tip');
    this.steps = CHAPTERS.map((chapter, k) => this.buildStep(chapter, k));
    steps.append(...this.steps.map((s) => s.node));

    this.current = 0;
    this.view = this.steps[0].view;
    new ResizeObserver(() => this.draw()).observe(chart);

    const pick = () => {
      // The step nearest the reading line, about 60% down the screen.
      const line = innerHeight * (innerWidth <= 860 ? 0.72 : 0.55);
      let best = 0;
      this.steps.forEach((s, k) => {
        if (s.card.getBoundingClientRect().top < line) best = k;
      });
      if (best !== this.current) this.go(best);
    };
    addEventListener('scroll', pick, { passive: true });
    addEventListener('resize', pick);
    this.steps[0].card.classList.add('on');
    pick();
  }

  buildStep(chapter, k) {
    const events = EVENTS.filter((e) => e.date >= chapter.events[0] && e.date <= chapter.events[1]);
    const [from, to = this.f.last] = [chapter.view[0], chapter.view[1] ?? this.f.last];
    const [t0, t1] = [time(from), time(to)];
    const inside = this.points.filter(([t]) => t >= t0 && t <= t1).map(([, v]) => v);
    const [lo, hi] = [Math.min(...inside, 100), Math.max(...inside, 100)];
    const room = Math.max((hi - lo) * 0.14, 2);

    const node = html('section', 'step');
    const card = html('div', 'step-card');
    card.append(html('h3', '', chapter.title), html('p', 'step-text', chapter.text(this.f)));
    const list = html('ol', 'events');
    events.forEach((event, n) => {
      const session = this.f.session(event);
      const move = this.f.move(session);
      const item = html('li');
      const body = html('div');
      const head = html('p', 'event-head');
      head.append(html('b', '', event.title));
      const text = html('p', 'event-text', `${event.text} `);
      text.append(link(event.source[0], event.source[1]));
      body.append(html('p', 'event-date', longDate(event.date)), head, text);
      item.append(html('span', 'badge', n + 1), body, moveLabel(move, session === event.date ? '' : shortDate(session)));
      item.addEventListener('pointerenter', () => this.light(n));
      item.addEventListener('pointerleave', () => this.light(-1));
      list.append(item);
    });
    card.append(list);
    node.append(card);
    return { node, card, k, events: events.map((e) => time(this.f.session(e))), view: [t0, t1, lo - room, hi + room * 1.2] };
  }

  go(k) {
    this.steps[this.current].card.classList.remove('on');
    this.current = k;
    this.steps[k].card.classList.add('on');
    this.lit = -1;
    cancelAnimationFrame(this.raf);
    const from = this.view;
    const to = this.steps[k].view;
    if (this.still) {
      this.view = to;
      this.draw();
      return;
    }
    let start;
    const tick = (now) => {
      start ??= now;
      const t = Math.min(1, (now - start) / 900);
      this.view = mix(from, to, ease(t));
      this.draw(t);
      if (t < 1) this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  light(n) {
    this.lit = n;
    this.draw();
  }

  draw(progress = 1) {
    const W = this.chart.clientWidth;
    const H = this.chart.clientHeight;
    if (!W || !H) return;
    const small = W < 560;
    const pad = { top: 16, right: small ? 12 : 24, bottom: 32, left: 44 };
    const [t0, t1, lo, hi] = this.view;
    const x = scale(t0, t1, pad.left, W - pad.right);
    const y = scale(lo, hi, H - pad.bottom, pad.top);
    const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `S&P 500, ${CHAPTERS[this.current].title}. February 19, 2020 equals 100.` });

    for (const v of ticks(lo, hi, small ? 4 : 6)) {
      root.append(svg('line', { x1: pad.left, x2: W - pad.right, y1: y(v), y2: y(v), class: 'grid' }));
      root.append(svg('text', { x: pad.left - 10, y: y(v) + 4, 'text-anchor': 'end' }, v));
    }
    const span = t1 - t0;
    const close = span < 100 * 86400000;
    for (const t of close ? twoWeeks(t0, t1) : dateTicks(t0, t1, W / (small ? 84 : 110))) {
      const px = x(t);
      if (px > W - pad.right - 26 || px < pad.left + 26) continue;
      root.append(svg('text', { x: px, y: H - 8, 'text-anchor': 'middle' }, close ? dayDate(t) : span > 9e10 ? new Date(t).getUTCFullYear() : monthDate(t)));
    }

    // Clip one session beyond each edge so the line runs off the frame.
    const first = Math.max(0, this.points.findIndex(([t]) => t >= t0) - 1);
    let end = this.points.findIndex(([t]) => t > t1);
    end = end < 0 ? this.points.length : end + 1;
    const visible = this.points.slice(first, end);
    const d = visible.map(([t, v], k) => `${k ? 'L' : 'M'}${x(t).toFixed(1)} ${y(v).toFixed(1)}`).join('');
    const clip = svg('clipPath', { id: 'frame' });
    clip.append(svg('rect', { x: pad.left, y: 0, width: Math.max(0, W - pad.left - pad.right + 6), height: H - pad.bottom + 4 }));
    root.append(clip);
    const plot = svg('g', { 'clip-path': 'url(#frame)' });
    const floor = H - pad.bottom;
    plot.append(
      svg('path', { d: `${d}L${x(visible.at(-1)[0])} ${floor}L${x(visible[0][0])} ${floor}Z`, class: 'wash' }),
      svg('line', { x1: pad.left, x2: W - pad.right, y1: y(100), y2: y(100), class: 'ref' }),
      svg('path', { d, class: 'line', stroke: 'var(--blue)' }),
      svg('path', { d: this.fall.map(([t, v], k) => `${k ? 'L' : 'M'}${x(t).toFixed(1)} ${y(v).toFixed(1)}`).join(''), class: 'fall' }),
    );
    root.append(plot);
    const flags = this.place(x, y, pad, W);
    root.append(this.refLabel(W, pad, x, y, flags));
    this.badges(root, flags, progress);
    if (this.current === 1) {
      const [t, v] = this.fall.at(-1);
      root.append(svg('text', { x: W - pad.right, y: y(v) + 30, 'text-anchor': 'end', class: 'low', opacity: progress }, `${signed(v - 100)} by ${dayDate(t)}`));
    }

    const cross = svg('line', { y1: pad.top, y2: floor, class: 'cross', opacity: 0 });
    const dot = svg('circle', { r: 5, class: 'dot', fill: 'var(--blue)', opacity: 0 });
    root.append(cross, dot);
    const show = (event) => {
      const at = event.clientX - this.chart.getBoundingClientRect().left;
      const t = Math.min(t1, Math.max(t0, t0 + ((at - pad.left) / (W - pad.left - pad.right)) * span));
      const [date, value] = pointAt(this.series, t);
      const px = Math.max(pad.left, x(time(date)));
      cross.setAttribute('x1', px);
      cross.setAttribute('x2', px);
      dot.setAttribute('cx', px);
      dot.setAttribute('cy', y(value));
      for (const node of [cross, dot]) node.setAttribute('opacity', 1);
      const move = this.f.move(date);
      const row = html('div');
      row.append(html('b', '', value.toFixed(1)), html('span', '', move === null ? '' : `${signed(move)} that day`));
      this.tip.replaceChildren(html('strong', '', longDate(date)), row);
      this.tip.classList.add('on');
      const w = this.tip.offsetWidth;
      this.tip.style.transform = `translate(${px + 14 + w > W ? px - 14 - w : px + 14}px, ${H - pad.bottom - 78}px)`;
    };
    root.addEventListener('pointermove', show);
    root.addEventListener('pointerdown', show);
    root.addEventListener('pointerleave', () => {
      this.tip.classList.remove('on');
      for (const node of [cross, dot]) node.setAttribute('opacity', 0);
    });
    this.chart.replaceChildren(root, this.tip);
  }

  /** Name the 100 line in whichever corner the data and badges leave clear. */
  refLabel(W, pad, x, y, flags) {
    const wide = 150;
    const level = y(100);
    const room = (left, middle) => {
      let gap = Infinity;
      for (const [t, v] of this.points) {
        const px = x(t);
        if (px >= left - 8 && px <= left + wide + 8) gap = Math.min(gap, Math.abs(y(v) - middle));
      }
      for (const f of flags) {
        const dx = Math.max(left - f.bx, 0, f.bx - (left + wide));
        gap = Math.min(gap, Math.hypot(dx, f.by - middle) - 8);
      }
      return gap;
    };
    let best;
    for (const left of [W - pad.right - wide - 4, pad.left + 8]) {
      for (const [base, middle] of [[level + 18, level + 13], [level - 9, level - 14]]) {
        const gap = room(left, middle);
        if (middle > pad.top && (!best || gap > best.gap)) best = { left, base, gap };
      }
    }
    return svg('text', { x: best.left, y: best.base, class: 'mark-text' }, 'Pre-COVID high = 100');
  }

  /** Where each numbered badge goes. Neighbors that would touch sit in a row. */
  place(x, y, pad, W) {
    const lift = 30;
    const step = 26;
    const rows = [];
    const settle = (row) => {
      const half = ((row.pins.length - 1) * step) / 2;
      const middle = row.pins.reduce((n, p) => n + p.px, 0) / row.pins.length;
      row.x = Math.min(W - pad.right - 14 - half, Math.max(pad.left + 16 + half, middle));
      row.y = Math.max(pad.top + 11, Math.min(...row.pins.map((p) => p.py)) - lift);
      row.left = row.x - half;
      row.right = row.x + half;
      return row;
    };
    this.steps[this.current].events.forEach((t, n) => {
      const px = x(t);
      if (px < pad.left - 1 || px > W - pad.right + 1) return;
      let row = settle({ pins: [{ n, px, py: y(this.points.find(([d]) => d === t)[1]) }] });
      while (rows.length) {
        const before = rows.at(-1);
        if (before.right + step <= row.left || Math.abs(before.y - row.y) >= step) break;
        rows.pop();
        row = settle({ pins: [...before.pins, ...row.pins] });
      }
      rows.push(row);
    });
    return rows.flatMap((row) => row.pins.map((p, k) => ({ ...p, bx: row.left + k * step, by: row.y })));
  }

  badges(root, flags, progress) {
    const stems = svg('g', { class: 'flag', opacity: progress });
    for (const f of flags) {
      stems.append(svg('line', { x1: f.bx, x2: f.px, y1: f.by, y2: f.py }), svg('circle', { cx: f.px, cy: f.py, r: 4, class: 'pin' }));
    }
    root.append(stems);
    for (const f of flags) {
      const g = svg('g', { class: `flag${this.lit === f.n ? ' on' : ''}`, opacity: progress });
      g.append(
        svg('circle', { cx: f.bx, cy: f.by, r: 11, class: 'badge-dot' }),
        svg('text', { x: f.bx, y: f.by + 4.5, 'text-anchor': 'middle' }, f.n + 1),
      );
      root.append(g);
    }
  }
}

/** Every second Monday in a range, for the close-up chapters. */
function twoWeeks(t0, t1) {
  const day = 86400000;
  const first = t0 + ((8 - new Date(t0).getUTCDay()) % 7) * day;
  const out = [];
  for (let t = first; t <= t1; t += 14 * day) out.push(t);
  return out;
}

export function moveLabel(move, note = '') {
  const span = html('span', 'move');
  if (move === null) return span;
  const text = signed(move);
  const flat = /^\+?0\.0%$/.test(text);
  span.append(html('b', flat ? '' : move > 0 ? 'up' : 'down', text));
  if (note) span.append(html('small', '', note));
  return span;
}
