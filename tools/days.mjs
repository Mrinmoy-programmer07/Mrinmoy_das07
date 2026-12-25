/* Saves the GitHub days of "My journey" in data/days.js.
   Use:  node tools/days.mjs
   The live site asks GitHub by itself (api/days.mjs). The saved days are there until the answer comes, and when GitHub cannot be reached. */
import { writeFile } from "node:fs/promises";
import { read } from "../api/days.mjs";

const days = await read(), years = {}; for (const [date, [, count]] of Object.entries(days)) years[date.slice(0, 4)] = (years[date.slice(0, 4)] || 0) + count;
await writeFile(new URL("../data/days.js", import.meta.url), `/* Saved GitHub days, made by tools/days.mjs. For every day with work: how strong it is on GitHub, from 1 to 4, and how many contributions it has. */\nwindow.DAYS = ${JSON.stringify(days).replaceAll('],"', '],\n"')};\n`);
console.log("Done: data/days.js", years);
