/* shapes.js: what the bricks can build. Every function returns a list of cells (see bricks.js). */
(() => {
"use strict";
if (!window.Wall.gl) return;
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

// five steps like on GitHub, from a day without work to a very full one
const DAYS = ["#241f1c", "#4c3b30", "#8b6f54", "#d6bb95", "#ff3a1d"].map(rgb);
// the same for the real days in the journey. There red is only for the days with a story
const REAL = ["#3a322b", "#6f5743", "#a08363", "#cfb48d", "#fbf1e0"].map(rgb);
const COLOR = { night: rgb("#15110f"), dark: DAYS[0], brown: DAYS[1], mid: DAYS[2], sand: DAYS[3], red: DAYS[4], cream: rgb("#f3e9d8"), wood: rgb("#68503d") };

/* ---------- the calendar ---------- */
const random = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;
const DAY = 864e5, utc = (y, m, d) => Date.UTC(y, m, d);
/* All days of a year: week (0 to 53), weekday (0 is Sunday), how much was done, from 0 to 4, and the number of contributions. They are the real ones from GitHub, see api/days.mjs */
function year(y, last = Infinity) {
  const first = utc(y, 0, 1), shift = new Date(first).getUTCDay(), list = [];
  for (let t = first, i = 0; t < utc(y + 1, 0, 1) && t <= last; t += DAY, i++) { const date = new Date(t).toISOString().slice(0, 10), [level, count] = window.DAYS?.[date] || [0, 0]; list.push({ week: Math.floor((i + shift) / 7), day: (i + shift) % 7, date, level, count }); }
  return list;
}

/* ---------- drawings made of letters: one letter is one brick ---------- */
function drawing(rows, legend, p, { z = 0, gap = .9 } = {}) {
  const wide = Math.max(...rows.map(r => r.length)), high = rows.length, cells = [];
  rows.forEach((row, j) => [...row].forEach((letter, i) => {
    const k = legend[letter]; if (!k) return; const [c, up = 0, deep = .8] = k;
    cells.push({ x: (i - (wide - 1) / 2) * p, y: (j - (high - 1) / 2) * p, z: (z + up) * p, w: p * gap, h: p * gap, d: p * (deep + up * .5), c, round: p * .11, o: (j / high) * .7 + (i / wide) * .3 });
  }));
  return cells;
}

const WEBSITE = [
  "FFFFFFFFFFFFFFFFFFFFFFFFFF",
  "FRFSFBFUUUUUUUUUUUUUUUUUFF",
  "..........................",
  ".TT..............tt.tt.tt.",
  "..........................",
  ".TTTTTTTTTTT..ssssssssssss",
  ".TTTTTTTT.....sssssssOOsss",
  "..............ssssssOOOOss",
  ".tttttttttt...sssshsOOOOss",
  ".ttttttt......sshhhhsOOsgs",
  "..............shhhhhhhsggg",
  ".XXXXXX.......hhhhhhhggggg",
  ".XXXXXX.......hhggghgggggg",
  "..........................",
  ".ccccccc..ccccccc..ccccccc",
  ".cbbbbbc..cbbbbbc..cbbbbbc",
  "..........................",
];
function website(p) {
  const C = COLOR; return drawing(WEBSITE, { F: [C.wood, .5, 1.1], R: [C.red, .8], S: [C.sand, .8], B: [C.dark, .8], U: [C.cream, .3, .9], ".": [C.cream, 0], T: [C.dark, .8], t: [C.mid, .3], X: [C.red, 1.4, 1], s: [C.sand, .1], O: [C.red, .8], h: [C.mid, .6], g: [C.brown, 1.1], c: [C.sand, .4], b: [C.wood, .7] }, p);
}

const PHONE = [
  " FFFFFFFFFF ",
  "FFFFnnnnFFFF",
  "F..........F",
  "F.TTTTT..o.F",
  "F..........F",
  "F.XX.ss.mm.F",
  "F.XX.ss.mm.F",
  "F..........F",
  "F.mm.bb.ss.F",
  "F.mm.bb.ss.F",
  "F..........F",
  "F.ss.mm.bb.F",
  "F.ss.mm.bb.F",
  "F..........F",
  "FccccccccccF",
  "FcTTTTccXXcF",
  "FcttttccXXcF",
  "FccccccccccF",
  "F..........F",
  "F.bb.mm.bb.F",
  "F.bb.mm.bb.F",
  "F....ll....F",
  " FFFFFFFFFF ",
];
const BUBBLE = [" SSSSSSS ", "SSSSSSSSS", "SdSSdSSdS", "SSSSSSSSS", " SSSSSSS ", "      SS ", "       S "];
function app(p) {
  const C = COLOR, icon = 1, cells = drawing(PHONE, { F: [C.brown, .5, 1.6], n: [C.night, .2], ".": [C.cream, 0], T: [C.dark, .9], o: [C.mid, .5], X: [C.red, 1.5], s: [C.sand, icon], m: [C.mid, icon], b: [C.dark, icon], c: [C.sand, .5], t: [C.wood, .8], l: [C.dark, .3] }, p);
  for (const k of drawing(BUBBLE, { S: [C.red, 0, .9], d: [C.cream, .5, .9] }, p)) cells.push({ ...k, x: k.x - p * 9.6, y: k.y - p * 7, z: k.z + p * 3.4, o: .8 + k.o * .2 });
  return cells;
}

function shop(p) {
  const C = COLOR, cells = [], W = 17, put = (x, y, z, c, more = {}) => cells.push({ x: (x - (W - 1) / 2) * p, y: (6.3 - y) * p, z: (z - 3) * p, w: p * .92, h: p * .92, d: p * .92, c, round: p * .1, o: Math.min(1, y / 13 + z * .01), ...more });
  for (let x = -1; x <= W; x++) for (let z = 4; z <= 9; z++) put(x, 0, z, (x + z) % 2 ? C.dark : C.brown);                                    // pavement
  for (let x = 0; x < W; x++) for (let y = 1; y <= 9; y++) { const door = x >= 2 && x <= 4 && y <= 5, glass = x >= 7 && x <= 14 && y >= 2 && y <= 5; if (!door && !glass) put(x, y, 5, y === 1 ? C.wood : C.sand); }
  for (let z = 0; z < 5; z++) for (let y = 1; y <= 9; y++) { put(0, y, z, y === 1 ? C.wood : C.sand); if (z > 1) put(W - 1, y, z, y === 1 ? C.wood : C.sand); }
  for (let x = 0; x < W; x++) for (let z = 1; z <= 5; z++) put(x, 10, z, z === 5 ? C.cream : C.mid);           // roof
  for (let x = 2; x <= 4; x++) for (let y = 1; y <= 5; y++) put(x, y, 4, x === 4 && y === 3 ? C.cream : y === 5 ? C.sand : C.red);                      // door
  const goods = { "8,2": C.red, "8,3": C.red, "10,2": C.brown, "11,2": C.brown, "11,3": C.brown, "13,2": C.red, "13,3": C.dark };
  for (let x = 7; x <= 14; x++) for (let y = 2; y <= 5; y++) put(x, y, goods[x + "," + y] ? 4.5 : 3.6, goods[x + "," + y] || C.cream);                  // window
  for (let x = 0; x < W; x++) for (let k = 0; k < 3; k++) put(x, 7.4 - k * .62, 6 + k * .92, Math.floor(x / 2) % 2 ? C.cream : C.red, { h: p * .62 });    // awning
  for (let x = 4; x <= 12; x++) for (let y = 11; y <= 13; y++) put(x, y, 5.2, y === 12 && x > 4 && x < 12 ? C.cream : C.red);                              // sign
  for (const [x, z] of [[15.2, 7], [16.2, 7], [15.2, 8]]) put(x, 1, z, C.wood); put(15.7, 2, 7.3, C.red);                                               // parcels in front
  return cells;
}

/* ---------- a picture, cut into bricks ---------- */
function picture(cols, rows, wide, high, pic, more = {}) {
  const cells = [], w = wide / cols, h = high / rows;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) cells.push({ x: (i + .5) * w - wide / 2, y: (j + .5) * h - high / 2, z: w * .1, w: w + .3, h: h + .3, d: w * .7, c: COLOR.brown, round: .4, pic, cut: [i / cols, j / rows, 1 / cols, 1 / rows], o: (i / cols) * .62 + (j / rows) * .38, i, j, ...more });
  return cells;
}

/* ---------- one tower: a flat layer of three by three bricks for every project, and a block with the logo on top ---------- */
const TOWER = { layer: .62, logo: 3.3, tile: "#efe3cd" };          // how high a layer and the block are, measured in bricks. tile: the colour of a block without a logo
function tower(level, p, a, logo) {
  const cells = [], rnd = random(level * 97 + a * 13 + 5), flat = p * TOWER.layer, big = p * TOWER.logo, tones = [COLOR.sand, COLOR.mid, COLOR.wood, COLOR.brown]; let tone = 0;
  for (let k = 0; k < level; k++) {
    tone = (tone + 1 + Math.floor(rnd() * 3)) % 4;                  // never the same colour twice in a row, so the layers can be counted
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { if (!i && !j && k < level - 1) continue; const light = .94 + rnd() * .1; cells.push({ x: i * p, y: -(k + .5) * flat, z: j * p, w: p * .93, h: flat * .9, d: p * .93, c: k === level - 1 ? COLOR.red : tones[tone].map(v => v * light), round: p * .08, a, o: k / 16 * .8 + rnd() * .05 }); }
  }
  cells.push({ x: 0, y: -level * flat - big / 2, z: 0, w: big, h: big, d: big, c: rgb(TOWER.tile), round: p * .34, ...logo, a, o: level / 16 * .8 + .15, fine: true });
  return cells;
}

Object.assign(window.Wall, { rgb, DAYS_COLOR: DAYS, REAL_COLOR: REAL, COLOR, random, year, website, app, shop, picture, tower, TOWER });
})();
