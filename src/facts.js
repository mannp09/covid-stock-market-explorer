// Everything the page says in numbers is worked out here, from the data.

const DAY = 86400000;
export const time = (date) => Date.parse(`${date}T00:00:00Z`);
export const days = (a, b) => Math.round((time(b) - time(a)) / DAY);

const formatDate = (options) => {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...options });
  return (date) => f.format(typeof date === 'number' ? date : time(date));
};
export const longDate = formatDate({ month: 'long', day: 'numeric', year: 'numeric' });
export const shortDate = formatDate({ month: 'short', day: 'numeric', year: 'numeric' });
export const dayDate = formatDate({ month: 'short', day: 'numeric' });
export const monthDate = formatDate({ month: 'short', year: 'numeric' });

export const percent = (value, places = 1) => `${value.toFixed(places).replace('-', '\u2212')}%`;
export const signed = (value, places = 1) => (Number(value.toFixed(places)) > 0 ? '+' : '') + percent(value, places);

export function makeFacts(series) {
  const { index } = series;
  const at = new Map(index.map(([date], k) => [date, k]));

  /** Position of the session on this date, or the next one if markets were closed. */
  const onOrAfter = (date) => {
    const k = index.findIndex(([d]) => d >= date);
    if (k < 0) throw new Error(`No session on or after ${date}`);
    return k;
  };
  const level = (date) => index[at.get(date)][1];
  const HIGH = '2020-02-19';
  const LOW = '2020-03-23';
  const change = (a, b) => (level(b) / level(a) - 1) * 100;

  const f = {
    HIGH,
    LOW,
    PEAK_2022: '2022-01-03',
    LOW_2022: '2022-10-12',
    last: index.at(-1)[0],
    latest: index.at(-1)[1],
    level,
    change,
    onOrAfter,
    /** The session an event belongs to. */
    session: (event) => index[onOrAfter(event.session ?? event.date)][0],
    /** One-day move, in percent, on this session. */
    move: (date) => {
      const k = at.get(date);
      return k ? (index[k][1] / index[k - 1][1] - 1) * 100 : null;
    },
    sessions: (a, b) => at.get(b) - at.get(a),
    /** How much of the February to March 2020 fall had been won back, in percent. */
    recovered: (date) => ((level(date) - level(LOW)) / (level(HIGH) - level(LOW))) * 100,
    backAtHigh: index.find(([d, v]) => d > LOW && v >= 100)[0],
    record: index.reduce((best, p) => (p[1] > best[1] ? p : best)),
    pct: (v) => percent(v),
    whole: (v) => percent(v, 0),
    date: longDate,
  };
  return f;
}

/** Change from before COVID to the latest reading, for the closing comparison. */
export function sinceCovid(series) {
  const value = (name, date) => series[name].find(([d]) => d === date)[1];
  const row = (name, label, from, fromLabel) => {
    const before = value(name, from);
    const [date, now] = series[name].at(-1);
    return { name, label, before, now, date, fromLabel, change: (now / before - 1) * 100 };
  };
  const quarter = 'Q4 2019';
  return [
    row('index', 'S&P 500', '2020-02-19', 'Feb 19, 2020'),
    row('profits', 'Corporate profits', '2019-10-01', quarter),
    row('fedAssets', 'Fed balance sheet', '2020-02-26', 'Feb 26, 2020'),
    row('money', 'Money supply (M2)', '2020-02-01', 'Feb 2020'),
    row('gdp', 'GDP', '2019-10-01', quarter),
    row('prices', 'Consumer prices', '2020-02-01', 'Feb 2020'),
  ];
}
