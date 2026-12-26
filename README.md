# COVID Stock Market Explorer

**How the stock market traded COVID: before it, through it and since.** The news, the stimulus, the earnings and the vaccines, matched day by day to what the S&P 500 did.

### [Open The COVID Stock Market Explorer](https://mannp09.github.io/covid-stock-market-explorer/)

![Weekly candles of the S&P 500 since 2020, with news dots and the Fed balance sheet underneath](preview.png)

By the official pay date of the first stimulus checks, the market had already won back 48% of its fall. By the time it was back at its old high, 55% of the relief money had not been signed into law yet. This page shows how that happened, one headline at a time.

## The Chart

A candlestick chart you can take apart, built from scratch in SVG:

- **Move and zoom.** Drag it, pinch it, scroll with Ctrl, use the arrow keys, or slide the window under it. Switch between day, week and month candles.
- **Measure any two days.** The change, the number of sessions and what $1,000 became.
- **Pick a dot for the news.** Every event sits on the day it hit, with its source, and arrows step to the next one.
- **Put the economy underneath.** The Fed's balance sheet, the fed funds rate, unemployment or the saving rate, on the same dates and the same crosshair.

Candles are built from daily closes, because that is what the open data has. Each one opens at the close before it, so its body is exactly the move quoted in the text, and its wick marks the highest and lowest closes inside it.

## What Is Inside

- **A timeline that moves as you read.** Eight chapters, from the first notice out of Wuhan to today. Every event is numbered on the chart with the move the market made that day.
- **Recovered before it was signed.** The share of the fall won back against the share of relief signed into law, on one scale.
- **Where the money went.** Relief laws, checks, the Fed's balance sheet, payments to people, the saving rate and interest rates.
- **Prices turned first.** What analysts expected companies to earn, what they earned, and where the market already was.
- **Headline days.** Every event in one table you can filter, each linked to its source.
- **Then and now.** Prices, profits, money and inflation since just before COVID.

## The Data

Market and economic series come from [FRED](https://fred.stlouisfed.org). Rebuild them any time, with no key:

```sh
npm run data
```

The index is price only, stored as a derived figure with the February 19, 2020 close set to 100. The S&P 500 is a product of S&P Dow Jones Indices, and their terms apply to the original series. Dates and dollar figures were checked against primary sources wherever one could be opened: the Federal Reserve, CBO, BLS, WHO, CDC, FDA, Treasury, IRS and NBER, plus company releases and FactSet. The links are in [`src/content/events.js`](src/content/events.js) and on the page.

Market moves quoted in the text are calculated from the data, so the story cannot drift from the chart. Figures inside a news item come from the source it links to. The tests check the turning points and the main claims.

**What it does not show:** cause. Markets move on expectations, and many things happen on any one day. This is history, for education. It is not investment advice.

## Run It

```sh
git clone https://github.com/mannp09/covid-stock-market-explorer.git
cd covid-stock-market-explorer
npx serve .
npm test
```

Plain JavaScript modules and hand-drawn SVG. No framework, no chart library, no build step.

```
src/core/     arithmetic, dates and candles, with no page
src/content/  every dated fact and its source
src/view/     charts, the big chart and the scrolling story
src/main.js   connects them
data/         one JSON file, rebuilt by scripts/build-data.mjs
```

| File | Job |
|---|---|
| [`src/content/events.js`](src/content/events.js) | Every dated fact with its source, and the chapters |
| [`src/core/facts.js`](src/core/facts.js) | All the arithmetic |
| [`src/core/candles.js`](src/core/candles.js) | Daily closes into candles, and the session axis |
| [`src/view/explorer.js`](src/view/explorer.js) | The big chart: moving, zooming, measuring, news |
| [`src/view/story.js`](src/view/story.js) | The scrolling timeline |
| [`src/view/charts.js`](src/view/charts.js) | Line charts and bars |
| [`scripts/build-data.mjs`](scripts/build-data.mjs) | Rebuilds `data/series.json` from FRED |

## License

Code is [MIT](LICENSE) © Mann Patel. The Manrope typeface is under the [SIL Open Font License](fonts/OFL.txt). Data belongs to its sources.
