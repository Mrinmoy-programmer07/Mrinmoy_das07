# Mrinmoy Das, developer

My portfolio, built from bricks: one for every day I work.

**Live: [MrinmoyAPI.vercel.app](https://mrinmoyapi.vercel.app)**

[![The start of the site: my portrait in front of a wall of beige, dark and red bricks, with my name painted behind me](brand/preview.jpg)](https://mrinmoyapi.vercel.app)

## What is on it

- **Opening.** A red brick types LET'S BUILD like code. The words burst into a wall, I turn to the front and my name is painted behind me. One tap or scroll skips the words.
- **What I do.** The same bricks build a website, an app and an online shop.
- **My journey.** Every square is one real day on my GitHub, and it updates itself. The lighter it is, the more I did. The red ones open a story.
- **My projects.** The bricks turn around and show the next project.
- **My skills.** One tower for each skill, one layer for each public project that uses it.
- **Days without code.** One wall for three hobbies. The bricks turn in a wave to the next one, by themselves or with a tap on its name. A tap on a photo brings it forward, large.
- **Let's connect and Contact.** My profiles, and a form for your project.

## How it is made

Plain HTML, CSS and JavaScript with WebGL 2. No framework, no libraries, no build step.

The text is normal HTML in front of the 3D wall. It can be read right away, and it is still there when a browser cannot show 3D. For visitors who have animations turned off, the page keeps still.

## Run it

Double-click `index.html`, or start a web server in this folder, for example with `npx serve`.

## Change it

All text is in `index.html`, and the bricks read it too:

| In `index.html` | What it does |
| --- | --- |
| `data-day` on a story | the day that turns red in its year |
| `data-level` on a skill | the number of layers of its tower |
| an `<img>` | the picture the bricks turn into, or the logo on a big brick |
| `href` on a photo | the large file that opens after a tap. The small one in its `<img>` is 540 x 720, both are upright, 3 to 4 |
| the long pictures of drawing and football | 2560 x 570. An upright phone shows a quarter of it, from the middle. `object-position` on the `<img>` moves that part |
| `formaction` on the form's button | where messages go: a `mailto:` address or the `https` address of a form service |

- After changing a picture or a logo: `node tools/pictures.mjs`
- The GitHub name behind My journey is in `api/days.mjs`.
- The words LET'S BUILD and their timing are in `js/opening.js`.

Every push to `main` updates the live site.

## The days from GitHub

`api/days.mjs` runs on the web server and reads my public contribution page, at most once a minute. It needs no key. An open page asks it again every five minutes, and only the bricks that are different change. A new year gets its own wall with its first contribution.

`data/days.js` is a saved copy. The page starts with it and keeps it when GitHub does not answer. To save a newer one: `node tools/days.mjs`

## Folders

| Folder | What is in it |
| --- | --- |
| `js/` | `gl.js` draws, `bricks.js` moves the bricks, `shapes.js` says what they build, `portrait.js` turns me to the front, `opening.js` types the first words, `main.js` brings it all together |
| `api/` | gets my days from GitHub |
| `data/` | the portrait, the painted name and a copy of my GitHub days |
| `pictures/`, `logos/` | what the bricks show |
| `brand/` | my logo, for dark and white backgrounds, with and without the name |
| `font/` | the two fonts and their licenses |
| `tools/` | two small scripts for updates |

## Credits

The name is written in [Water Brush](https://github.com/googlefonts/water-brush) by Robert E. Leuschke. The text font is based on [Mona Sans](https://github.com/github/mona-sans) by GitHub. Both are under the SIL Open Font License. The sources of the logos are in `logos/SOURCES.txt`, and the logos belong to their owners.
