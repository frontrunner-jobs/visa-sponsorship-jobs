// Fetches this list's jobs from the Frontrunner Jobs API and writes README.md. What the list
// asks for is in list.config.mjs, next to this file.
// Run by .github/workflows/update.yml every 6 hours. Node 20 or later, no packages, no secrets.
//   node update.mjs            # writes README.md next to this file
//   API_BASE=http://localhost:3101 node update.mjs
// One copy of this file lives in every list's folder; the original is public-lists/_shared/.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { readme, searchUrl, sectionJobs, sectionsOf } from './format.mjs';
import list from './list.config.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const base = process.env.API_BASE || 'https://jobsfrontrunner.com';
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

const asked = new Map(); // two sections asking the same page ask the API once
let calls = 0;
async function getJson(url) {
  if (asked.has(url)) return asked.get(url);
  if (calls++) await pause(2_500); // well inside the API's per-minute limit
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers: { accept: 'application/json', 'user-agent': `${list.name}-list (github actions)` } });
    if (res.ok) { const body = await res.json(); asked.set(url, body); return body; }
    // 429 and 503 say "try again in a minute" (Retry-After); anything else is a real failure.
    if ((res.status === 429 || res.status === 503) && attempt < 4) { await pause(65_000); continue; }
    throw new Error(`${url} answered ${res.status}`);
  }
}

const answers = [];
for (const section of sectionsOf(list)) {
  const got = [];
  for (const search of section.searches) {
    const answered = [];
    for (let page = 1; page <= (list.maxPages ?? 10); page++) {
      const a = await getJson(searchUrl(base, search, page));
      answered.push(a);
      const size = Number(a.page_size) || 24;
      if (!Array.isArray(a.jobs) || a.jobs.length < size || page * size >= Number(a.total)) break;
    }
    got.push(...answered);
  }
  answers.push(got);
}
const jobs = sectionJobs(list, answers);
const template = await readFile(path.join(here, 'README.template.md'), 'utf8');
await writeFile(path.join(here, 'README.md'), readme(template, list, jobs));
console.log(`README.md: ${jobs.reduce((n, j) => n + j.length, 0)} roles`);
