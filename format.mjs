// Pure helpers for a Frontrunner Jobs list on GitHub: no network, no files. update.mjs fetches
// the Frontrunner Jobs API and writes README.md with these, from this folder's list.config.mjs.
// One copy of this file lives in every list's folder, because a list repository cannot import a
// file outside itself. The copy in public-lists/_shared/ is the original: edit that one, then run
// `node scripts/public-lists-sync.mjs` in the main repository (a test there fails on any copy
// that differs).

/** Who sent the visitor, on every link (utm_source). */
export const SOURCE = 'github';

/** The API address for one page of one search. */
export function searchUrl(base, search, page) {
  const u = new URL('/api/v1/jobs', base);
  for (const [k, v] of Object.entries(search)) u.searchParams.set(k, v);
  u.searchParams.set('source', SOURCE);
  if (page > 1) u.searchParams.set('page', String(page));
  return u.toString();
}

/** Every job of several answers, each once (by its page), the ones `keep` accepts, newest
 *  first, at most `max`. */
export function mergeJobs(answers, max = 300, keep = null) {
  const seen = new Map();
  for (const a of answers) {
    for (const j of Array.isArray(a?.jobs) ? a.jobs : []) {
      if (!j || typeof j.url !== 'string' || !j.title) continue;
      if (keep && !keep(j)) continue;
      const key = j.url.split('?')[0];
      if (!seen.has(key)) seen.set(key, j);
    }
  }
  return [...seen.values()]
    .sort((x, y) => String(y.posted ?? '').localeCompare(String(x.posted ?? '')))
    .slice(0, max);
}

/** Text safe inside a markdown table cell. An em dash in an employer's title reads as a comma
 *  (Frontrunner writes none anywhere a person reads). */
export function cell(v) {
  return String(v ?? '').replace(/[\r\n]+/g, ' ').replace(/\s*\u2014\s*/g, ', ').replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim() || '-';
}

/** Our job page, tagged with where the visitor came from: GitHub, and which list (utm_campaign,
 *  the detail Frontrunner's sign-up records keep for a GitHub visitor). The API already tags
 *  the source; this makes sure, whatever it returned. */
export function tagged(url, campaign = null) {
  try {
    const u = new URL(url);
    u.searchParams.set('utm_source', SOURCE);
    if (!u.searchParams.get('utm_medium')) u.searchParams.set('utm_medium', 'api');
    if (campaign) u.searchParams.set('utm_campaign', campaign);
    return u.toString();
  } catch {
    return url;
  }
}

/** The columns a list can show, by name: the header and what a job puts in it. */
export const COLUMNS = {
  company: { head: 'Company', value: (j) => cell(j.company) },
  title: { head: 'Role', value: (j) => cell(j.title) },
  place: { head: 'Place', value: (j) => cell(j.place) },
  level: { head: 'Level', value: (j) => cell(j.seniority) },
  salary: { head: 'Pay', value: (j) => cell(j.salary) },
  visa: { head: 'What the employer says', value: (j) => cell(j.visa_sponsorship ? `"${j.visa_sponsorship}"` : '') },
  posted: { head: 'Posted', value: (j) => cell(j.posted) },
  link: { head: 'Link', value: (j, list) => `[View and apply](${tagged(j.url, list.campaign)})` },
};

/** One markdown table. */
export function table(jobs, list) {
  if (!jobs.length) return `_${list.empty}_`;
  const cols = list.columns.map((c) => COLUMNS[c]);
  const head = `| ${cols.map((c) => c.head).join(' | ')} |\n|${cols.map(() => ' --- |').join('')}`;
  const rows = jobs.map((j) => `| ${cols.map((c) => c.value(j, list)).join(' | ')} |`);
  return `${head}\n${rows.join('\n')}`;
}

/** The sections of a list: its own, or one unnamed section holding its searches. */
export function sectionsOf(list) {
  return list.sections ?? [{ heading: null, searches: list.searches, maxRows: list.maxRows }];
}

/** Every section's jobs from the answers to its searches (`answers[i]` holds every page of
 *  section i), each section keeping the jobs its own `keep` (else the list's) accepts. */
export function sectionJobs(list, answers) {
  return sectionsOf(list).map((s, i) => mergeJobs(answers[i] ?? [], s.maxRows ?? list.maxRows ?? 300, s.keep ?? list.keep ?? null));
}

/** The tables, one per section, each under its heading when it has one. */
export function tables(list, jobsBySection) {
  return sectionsOf(list).map((s, i) => {
    const t = table(jobsBySection[i] ?? [], list);
    return s.heading ? `### ${s.heading} (${(jobsBySection[i] ?? []).length})\n\n${t}` : t;
  }).join('\n\n');
}

/** The README: the template with its slots filled. */
export function readme(template, list, jobsBySection, now = new Date()) {
  const count = jobsBySection.reduce((n, jobs) => n + jobs.length, 0);
  return template
    .replaceAll('{{COUNT}}', String(count))
    .replaceAll('{{UPDATED}}', now.toISOString().replace(/\.\d{3}Z$/, 'Z').replace('T', ' ').replace('Z', ' UTC'))
    .replaceAll('{{TABLE}}', tables(list, jobsBySection));
}
