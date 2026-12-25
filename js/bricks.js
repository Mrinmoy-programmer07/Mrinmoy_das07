/* bricks.js moves the bricks.
   A Form is a shape made of bricks at a place on the page (a year, a phone, a tower).
   A Pool owns a set of bricks and one or more forms. When it goes from one form to the next, its bricks fly over. */
(() => {
"use strict";
const { gl, data, STRIDE, MOST } = window.Wall; if (!gl) return;
const ROW = 17, HALF_TURN = Math.PI;

/* A place on the page that bricks hold on to. `sticky` places move while the page scrolls, so they are measured again all the time. */
class Anchor {
  constructor(element, { x = .5, y = .5, dx = 0, dy = 0, z = 0, sticky = false } = {}) { Object.assign(this, { element, ax: x, ay: y, dx, dy, z, sticky }); this.measure(); }
  measure() { const r = this.element.getBoundingClientRect(); this.left = r.left; this.top = r.top + scrollY; this.w = r.width; this.h = r.height; this.x = r.left + r.width * this.ax + this.dx; this.y = r.top + scrollY + r.height * this.ay + this.dy; }
}

/* cells: { x, y, z, w, h, d, c, round, seat, pic, cut, a, o }
     x y z  middle, seen from the anchor      w h d  size                c    colour, three numbers from 0 to 1
     round  how round the edges are           seat   1 = sits in a wall  pic  number of a picture, cut = its part [x, y, w, h]
     a      which anchor                      o      0 to 1, its turn in the wave      fine  true for a big brick, its edges are drawn rounder
   asleep(cell): how a brick looks before it wakes up.  awake(cell, now): is it awake yet? */
class Form {
  constructor({ anchors, cells, asleep = null, awake = null, yaw = 0, pitch = 0, bounce = false, bump = 0, reach = 60, spread = .4 }) {
    Object.assign(this, { anchors, cells, sleeper: asleep, awake, yaw, pitch, bounce, bump, reach, spread, more: new Float32Array(cells.length) }); this.m = [1, 0, 0, 0, 1, 0, 0, 0, 1]; this.q = [0, 0, 0, 1];
  }
  // gives every brick of the pool a cell. Bricks that are not needed hide behind one that is
  seat(n) {
    const m = this.cells.length, whose = new Int32Array(n).fill(-1); for (let j = 0; j < m; j++) whose[Math.floor(j * n / m)] = j;
    const fill = (list) => { const t = new Float32Array(n * ROW); let last = 0; for (let i = 0; i < n; i++) { const own = whose[i] >= 0, k = list[last = own ? whose[i] : last]; t.set([k.x, k.y, own ? k.z : k.z - k.d * .5, own ? k.w / 2 : 0, own ? k.h / 2 : 0, own ? k.d / 2 : 0, ...k.c, k.round ?? 3, k.seat ?? 0, k.pic ?? -1, ...(k.cut || [0, 0, 1, 1]), k.a || 0], i * ROW); } return t; };
    this.table = fill(this.cells); this.sleep = this.sleeper ? fill(this.cells.map(k => ({ ...k, ...this.sleeper(k) }))) : null; this.whose = whose;
  }
  // the rotation of the whole form. An anchor with its own `yaw` turns a little further
  turn() { this.spin(this, 0); for (const a of this.anchors) if (a.yaw !== undefined) this.spin(a, a.yaw); }
  spin(to, more) {
    const yaw = this.yaw + more, a = Math.cos(yaw), b = Math.sin(yaw), c = Math.cos(this.pitch), d = Math.sin(this.pitch), y = yaw / 2, p = this.pitch / 2;
    to.m = [a, 0, b, b * d, c, -a * d, -b * c, d, a * c]; to.q = [Math.cos(y) * Math.sin(p), Math.sin(y) * Math.cos(p), Math.sin(y) * Math.sin(p), Math.cos(y) * Math.cos(p)];          // first around itself, then towards the visitor, so everything stands straight
  }
}

let Q0 = 0, Q1 = 0, Q2 = 0, Q3 = 1;
const twist = (ax, ay, az, aw, bx, by, bz, bw) => { Q0 = aw * bx + ax * bw + ay * bz - az * by; Q1 = aw * by - ax * bz + ay * bw + az * bx; Q2 = aw * bz + ax * by - ay * bx + az * bw; Q3 = aw * bw - ax * bx - ay * by - az * bz; };

class Pool {
  constructor(forms, start = 0) {
    this.forms = forms; this.n = Math.max(...forms.map(f => f.cells.length)); this.goal = start; this.fresh = true; this.moving = true; forms.forEach(f => f.seat(this.n));
    const n = this.n; for (const k of ["x", "y", "z", "vx", "vy", "vz", "hx", "hy", "hz", "r", "g", "b", "round", "seat", "angle", "spin", "due", "luck", "sx", "sy"]) this[k] = new Float32Array(n); this.sx.fill(-9999);
    this.cut = new Float32Array(n * 4); this.turns = new Int16Array(n); this.front = new Int8Array(n).fill(-1); this.behind = new Int8Array(n).fill(-1); this.at = new Uint8Array(n).fill(start); let s = 7; for (let i = 0; i < n; i++) this.luck[i] = (s = s * 16807 % 2147483647) / 2147483647;
  }
  // hit: a place where something hits the wall. Then the bricks do not start in their turn, they burst away from there
  go(goal, now, hit = null) {
    if (goal === this.goal) return; this.goal = goal; this.hit = hit && { ...hit, t: now }; const f = this.forms[goal];
    for (let i = 0; i < this.n; i++) { const c = f.whose[i]; this.due[i] = now + (hit ? Math.hypot(...this.from(i, hit)) / 2600 + this.luck[i] * .05 : (c < 0 ? .5 : f.cells[c].o || 0) * f.spread + this.luck[i] * .12); }
  }
  from(i, { x, y }) { const f = this.forms[this.at[i]], a = f.anchors[f.table[i * ROW + 16]]; return [a.x + this.x[i] - x, a.y + this.y[i] - y]; }
  // is any of its places close to the window?
  near(top, bottom) { return this.forms.some((f, i) => (i === this.goal || !this.settled) && f.anchors.some(a => a.y + a.h * (1 - a.ay) > top && a.y - a.h * a.ay < bottom)); }
  // a brick leaves its form and holds on to the next one, without jumping
  move(i, goal) {
    if (this.hit) { const [dx, dy] = this.from(i, this.hit), d = Math.hypot(dx, dy) + 40, p = (450 + 650 * this.luck[i]) * Math.exp(-d / 900), e = i * 2.4, s = 220 + 420 * (i * .618 % 1); this.vx[i] += dx / d * p + Math.cos(e) * s; this.vy[i] += dy / d * p + Math.sin(e) * s; this.vz[i] += p * .9; }
    const f = this.forms[this.at[i]], g = this.forms[goal], A = f.anchors[f.table[i * ROW + 16]], B = g.anchors[g.table[i * ROW + 16]], m = f.m, k = g.m, shift = [A.X - B.X, A.Y - B.Y, A.z - B.z];
    for (const [a, b, c, s] of [["x", "y", "z", shift], ["vx", "vy", "vz", [0, 0, 0]]]) {
      const x = this[a][i], y = this[b][i], z = this[c][i], X = m[0] * x + m[1] * y + m[2] * z + s[0], Y = m[3] * x + m[4] * y + m[5] * z + s[1], Z = m[6] * x + m[7] * y + m[8] * z + s[2];
      this[a][i] = k[0] * X + k[3] * Y + k[6] * Z; this[b][i] = k[1] * X + k[4] * Y + k[7] * Z; this[c][i] = k[2] * X + k[5] * Y + k[8] * Z;
    }
    this.at[i] = goal;
  }
  /* one step in time. Writes the bricks that can be seen into the list for the graphics card and returns how long the list is now */
  step(dt, now, eye, count) {
    const { forms, x, y, z, vx, vy, vz, hx, hy, hz, r, g, b, round, seat, angle, spin, turns, front, behind, cut, at, due, luck, sx, sy } = this, snap = this.fresh || eye.calm, mouse = eye.mouse, sizeEase = 1 - Math.exp(-7 * dt), burst = this.hit && now - this.hit.t < .95 ? 1 : 0, colorEase = 1 - Math.exp(-(burst ? 2.6 : 8) * dt); let moving = false, waiting = false;
    for (const f of forms) { for (const a of f.anchors) { if (a.sticky) a.measure(); const w = 1 - a.z / eye.depth; a.X = eye.x + (a.x - eye.x) * w; a.Y = eye.scroll + eye.y + (a.y - eye.scroll - eye.y) * w; } f.turn(); }     // things in front of the wall look bigger, this keeps them where the page wants them
    for (let i = 0; i < this.n; i++) {
      if (at[i] !== this.goal) { if (now >= due[i] || snap) this.move(i, this.goal); else waiting = true; }
      const f = forms[at[i]], own = f.whose[i], awake = !f.sleep || own < 0 || f.awake(f.cells[own], now), t = awake ? f.table : f.sleep, o = i * ROW, A = f.anchors[t[o + 16]], m = A.m || f.m;
      const dx = t[o] - x[i], dy = t[o + 1] - y[i], far = Math.sqrt(dx * dx + dy * dy), home = far < 24;
      let tz = t[o + 2] + (own < 0 ? 0 : f.more[own]), hot = 0;
      if (f.bump && mouse) { const mx = sx[i] - mouse.x, my = sy[i] - mouse.y, e = (mx * mx + my * my) / (f.reach * f.reach); if (e < 9) { hot = Math.exp(-e); tz += f.bump * hot; } }                                     // bricks near the mouse come out
      for (const w of eye.waves) { const wx = sx[i] - w.x, wy = sy[i] + eye.scroll - w.y, d = Math.sqrt(wx * wx + wy * wy), e = (now - w.t) * 950; if (d < e && d >= e - 950 * dt) vz[i] += w.power * Math.exp(-d / 460); }  // a click sends a wave through them

      // a picture on the other side: turn around
      const pic = t[o + 11], odd = turns[i] & 1; if ((odd ? behind[i] : front[i]) !== pic) { if (odd) front[i] = pic; else behind[i] = pic; turns[i]++; }
      if (pic >= 0) for (let j = 0; j < 4; j++) cut[i * 4 + j] = t[o + 12 + j];

      if (snap) { x[i] = t[o]; y[i] = t[o + 1]; z[i] = tz; vx[i] = vy[i] = vz[i] = spin[i] = 0; angle[i] = turns[i] * HALF_TURN; hx[i] = t[o + 3]; hy[i] = t[o + 4]; hz[i] = t[o + 5]; r[i] = t[o + 6]; g[i] = t[o + 7]; b[i] = t[o + 8]; round[i] = t[o + 9]; seat[i] = t[o + 10]; }
      else {
        const k = 30 + 16 * luck[i], c = 1.86 * Math.sqrt(k), hard = home && (f.bounce || f.bump); let kz = hard ? 240 : 46, cz = hard ? 17 : 12.4;
        if (!home) {                                                    // on the way they come out towards the visitor, but never in front of the face. In a burst only those that land behind the person stay behind
          const s = eye.face, px = burst ? A.x + t[o] : sx[i], py = burst ? A.y + t[o + 1] : sy[i] + eye.scroll; if (s && px > s[0] && px < s[2] + burst * 110 && py > s[1] && (burst || py < s[3])) { tz = s[4] - A.z; kz = 210; cz = 27; if (burst) vz[i] = Math.min(vz[i], 0); } else tz += Math.min(far * .5, 70 + 190 * luck[i]);
        }
        vx[i] += (dx * k - vx[i] * c) * dt; vy[i] += (dy * k - vy[i] * c) * dt; vz[i] += ((tz - z[i]) * kz - vz[i] * cz) * dt; x[i] += vx[i] * dt; y[i] += vy[i] * dt; z[i] += vz[i] * dt;
        spin[i] += ((turns[i] * HALF_TURN - angle[i]) * 40 - spin[i] * 10.4) * dt; angle[i] += spin[i] * dt;
        hx[i] += (t[o + 3] - hx[i]) * sizeEase; hy[i] += (t[o + 4] - hy[i]) * sizeEase; hz[i] += (t[o + 5] - hz[i]) * sizeEase; round[i] += (t[o + 9] - round[i]) * sizeEase; seat[i] += (t[o + 10] - seat[i]) * sizeEase;
        r[i] += (t[o + 6] - r[i]) * colorEase; g[i] += (t[o + 7] - g[i]) * colorEase; b[i] += (t[o + 8] - b[i]) * colorEase;
        if (Math.abs(vx[i]) + Math.abs(vy[i]) + Math.abs(vz[i]) > .6 || far > .4 || Math.abs(spin[i]) > .01 || Math.abs(t[o + 6] - r[i]) > .004 || Math.abs(t[o + 3] - hx[i]) > .05) moving = true;
      }

      if (hx[i] < .6 || count + eye.fine >= MOST || this.covered?.(own)) { sx[i] = -9999; continue; }
      const rest = Math.min(1, Math.abs(turns[i] * HALF_TURN - angle[i]) * 1.5), shrink = front[i] >= 0 || behind[i] >= 0 ? 1 - .15 * rest : 1, up = z[i] + rest * hx[i] * 1.15;
      const X = A.X + m[0] * x[i] + m[1] * y[i] + m[2] * up, Y = A.Y + m[3] * x[i] + m[4] * y[i] + m[5] * up - eye.scroll, Z = A.z + m[6] * x[i] + m[7] * y[i] + m[8] * up; const near = 1 - Z / eye.depth; if (near < .3) continue; sx[i] = eye.ex + (X - eye.ex) / near; sy[i] = eye.ey + (Y - eye.ey) / near; if (sy[i] < -200 || sy[i] > eye.H + 200 && Y > eye.H + 200) continue;
      [Q0, Q1, Q2, Q3] = A.q || f.q; if (angle[i]) twist(Q0, Q1, Q2, Q3, 0, Math.sin(angle[i] / 2), 0, Math.cos(angle[i] / 2));
      if (!home) { const w = Math.min((far - 24) * .006, 1.25) * (luck[i] < .5 ? -1 : 1), e = luck[i] * 19, s = Math.sin(w) * .92; twist(Q0, Q1, Q2, Q3, Math.cos(e) * s, Math.sin(e) * s, Math.sin(w) * .39, Math.cos(w)); }
      const n = (own >= 0 && f.cells[own].fine ? MOST - ++eye.fine : count++) * STRIDE; data[n] = X; data[n + 1] = Y; data[n + 2] = Z; data[n + 3] = round[i] + (shrink < 1 ? rest * 2.4 : 0); data[n + 4] = Q0; data[n + 5] = Q1; data[n + 6] = Q2; data[n + 7] = Q3;
      data[n + 8] = hx[i] * shrink; data[n + 9] = hy[i] * shrink; data[n + 10] = hz[i]; data[n + 11] = front[i] + 1 + (behind[i] + 1) * 32; data[n + 12] = r[i] + hot * .10; data[n + 13] = g[i] + hot * .09; data[n + 14] = b[i] + hot * .075; data[n + 15] = home ? seat[i] : 0;
      for (let j = 0; j < 4; j++) data[n + 16 + j] = cut[i * 4 + j];
    }
    this.fresh = false; this.moving = moving || waiting; this.settled = !waiting && !moving; return count;
  }
}

Object.assign(window.Wall, { Anchor, Form, Pool });
})();
