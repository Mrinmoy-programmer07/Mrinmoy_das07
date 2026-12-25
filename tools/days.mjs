/* Brings the real GitHub days into the year walls of "My journey".
   Use:  node tools/days.mjs <GitHub name>
   It reads the public contribution page of that name for every year on the site and writes data/days.js. */
import { readFile, writeFile } from "node:fs/promises";

const name = process.argv[2], home = new URL("../", import.meta.url);
if (!/^[a-z\d-]{1,39}$/i.test(name || "")) { console.error("The GitHub name is missing:  node tools/days.mjs <GitHub name>"); process.exit(1); }

const page = await readFile(new URL("index.html", home), "utf8"), years = [...page.matchAll(/data-year="(\d{4})"/g)].map(m => m[1]), out = {};
for (const year of years) {
  const answer = await fetch(`https://github.com/users/${name}/contributions?from=${year}-01-01&to=${year}-12-31`, { headers: { "X-Requested-With": "XMLHttpRequest" } });
  if (!answer.ok) { console.error(answer.status === 404 ? `GitHub does not know the name "${name}".` : `GitHub answered with ${answer.status}. Please try again later.`); process.exit(1); }
  const days = new Map();
  for (const [tag] of (await answer.text()).matchAll(/<td[^>]*data-date=[^>]*>/g)) { const date = tag.match(/data-date="([\d-]+)"/)?.[1], level = tag.match(/data-level="(\d)"/)?.[1]; if (date && level) days.set(date, level); }
  let line = ""; const today = new Date().toISOString().slice(0, 10);
  for (let t = Date.UTC(year, 0, 1); t < Date.UTC(+year + 1, 0, 1); t += 864e5) { const date = new Date(t).toISOString().slice(0, 10); if (date > today) break; line += days.get(date) ?? "0"; }
  if (!days.size) { console.error(`No days found for ${year}. GitHub may have changed its page.`); process.exit(1); }
  out[year] = line; console.log(year, [...line].filter(d => d !== "0").length, "days with work");
}
await writeFile(new URL("data/days.js", home), `/* Real GitHub days of ${name}, made by tools/days.mjs. One number for every day of the year, from 0 (nothing) to 4 (a lot). */\nwindow.DAYS = ${JSON.stringify({ name, years: out }, null, 2)};\n`);
console.log("Done: data/days.js");
