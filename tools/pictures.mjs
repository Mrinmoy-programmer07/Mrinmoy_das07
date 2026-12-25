/* Only needed for opening index.html with a double click: browsers then do not let the bricks read image files.
   Use:  node tools/pictures.mjs
   It packs all pictures and logos of the page into data/pictures.js. On a web server the bricks use the files themselves. */
import { readFile, writeFile } from "node:fs/promises";

const home = new URL("../", import.meta.url), page = await readFile(new URL("index.html", home), "utf8"), kinds = { webp: "webp", png: "png", jpg: "jpeg", jpeg: "jpeg", avif: "avif", svg: "svg+xml" }, all = {};
for (const [, src] of page.matchAll(/<img[^>]*src="((?:pictures|logos)\/[^"]+)"/g)) all[src.split("/").pop()] = `data:image/${kinds[src.split(".").pop().toLowerCase()]};base64,` + (await readFile(new URL(src, home))).toString("base64");
await writeFile(new URL("data/pictures.js", home), `/* The same files as in pictures/ and logos/, only needed when the page is opened by a double click. Made by tools/pictures.mjs */\nwindow.PICTURES = ${JSON.stringify(all)};\n`);
console.log("Done:", Object.keys(all).join(", "));
