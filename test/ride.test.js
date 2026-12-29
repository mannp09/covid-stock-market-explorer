import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { CHAPTERS, EVENTS } from '../src/content/events.js';
import { makeFacts } from '../src/core/facts.js';
import { between, legAt, legs, milestones } from '../src/ride/depth.js';
import { atSeat, dayMove, seatGiants } from '../src/ride/giants.js';
import { HIGH, readRide, standing } from '../src/ride/market.js';
import { DAY, PERCENT, lane, layTrack, smooth } from '../src/ride/track.js';
import { CHASE, SIDE, VIEWS, frame, hurry, pace, viewAt } from '../src/ride/zoom.js';

const read = (name) => readFileSync(new URL(`../data/${name}`, import.meta.url));
const bytes = read('companies.bin');
const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length);
const series = JSON.parse(read('series.json'));
const list = JSON.parse(read('companies.json'));
const market = readRide(series, list, buffer);
const last = market.count - 1;
const near = (a, b, by, what = '') => assert.ok(Math.abs(a - b) <= by, `${what} ${a} is not within ${by} of ${b}`);
const row = (ticker) => market.companies.find((c) => c.ticker === ticker).row;

test('the ride covers every session from the end of 2019 to the end of the emergency', () => {
  assert.equal(market.days[0], '2019-12-31');
  assert.equal(market.days[last], '2023-05-11');
  assert.deepEqual(market.days, series.index.map(([d]) => d).filter((d) => d >= '2019-12-31' && d <= '2023-05-11'));
  assert.equal(market.lines.market[market.on(HIGH)], 0);
  near(market.lines.fed[market.on(HIGH)], 0, 1e-9);
});

test('files that do not belong together are refused', () => {
  assert.throws(() => readRide(series, list, buffer.slice(2)));
});

test('the Fed line passes through every weekly figure', () => {
  for (const [date, value] of series.fedAssets) {
    const day = market.days.indexOf(date);
    if (day >= 0) near(market.dollars[day], value, 1e-9, date);
  }
});

test('the companies add up to the index', () => {
  near(market.companies.reduce((s, c) => s + c.weight, 0), 100, 0.05);
  for (const [date, by] of [['2020-03-23', 0.05], ['2020-08-18', 0.05]]) {
    const day = market.on(date);
    const total = market.companies.reduce((s, c) => s + (c.weight / 100) * (market.grown(c.row, day) || 1), 0);
    near((total - 1) * 100, market.lines.market[day], by, date);
  }
  for (const c of market.companies) near(market.grown(c.row, market.on(HIGH)), 1, 1e-9, c.name);
});

test('what the page says about the 500 is what the data says', () => {
  const recovery = standing(market, market.on('2020-08-18'));
  assert.equal(recovery.trading.length, 496);
  assert.equal(recovery.above, 186);
  near(recovery.fivePoints, 4.9, 0.05);
  near(recovery.fivePoints - market.lines.market[market.on('2020-08-18')], 4.8, 0.05);
  near(standing(market, market.on('2020-03-23')).typical, -38, 3);
});

test('daily weights begin at the weight the page lists, and stay sensible', () => {
  for (const r of market.giants) near(market.heft(r, market.on(HIGH)) * 100, market.companies[r].weight, 0.002, market.companies[r].name);
  for (let day = 0; day <= last; day++) {
    const total = market.giants.reduce((s, r) => s + market.heft(r, day), 0);
    assert.ok(total > 0.25 && total < 0.42, `${market.days[day]} ${total}`);
  }
  // A split must not look like a fall in size.
  for (const r of market.giants) for (let day = 1; day <= last; day++) near(market.heft(r, day) / market.heft(r, day - 1), 1, 0.27, `${market.companies[r].name} ${market.days[day]}`);
});

test('the balls are the biggest companies of every day, one seat each', () => {
  for (const seats of [6, 8, 10]) {
    const plan = seatGiants({ count: market.count, rows: market.giants, heft: market.heft }, seats);
    for (let day = 0; day <= last; day++) {
      const sitting = [...plan.slice(day * seats, (day + 1) * seats)];
      assert.equal(new Set(sitting).size, seats);
      const smallest = Math.min(...sitting.map((r) => market.heft(r, day)));
      for (const r of market.giants) if (!sitting.includes(r)) assert.ok(market.heft(r, day) <= smallest * 1.06 + 1e-9);
    }
  }
});

test('a ball stands exactly on its number at every close', () => {
  const giants = { count: market.count, rows: market.giants, heft: market.heft, grown: market.grown };
  const plan = seatGiants(giants, 10);
  for (let day = 1; day <= last; day++) {
    for (let seat = 0; seat < 10; seat++) {
      const ball = atSeat(giants, plan, seat, day);
      near(ball.move, dayMove(market.grown, ball.row, day), 1e-9);
      near(ball.heft, market.heft(ball.row, day), 1e-9);
    }
  }
  near(dayMove(market.grown, row('MSFT'), market.on('2020-03-16')), -14.7, 0.1);
});

test('the falls and climbs begin and end where the page says', () => {
  const list_ = legs(market.lines.market, 10);
  assert.equal(market.days[list_[0].to], HIGH);
  assert.equal(market.days[list_[1].to], '2020-03-23');
  assert.equal(market.days[list_[2].to], '2022-01-03');
  const line = market.lines.market;
  near(between(line[list_[1].from], line[list_[1].to]), -33.9, 0.05);
  for (const leg of list_.slice(1)) { // the first one is measured from the start of the ride, not from a turn
    const inside = line.slice(leg.from, leg.to + 1);
    assert.equal(leg.up ? Math.min(...inside) : Math.max(...inside), line[leg.from]);
  }
  assert.equal(legAt(list_, market.on('2020-03-23')).up, false);
  assert.equal(legAt(list_, market.on('2020-03-24')).up, true);
  const smoothed = smooth(line);
  const marks = milestones(smoothed, list_[1], 5);
  assert.deepEqual(marks.map((m) => m.change), [-5, -10, -15, -20, -25, -30]);
  for (const m of marks) near(between(0, smoothed.at(m.day)), m.change, 0.4);
});

test('both tracks pass through every close and never past one', () => {
  for (const kind of ['market', 'fed']) {
    const values = market.lines[kind];
    const track = layTrack(values, kind);
    values.forEach((value, day) => {
      const p = track.at(day);
      near(p.y, value * PERCENT, 1e-9);
      assert.equal(p.x, day * DAY);
      if (day === last) return;
      const [low, high] = [Math.min(value, values[day + 1]), Math.max(value, values[day + 1])];
      for (const u of [0.2, 0.4, 0.6, 0.8]) {
        const v = track.percent(day + u);
        assert.ok(v >= low - 1e-9 && v <= high + 1e-9, `${kind} ${market.days[day]}`);
      }
    });
  }
});

test('zooming never jumps, and each button lands on its own view', () => {
  const view = { aspect: 1.7, days: 1000, tall: 650, unit: DAY };
  let before = frame(0, view);
  for (let z = 0.002; z <= 1; z += 0.002) {
    const now = frame(z, view);
    assert.ok(Math.abs(now.span / before.span - 1) < 0.05);
    assert.ok(Math.abs(now.height / before.height - 1) < 0.05);
    assert.ok(now.swing >= before.swing && now.swing - before.swing < 0.02);
    before = now;
  }
  near(frame(SIDE, view).squeeze, 1, 1e-9);
  assert.equal(frame(CHASE, view).swing, 1);
  for (const [name, zoom] of Object.entries(VIEWS)) assert.equal(viewAt(zoom), name);
  assert.ok(pace(0) > pace(0.5) && pace(0.5) > pace(1));
  assert.ok(hurry(50, 30, 80) < hurry(300, 30, 80));
});

test('no two trails share a lane', () => {
  const total = market.companies.length;
  assert.equal(new Set(market.companies.map((_, i) => lane(i, total).toFixed(6))).size, total);
});

test('every chapter and every sign has a day on the ride', () => {
  const f = makeFacts(series);
  for (const { title, ride } of CHAPTERS) assert.ok(market.on(ride) >= 0, title);
  for (const event of EVENTS) {
    const day = f.session(event);
    if (day <= list.to) assert.equal(market.days[market.on(day)], day, event.title);
  }
});
