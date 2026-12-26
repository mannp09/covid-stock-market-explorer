// Rebuilds data/series.json from FRED. No key needed: node scripts/build-data.mjs
//
// The index is stored only as a derived figure, rebased so that its
// February 19, 2020 close is 100 and rounded.

import { writeFile } from 'node:fs/promises';

const FROM = '2019-12-30'; // one session early, so December 31 has a move
const BASE = '2020-02-19';

const SOURCES = {
  index: 'SP500',
  fedAssets: 'WALCL',
  money: 'M2SL',
  prices: 'CPIAUCSL',
  fedFunds: 'FEDFUNDS',
  unemployment: 'UNRATE',
  saving: 'PSAVERT',
  transfers: 'A063RC1',
  profits: 'CP',
  gdp: 'GDP',
};

async function fred(id) {
  const response = await fetch(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}`);
  if (!response.ok) throw new Error(`${id}: HTTP ${response.status}`);
  const rows = (await response.text()).trim().split('\n').slice(1).map((line) => line.trim().split(','));
  const points = rows.filter(([, value]) => value && value !== '.').map(([date, value]) => [date, Number(value)]);
  if (!points.length || points.some(([date, value]) => !/^\d{4}-\d\d-\d\d$/.test(date) || !Number.isFinite(value))) {
    throw new Error(`${id}: unexpected data`);
  }
  return points;
}

const round = (value, places) => Number(value.toFixed(places));
const since = (points, from) => points.filter(([date]) => date >= from);

const raw = Object.fromEntries(
  await Promise.all(Object.entries(SOURCES).map(async ([name, id]) => [name, await fred(id)])),
);

const base = raw.index.find(([date]) => date === BASE)[1];
const trillions = (points, per) => points.map(([date, value]) => [date, round(value / per, 3)]);

const series = {
  updated: raw.index.at(-1)[0],
  index: since(raw.index, FROM).map(([date, value]) => [date, round((value / base) * 100, 2)]),
  fedAssets: trillions(since(raw.fedAssets, '2019-01-01'), 1e6),
  money: trillions(since(raw.money, '2019-01-01'), 1e3),
  prices: since(raw.prices, '2019-01-01').map(([d, v]) => [d, round(v, 3)]),
  fedFunds: since(raw.fedFunds, '2019-01-01'),
  unemployment: since(raw.unemployment, '2019-01-01'),
  saving: since(raw.saving, '2019-01-01'),
  transfers: trillions(since(raw.transfers, '2019-01-01'), 1e3),
  profits: trillions(since(raw.profits, '2019-01-01'), 1e3),
  gdp: trillions(since(raw.gdp, '2019-01-01'), 1e3),
};

const body = Object.entries(series)
  .map(([name, value]) => `  ${JSON.stringify(name)}: ${JSON.stringify(value)}`)
  .join(',\n');
await writeFile(new URL('../data/series.json', import.meta.url), `{\n${body}\n}\n`);
console.log(`Saved ${series.index.length} sessions through ${series.updated}`);
