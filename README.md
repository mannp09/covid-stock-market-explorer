# COVID Stock Market Explorer

**Ride the stock market through COVID, then take it apart.** The S&P 500 is one roller coaster track and the Fed's balance sheet is the other, with 500 companies beside you. Under the ride are the news, the stimulus, the earnings and the vaccines, matched day by day to what the S&P 500 did.

### [Open The COVID Stock Market Explorer](https://mannp09.github.io/covid-stock-market-explorer/)

![A train on the blue S&P 500 track in March 2020, with a red wall showing how far it has fallen and the biggest companies as balls beside it](preview.png)

By the official pay date of the first stimulus checks, the market had already won back 48% of its fall. By the time it was back at its old high, 55% of the relief money had not been signed into law yet. This page shows how that happened, one headline at a time.

## The Ride

- **Over the edge.** It opens on February 19, 2020, at the top. Press play and go down 33.9% in 23 sessions.
- **One zoom does everything.** Scroll, pinch or use the slider, from all three years to the front seat with no cuts.
- **The giants ride beside you.** The ten biggest companies are balls next to the train. Height is the move that day, size is the share of the index, green is up and red is down.
- **Feel how deep it is.** A red wall beside every fall reaches up to the high it began from. A green one beside every climb reaches down to the low.
- **Pause and look around.** Drag to turn all the way round, up at the hill behind you or down at the ground. Press play and you face forward again.
- **Ride the Fed instead.** The second track is the Fed's balance sheet.
- **500 companies.** Each trail is one company from the index on February 19, 2020. Tap one to follow it.

Height is real: everything is change since the close on February 19, 2020, on one scale, and the ground is zero. The bends to the left and right are only for fun.

| Key | Does |
|---|---|
| Space | Play or pause |
| Left, Right | One day back or forward, five with Shift |
| + and - | Zoom |
| 1, 2, 3 | Side, chase, front seat |
| A, D, W, S | Turn your head, and 0 faces forward |
| Home, End | First day, last day |

## The Chart

A candlestick chart you can take apart, built from scratch in SVG:

- **Move and zoom.** Drag it, pinch it, scroll with Ctrl, use the arrow keys, or slide the window under it. Switch between day, week and month candles.
- **Measure any two days.** The change, the number of sessions and what $1,000 became.
- **Pick a dot for the news.** Every event sits on the day it hit, with its source, and arrows step to the next one.
- **Put the economy underneath.** The Fed's balance sheet, the fed funds rate, unemployment or the saving rate, on the same dates and the same crosshair.

Candles are built from daily closes, because that is what the open data has. Each one opens at the close before it, so its body is exactly the move quoted in the text, and its wick marks the highest and lowest closes inside it.

## What Is Inside

- **What happened to the 500.** Where every company stood at the low, the recovery, the peak and the end. When the index was back at its high, only 186 of 496 companies were.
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

The 500 companies are rebuilt with Python 3 and no packages:

```sh
npm run data:companies
```

Which companies, and what they weighed each day, come from the holdings the [iShares Core S&P 500 ETF](https://www.ishares.com/us/products/239726/ishares-core-sp-500-etf) publishes. Closing prices come from Yahoo Finance, and from the fund for the 49 companies that are no longer quoted. Added up by weight they fell 33.91% to the low, against 33.92% for the index, and the build stops if they do not match. The repo holds changes and weights, not prices.

- The balls are the biggest of the companies that were in the index on February 19, 2020. Tesla joined that December, so it is not one of them.
- When a ball moves more than 12% in a day, all the balls are drawn to a smaller scale so everyone fits.
- A fall or a climb is counted once the track has turned by 10%.
- The Fed reports once a week. Between two reports the track goes straight.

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

Plain JavaScript modules, hand-drawn SVG and [three.js](https://threejs.org), which is included. No framework, no chart library, no build step.

```
src/core/     arithmetic, dates and candles, with no page
src/content/  every dated fact and its source
src/ride/     the roller coaster: its numbers, its shape and its 3D scene
src/view/     charts, the big chart and the scrolling story
src/main.js   connects them
data/         three files, rebuilt by the two scripts
```

| File | Job |
|---|---|
| [`src/content/events.js`](src/content/events.js) | Every dated fact with its source, and the chapters |
| [`src/core/facts.js`](src/core/facts.js) | All the arithmetic |
| [`src/core/candles.js`](src/core/candles.js) | Daily closes into candles, and the session axis |
| [`src/ride/ride.js`](src/ride/ride.js) | Runs the ride |
| [`src/ride/stage.js`](src/ride/stage.js) | The 3D scene, and every way to touch it |
| [`src/ride/balls.js`](src/ride/balls.js) | The balls beside the train |
| [`src/ride/walls.js`](src/ride/walls.js) | The walls that show the depth |
| [`src/view/companies.js`](src/view/companies.js) | What happened to the 500 |
| [`src/view/explorer.js`](src/view/explorer.js) | The big chart: moving, zooming, measuring, news |
| [`src/view/story.js`](src/view/story.js) | The scrolling timeline |
| [`src/view/charts.js`](src/view/charts.js) | Line charts and bars |
| [`scripts/build-data.mjs`](scripts/build-data.mjs) | Rebuilds `data/series.json` from FRED |
| [`scripts/build_companies.py`](scripts/build_companies.py) | Downloads, checks and packs the 500 companies |

## License

Code is [MIT](LICENSE) © Mann Patel. three.js is [MIT](vendor/three/LICENSE). The Manrope typeface is under the [SIL Open Font License](fonts/OFL.txt). Data belongs to its sources.
