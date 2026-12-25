/* The days in "My journey", straight from GitHub. The web server runs this file at /api/days, because GitHub does not let a page in the browser ask by itself.
   It reads the public contribution page, so it needs no key. Private work is counted when it is switched on in the GitHub profile, but nobody can see what it was. */
const NAME = "Mrinmoy-programmer07", FIRST = 2024;

// { "2026-12-22": [4, 153], ... }: how strong the day is on GitHub, from 1 to 4, and how many contributions it has. Days without work are left out
export async function read() {
  const years = [], days = []; for (let y = FIRST; y <= new Date().getUTCFullYear(); y++) years.push(y);
  await Promise.all(years.map(async year => {
    const answer = await fetch(`https://github.com/users/${NAME}/contributions?from=${year}-01-01&to=${year}-12-31`, { headers: { "X-Requested-With": "XMLHttpRequest" }, signal: AbortSignal.timeout(8000) });
    if (!answer.ok) throw new Error(`GitHub answered with ${answer.status}`);
    const page = await answer.text(), counts = new Map([...page.matchAll(/<tool-tip[^>]*\sfor="([^"]+)"[^>]*>\s*([\d,]+) contribution/g)].map(m => [m[1], +m[2].replaceAll(",", "")])); let seen = 0;
    for (const [tag] of page.matchAll(/<td[^>]*data-date=[^>]*>/g)) {
      const value = name => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1], date = value("data-date"), level = +value("data-level"), count = counts.get(value("id")); if (!date?.startsWith(year + "-")) continue; seen++;
      if (level) { if (!count) throw new Error("GitHub has changed its page: no number for " + date); days.push([date, [Math.min(4, level), count]]); }
    }
    if (!seen) throw new Error("GitHub has changed its page: no days for " + year);
  }));
  return Object.fromEntries(days.sort((a, b) => a[0] < b[0] ? -1 : 1));
}

// GitHub is asked once a minute at most, no matter how many visitors there are. When it does not answer, the last days stay
let days = null, asked = 0, answer;
export async function GET() {
  if (Date.now() - asked > 55000) { asked = Date.now(); answer = read().then(d => { days = d; }, e => console.error(e.message)); }
  await answer;
  return Response.json({ days }, { headers: { "Cache-Control": "public, max-age=0, s-maxage=60", "Access-Control-Allow-Origin": "*" } });
}
