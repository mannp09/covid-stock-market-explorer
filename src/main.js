import { CHAPTERS, CHECKS, EARNINGS, EVENTS, LAWS, TYPES } from './content/events.js';
import { makeFacts, sinceCovid, longDate, monthDate, percent, shortDate, signed } from './core/facts.js';
import { readRide } from './ride/market.js';
import { startRide } from './ride/ride.js';
import { bars, html, lineChart, link } from './view/charts.js';
import { showCompanies } from './view/companies.js';
import { Explorer } from './view/explorer.js';
import { Story, moveLabel } from './view/story.js';

const $ = (id) => document.getElementById(id);

const load = async (file, as = 'json') => {
  const response = await fetch(`data/${file}`);
  if (!response.ok) throw new Error(`${file} did not load.`);
  return response[as]();
};
const [series, list, growth] = await Promise.all([
  load('series.json'), load('companies.json'), load('companies.bin', 'arrayBuffer'),
  document.fonts.load('800 40px Manrope').catch(() => {}), // the signs on the ride are painted with it
]);
const f = makeFacts(series);
const dollars = (v) => (v >= 1000 ? `$${(v / 1000).toFixed(2)}T` : `$${v}B`);
const trillions = (v) => `$${v.toFixed(1)}T`;
const axisT = (v) => (v ? `$${v}T` : '$0');

// ------------------------------------------------------------ the ride

const market = readRide(series, list, growth);
const stops = EVENTS.filter((e) => f.session(e) <= list.to).map((event) => {
  const day = f.session(event);
  return { ...event, day, index: market.on(day), below: f.level(day) < 100, moves: { market: f.move(day) } };
});
const ride = startRide({
  market,
  events: stops,
  chapters: CHAPTERS.map(({ title, ride: day }) => ({ title, index: market.on(day) })),
  onPick: (row) => companies.mark(row),
});
const companies = showCompanies({ market, onPick: ride.pick });

// ------------------------------------------------------------ headline

const metric = (host, value, label) => {
  const item = html('div', 'metric');
  item.append(html('b', '', value), html('span', '', label));
  host.append(item);
};
metric($('metrics'), f.pct(f.change(f.HIGH, f.LOW)), `${f.sessions(f.HIGH, f.LOW)} sessions, high to low`);
metric($('metrics'), f.whole(f.recovered('2020-04-15')), 'of the fall recovered by the first checks');
metric($('metrics'), shortDate(f.backAtHigh), 'back above the old high');
metric($('metrics'), signed(f.latest - 100, 0), `above that high on ${shortDate(f.last)}`);

// ------------------------------------------------------------ the chart

const explorer = new Explorer({
  series,
  facts: f,
  panes: [
    { id: 'fed', name: 'Fed balance sheet', points: series.fedAssets, format: trillions, most: 10 },
    { id: 'rate', name: 'Fed funds rate', points: series.fedFunds, format: (v) => percent(v, 2), most: 6 },
    { id: 'jobs', name: 'Unemployment', points: series.unemployment, format: (v) => percent(v), most: 16 },
    { id: 'saving', name: 'Saving rate', points: series.saving, format: (v) => percent(v), most: 34 },
  ],
});
const toChart = () => $('chart').scrollIntoView({ block: 'start' });

// ------------------------------------------------------------ story

const story = new Story({ chart: $('story-chart'), steps: $('steps'), series, facts: f });
$('story-open').addEventListener('click', () => {
  explorer.look(story.steps[story.current].view);
  toChart();
  $('plot').focus({ preventScroll: true });
});

// ------------------------------------------------------------ priced in

const lawTotal = LAWS.reduce((n, l) => n + l.cost, 0);
let running = 0;
const signedShare = [[f.LOW, 0], ...LAWS.map((l) => [l.date, ((running += l.cost) / lawTotal) * 100])];
const until = '2021-03-31';
const recovered = series.index.filter(([d]) => d >= f.LOW && d <= until).map(([d]) => [d, f.recovered(d)]);
const shareBefore = (date) => signedShare.filter(([d]) => d <= date).at(-1)[1];

lineChart($('priced-chart'), {
  label: `Share of the 2020 fall recovered against share of relief signed into law. The market was fully recovered on ${longDate(f.backAtHigh)}, with ${f.whole(shareBefore(f.backAtHigh))} of the relief signed.`,
  lines: [
    { name: 'of the fall recovered', points: recovered, color: 'var(--blue)', format: (v) => percent(v, 0) },
    { name: 'of the relief signed', points: signedShare, color: 'var(--orange)', step: true, format: (v) => percent(v, 0) },
  ],
  y: [0, 160], from: f.LOW, to: until, height: 420, yCount: 8,
  tick: (v) => `${v}%`,
  marks: [{ date: f.backAtHigh, label: `Fully recovered, ${shortDate(f.backAtHigh)}` }],
});
$('priced-text').textContent = `On the day the market won back everything it lost, ${f.whole(shareBefore(f.backAtHigh))} of the relief had been signed. The other ${f.whole(100 - shareBefore(f.backAtHigh))} came after.`;

// ------------------------------------------------------------ money

bars($('laws'), LAWS.map((l) => ({ name: l.name, note: longDate(l.date), value: l.cost })), { format: dollars });
bars($('checks'), CHECKS.map((c) => ({ name: c.name, note: `${c.each}, from ${c.from}`, value: c.total, link: c.source[1] })), { format: (v) => `$${v}B` });
$('checks').append(html('p', 'sum', `Together, about $${CHECKS.reduce((n, c) => n + c.total, 0)} billion sent straight to households.`));

const small = { from: '2019-01-01', to: f.last, height: 240, group: [] }; // one crosshair for all four
const single = (host, label, points, y, format, extra = {}) => {
  const peak = points.reduce((a, b) => (b[1] > a[1] ? b : a));
  const notes = [peak, points.at(-1)].map(([date, value], k) => ({ date, value, text: format(value), end: k === 1 }));
  lineChart($(host), { ...small, label, y, notes, band: ['2020-02-01', '2020-04-30'], tick: extra.tick ?? format, lines: [{ name: label, points, color: 'var(--blue)', format }], ...extra });
};
single('fed-chart', 'Fed balance sheet', series.fedAssets, [0, 10], trillions, { tick: axisT });
single('saving-chart', 'Personal saving rate', series.saving, [0, 40], (v) => percent(v), { tick: (v) => `${v}%` });
single('transfers-chart', 'Government payments to people, annual rate', series.transfers, [0, 10], trillions, { tick: axisT });
single('rate-chart', 'Fed funds rate', series.fedFunds, [0, 6], (v) => percent(v, 2), { tick: (v) => `${v}%` });

// ------------------------------------------------------------ earnings

bars($('earnings'), EARNINGS.map((e) => ({ name: e.name, value: e.value, soft: e.expected, link: e.source })), { signedColor: true });
$('earnings-text').textContent = `On June 30, 2020, analysts expected profits to drop ${Math.abs(EARNINGS.find((e) => e.name.endsWith('June 30')).value)}%. By then the market had been climbing for three months and had recovered ${f.whole(f.recovered('2020-06-30'))} of its fall.`;

// ------------------------------------------------------------ news days

const filters = ['All', ...TYPES];
let chosen = 'All';
const rows = EVENTS.map((event, n) => ({ event, n, session: f.session(event) }));
const body = $('news').createTBody();
const showNews = () => {
  body.replaceChildren(...rows.filter(({ event }) => chosen === 'All' || event.type === chosen).map(({ event, n, session }) => {
    const row = html('tr');
    const cell = (content, className) => {
      const td = html('td', className);
      td.append(content);
      row.append(td);
    };
    cell(shortDate(event.date), 'when');
    const what = html('div');
    const title = html('button', 'text-button', event.title);
    title.type = 'button';
    title.title = 'See it on the chart';
    title.addEventListener('click', () => {
      toChart();
      explorer.visit(n);
    });
    what.append(title, html('span', '', event.text));
    const stop = stops.find((s) => s.title === event.title);
    if (stop) {
      const board = html('button', 'text-button ride-into', 'Ride Into It');
      board.type = 'button';
      board.addEventListener('click', () => ride.rideInto(stop));
      what.append(board);
    }
    cell(what, 'what');
    cell(event.type, 'type');
    cell(moveLabel(f.move(session), session === event.date ? '' : shortDate(session)), 'num');
    cell(f.level(session).toFixed(1), 'num');
    cell(link(event.source[0], event.source[1]), 'from');
    return row;
  }));
};
for (const name of filters) {
  const button = html('button', '', name);
  button.type = 'button';
  button.setAttribute('aria-pressed', name === chosen);
  button.addEventListener('click', () => {
    chosen = name;
    for (const b of $('filters').children) b.setAttribute('aria-pressed', b === button);
    showNews();
  });
  $('filters').append(button);
}
showNews();

// ------------------------------------------------------------ now

const now = sinceCovid(series).sort((a, b) => b.change - a.change);
bars($('now'), now.map((r) => ({ name: r.label, note: `${r.fromLabel} to ${r.name === 'index' || r.name === 'fedAssets' ? shortDate(r.date) : r.name === 'profits' || r.name === 'gdp' ? `Q${Math.floor(Number(r.date.slice(5, 7)) / 3) + 1} ${r.date.slice(0, 4)}` : monthDate(r.date)}`, value: r.change })), { format: (v) => signed(v, 0), signedColor: true });
const by = Object.fromEntries(now.map((r) => [r.name, r]));
const real = (f.latest / (1 + by.prices.change / 100)) - 100;
$('now-text').textContent = `The index is up ${f.whole(by.index.change)} from its pre-COVID high and corporate profits are up ${f.whole(by.profits.change)}. After inflation, the index gain is ${f.whole(real)}.`;

const pairs = [
  ['Fed funds rate', series.fedFunds, (v) => percent(v, 2)],
  ['Unemployment', series.unemployment, (v) => percent(v)],
  ['Saving rate', series.saving, (v) => percent(v)],
];
for (const [label, points, format] of pairs) {
  const before = points.find(([d]) => d === '2020-02-01')[1];
  const [date, latest] = points.at(-1);
  metric($('now-metrics'), `${format(before)} \u2192 ${format(latest)}`, `${label}, Feb 2020 to ${monthDate(date)}`);
}

for (const el of document.querySelectorAll('[data-updated]')) el.textContent = longDate(series.updated);
document.documentElement.dataset.ready = CHAPTERS.length;
