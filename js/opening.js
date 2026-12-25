/* opening.js: the words at the start. A red brick types LET'S BUILD like code. Then it jumps onto the words, they break into the bricks
   of the wall, and the red brick flies on and becomes the top of the logo. A tap, a key or scrolling ends the words at once.
   Other words: draw them in TEXT. No words at all: delete the line with opening.js in index.html. */
(() => {
"use strict";
const { gl, data, STRIDE, MOST, Anchor, Form, COLOR, random } = window.Wall; if (!gl) return;
const root = document.documentElement, mix = (a, b, k) => a + (b - a) * k, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), soft = x => { x = clamp(x); return x * x * (3 - 2 * x); };

// one sign is one brick, and the signs 1 to 9 and a say which letter is typed first. The first five columns are only for wide windows
const TEXT = [
  ">    1    2222 333 4  555 ",
  " >   1    2     3  4 5    ",
  "  >  1    222   3     55  ",
  " >   1    2     3       5 ",
  ">    1111 2222  3    555  ",
  "",
  "",
  "     666  7  7 8 9    aaa ",
  "     6  6 7  7 8 9    a  a",
  "     666  7  7 8 9    a  a",
  "     6  6 7  7 8 9    a  a",
  "     666   77  8 9999 aaa ",
], HIGH = TEXT.length, LINE = 7, BREAK = 5;          // the second line starts in row 7 with the letter number 5
const TYPED = [.28, .36, .42, .47, .57, .77, .84, .89, .94, 1.04], LETTERS = TYPED.length, END = TYPED[LETTERS - 1];          // when each letter is typed, in seconds. Not quite even, like a hand does it
const READ = .52, JUMP = .36, FLIGHT = .56, LONGEST = 3.4;          // how long the words can be read, the jump onto them, the flight to the logo. LONGEST: how long they wait for the portrait

// index.html decides with the class "speaks" whether there are words: not when the page is opened further down, and not for people who want less motion
const speaks = root.classList.contains("speaks"), Opening = {
  speaking: speaks, time: 0, act: speaks ? "types" : "done", since: 0, hurry: 1, brick: null, at: null,

  /* the letters are a shape for the bricks of the wall. In a wide window they stand exactly on the bricks behind them. `text` is the free place for the small text, left and low:
     when the window is so low that the words would cover it, they stand beside it */
  place(open, { W, H, P, left, first, text }) {
    const beside = text && first + (HIGH + .8) * P > text[1] ? text[2] : 0, room = W - beside, onWall = room / P > 28, prompt = onWall && W / P > 34, skip = prompt ? 0 : 5, q = onWall ? P : room * .92 / 24.4;
    const x0 = onWall ? left + (Math.round(beside ? (beside - left) / P + (room / P - 24.4) / 2 : (W / 2 - left) / P - 10.5) - 5 + skip) * P : beside + room * .04, y0 = onWall ? first + 2 * P : (beside ? (first + H) / 2 : H * .36) - q * HIGH / 2;
    const cells = [], from = [], to = [], rnd = random(3);
    TEXT.forEach((row, j) => [...row.slice(skip)].forEach((sign, i) => {
      if (sign === " ") return; const n = sign === ">" ? -1 : parseInt(sign, 16) - 1, light = .93 + rnd() * .09; if (n >= 0) { from[n] = Math.min(from[n] ?? 99, i); to[n] = Math.max(to[n] ?? 0, i); }
      cells.push({ x: (i + .5) * q, y: (j + .5) * q, z: q * .35, w: q * .91, h: q * .91, d: q, c: n < 0 ? COLOR.mid : COLOR.cream.map(v => v * light), round: q * .11, at: n < 0 ? 0 : TYPED[n] + rnd() * .05 });
    }));
    // where the red brick stands: always in front of the next letter
    const spot = (at, column, n) => ({ at, x: x0 + (column + 1.3) * q, y: y0 + (n >= BREAK ? LINE + 2.5 : 2.5) * q }); this.stops = [spot(0, from[0], 0)];
    for (let n = 0; n < LETTERS; n++) { const last = n === BREAK - 1 || n === LETTERS - 1; this.stops.push(last ? spot(TYPED[n], to[n] + 2, n) : spot(TYPED[n], from[n + 1], n)); if (n === BREAK - 1) this.stops.push(spot(TYPED[BREAK] - .07, from[BREAK], BREAK)); }
    this.q = q; this.at = { x: x0 + (15.5 - skip) * q, y: y0 + HIGH / 2 * q }; this.logo = document.querySelector(".logo"); if (this.act === "types") { const s = this.stop(); this.brick = { ...this.rest(), x: s.x, y: s.y }; }
    return new Form({ anchors: [new Anchor(open, { x: 0, y: 0, dx: x0, dy: y0 })], cells: cells.sort((a, b) => a.x - b.x || a.y - b.y), asleep: () => ({ z: -q, w: 1, h: 1, d: 1 }), awake: cell => this.time > cell.at, bounce: true, bump: q * .4, reach: q * 1.8 });
  },
  stop() { let s = this.stops[0]; for (const k of this.stops) if (this.time >= k.at) s = k; return s; },
  rest() { const q = this.q; return { z: q * .8, w: q * 2.5, h: q * 4.9, d: q * 1.4, round: q * .2, yaw: 0, pitch: 0, lit: 1, exact: 0 }; },
  go(act) { this.act = act; this.since = 0; this.start = { ...this.brick }; },

  /* moves the red brick. Says true in the moment when it hits the wall */
  step(dt, ready, scroll) {
    if (this.act === "done") return false; const b = this.brick, q = this.q; this.since += dt * this.hurry;
    if (scroll > 40) { const early = this.speaking; this.act = "done"; this.brick = null; this.speaking = false; root.classList.remove("speaks"); return early; }          // the page moves on, then the logo gets its top without the red brick
    if (this.act === "types") {
      this.time += dt; const s = this.stop(), k = 1 - Math.exp(-36 * dt), x = b.x, late = this.time - END - .2; b.x += (s.x - b.x) * k; b.y += (s.y - b.y) * k; const speed = (b.x - x) / dt, soon = 1 - Math.exp(-26 * dt);
      b.yaw += (clamp(speed * .00026, -.6, .6) - b.yaw) * soon; const off = late > 0 && late % .62 < .2;          // it leans while it moves, and blinks while it waits
      b.z += (q * (off ? -.35 : .8) + Math.min(Math.abs(speed) * .014, q) - b.z) * soon; b.lit += ((off ? .3 : 1) - b.lit) * soon;
      if (this.hurry > 1 || this.time > END + READ && (ready || this.time > LONGEST)) this.go("jumps");
    } else if (this.act === "jumps") {
      const a = this.start, t = clamp(this.since / JUMP), up = clamp(t / .62), down = clamp((t - .62) / .38), k = soft(t * 1.12); b.x = mix(a.x, this.at.x, k); b.y = mix(a.y, this.at.y, k); b.lit = 1;
      b.z = t < .62 ? mix(a.z, q * 6.4, 1 - (1 - up) ** 2.2) : mix(q * 6.4, q * 1.2, down ** 2.4); b.pitch = -.62 * Math.sin(Math.PI * clamp(t * 1.05)); b.yaw = mix(a.yaw, 0, k) - .5 * Math.sin(Math.PI * t);
      if (t >= 1) { this.go("flies"); this.speaking = false; return true; }
    } else {
      // it flies in an arc and lands on the logo from above, turned exactly like the top of the logo: a flat brick seen from its corner
      const a = this.start, r = this.logo.getBoundingClientRect(), t = clamp(this.since / FLIGHT), u = 1 - t, k = soft(t * 1.15), end = [r.left + r.width / 2, r.top + r.height * .33 + scroll], over = [mix(end[0], a.x, .42), end[1] - r.height * .35];
      b.x = u * u * a.x + 2 * u * t * over[0] + t * t * end[0]; b.y = u * u * a.y + 2 * u * t * over[1] + t * t * end[1]; b.z = mix(a.z, 18, t) + q * 14 * t * u; const side = r.width * .485; b.w = mix(a.w, side, k); b.d = mix(a.d, side, k); b.h = mix(mix(a.h, side * .62, k), side * .1, soft((t - .62) / .38)); b.round = mix(a.round, 1.6, k); b.lit = 1 + .85 * k;          // far from the lamp it needs more light of its own
      b.yaw = mix(0, Math.PI * 1.25, soft(t)); b.pitch = -(Math.PI * 2 + .6155) * (1 - u * u); b.exact = k;
      if (t >= 1) { this.act = "done"; this.brick = null; root.classList.add("landed"); root.classList.remove("speaks"); }
    }
    return false;
  },
  /* writes the red brick into the list for the graphics card */
  write(eye) {
    const b = this.brick; if (!b || eye.scroll > 200) return; const near = 1 - b.z / eye.depth, x = mix(eye.x, eye.ex, b.exact), y = mix(eye.y, eye.ey, b.exact), u = b.yaw / 2, v = b.pitch / 2, c = COLOR.night.map((k, i) => mix(k, COLOR.red[i], b.lit));
    data.set([x + (b.x - x) * near, y + (b.y - eye.scroll - y) * near, b.z, b.round, Math.cos(u) * Math.sin(v), Math.sin(u) * Math.cos(v), Math.sin(u) * Math.sin(v), Math.cos(u) * Math.cos(v), b.w / 2, b.h / 2, b.d / 2, 0, ...c, 0, 0, 0, 1, 1], (MOST - ++eye.fine) * STRIDE);
  },
  // a tap or a key: whatever is typed so far breaks right away
  skip() { this.hurry = 2.2; },
};
window.Wall.Opening = Opening;
})();
