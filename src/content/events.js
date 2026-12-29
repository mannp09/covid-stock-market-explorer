// Every dated fact on the page, with the source it was checked against.
//
// `session` overrides which trading day an event is matched to. By default an
// event belongs to its own date, or to the next session if markets were closed.

const WHO = ['WHO timeline', 'https://www.who.int/news/item/29-06-2020-covidtimeline'];
const IRS = ['IRS', 'https://www.irs.gov/newsroom/as-required-by-law-all-first-and-second-economic-impact-payments-issued-eligible-people-can-claim-recovery-rebate-credit'];
const CBO = ['CBO', 'https://web.archive.org/web/2022/https://www.cbo.gov/system/files/2021-10/57520-Pandemic-Budget-Analysis.pdf'];
const FACTSET = 'https://go.factset.com/hubfs/Resources%20Section/Research%20Desk/Earnings%20Insight/';

export const TYPES = ['Virus', 'Fed', 'Washington', 'Vaccine', 'Earnings', 'Economy'];

export const EVENTS = [
  { date: '2019-12-31', type: 'Virus', title: 'A Cluster In Wuhan', text: 'WHO picks up a health commission notice about cases of viral pneumonia.', source: WHO },
  { date: '2020-01-21', type: 'Virus', title: 'First US Case', text: 'CDC confirms the first US infection, in Washington state.', source: ['CDC', 'https://archive.cdc.gov/www_cdc_gov/media/releases/2020/p0121-novel-coronavirus-travel-case.html'] },
  { date: '2020-01-30', type: 'Virus', title: 'Global Emergency', text: 'WHO declares a public health emergency of international concern.', source: WHO },
  { date: '2020-02-17', type: 'Earnings', title: 'Apple Warns', text: 'Apple says it does not expect to meet its March-quarter revenue guidance.', source: ['Apple', 'https://www.apple.com/newsroom/2020/02/investor-update-on-quarterly-guidance/'] },

  { date: '2020-03-03', type: 'Fed', title: 'Emergency Cut', text: 'The Fed cuts half a point between scheduled meetings.', source: ['Federal Reserve', 'https://www.federalreserve.gov/newsevents/pressreleases/monetary20200303a.htm'] },
  { date: '2020-03-09', type: 'Economy', title: 'Trading Halts', text: 'A 7% drop stops trading market-wide at 9:34 a.m., four minutes after the open.', source: ['NYSE report', 'https://web.archive.org/web/2022/https://www.sec.gov/files/rules/sro/nyse/2021/34-92428-ex3.pdf'] },
  { date: '2020-03-11', type: 'Virus', title: 'A Pandemic', text: 'WHO says COVID-19 can be characterized as a pandemic.', source: WHO },
  { date: '2020-03-13', type: 'Washington', title: 'National Emergency', text: 'The President declares a national emergency.', source: ['Proclamation 9994', 'https://www.govinfo.gov/content/pkg/DCPD-202000156/html/DCPD-202000156.htm'] },
  { date: '2020-03-15', type: 'Fed', title: 'Rates To Zero', text: 'On a Sunday, the Fed cuts to 0% to 0.25% and plans at least $700 billion of bond buying.', source: ['Federal Reserve', 'https://www.federalreserve.gov/newsevents/pressreleases/monetary20200315a.htm'] },

  { date: '2020-03-23', type: 'Fed', title: 'No Limit', text: 'The Fed will buy bonds "in the amounts needed" and backs corporate credit.', source: ['Federal Reserve', 'https://www.federalreserve.gov/newsevents/pressreleases/monetary20200323b.htm'] },
  { date: '2020-03-27', session: '2020-03-30', type: 'Washington', title: 'CARES Act', text: 'The largest relief law so far is signed, just after Friday\'s close. CBO scores it at $1.7 trillion.', source: ['CBO', 'https://web.archive.org/web/2020/https://www.cbo.gov/publication/56334'] },
  { date: '2020-04-09', type: 'Fed', title: 'Lending Programs', text: 'The Fed announces up to $2.3 trillion in loans.', source: ['Federal Reserve', 'https://www.federalreserve.gov/newsevents/pressreleases/monetary20200409a.htm'] },
  { date: '2020-04-15', type: 'Washington', title: 'First Checks', text: 'The official pay date for payments of up to $1,200. Some deposits land from April 10.', source: ['IRS', 'https://www.irs.gov/newsroom/a-message-from-the-commissioner-economic-impact-payments-irs-helping-150-million-americans-one-payment-at-a-time'] },
  { date: '2020-04-24', type: 'Washington', title: 'More For Paychecks', text: 'A second law adds $483 billion for small business loans and health care.', source: ['CBO', 'https://web.archive.org/web/2021/https://www.cbo.gov/system/files/2020-06/56403-CBO-covid-legislation.pdf'] },
  { date: '2020-05-08', type: 'Economy', title: '14.7% Unemployed', text: 'The April jobs report shows 20.5 million jobs lost in one month.', source: ['BLS', 'https://www.bls.gov/news.release/archives/empsit_05082020.htm'] },

  { date: '2020-06-08', type: 'Economy', title: 'Recession, Officially', text: 'NBER dates the start of the recession to February. It later dates the end to April.', source: ['NBER', 'https://www.nber.org/news/business-cycle-dating-committee-announcement-june-8-2020'] },
  { date: '2020-06-30', type: 'Earnings', title: 'Estimates Slashed', text: 'Analysts now expect second-quarter profits to fall 44.1%. In March they expected 13.6%.', source: ['FactSet', `${FACTSET}EarningsInsight_073120A.pdf`] },
  { date: '2020-07-02', type: 'Earnings', title: '185 Companies Go Quiet', text: 'That many S&P 500 companies have withdrawn their annual earnings guidance.', source: ['FactSet', `${FACTSET}EarningsInsight_070220.pdf`] },
  { date: '2020-08-27', type: 'Fed', title: 'A Softer Target', text: 'The Fed says it will let inflation run above 2% for a while to make up for low years.', source: ['Federal Reserve', 'https://www.federalreserve.gov/newsevents/speech/powell20200827a.htm'] },

  { date: '2020-11-09', type: 'Vaccine', title: 'Pfizer: Over 90%', text: 'Early results show the vaccine is more than 90% effective.', source: ['Pfizer', 'https://web.archive.org/web/2020/https://www.pfizer.com/news/press-release/press-release-detail/pfizer-and-biontech-announce-vaccine-candidate-against'] },
  { date: '2020-11-16', type: 'Vaccine', title: 'Moderna: 94.5%', text: 'A second vaccine shows strong early results.', source: ['CIDRAP', 'https://www.cidrap.umn.edu/covid-19/early-data-show-modernas-covid-vaccine-945-effective'] },
  { date: '2020-12-11', session: '2020-12-14', type: 'Vaccine', title: 'FDA Clears Pfizer', text: 'Authorized on a Friday night. US vaccinations begin on Monday, December 14.', source: ['FDA', 'https://web.archive.org/web/2020/https://www.fda.gov/news-events/press-announcements/fda-takes-key-action-fight-against-covid-19-issuing-emergency-use-authorization-first-covid-19'] },
  { date: '2020-12-27', type: 'Washington', title: 'Year-End Relief', text: 'An $868 billion package includes checks of up to $600.', source: CBO },

  { date: '2021-03-11', type: 'Washington', title: 'American Rescue Plan', text: 'The biggest law of all: $1.86 trillion by CBO\'s count, with $1,400 checks sent from the next day.', source: CBO },
  { date: '2021-04-19', type: 'Vaccine', title: 'Open To Everyone 16+', text: 'Every American 16 and older can now get a vaccine.', source: ['White House', 'https://bidenwhitehouse.archives.gov/briefing-room/press-briefings/2021/04/19/press-briefing-by-white-house-covid-19-response-team-and-public-health-officials-30/'] },
  { date: '2021-05-12', type: 'Economy', title: 'Inflation Hits 4.2%', text: 'Consumer prices jump over the 12 months to April.', source: ['BLS', 'https://www.bls.gov/news.release/archives/cpi_05122021.htm'] },
  { date: '2021-11-03', type: 'Fed', title: 'The Taper', text: 'The Fed says it will start to slow its bond buying.', source: ['Federal Reserve', 'https://www.federalreserve.gov/newsevents/pressreleases/monetary20211103a.htm'] },
  { date: '2021-11-26', type: 'Virus', title: 'Omicron', text: 'WHO names a new variant of concern.', source: ['WHO', 'https://www.who.int/news/item/26-11-2021-classification-of-omicron-(B.1.1.529)-Sars-Cov-2-Variant-of-Concern'] },

  { date: '2022-03-16', type: 'Fed', title: 'The First Hike', text: 'The Fed lifts rates off zero, by a quarter point.', source: ['Federal Reserve', 'https://www.federalreserve.gov/newsevents/pressreleases/monetary20220316a.htm'] },
  { date: '2022-07-13', type: 'Economy', title: 'Inflation Hits 9.1%', text: 'Consumer prices over the 12 months to June.', source: ['BLS', 'https://www.bls.gov/news.release/archives/cpi_07132022.htm'] },

  { date: '2023-05-05', type: 'Virus', title: 'WHO Calls An End', text: 'COVID-19 is no longer a global health emergency.', source: ['WHO', 'https://www.who.int/news-room/speeches/item/who-director-general-s-opening-remarks-at-the-media-briefing---5-may-2023'] },
  { date: '2023-05-11', type: 'Virus', title: 'The US Emergency Ends', text: 'The federal public health emergency expires.', source: ['HHS', 'https://web.archive.org/web/2023/https://www.hhs.gov/about/news/2023/05/09/fact-sheet-end-of-the-covid-19-public-health-emergency.html'] },
];

/** The four largest relief laws, by CBO's estimate of their cost in $ billions. */
export const LAWS = [
  { date: '2020-03-27', name: 'CARES Act', cost: 1721 },
  { date: '2020-04-24', name: 'Paycheck and Health Care Act', cost: 483 },
  { date: '2020-12-27', name: 'Year-End Relief', cost: 868 },
  { date: '2021-03-11', name: 'American Rescue Plan', cost: 1856 },
];

/** Direct payments to households, in $ billions. */
export const CHECKS = [
  { name: 'First Round', each: 'Up to $1,200', from: 'April 2020', total: 270, source: IRS },
  { name: 'Second Round', each: 'Up to $600', from: 'December 2020', total: 142, source: IRS },
  { name: 'Third Round', each: 'Up to $1,400', from: 'March 2021', total: 390, source: ['Treasury', 'https://home.treasury.gov/news/press-releases/jy0248'] },
];

/** S&P 500 earnings growth against a year earlier, in percent (FactSet). */
export const EARNINGS = [
  { name: 'Q2 2020, expected on March 31', value: -13.6, expected: true, source: `${FACTSET}EarningsInsight_070220.pdf` },
  { name: 'Q2 2020, expected on June 30', value: -44.1, expected: true, source: `${FACTSET}EarningsInsight_073120A.pdf` },
  { name: 'Q2 2020, reported', value: -31.6, source: `${FACTSET}EarningsInsight_091120.pdf` },
  { name: 'Q1 2021, reported', value: 52.4, source: 'https://go.factset.com/hubfs/Website/Resources%20Section/Research%20Desk/Earnings%20Insight/EarningsInsight_060421.pdf' },
  { name: 'Q2 2021, reported', value: 90.9, source: 'https://www.factset.com/hubfs/Website/Resources%20Section/Research%20Desk/Earnings%20Insight/EarningsInsight_090321A.pdf' },
];

/** The chapters of the scroll. Text is a function of the computed facts, so a
 *  number on the page can never drift from the data behind it. `ride` is the
 *  day the ride starts from when the chapter is picked. */
export const CHAPTERS = [
  {
    title: 'Before', ride: '2019-12-31', view: ['2019-12-31', '2020-02-21'], events: ['2019-12-31', '2020-02-17'],
    text: (f) => `Seven weeks of warnings, and the market kept climbing. On February 19 it closed at a record, up ${f.pct(f.change('2019-12-31', f.HIGH))} for the year.`,
  },
  {
    title: 'The Fall', ride: '2020-02-19', view: ['2020-02-14', '2020-03-25'], events: ['2020-03-03', '2020-03-15'],
    text: (f) => `The market lost ${f.pct(-f.change(f.HIGH, f.LOW))} in ${f.sessions(f.HIGH, f.LOW)} sessions. The Fed cut to zero on a Sunday. On Monday the index fell ${f.pct(-f.move('2020-03-16'))}, its worst day of the pandemic.`,
  },
  {
    title: 'The Rescue', ride: '2020-03-23', view: ['2020-03-18', '2020-05-15'], events: ['2020-03-23', '2020-05-08'],
    text: (f) => `The low came the day the Fed took the limit off. When the CARES Act was signed, ${f.whole(f.recovered('2020-03-27'))} of the fall was already back. By the first checks' pay date it was ${f.whole(f.recovered('2020-04-15'))}.`,
  },
  {
    title: 'The Blind Summer', ride: '2020-05-26', view: ['2020-05-26', '2020-11-06'], events: ['2020-06-08', '2020-08-27'],
    text: (f) => `Companies stopped giving guidance and analysts kept cutting. The market looked past it. ${f.whole(f.recovered('2020-06-30'))} of the fall was back by the end of June, and all of it by ${f.date(f.backAtHigh)}.`,
  },
  {
    title: 'The Vaccine', ride: '2020-11-05', view: ['2020-10-26', '2021-01-15'], events: ['2020-11-09', '2020-12-27'],
    text: (f) => `The biggest medical news of the pandemic moved the index only ${f.pct(f.move('2020-11-09'))}. By then the market stood ${f.pct(f.level('2020-11-06') - 100)} above its pre-COVID high.`,
  },
  {
    title: 'The Second Wave Of Money', ride: '2021-01-04', view: ['2021-01-04', '2021-12-31'], events: ['2021-03-11', '2021-11-26'],
    text: (f) => `The largest relief law arrived a year after the low, with the market already ${f.pct(f.level('2021-03-11') - 100)} above its old high. Profits rebounded and prices kept climbing.`,
  },
  {
    title: 'The Bill', ride: '2022-01-03', view: ['2021-12-15', '2022-12-30'], events: ['2022-03-16', '2022-07-13'],
    text: (f) => `The market peaked on ${f.date(f.PEAK_2022)}, ten weeks before the first rate hike. By October it was down ${f.pct(-f.change(f.PEAK_2022, f.LOW_2022))}. Even then it never went back below its pre-COVID high.`,
  },
  {
    title: 'Since', ride: '2023-01-03', view: ['2022-12-30', null], events: ['2023-05-05', '2023-05-11'],
    text: (f) => `The emergency ended in May 2023. On ${f.date(f.last)} the index closed at ${f.latest}, more than double where it stood before COVID.`,
  },
];
