// What the pandemic did to each company, at four moments.

import { bars, html } from './charts.js';
import { longDate, percent, signed } from '../core/facts.js';
import { standing } from '../ride/market.js';

const $ = (id) => document.getElementById(id);
const FIRST = 15; // rows before the table is opened
const SIDE = 11;

const MOMENTS = [
  { name: 'The Low', date: '2020-03-23', text: (s) => `On the worst day only ${s.above} of ${s.trading.length} companies were above their close on February 19.` },
  { name: 'The Recovery', date: '2020-08-18', points: true, text: (s) => `The index was back at its high. Most of its companies were not: only ${s.above} of ${s.trading.length} were.` },
  { name: 'The Peak', date: '2022-01-03', text: (s) => `By the peak, ${s.above} of ${s.trading.length} companies were above their pre-COVID close.` },
  { name: 'The End', date: '2023-05-11', text: (s) => `When the federal emergency ended, ${s.trading.length - s.above} of ${s.trading.length} companies were still below their pre-COVID close.` },
];

export function showCompanies({ market, onPick }) {
  let now = standing(market, market.on(MOMENTS[1].date));
  let all = false;
  let picked = -1;
  let sort = { key: 'weight', down: true };

  const button = (row, className) => {
    const b = html('button', className);
    b.type = 'button';
    b.addEventListener('click', () => onPick(row));
    return b;
  };

  const list = (host, rows) => $(host).replaceChildren(...rows.map((r) => {
    const b = button(r.row, 'company-row');
    b.append(html('span', '', r.name), html('b', r.move < 0 ? 'down' : 'up', signed(r.move, 0)));
    return b;
  }));

  const drawTable = () => {
    const words = $('search').value.trim().toLowerCase();
    const sector = $('sector').value;
    const found = now.rows.filter((r) => (!sector || r.sector === sector) && (!words || r.name.toLowerCase().includes(words) || r.ticker.toLowerCase().startsWith(words)));
    const { key, down } = sort;
    found.sort((a, b) => {
      if (typeof a[key] === 'string') return a[key].localeCompare(b[key]) * (down ? -1 : 1);
      if (Number.isNaN(a[key]) || Number.isNaN(b[key])) return Number.isNaN(a[key]) - Number.isNaN(b[key]);
      return (a[key] - b[key]) * (down ? -1 : 1);
    });
    for (const th of $('company-head').children) {
      if (th.dataset.key === key) th.setAttribute('aria-sort', down ? 'descending' : 'ascending');
      else th.removeAttribute('aria-sort');
    }
    $('company-body').replaceChildren(...(all ? found : found.slice(0, FIRST)).map((r) => {
      const tr = html('tr', r.row === picked ? 'picked' : '');
      const name = html('th');
      name.scope = 'row';
      const b = button(r.row, '');
      b.append(html('span', '', r.name), html('small', '', r.ticker));
      name.append(b);
      const gone = Number.isNaN(r.move);
      tr.append(name, html('td', 'soft extra', r.sector), html('td', 'num', percent(r.weight, 2)), html('td', gone ? 'num soft' : `num ${r.move < 0 ? 'down' : 'up'}`, gone ? 'Left the index' : signed(r.move)));
      return tr;
    }));
    $('found').textContent = `${found.length} ${found.length === 1 ? 'company' : 'companies'}`;
    $('more').hidden = found.length <= FIRST;
    $('more').textContent = all ? 'Show Fewer' : `Show All ${found.length}`;
  };

  const choose = (moment) => {
    for (const b of $('moments').children) b.setAttribute('aria-pressed', b.textContent === moment.name);
    const day = market.on(moment.date);
    now = standing(market, day);
    const index = market.lines.market[day];
    $('companies-text').textContent = moment.text(now);
    $('moment-date').textContent = `Change from February 19, 2020 to ${longDate(moment.date)}`;
    const figure = (value, label, tone = '') => {
      const item = html('div', 'metric');
      item.append(html('b', tone, value), html('span', '', label));
      return item;
    };
    const five = now.five.reduce((sum, r) => sum + r.weight * r.move, 0) / now.fiveWeight;
    const color = (v) => (Math.abs(v) < 0.05 ? '' : v < 0 ? 'down' : 'up');
    $('company-metrics').replaceChildren(
      figure(signed(index), 'S&P 500', color(index)),
      figure(signed(now.typical), 'the company in the middle', color(now.typical)),
      figure(signed(five), `the five biggest, ${percent(now.fiveWeight, 0)} of the index`, color(five)),
      figure(`${now.above} of ${now.trading.length}`, 'above their pre-COVID close'),
    );
    $('five-text').hidden = !moment.points;
    if (moment.points) $('five-text').textContent = `${now.five.map((r) => r.name.replace(/ \(.*/, '')).join(', ').replace(/, ([^,]*)$/, ' and $1')} added ${now.fivePoints.toFixed(1)} points to the index. The other ${now.rows.length - 5} companies together took away ${(now.fivePoints - index).toFixed(1)}.`;
    bars($('company-sectors'), now.sectors.map((s) => ({ name: s.name, value: s.move })), { format: (v) => signed(v, 0), signedColor: true });
    const ranked = [...now.trading].sort((a, b) => a.move - b.move);
    list('worst', ranked.slice(0, SIDE));
    list('best', ranked.slice(-SIDE).reverse());
    drawTable();
  };

  $('moments').append(...MOMENTS.map((m) => {
    const b = html('button', '', m.name);
    b.type = 'button';
    b.addEventListener('click', () => choose(m));
    return b;
  }));
  $('company-head').append(...[['name', 'Company'], ['sector', 'Sector'], ['weight', 'Weight Then'], ['move', 'Change']].map(([key, label]) => {
    const th = html('th', `${key === 'weight' || key === 'move' ? 'num' : ''}${key === 'sector' ? ' extra' : ''}`);
    th.scope = 'col';
    th.dataset.key = key;
    const b = html('button', '', label);
    b.type = 'button';
    b.addEventListener('click', () => {
      sort = { key, down: sort.key === key ? !sort.down : key === 'weight' || key === 'move' };
      drawTable();
    });
    th.append(b);
    return th;
  }));
  $('sector').append(...[...new Set(market.companies.map((c) => c.sector))].sort().map((s) => new Option(s, s)));
  $('search').addEventListener('input', drawTable);
  $('sector').addEventListener('change', drawTable);
  $('more').addEventListener('click', () => { all = !all; drawTable(); });
  choose(MOMENTS[1]);
  return { mark: (row) => { picked = row; drawTable(); } };
}
