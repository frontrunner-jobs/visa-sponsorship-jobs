// What this list asks the Frontrunner Jobs API for, and how it shows it. update.mjs reads this.
// The API's vocabulary: https://jobsfrontrunner.com/api/v1
export default {
  name: 'visa-sponsorship-jobs',
  // utm_campaign on every link, so sign-ups from this list are counted as this list.
  campaign: 'visa-sponsorship-jobs',
  // Roles whose employer says, in a sentence of its posting, that it sponsors a visa for the
  // job (visa=1), posted in the last 30 days, newest first. Each job carries that sentence.
  searches: [
    { visa: '1', since: '30', sort: 'new' },
  ],
  maxPages: 15,
  maxRows: 300,
  /** Roles abroad: a job in India needs no visa for most people reading this list. */
  keep: (j) => !/\bIndia\b/.test(String(j.place ?? '')),
  columns: ['company', 'title', 'place', 'visa', 'posted', 'link'],
  empty: 'No open roles right now. The list updates every 6 hours.',
};
