// Candles, built from daily closes.
//
// A candle opens at the close before it, so its body is exactly the move the
// page quotes for that stretch. Its wick reaches the highest and lowest daily
// closes inside it, which means a one-day candle has a body and no wick.

import { time, dayDate, longDate, monthDate, shortDate } from './facts.js';

const DAY = 86400000;

const GROUP = {
  day: (date) => date,
  week: (date) => Math.floor((time(date) / DAY + 3) / 7), // weeks start on Monday
  month: (date) => date.slice(0, 7),
};

export const INTERVALS = [
  { id: 'day', name: 'Day', sessions: 1 },
  { id: 'week', name: 'Week', sessions: 5 },
  { id: 'month', name: 'Month', sessions: 21 },
];

export function candles(index, by) {
  const out = [];
  let group;
  index.forEach(([date, close], k) => {
    const g = GROUP[by](date);
    if (g !== group) {
      const open = k ? index[k - 1][1] : close;
      out.push({ first: k, last: k, from: date, to: date, open, high: Math.max(open, close), low: Math.min(open, close), close });
      group = g;
      return;
    }
    const c = out.at(-1);
    c.last = k;
    c.to = date;
    c.close = close;
    c.high = Math.max(c.high, close);
    c.low = Math.min(c.low, close);
  });
  return out;
}

/** The finest interval whose candles are still wide enough to read. */
export const fitting = (sessions, width) => (INTERVALS.find((i) => (width / sessions) * i.sessions >= 2.9) ?? INTERVALS.at(-1)).id;

export const candleName = (candle, by) =>
  by === 'day' ? longDate(candle.to) : by === 'week' ? `Week of ${shortDate(candle.from)}` : monthDate(candle.from);

/** A fractional session number for any date, so other series can share the axis. */
export function locator(index) {
  const times = index.map(([d]) => time(d));
  return (date) => {
    const t = time(date);
    let lo = 0;
    let hi = times.length - 1;
    if (t <= times[0]) return (t - times[0]) / (1.45 * DAY);
    if (t >= times[hi]) return hi + (t - times[hi]) / (1.45 * DAY);
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (times[mid] <= t) lo = mid;
      else hi = mid;
    }
    return lo + (t - times[lo]) / (times[hi] - times[lo]);
  };
}

/** Date labels at real calendar starts: weeks, months, quarters or years. */
export function sessionTicks(index, a, b, most) {
  const from = Math.max(1, Math.ceil(a));
  const to = Math.min(index.length - 1, Math.floor(b));
  const month = (k) => Number(index[k][0].slice(5, 7)) - 1;
  const starts = (k, by) => GROUP[by](index[k][0]) !== GROUP[by](index[k - 1][0]);
  const levels = [
    (k) => starts(k, 'week'),
    (k) => starts(k, 'month'),
    (k) => starts(k, 'month') && month(k) % 3 === 0,
    (k) => starts(k, 'month') && month(k) === 0,
  ];
  let list = [];
  for (const [n, level] of levels.entries()) {
    list = [];
    for (let k = from; k <= to; k++) if (level(k)) list.push(k);
    if (list.length <= most) {
      return list.map((k) => {
        const date = index[k][0];
        const label = n === 0 ? dayDate(date) : month(k) === 0 ? date.slice(0, 4) : monthDate(date).slice(0, 3);
        return { k, label };
      });
    }
  }
  const skip = Math.ceil(list.length / most);
  return list.filter((_, n) => n % skip === 0).map((k) => ({ k, label: index[k][0].slice(0, 4) }));
}

/** Join markers that would touch. items: [{ x, ... }] sorted by x. */
export function cluster(items, gap) {
  const out = [];
  for (const item of items) {
    const group = out.at(-1);
    if (group && item.x - group.x < gap) {
      group.items.push(item);
      group.x = group.items.reduce((n, i) => n + i.x, 0) / group.items.length;
    } else out.push({ x: item.x, items: [item] });
  }
  return out;
}
