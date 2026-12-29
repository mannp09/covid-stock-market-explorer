/** The ride as numbers: the index, the Fed's balance sheet and 500 companies, one column for each trading day. */

export const HIGH = '2020-02-19'; // everything is measured from this close
const FROM = '2019-12-31';

const time = (date) => Date.parse(`${date}T00:00:00Z`);

/**
 * @param {object} series data/series.json
 * @param {object} list data/companies.json
 * @param {ArrayBuffer} buffer data/companies.bin
 */
export function readRide(series, list, buffer) {
  const sessions = series.index.filter(([date]) => date >= FROM && date <= list.to);
  const days = sessions.map(([date]) => date);
  const count = days.length;
  if (list.days !== count || list.from !== days[0] || buffer.byteLength !== (list.companies.length + list.giants.length) * count * 2) throw new Error('The data files do not match');
  const growth = new Uint16Array(buffer, 0, list.companies.length * count);
  const heavy = new Uint16Array(buffer, growth.byteLength); // the biggest companies, day by day
  const place = new Map(list.giants.map((row, i) => [row, i]));

  // The Fed reports once a week. In between, the ride goes straight from one figure to the next.
  const weekly = series.fedAssets.map(([date, value]) => [time(date), value]);
  const before = series.fedAssets.find(([date]) => date === HIGH)[1];
  const dollars = days.map((date) => {
    const t = time(date);
    let k = weekly.findIndex(([at]) => at > t);
    if (k < 0) k = weekly.length;
    const [at, value] = weekly[k - 1];
    const next = weekly[k];
    return next ? value + ((next[1] - value) * (t - at)) / (next[0] - at) : value;
  });
  const fed = dollars.map((value) => (value / before - 1) * 100);
  const market = sessions.map(([, value]) => value - 100);
  const companies = list.companies.map(([ticker, name, sector, weight], row) => ({ row, ticker, name, sector, weight }));

  return {
    days,
    count,
    companies,
    lines: { market, fed },
    /** The Fed's balance sheet in trillions of dollars. */
    dollars,
    /** A company's price against its close on February 19, 2020, or NaN when it was not trading. */
    grown: (row, day) => growth[row * count + day] / list.scale || NaN,
    /** The rows of every company that was ever among the twelve biggest of them. */
    giants: list.giants,
    /** One of those companies' share of the index at a close, 0 to 1. */
    heft: (row, day) => heavy[place.get(row) * count + day] / (list.heavy * 100),
    /** The trading day a date belongs to, or the next one if markets were closed. */
    on: (date) => days.findIndex((d) => d >= date),
  };
}

const middle = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const half = sorted.length >> 1;
  return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
};

/** Where every company stood on a day, against the close before the fall. */
export function standing(market, day) {
  const rows = market.companies.map((c) => ({ ...c, move: (market.grown(c.row, day) - 1) * 100 }));
  const trading = rows.filter((r) => Number.isFinite(r.move));
  const sectors = [...new Set(rows.map((r) => r.sector))].map((name) => {
    const own = trading.filter((r) => r.sector === name);
    return { name, count: own.length, move: middle(own.map((r) => r.move)) };
  }).sort((a, b) => b.move - a.move);
  const five = rows.slice(0, 5);
  return {
    rows,
    trading,
    sectors,
    five,
    typical: middle(trading.map((r) => r.move)),
    above: trading.filter((r) => r.move > 0).length,
    fiveWeight: five.reduce((sum, r) => sum + r.weight, 0),
    fivePoints: five.reduce((sum, r) => sum + (r.weight * r.move) / 100, 0),
  };
}
