# Priced In

**How the stock market traded COVID: before it, through it and since.** The news, the stimulus, the earnings and the vaccines, matched day by day to what the S&P 500 did.

### [Open Priced In](https://mannp09.github.io/priced-in/)

![The S&P 500 as one line: a sharp fall in March 2020 and a long climb to today](preview.png)

By the official pay date of the first stimulus checks, the market had already won back 48% of its fall. By the time it was back at its old high, 55% of the relief money had not been signed into law yet. This page shows how that happened, one headline at a time.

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

The index is price only, stored as a derived figure with the February 19, 2020 close set to 100. The S&P 500 is a product of S&P Dow Jones Indices, and their terms apply to the original series. Dates and dollar figures were checked against primary sources wherever one could be opened: the Federal Reserve, CBO, BLS, WHO, CDC, FDA, Treasury, IRS and NBER, plus company releases and FactSet. The links are in [`src/events.js`](src/events.js) and on the page.

Numbers in the text are calculated from the data and not typed in, so the story cannot drift from the chart. The tests check the turning points and the main claims.

**What it does not show:** cause. Markets move on expectations, and many things happen on any one day. This is history, for education. It is not investment advice.

## Run It

```sh
git clone https://github.com/mannp09/priced-in.git
cd priced-in
npx serve .
npm test
```

Plain JavaScript modules and hand-drawn SVG. No framework, no chart library, no build step.

| File | Job |
|---|---|
| [`src/events.js`](src/events.js) | Every dated fact with its source, and the chapters |
| [`src/facts.js`](src/facts.js) | All the arithmetic |
| [`src/story.js`](src/story.js) | The scrolling timeline |
| [`src/charts.js`](src/charts.js) | Line charts and bars |
| [`scripts/build-data.mjs`](scripts/build-data.mjs) | Rebuilds `data/series.json` from FRED |

## License

Code is [MIT](LICENSE) © Mann Patel. The Manrope typeface is under the [SIL Open Font License](fonts/OFL.txt). Data belongs to its sources.
