"""Rebuilds data/companies.json and data/companies.bin, with no key and nothing to install.

  python scripts/build_companies.py [cache folder]

Follows every company that was in the S&P 500 on February 19, 2020, the day of the pre-COVID high.

1. iShares Core S&P 500 ETF (IVV): what the index held that day, how much each company weighed, and the
   closing price it recorded for each holding on every day after. The biggest companies' weights are
   kept for every day, because they are the balls beside the train.
2. Yahoo Finance: daily closes, adjusted for splits and spin-offs.

Companies that have since been bought or have failed are no longer quoted, so theirs come from the fund's
own files, until the day they left the index. Only derived figures are written: growth since that
February close, never prices. The build stops if the companies do not add up to the index in the fall.
"""
import csv, io, json, os, re, struct, sys, urllib.error, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from zoneinfo import ZoneInfo

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'data')
CACHE = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', '.cache')
NY = ZoneInfo('America/New_York')
AGENT = {'User-Agent': 'Mozilla/5.0'}
BASE = '2020-02-19'
FROM, TO = '2019-12-31', '2023-05-11'  # the end of the federal emergency
GIANTS = 12  # every company that was ever one of this many biggest keeps its weight for every day
HEAVY = 5000  # weights are stored as 16-bit whole numbers: 5000 is 1% of the index
SCALE = 8000  # growth is stored as a 16-bit whole number: 8000 is the February close, 0 is not traded
IVV = ('https://www.blackrock.com/varnish-api/blk-one01-product-data/product-data/api/v1/get-fund-document'
       '?appType=PRODUCT_PAGE&appSubType=ISHARES&targetSite=us-ishares&locale=en_US&portfolioId=239726'
       '&component=holdings&userType=individual&asOfDate=')

# The ticker then, and the one its history is quoted under now.
QUOTED = {'BRKB': 'BRK-B', 'BFB': 'BF-B', 'FB': 'META', 'UTX': 'RTX', 'ANTM': 'ELV', 'MMC': 'MRSH', 'BK': 'BNY',
          'FLT': 'CPAY', 'WLTW': 'WTW', 'BLL': 'BALL', 'VIAC': 'SKYD', 'PEAK': 'DOC', 'ABC': 'COR', 'ARNC': 'HWM',
          'CTL': 'LUMN', 'NLOK': 'GEN', 'RE': 'EG', 'MYL': 'VTRS', 'PKI': 'RVTY', 'FBHS': 'FBIN', 'HFC': 'DINO',
          'LB': 'BBWI', 'GPS': 'GAP', 'ADS': 'BFH', 'IR': 'TT', 'EQR': None}
# What the fund called them after a new name or a merger, for the ones no longer quoted.
BECAME = {'COG': 'CTRA', 'DISCA': 'WBD', 'DISCK': 'WBD'}
# One company, two kinds of share: keep the one the index held more of.
TWINS = {'GOOG': 'GOOGL', 'FOX': 'FOXA', 'NWS': 'NWSA', 'DISCA': 'DISCK', 'UA': 'UAA'}


def fetch(url, path):
    if not os.path.exists(path):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=40) as reply:
                text = reply.read()
        except urllib.error.HTTPError:
            return None
        with open(path, 'wb') as file: file.write(text)
    return open(path, encoding='utf-8-sig').read()


def holdings(day):
    """{ticker: (name, sector, value, price)} at that close."""
    stamp = day.replace('-', '')
    text = fetch(IVV + stamp, os.path.join(CACHE, 'holdings', f'{stamp}.csv'))
    said = re.search(r'as of,"([^"]+)"', (text or '')[:300])
    if not said or said[1] == '-': return {}  # a day the fund has no file for
    if datetime.strptime(said[1], '%b %d, %Y').strftime('%Y-%m-%d') != day: raise SystemExit(f'Wrong holdings for {day}')
    number = lambda s: float(s.replace(',', '')) if s not in ('', '-') else 0.0
    return {r['Ticker'].replace(' ', ''): (r['Name'], r['Sector'], number(r['Quantity']) * number(r['Price']), number(r['Price']))
            for r in csv.DictReader(io.StringIO(text[text.index('Ticker,Name'):])) if r.get('Asset Class') == 'Equity'}


def closes(ticker):
    name = QUOTED.get(ticker, ticker)
    if not name: return {}
    first, last = (int(datetime.strptime(d, '%Y-%m-%d').timestamp()) for d in ('2019-12-28', '2023-05-13'))
    text = fetch(f'https://query1.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(name)}?period1={first}&period2={last}'
                 '&interval=1d&events=div%7Csplit', os.path.join(CACHE, 'closes', f'{name}.json'))
    if not text or '"timestamp"' not in text: return {}
    reply = json.loads(text)['chart']['result'][0]
    return {datetime.fromtimestamp(t, NY).strftime('%Y-%m-%d'): p
            for t, p in zip(reply['timestamp'], reply['indicators']['quote'][0]['close']) if p}


def main():
    for folder in ('closes', 'holdings'): os.makedirs(os.path.join(CACHE, folder), exist_ok=True)
    index = {d: v for d, v in json.load(open(os.path.join(OUT, 'series.json')))['index'] if FROM <= d <= TO}
    days = sorted(index)
    with ThreadPoolExecutor(6) as pool: book = dict(zip(days, pool.map(holdings, days)))
    start = book[BASE]
    total = sum(h[2] for h in start.values())
    with ThreadPoolExecutor(8) as pool: quotes = dict(zip(start, pool.map(closes, start)))

    whole = {d: sum(h[2] for h in book[d].values()) for d in days}

    names = json.load(open(os.path.join(HERE, 'names.json'), encoding='utf-8'))
    rows, from_fund, worst = [], [], []
    for ticker, (name, sector, value, price) in start.items():
        if ticker in TWINS: continue
        value += sum(start[t][2] for t, big in TWINS.items() if big == ticker)
        fund = {d: book[d][t][3] for d in days for t in (ticker, BECAME.get(ticker), (QUOTED.get(ticker) or '').replace('-', ''))
                if t in book[d] and book[d][t][3] > 0}
        line = quotes[ticker]
        if not line:
            # The fund has no file for July 8, 2022, so those lines go straight through it.
            for a, b, c in zip(days, days[1:], days[2:]):
                if not book[b] and a in fund and c in fund: fund[b] = (fund[a] + fund[c]) / 2
            line = fund
            from_fund.append(ticker)
        else:  # is it the same company? The two sources must agree on most days
            both = [(line[b] / line[a] - 1, fund[b] / fund[a] - 1, b) for a, b in zip(days, days[1:]) if a in line and b in line and a in fund and b in fund]
            off = [(b, round(x, 3), round(y, 3)) for x, y, b in both if abs(x - y) > 0.012]
            if off: worst.append((ticker, len(off), off[:4]))
        if ticker not in names: raise SystemExit(f'Add {ticker} to names.json')
        same = {ticker, BECAME.get(ticker), (QUOTED.get(ticker) or '').replace('-', '')} | {t for t, big in TWINS.items() if big == ticker}
        heavy = {d: sum(h[2] for t, h in book[d].items() if t in same) / whole[d] for d in days if book[d]}
        rows.append({'ticker': ticker, 'heavy': heavy, 'sector': {'Communication': 'Communication Services'}.get(sector, sector),
                     'weight': value / total, 'line': {d: p / line[BASE] for d, p in line.items()}})
    print(len(rows), 'companies. From the fund itself:', len(from_fund), from_fund)
    for w in worst: print('  sources differ:', *w)
    for r in rows:
        held = [d in r['line'] for d in days]
        if not all(held):
            end = held.index(False)
            print('  ', r['ticker'], 'ends', days[end - 1] if end else 'never started', '' if not any(held[end:]) else f'{sum(not h for h in held)} days missing, then back')

    rows.sort(key=lambda r: -r['weight'])
    for check in ('2020-03-23', '2020-08-18'):
        ours = sum(r['weight'] * r['line'].get(check, 1) for r in rows) - 1
        real = index[check] / index[BASE] - 1
        print(check, f'companies {ours:+.2%}, index {real:+.2%}')
        if abs(ours - real) > 0.012: raise SystemExit('The companies do not add up to the index')
    print('largest growth', max((max(r['line'].values()), r['ticker']) for r in rows))

    # The biggest companies, day by day. A day with no fund file takes the middle of its neighbours.
    for a, b, c in zip(days, days[1:], days[2:]):
        if not book[b]:
            for r in rows: r['heavy'][b] = (r['heavy'][a] + r['heavy'][c]) / 2
    ever = {r['ticker'] for d in days for r in sorted(rows, key=lambda r: -r['heavy'].get(d, 0))[:GIANTS]}
    giants = [i for i, r in enumerate(rows) if r['ticker'] in ever]
    print(len(giants), 'giants:', [rows[i]['ticker'] for i in giants])
    outside = {}
    held = {t for r in rows for t in (r['ticker'], BECAME.get(r['ticker']), (QUOTED.get(r['ticker']) or '').replace('-', ''))} | set(TWINS)
    for d in days:
        line = sorted(rows, key=lambda r: -r['heavy'].get(d, 0))[9]['heavy'].get(d, 0) if book[d] else 1
        for t, h in book[d].items():
            if t not in held and h[2] / whole[d] > line: outside.setdefault(t, [d, 0, 0]); outside[t][1] = d; outside[t][2] = max(outside[t][2], h[2] / whole[d])
    print('big enough for the ten but not in the index in February 2020:', outside)

    with open(os.path.join(OUT, 'companies.json'), 'w', encoding='utf-8', newline='\n') as file:
        json.dump({'from': days[0], 'to': days[-1], 'days': len(days), 'scale': SCALE, 'heavy': HEAVY, 'giants': giants,
                   'companies': [[r['ticker'], names[r['ticker']], r['sector'], round(r['weight'] * 100, 3)] for r in rows]},
                  file, ensure_ascii=False, separators=(',', ':'))
    with open(os.path.join(OUT, 'companies.bin'), 'wb') as file:
        for r in rows:
            values = [round(r['line'].get(d, 0) * SCALE) for d in days]
            file.write(struct.pack(f'<{len(days)}H', *values))
        for i in giants: file.write(struct.pack(f'<{len(days)}H', *(round(rows[i]['heavy'].get(d, 0) * 100 * HEAVY) for d in days)))


if __name__ == '__main__':
    main()
