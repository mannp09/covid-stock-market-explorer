// The whole story as one line, drawn once when the page opens.

import { svg, scale } from './charts.js';
import { time } from './facts.js';

export function heroLine(host, index, f) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let drawn = still;

  const draw = () => {
    const W = host.clientWidth;
    const H = host.clientHeight;
    if (!W) return;
    const start = time(index[0][0]);
    const end = time(f.last);
    const x = scale(start, end, 6, W - 6);
    const y = scale(f.level(f.LOW), f.record[1], H - 34, 34);
    const root = svg('svg', {
      viewBox: `0 0 ${W} ${H}`,
      role: 'img',
      'aria-label': `The S&P 500 from the end of 2019 to ${f.date(f.last)}: a sharp fall in early 2020, then a long climb.`,
    });

    // Red into the low, green on the way out.
    const turn = (time(f.LOW) - start) / (end - start);
    const defs = svg('defs');
    const rise = svg('linearGradient', { id: 'rise', gradientUnits: 'userSpaceOnUse', x1: 6, x2: W - 6, y1: 0, y2: 0 });
    const stops = [[0, '#8e8e93'], [turn * 0.7, '#ff6961'], [turn, '#ff6961'], [turn * 3, '#30d158'], [1, '#30d158']];
    for (const [offset, color] of stops) rise.append(svg('stop', { offset, 'stop-color': color }));
    defs.append(rise);

    const d = index.map(([date, v], k) => `${k ? 'L' : 'M'}${x(time(date)).toFixed(1)} ${y(v).toFixed(1)}`).join('');
    const path = svg('path', { d });
    const labels = [
      { date: f.LOW, text: 'March 23, 2020', dy: 26, anchor: 'start', delay: '0.5s' },
      { date: f.last, text: 'Now', dy: -36, anchor: 'end', delay: '2.1s' },
    ];
    const notes = labels.map(({ date, text, dy, anchor, delay }) => {
      const g = svg('g', { class: 'note-in' });
      if (drawn) g.style.animation = 'none';
      else g.style.animationDelay = delay;
      const px = x(time(date));
      const py = y(f.level(date));
      g.append(
        svg('circle', { cx: px, cy: py, r: 5, fill: '#f5f5f7', stroke: '#000', 'stroke-width': 2 }),
        svg('text', { x: anchor === 'end' ? px + 5 : px - 5, y: py + dy, 'text-anchor': anchor }, text),
      );
      return g;
    });
    root.append(defs, path, ...notes);
    host.replaceChildren(root);

    if (!drawn) {
      drawn = true;
      const length = path.getTotalLength();
      path.animate(
        [{ strokeDasharray: length, strokeDashoffset: length }, { strokeDasharray: length, strokeDashoffset: 0 }],
        { duration: 2200, easing: 'cubic-bezier(0.45, 0, 0.2, 1)' },
      );
    }
  };

  let width = 0;
  new ResizeObserver(() => {
    if (host.clientWidth === width) return;
    width = host.clientWidth;
    draw();
  }).observe(host);
}
