import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CHAPTERS, EARNINGS, EVENTS, LAWS, TYPES } from '../src/content/events.js';
import { candles, cluster, fitting, INTERVALS, locator, sessionTicks } from '../src/core/candles.js';
import { makeFacts, sinceCovid, percent, signed } from '../src/core/facts.js';

const series = JSON.parse(readFileSync(new URL('../data/series.json', import.meta.url)));
const f = makeFacts(series);
const near = (a, b, slack = 0.06) => assert.ok(Math.abs(a - b) <= slack, `${a} is not close to ${b}`);

test('every series is complete, dated and in order', () => {
  for (const [name, points] of Object.entries(series)) {
    if (name === 'updated') continue;
    assert.ok(points.length > 20, name);
    points.forEach(([date, value], k) => {
      assert.match(date, /^\d{4}-\d\d-\d\d$/);
      assert.ok(Number.isFinite(value), `${name} ${date}`);
      if (k) assert.ok(date > points[k - 1][0], `${name} ${date} is out of order`);
    });
  }
  assert.equal(series.index.at(-1)[0], series.updated);
});

test('the index has no missing weeks', () => {
  series.index.forEach(([date], k) => {
    if (k) assert.ok(Date.parse(date) - Date.parse(series.index[k - 1][0]) <= 5 * 86400000, date);
  });
});

test('the turning points named on the page are the real ones', () => {
  const between = (a, b) => series.index.filter(([d]) => d >= a && d <= b);
  const lowest = (list) => list.reduce((x, p) => (p[1] < x[1] ? p : x))[0];
  const highest = (list) => list.reduce((x, p) => (p[1] > x[1] ? p : x))[0];
  assert.equal(f.level(f.HIGH), 100);
  assert.equal(highest(between('2019-12-31', '2020-08-01')), f.HIGH);
  assert.equal(lowest(series.index), f.LOW);
  assert.equal(f.backAtHigh, '2020-08-18');
  assert.equal(highest(between('2021-01-01', '2023-12-31')), f.PEAK_2022);
  assert.equal(lowest(between('2022-01-01', '2022-12-31')), f.LOW_2022);
  assert.ok(f.level(f.LOW_2022) > 100, 'the 2022 low stayed above the pre-COVID high');
});

test('the numbers in the story', () => {
  near(f.change(f.HIGH, f.LOW), -33.9);
  assert.equal(f.sessions(f.HIGH, f.LOW), 23);
  near(f.move('2020-03-16'), -12.0);
  near(f.recovered('2020-03-27'), 26, 1);
  near(f.recovered('2020-04-15'), 48, 1);
  near(f.recovered('2020-06-30'), 75, 1);
  near(f.change(f.PEAK_2022, f.LOW_2022), -25.4, 0.1);
});

test('March 16 was the worst day from 2020 to 2023', () => {
  const moves = series.index.slice(1).filter(([d]) => d < '2024').map(([d]) => [f.move(d), d]);
  assert.equal(moves.reduce((a, b) => (b[0] < a[0] ? b : a))[1], '2020-03-16');
});

test('more than half the relief was signed after the market was back at its high', () => {
  const total = LAWS.reduce((n, l) => n + l.cost, 0);
  const after = LAWS.filter((l) => l.date > f.backAtHigh).reduce((n, l) => n + l.cost, 0);
  assert.ok(after / total > 0.5);
});

test('events are in order, typed, sourced and matched to a session', () => {
  EVENTS.forEach((e, k) => {
    if (k) assert.ok(e.date >= EVENTS[k - 1].date, e.title);
    assert.ok(TYPES.includes(e.type), e.title);
    assert.match(e.source[1], /^https:\/\//);
    assert.ok(f.session(e) >= e.date);
  });
  assert.equal(f.session(EVENTS.find((e) => e.title === 'Rates To Zero')), '2020-03-16');
  assert.equal(f.session(EVENTS.find((e) => e.title === 'Apple Warns')), '2020-02-18');
  assert.equal(f.session(EVENTS.find((e) => e.title === 'CARES Act')), '2020-03-30');
  for (const e of EVENTS) assert.notEqual(f.move(f.session(e)), null, `${e.title} has no move`);
});

test('every event appears in exactly one chapter, inside its view', () => {
  for (const e of EVENTS) {
    const homes = CHAPTERS.filter((c) => e.date >= c.events[0] && e.date <= c.events[1]);
    assert.equal(homes.length, 1, e.title);
    const [from, to] = homes[0].view;
    assert.ok(f.session(e) >= from && f.session(e) <= (to ?? f.last), e.title);
  }
});

test('chapter text has no gaps in it', () => {
  for (const c of CHAPTERS) assert.doesNotMatch(c.text(f), /undefined|NaN|null/);
});

test('comparison rows are complete', () => {
  for (const row of sinceCovid(series)) assert.ok(Number.isFinite(row.change), row.name);
});

test('number formatting', () => {
  assert.equal(percent(-3.14), '\u22123.1%');
  assert.equal(signed(2), '+2.0%');
  assert.equal(signed(0.01), '0.0%');
});

test('candles cover every session once and join end to end', () => {
  for (const { id } of INTERVALS) {
    const list = candles(series.index, id);
    list.forEach((c, k) => {
      assert.equal(c.first, k ? list[k - 1].last + 1 : 0);
      if (k) assert.equal(c.open, list[k - 1].close, 'opens at the close before it');
      assert.equal(c.close, series.index[c.last][1]);
      const inside = [c.open, ...series.index.slice(c.first, c.last + 1).map(([, v]) => v)];
      assert.equal(c.high, Math.max(...inside));
      assert.equal(c.low, Math.min(...inside));
    });
    assert.equal(list.at(-1).last, series.index.length - 1);
  }
});

test('a day candle is the same move the page quotes', () => {
  const day = candles(series.index, 'day').find((c) => c.to === '2020-03-16');
  near((day.close / day.open - 1) * 100, f.move('2020-03-16'), 1e-9);
});

test('weeks start on Monday and months on the first', () => {
  for (const c of candles(series.index, 'week')) {
    assert.ok(new Date(c.from).getUTCDay() <= new Date(c.to).getUTCDay(), c.from);
    assert.ok(Date.parse(c.to) - Date.parse(c.from) <= 4 * 86400000, c.from);
  }
  for (const c of candles(series.index, 'month')) assert.equal(c.from.slice(0, 7), c.to.slice(0, 7));
});

test('the chart picks candles that are wide enough to read', () => {
  assert.equal(fitting(60, 1000), 'day');
  assert.equal(fitting(1758, 1080), 'week');
  assert.equal(fitting(1758, 330), 'month');
});

test('dates find their place between sessions', () => {
  const where = locator(series.index);
  series.index.forEach(([date], k) => assert.ok(Math.abs(where(date) - k) < 1e-9));
  assert.ok(where('2020-02-22') > where('2020-02-21') && where('2020-02-22') < where('2020-02-24'));
  assert.ok(where('2019-01-01') < 0);
});

test('date labels never crowd, at any zoom', () => {
  for (const [a, b] of [[0, 1757], [30, 60], [100, 400], [900, 908], [-1, 252]]) {
    for (const most of [4, 8, 13]) assert.ok(sessionTicks(series.index, a, b, most).length <= most, `${a} to ${b}, ${most}`);
  }
});

test('close markers join and far ones stay apart', () => {
  const groups = cluster([{ x: 0 }, { x: 10 }, { x: 80 }], 30);
  assert.deepEqual(groups.map((g) => g.items.length), [2, 1]);
});

test('the estimate quoted under the earnings chart is the one from June', () => {
  assert.deepEqual(EARNINGS.filter((e) => e.name.endsWith('June 30')).map((e) => e.value), [-44.1]);
});
