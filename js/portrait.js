/* portrait.js: the pictures of the turn, from the left side to the front. They are opened just before they are needed and let go afterwards. */
(() => {
"use strict";
const { gl, texture, drop } = window.Wall; if (!gl) return;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

const open = async text => { const raw = atob(text), bytes = new Uint8Array(raw.length); for (let i = 0; i < bytes.length; i++) bytes[i] = raw.charCodeAt(i); return createImageBitmap(new Blob([bytes], { type: "image/webp" }), { premultiplyAlpha: "none", colorSpaceConversion: "none" }); };

const Portrait = {
  open, w: 1168, h: 1072, ready: false, left: 0, far: 1, speed: 0, rest: 1, seen: null, poses: null, busy: 0,

  // data/turn-1.js brings the first pictures, data/turn-2.js the others a moment later
  receive(calm) {
    if (!this.poses && window.TURN) { const T = window.TURN; this.w = T.w; this.h = T.h; this.poses = T.at.map((left, i) => ({ left, file: T.f[i], n: i, image: null, tex: null, asked: false })).reverse(); this.last = this.poses.length - 1; this.far = this.poses[0].left; this.left = calm ? 0 : this.far; }
    if (this.poses && window.TURN_REST) { for (const p of this.poses) p.file ||= window.TURN_REST[p.n]; window.TURN_REST = null; }
  },
  async decode(p) { p.asked = true; this.busy++; try { p.image = await open(p.file); } catch { p.broken = true; } this.busy--; },
  upload(p) { p.tex = texture(p.image); p.image.close(); p.image = null; },
  forget(p) { drop(p.tex); p.tex = null; p.image?.close(); p.image = null; p.asked = false; },
  pose(left) { let i = 0; while (i < this.last - 1 && this.poses[i + 1].left >= left) i++; return i; },
  stream(i) {
    let n = 2; const { poses, last } = this;
    for (const p of [...poses.slice(i, i + 20), ...poses.slice(-2)]) { if (!p.asked && p.file && this.busy < 4) this.decode(p); if (p.image && !p.tex && n-- > 0) this.upload(p); }
    poses.forEach((p, j) => j < i && j < last - 1 && (p.tex || p.image) && this.forget(p));
  },
  // want: 1 = still looking to the left, 0 = to the front. The head has some weight, so it lands softly
  step(dt, want) {
    if (!this.poses) return; const i = this.pose(this.left); this.stream(i);
    if (this.left > 0) {
      const pull = 17, speed = this.speed + ((want * this.far - this.left) * pull - this.speed * 2 * Math.sqrt(pull)) * dt, left = clamp(this.left + speed * dt, 0, this.far), k = this.pose(left);
      if (this.poses[k].tex && this.poses[k + 1].tex) { this.speed = speed; this.left = left; if (!want && left < .05) this.left = this.speed = 0; }
    }
    const j = this.pose(this.left), a = this.poses[j], b = this.poses[j + 1]; if (a.tex && b.tex) { this.seen = { a: a.tex, b: b.tex, mix: clamp((a.left - this.left) / (a.left - b.left)) }; this.ready = true; }
    this.rest += ((this.speed > -5 ? 1 : 0) - this.rest) * (1 - Math.exp(-(this.speed > -5 ? 5 : 14) * dt));
  },
  get turning() { return !!this.poses && this.left > 0; },
};
window.Wall.Portrait = Portrait;
})();
