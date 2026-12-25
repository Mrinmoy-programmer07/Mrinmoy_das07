/* portrait.js: the pictures of the turn, from the left side to the front. They are opened just before they are needed and let go afterwards. */
(() => {
"use strict";
const { gl, texture, drop } = window.Wall; if (!gl) return;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/* Opening a picture takes so long that the whole page would stop for a moment. So two helpers do it beside the page. Where a browser has no helpers, or one does not answer, the page opens the picture itself.
   from: a file, or a file written as text (base64) */
const EXACT = { premultiplyAlpha: "none", colorSpaceConversion: "none" }, unpack = async (from, how) => createImageBitmap(typeof from === "string" ? new Blob([Uint8Array.from(atob(from), c => c.charCodeAt(0))], { type: "image/webp" }) : from, how);
const asked = new Map(); let helpers = [], number = 0; const letGo = () => { helpers.forEach(h => h.terminate()); helpers = []; asked.forEach(answer => answer()); asked.clear(); };
try {
  const work = `const unpack = ${unpack}; onmessage = async ({ data: [n, from, how] }) => { try { const image = await unpack(from, how); postMessage([n, image], [image]); } catch { postMessage([n]); } };`, url = URL.createObjectURL(new Blob([work], { type: "text/javascript" }));
  helpers = [1, 2].map(() => { const h = new Worker(url); h.onmessage = ({ data: [n, image] }) => { const answer = asked.get(n); asked.delete(n); answer ? answer(image) : image?.close(); }; h.onerror = letGo; return h; });
} catch { helpers = []; }
const open = async (from, how = EXACT) => (helpers.length && await new Promise(answer => { const n = ++number; asked.set(n, answer); helpers[n % helpers.length].postMessage([n, from, how]); setTimeout(() => { if (asked.has(n)) letGo(); }, 2500); })) || unpack(from, how);

const Portrait = {
  open, w: 1168, h: 1072, ready: false, left: 0, far: 1, speed: 0, rest: 1, seen: null, poses: null, busy: 0,

  // data/turn-1.js brings the first pictures, data/turn-2.js the others a moment later
  receive(calm) {
    if (!this.poses && window.TURN) { const T = window.TURN; this.w = T.w; this.h = T.h; this.poses = T.at.map((left, i) => ({ left, file: T.f[i], n: i, image: null, tex: null, asked: false })).reverse(); this.last = this.poses.length - 1; this.far = this.poses[0].left; this.left = calm ? 0 : this.far; }
    if (this.poses && window.TURN_REST) { for (const p of this.poses) p.file ||= window.TURN_REST[p.n]; this.poses = this.poses.filter(p => p.file); this.last = this.poses.length - 1; window.TURN_REST = null; }          // if the second file did not come, the portrait fades to the front
  },
  async decode(p) { p.asked = true; this.busy++; try { p.image = await open(p.file); } catch { this.poses = this.poses.filter(q => q !== p); this.last--; } this.busy--; },          // the turn goes on without a broken picture
  upload(p) { p.tex = texture(p.image); p.image.close(); p.image = null; },
  forget(p) { drop(p.tex); p.tex = null; p.image?.close(); p.image = null; p.asked = false; },
  pose(left) { let i = 0; while (i < this.last - 1 && this.poses[i + 1].left >= left) i++; return i; },
  // opens the next 20 pictures. Only one goes to the graphics card at a time, or two when they are needed soon
  stream(i) {
    const { poses, last } = this; let n = poses[Math.min(i + 5, last)]?.tex ? 1 : 2;
    for (const p of [...poses.slice(i, i + 20), ...poses.slice(-2)]) { if (!p.asked && p.file && this.busy < 4) this.decode(p); if (p.image && !p.tex && n-- > 0) this.upload(p); }
    poses.forEach((p, j) => j < i && j < last - 1 && (p.tex || p.image) && this.forget(p));
  },
  // want: 1 = still looking to the left, 0 = to the front. The head has some weight, so it lands softly
  step(dt, want) {
    if (!this.poses) return; const i = this.pose(this.left); this.stream(i);
    if (this.left > 0) {
      const pull = 17, speed = this.speed + ((want * this.far - this.left) * pull - this.speed * 2 * Math.sqrt(pull)) * dt, left = clamp(this.left + speed * dt, 0, this.far), k = this.pose(left);
      if (this.poses[k]?.tex && this.poses[k + 1]?.tex) { this.speed = speed; this.left = left; if (!want && left < .05) this.left = this.speed = 0; }
    }
    const j = this.pose(this.left), a = this.poses[j], b = this.poses[j + 1]; if (a?.tex && b?.tex) { this.seen = { a: a.tex, b: b.tex, mix: clamp((a.left - this.left) / (a.left - b.left)) }; this.ready = true; }
    this.rest += ((this.speed > -5 ? 1 : 0) - this.rest) * (1 - Math.exp(-(this.speed > -5 ? 5 : 14) * dt));
  },
  get turning() { return !!this.poses && this.left > 0; },
  done: letGo,          // everything is open, the helpers can go
};
window.Wall.Portrait = Portrait;
})();
