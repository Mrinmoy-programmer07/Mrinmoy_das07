/* main.js puts everything in its place and moves it along while the visitor scrolls.
   First part: menu and contact form, they also work without 3D. Second part: the wall. */
(() => {
"use strict";
const root = document.documentElement, $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k, smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- menu ---------- */
const menu = $(".menu"), links = $$(".top nav a"), sections = links.map(a => $(a.hash));
const openMenu = on => menu.setAttribute("aria-expanded", on);
menu.addEventListener("click", () => openMenu(menu.getAttribute("aria-expanded") !== "true"));
addEventListener("keydown", e => { if (e.key === "Escape" && menu.getAttribute("aria-expanded") === "true") { openMenu(false); menu.focus(); } });
addEventListener("click", e => { if (!e.target.closest(".menu")) openMenu(false); });
function whereAmI() {
  root.classList.toggle("at-top", scrollY < innerHeight * .55); let here = -1; sections.forEach((s, i) => { if (s.getBoundingClientRect().top < innerHeight * .5) here = i; });
  links.forEach((a, i) => i === here ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"));
}
addEventListener("scroll", whereAmI, { passive: true }); whereAmI();
document.body.addEventListener("touchstart", () => {}, { passive: true });          // iPhones only show the answer to a touch (:active) when somebody listens

/* ---------- the real days of my GitHub ---------- */
let onDays = () => {};
// every year gets its number of contributions, and a new year gets its place as soon as it has its first one
function tellYears() {
  const sums = {}; for (const [date, [, count]] of Object.entries(window.DAYS || {})) sums[date.slice(0, 4)] = (sums[date.slice(0, 4)] || 0) + count;
  for (const y of Object.keys(sums)) { const last = $$(".year").pop(); if (y > last.dataset.year) { const article = document.createElement("article"); article.className = "year"; article.dataset.year = y; article.innerHTML = `<h3>${+y}</h3><div class="graph"></div><div class="days"></div>`; last.after(article); } }
  for (const article of $$(".year")) { const h = $("h3", article), n = sums[article.dataset.year] || 0, small = $("small", h) || document.createElement("small"); small.textContent = `${n.toLocaleString("en")} contribution${n === 1 ? "" : "s"}`; h.append(" ", small); }
}
tellYears();
// the saved days in data/days.js are there at once. The live site asks GitHub (api/days.mjs), now, every five minutes, and when somebody comes back to the page
let askedAt = 0;
async function askDays() {
  if (document.hidden || Date.now() - askedAt < 6e4) return; askedAt = Date.now();
  try { const { days } = await (await fetch(new URL("api/days", $("link[rel=canonical]").href))).json(); if (!days || JSON.stringify(days) === JSON.stringify(window.DAYS)) return;
    const here = $$("section").filter(s => s.getBoundingClientRect().top < innerHeight / 2).pop(), top = here.getBoundingClientRect().top; window.DAYS = days; tellYears(); onDays(); const by = here.getBoundingClientRect().top - top; if (Math.abs(by) > .5) scrollBy({ top: by, behavior: "instant" });          // a new year makes the page longer, but what somebody reads stays where it is
  } catch {}          // no answer: the days from before stay
}
askDays(); setInterval(askDays, 3e5); document.addEventListener("visibilitychange", askDays);

/* ---------- contact form ---------- */
const form = $(".write"), answer = $(".answer"); let onSent = () => {}; form.noValidate = true;          // without scripts the browser checks the fields itself
form.addEventListener("submit", async e => {
  e.preventDefault(); const fields = $$("input, textarea", form), wrong = fields.filter(f => !f.checkValidity()); fields.forEach(f => f.setAttribute("aria-invalid", wrong.includes(f)));
  if (wrong.length) { answer.textContent = wrong[0].type === "email" && wrong[0].value ? "Please check your email address." : "Please fill in the fields with a red border."; wrong[0].focus(); return; }
  const button = $("button", form), to = button.getAttribute("formaction"), { name, email, message } = Object.fromEntries(new FormData(form));
  if (to.startsWith("mailto:")) {
    const mail = document.createElement("a"), text = `${message}\n\n${name}\n${email}`.replace(/\r?\n/g, "\r\n"); mail.textContent = to.slice(7); mail.href = `${to}?subject=${encodeURIComponent("A project for you, from " + name)}&body=${encodeURIComponent(text)}`;
    answer.replaceChildren("Now press send in your mail program. Nothing opened? Write to ", mail, "."); mail.click(); onSent();
  } else {
    button.disabled = true; answer.textContent = "Sending your message.";
    try { const r = await fetch(to, { method: "POST", headers: { Accept: "application/json" }, body: new FormData(form) }); if (!r.ok) throw r; form.reset(); answer.textContent = "Thank you, your message has arrived."; onSent(); }
    catch { answer.textContent = "That did not work. Please try again in a moment."; }
    button.disabled = false;
  }
});
form.addEventListener("input", e => e.target.removeAttribute("aria-invalid"));

/* ---------- a photo comes forward, large ---------- */
const large = $(".large"), photos = $$(".photo"), front = document.createElement("img"), GLIDE = "cubic-bezier(.23, 1, .32, 1)"; let place = 0, onLarge = () => {}; large.prepend(front);
function bring(i, side = 0) {
  place = (i + photos.length) % photos.length; const small = $("img", photos[place]), big = new Image(), mine = place; front.src = small.src; front.alt = small.alt; big.src = photos[place].href; big.decode().then(() => { if (place === mine) front.src = big.src; }).catch(() => {});          // the small one is there at once, the large one takes its place as soon as it has arrived
  if (side && !calm) front.animate([{ opacity: 0, transform: `translateX(${side * 44}px)` }, { opacity: 1, transform: "none" }], { duration: 260, easing: GLIDE });
}
// from its place in the wall to the front, and back
const inWall = () => { const a = photos[place].getBoundingClientRect(), b = front.getBoundingClientRect(); return { transform: `translate(${a.left + a.width / 2 - b.left - b.width / 2}px, ${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${a.width / b.width}, ${a.height / b.height})` }; };
photos.forEach((a, i) => a.addEventListener("click", e => { if (e.ctrlKey || e.metaKey || e.shiftKey || !large.showModal) return; e.preventDefault(); bring(i); large.showModal(); onLarge(); if (!calm) front.animate([inWall(), { transform: "none" }], { duration: 460, easing: GLIDE }); }));
async function putBack() { if (!large.open || large.matches(".leaves")) return; if (!calm) { large.classList.add("leaves"); await front.animate([{ transform: "none" }, inWall()], { duration: 260, easing: "cubic-bezier(.4, 0, .2, 1)", fill: "forwards" }).finished.catch(() => {}); } large.close(); }
large.addEventListener("close", () => { large.classList.remove("leaves"); front.getAnimations().forEach(a => a.cancel()); photos[place].focus({ preventScroll: true }); });
large.addEventListener("cancel", e => { e.preventDefault(); putBack(); }); large.addEventListener("wheel", e => { if (!e.ctrlKey) e.preventDefault(); }, { passive: false });
large.addEventListener("keydown", e => { const side = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (side) { e.preventDefault(); bring(place + side, side); } });
$$("button", large).forEach((b, i) => b.addEventListener("click", () => i === 1 ? putBack() : bring(place + i - 1, i - 1)));
{ let from = null; large.addEventListener("pointerdown", e => { from = e.isPrimary && !e.target.closest("button") ? e : null; }); large.addEventListener("pointercancel", () => { from = null; });
  large.addEventListener("pointerup", e => { if (!from || !e.isPrimary) return; const by = e.clientX - from.clientX, up = e.clientY - from.clientY; from = null; if (Math.abs(by) > 45 && Math.abs(by) > Math.abs(up)) bring(place - Math.sign(by), -Math.sign(by)); else if (Math.hypot(by, up) < 12) putBack(); }); }          // a finger that slides to the side brings the next photo, a tap closes

if (!window.Wall.gl) return;

/* ====================================================================================================================
   The wall
   ==================================================================================================================== */
const { gl, canvas, view, texture, Anchor, Form, Pool, Portrait, Opening, DAYS_COLOR, REAL_COLOR, random } = window.Wall, N = window.NAME; if (!Opening) root.classList.remove("speaks");
const SPLIT = .668, SHAPE = N.h / N.w, PATH = N.path.flat(), WRITTEN = N.end, LIFT = [2, 5, 8, 12, 18];          // SPLIT: where the first word ends. LIFT: how far a day stands out
let W = 1, H = 1, M = 0, S = 1, P = 36, narrow = false, quality = 1, sticky = [], held = false, hero, last, pools = {}, lamps = [], tilting = [], what = [], shots = [], years = [], marks = [], parts = [];
let fine = 0, now = 0, scroll = 0, clock = -.35, hurry = 1, shown = 0, key = calm ? 1 : .75, wake = 0, want = 1, edge, flow, mouse = null, lean = [0, 0], leanTo = [0, 0], waves = [], sent = 0;
const wideRows = () => W / hero.h >= .95;

/* ---------- walls made of days ---------- */
const flat = () => ({ z: LIFT[0] * S - 15 * S, c: DAYS_COLOR[0] });
const dayCell = (x, y, level, size, more = {}) => { const s = size / 36, top = LIFT[level] * s, d = 30 * s; return { x, y, z: top - d / 2, w: size * .845, h: size * .845, d, c: DAYS_COLOR[level], round: size * .095, seat: 1, level, ...more }; };

// the wall of the opening. It is a free pattern and never uses the GitHub days, those are only in the journey
function bigWall({ left, top, bottom, cols, holes, fade, under, when }) {
  const all = [], rnd = random(11), rows = Math.ceil((bottom - top) / P) + 9;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = left + (c + .5) * P, y = top + (r + .5) * P, b = Math.floor(r / 8), q = r % 8, busy = .5 + .5 * Math.sin(c * .42 + b * 2.1) * Math.sin(c * .17 + b * 1.3 + 1), a = busy * .85 + .45 * rnd() - (q === 0 || q === 6 ? .42 : .02), late = rnd(), covered = under.some(([u, v]) => Math.abs(u - x) < P * .95 && Math.abs(v - y) < P * .95);
    let level = a < .30 ? 0 : a < .55 ? 1 : a < .78 ? 2 : a < .98 ? 3 : 4; if (covered) level = Math.min(level, 1);
    if (y > bottom - P * .4 && late < (y - bottom + P * .4) / (fade * P)) continue; if (y > bottom + P * .6) level = Math.min(level, late < .5 ? 0 : 1);
    if (holes.some(h => x > h[0] && x < h[2] && y > h[1] && y < h[3])) continue; all.push({ x, y, level, covered, at: when(x, y) + rnd() * .45, o: clamp(x / W) });
  }
  return all;
}

/* ---------- everything gets its place. Runs again when the window changes ---------- */
function layout() {
  narrow = getComputedStyle($(".screen")).display === "none"; M = parseFloat(getComputedStyle(root).getPropertyValue("--more")); W = canvas.clientWidth; H = canvas.clientHeight - M; window.Wall.resize(W, H + M, sharp());          // M: how much the wall goes on below the window
  const bar = 64, open = $(".open"), margin = parseFloat(getComputedStyle(open).paddingLeft); hero = { h: open.offsetHeight }; const h = hero.h;

  // the opening: the name like the title of a magazine, the head a little in front of it
  let w, top, k; const tall = !wideRows();
  if (tall) { w = Math.min(W * .95, h * .56) / (SPLIT - .008); const y = bar + h * .018, x = Math.max(W * .025, (W - w * SPLIT) / 2); hero.rects = [[x, y, w * SPLIT, w * SHAPE], [W - x - w * (1 - SPLIT), y + w * SHAPE * .70, w * (1 - SPLIT), w * SHAPE]]; top = y + w * SHAPE * 1.24; k = Math.min(h * .00082, W * .0021); }
  else { w = Math.min(W * .885, h * 1.62, 2300); const y = Math.max(h * .082, bar * .85), x = (W - w) / 2; hero.rects = [[x, y, w * SPLIT, w * SHAPE], [x + w * SPLIT, y, w * (1 - SPLIT), w * SHAPE]]; top = y + w * SHAPE * .60; k = h * .00082; }
  const hello = $(".hello"), holes = []; hello.style.cssText = ""; k = Math.max(k, (h - top) / 1018); if (tall) k = Math.min(k, Math.max(k * .7, (hello.getBoundingClientRect().top + scrollY - 12 - top) / 505));          // on a small phone the portrait is a little smaller, so the text begins below the chin
  S = k / .768; hero.px = w / N.w; hero.man = [W / 2 - 585 * k, top - 50 * k, Portrait.w * k, Portrait.h * k]; view.eye = [W / 2, H * .42]; view.depth = 1500 * S;

  // the bricks of the opening. Bricks under the name stay low, so the paint has something flat to sit on
  P = Math.min(h / 22.6, W / 15.5); const cols = Math.ceil(W / P) + 2, left = (W - cols * P) / 2, first = bar - P * .3; hero.grid = [left, first, P, 0];
  const spots = PATH.filter((_, i) => i % 2 === 0).map(([u, v]) => { const r = hero.rects[u < SPLIT ? 0 : 1], a = u < SPLIT ? u / SPLIT : (u - SPLIT) / (1 - SPLIT); return [r[0] + a * r[2], r[1] + v * r[3]]; });          // where the brush goes
  if (!tall) { const c0 = Math.floor((margin - left) / P - .55), wide = Math.max(9, Math.ceil(300 / P)), row = Math.floor((h - 222 - first) / P), x0 = left + c0 * P, y0 = first + row * P, y = Math.max(y0 + P * .35, ...spots.filter(s => s[0] < x0 + wide * P).map(s => s[1] + P * .5)); holes.push([x0, y0, x0 + wide * P, h + P * 1.5]); Object.assign(hello.style, { left: margin + "px", top: y + "px", width: x0 + (wide - .4) * P - margin + "px", height: h - y - P * .65 + "px" }); }          // the text begins below the name
  const reach = []; let far = 0; for (const [u, , t] of PATH) if (u > far + .01) { far = u; reach.push([u, t]); }
  const wall = { left, top: first, bottom: tall ? hello.getBoundingClientRect().top + scrollY - P * 1.1 - 4 : h, fade: tall ? 3 : 5, cols, holes }, days = bigWall({ ...wall, under: spots, when: (x, y) => { const u = clamp((x - hero.rects[0][0]) / (hero.rects[0][2] / SPLIT)), r = reach.find(k => k[0] >= u); return (r ? r[1] : WRITTEN + .1) + Math.abs(y - h * .2) / h * .35; } });
  const origin = () => new Anchor(open, { x: 0, y: 0 }), asCell = d => dayCell(d.x, d.y, d.level, P, { at: d.at, o: d.o });
  pools = {}; const ground = new Pool([new Form({ anchors: [origin()], cells: days.map(d => ({ ...dayCell(d.x, d.y, 0, P), w: P * .83, h: P * .83 })), bounce: true, bump: 9 * S, reach: P * 1.8 })]);
  const calendar = new Form({ anchors: [origin()], cells: days.filter(d => d.level).sort((a, b) => a.x - b.x || a.y - b.y).map(asCell), asleep: cell => ({ z: LIFT[0] * S - 14.5 * S, c: rgbMix(DAYS_COLOR[0], cell.c, .35) }), awake: cell => calm || clock > cell.at, bounce: true, bump: 15 * S, reach: P * 1.8, spread: .45 });

  // a dark brick needs no drawing while a coloured one sits on it
  const over = new Int32Array(days.length).fill(-1); { const at = new Map(days.map((d, i) => [d.x + " " + d.y, i])); calendar.cells.forEach((k, j) => { over[at.get(k.x + " " + k.y)] = j; }); }

  // what I do: the same bricks build a website, an app and a shop
  const works = $$(".what article"), shared = $(".stage.shared"), stages = works.map(a => narrow ? $(".stage", a) : shared), build = [["website", 26, 17, -.30, -.10, 3], ["app", 23, 23.5, .30, -.08, 6], ["shop", 23.5, 18, .50, -.20, 9]].map(([name, cw, ch, yaw, pitch, cd], i) => {
    const r = stages[i].getBoundingClientRect(), flatP = Math.min(r.width * (narrow ? .88 : .86) / cw, r.height * (narrow ? .84 : .68) / ch, 34), out = cw * .5 * Math.sin(Math.abs(yaw)) + ch * .5 * Math.sin(Math.abs(pitch)) + cd * .5 + 1.5, p = flatP / (1 + flatP * out / view.depth), z = p * out, cells = window.Wall[name](p).sort((a, b) => a.x - b.x || a.y - b.y); return new Form({ anchors: [new Anchor(stages[i], { sticky: !narrow, dy: narrow ? 0 : H * .03, z })], cells, yaw, pitch, spread: .42, bump: p * .9, reach: p * 1.9 });
  });
  pools.work = new Pool(Opening ? [calendar, ...build, Opening.place(open, { W, H, P, left, first, text: holes[0] })] : [calendar, ...build], Opening?.speaking ? 4 : 0);
  const brickOf = new Int32Array(calendar.cells.length); calendar.whose.forEach((c, i) => { if (c >= 0) brickOf[c] = i; });
  ground.covered = own => { const j = over[own]; if (j < 0) return false; const w = pools.work, i = brickOf[j]; return w.at[i] === 0 && Math.abs(w.vx[i]) + Math.abs(w.vy[i]) < 1 && w.z[i] > ground.z[own] + 1; }; tilting = build.map((f, i) => ({ form: f, yaw: f.yaw, pitch: f.pitch, seen: () => what[i] - (narrow ? H * .5 : H * .30) })); what = works.map((a, i) => { const r = (narrow ? stages[i] : $("h3", a)).getBoundingClientRect(); return r.top + scrollY + (narrow ? r.height * .5 : 0); });

  pools.ground = ground;

  // my journey: every year is a wall of its own
  years = $$(".year").map(article => {
    const box = $(".graph", article), y = +article.dataset.year, r = box.getBoundingClientRect(), across = parseFloat(getComputedStyle(box).aspectRatio), half = across < 30, p = r.width / across, head = p * 1.15 < 20 ? 22 : p * 1.15, list = window.Wall.year(y, Date.now()), stories = $$("details", article);
    const put = d => { const low = half && d.week >= 27; return [(d.week - (low ? 27 : 0) + .5) * p, head + (d.day + .5 + (low ? 7 : 0)) * p + (low ? 24 : 0)]; };
    box.style.height = half ? head + (list.at(-1).week < 27 ? 7 * p : 14 * p + 24) + "px" : ""; $$("span", box).forEach(s => s.remove()); let month = -1;
    for (const d of list) { const m = +d.date.slice(5, 7) - 1; if (m !== month && (d.day === 0 || month < 0)) { month = m; const s = document.createElement("span"), [x, yy] = put({ ...d, day: 0 }); s.textContent = new Date(d.date).toLocaleDateString("en", { month: "short", timeZone: "UTC" }); s.ariaHidden = "true"; s.style.left = x - p * .42 + "px"; s.style.top = yy - p * .5 - 20 + "px"; if (d.week < 52) box.append(s); } }
    const brick = d => { const [x, yy] = put(d), story = stories.findIndex(s => s.dataset.day === d.date), k = dayCell(x, yy, story < 0 ? d.level : 4, p, { o: (d.week % (half ? 27 : 99)) / (half ? 27 : 53), story, date: d.date, count: d.count }); if (story >= 0) { k.d = p * 1.4; k.z = p * .2; k.w = k.h = p * .96; k.seat = .3; } else k.c = REAL_COLOR[d.level]; return k; }, cells = list.map(brick);
    const f = new Form({ anchors: [new Anchor(box, { x: 0, y: 0 })], cells, asleep: () => ({ z: 1.5 - p * .42, d: p * .84, c: REAL_COLOR[0], w: p * .845, h: p * .845 }), awake: (cell, t) => calm || t > one.since + cell.o * .85, bounce: true, bump: p * .5, reach: p * 1.7 });
    const one = { box, form: f, pool: new Pool([f]), since: Infinity, stories, p, cells,
      // other numbers for the same days: only the bricks that are different move. false: there is a day more now
      renew() { const now = window.Wall.year(y, Date.now()); if (now.length !== cells.length) return false; now.forEach((d, i) => { cells[i] = brick(d); }); f.seat(one.pool.n); return true; } }; pools["year" + y] = one.pool; raise(one); return one;
  });

  // my projects: the bricks turn around and show the next picture
  const jobs = $$(".projects article"), screen = $(".screen"); sticky = narrow ? [] : [shared, screen]; shots = jobs.map((a, i) => {
    const el = narrow ? $(".shot", a) : screen, r = el.getBoundingClientRect(), wide = narrow ? r.width : Math.min(r.width, r.height * .80 * 16 / 9), cells = window.Wall.picture(32, 18, wide, wide * 9 / 16, i), t = (narrow ? $(".shot", a) : $("h3", a)).getBoundingClientRect();
    const f = new Form({ anchors: [new Anchor(el, { sticky: !narrow, dy: narrow ? 0 : H * .02 })], cells, spread: .62, bump: 7, reach: 52, asleep: i && !narrow ? null : cell => ({ pic: -1, c: DAYS_COLOR[(cell.i * 7 + cell.j * 13) % 11 < 8 ? 0 : 1], w: cell.w * .85, h: cell.h * .85, round: 3, z: 2 - cell.d / 2, seat: 1 }), awake: (cell, t) => calm || t > f.since + cell.o * .75 }); f.since = Infinity; f.trigger = t.top + scrollY + (narrow ? t.height * .5 : 0); return f;
  });
  if (narrow) shots.forEach((f, i) => { pools["shot" + i] = new Pool([f]); }); else { pools.shots = new Pool(shots); const wide = Math.min(screen.clientWidth, screen.clientHeight * .80 * 16 / 9); $(".frame").style.cssText = `width: ${wide}px; height: ${wide * 9 / 16}px; margin-top: ${H * .02}px`; }

  // my skills: one tower for each, with its logo on top
  const face = f => { for (const a of f.anchors) a.yaw = Math.atan2(W / 2 - a.x, view.depth); }, sign = i => { const k = logoAt(i); k.pic += FIRST_LOGO; return k; };          // face: every logo looks at the visitor
  const list = $$(".towers li"), tower = list[0].getBoundingClientRect(), high = Math.max(...list.map(l => +l.dataset.level)), { layer, logo } = window.Wall.TOWER, tp = Math.min(tower.width / (narrow ? 4.7 : 5.4), (tower.height - 96) / (high * layer + logo + 1.1)), skills = new Form({
    anchors: list.map(l => new Anchor(l, { x: .5, y: 1, dy: -76, z: tp * 3.2 })), cells: list.flatMap((l, i) => window.Wall.tower(+l.dataset.level, tp, i, sign(i))), yaw: -.44, pitch: -.17, bump: tp * .5, reach: tp * 1.3,
    asleep: () => ({ y: -tp * .5, w: 1, h: 1, d: 1 }), awake: (cell, t) => calm || t > skills.since + cell.o * 1.0 + cell.a * .05 }); skills.since = Infinity; face(skills); pools.skills = new Pool([skills]); tilting.push({ form: skills, yaw: skills.yaw, pitch: skills.pitch, more: 1.6, seen: () => skills.anchors[0].y - H * .75 });

  // my days off: dark bricks. Every hobby is a shape for the same bricks, a brick keeps its place in all of them and only turns around
  const room = show.getBoundingClientRect(), boxes = photos.map(p => p.getBoundingClientRect()), row = boxes.filter(q => Math.abs(q.top - boxes[0].top) < 2).length, lines = Math.ceil(boxes.length / row), bw = boxes[0].width < 150 ? 8 : 12, bh = Math.round(bw * 4 / 3), wave = x => (x / room.width + .5) * .92;
  const deep = boxes[0].width / bw * .45, less = 1 - deep / view.depth, hold = () => [new Anchor(show, { z: deep })], settle = k => ({ ...k, x: k.x * less, y: k.y * less, z: k.z - deep, w: k.w * less, h: k.h * less });          // the front of a brick is a little closer to the visitor and so looks bigger. This keeps the wall exactly as wide as the text above it
  const six = boxes.flatMap((q, n) => { const img = $("img", photos[n]), keep = Math.min(1, q.width / q.height / (img.width ? img.getAttribute("width") / img.getAttribute("height") : .75)); return window.Wall.picture(bw, bh, q.width, q.height, PROJECTS + (n >> 1)).map(k => ({ ...k, x: k.x + q.left + q.width / 2 - room.left - room.width / 2, y: k.y + q.top + q.height / 2 - room.top - room.height / 2, cut: [(n % 2 + (1 - keep) / 2 + k.cut[0] * keep) / 2, k.cut[1], k.cut[2] * keep / 2, k.cut[3]], photo: n })).map(k => ({ ...k, o: wave(k.x) + k.j / bh * .08 })); });
  const long = LONG.map((img, n) => { const all = row * bw, high = lines * bh, w = room.width / all, h = room.height / high, part = Math.min(1, room.width / room.height / (img.getAttribute("width") / img.getAttribute("height"))), from = parseFloat(getComputedStyle(img).objectPosition) / 100 * (1 - part);
    return six.map(k => { const i = k.photo % row * bw + k.i, j = Math.floor(k.photo / row) * bh + k.j, u = from + i / all * part, half = u + part / all / 2 < .5 ? 0 : 1; return { ...k, x: (i + .5) * w - room.width / 2, y: (j + .5) * h - room.height / 2, w: w + .3, h: h + .3, pic: FIRST_LONG + n * 2 + half, cut: [u * 2 - half, j / high, part / all * 2, 1 / high], photo: -1 }; }); });
  const off = new Form({ anchors: hold(), cells: six.map(settle), bump: 7, reach: 46, spread: 1.05, asleep: cell => ({ pic: -1, c: (cell.i * 5 + cell.j * 11 + cell.photo) % 13 < 11 ? DAYS_COLOR[0] : rgbMix(DAYS_COLOR[0], DAYS_COLOR[1], .5), w: cell.w * .86, h: cell.h * .86, round: 2.6, z: 3 - cell.d / 2 - deep, seat: 1 }), awake: (cell, t) => calm && packed || t > off.since + cell.o * 1.25 }); off.since = Infinity;
  pools.hobbies = new Pool([off, ...long.map(cells => new Form({ anchors: hold(), cells: cells.map(settle), bump: 7, reach: 46, spread: 1.05 }))], hobby);

  // connect: one single brick for every profile, it falls into its place
  const doors = $$(".social a"), door = doors[0].getBoundingClientRect(), dp = Math.min(door.width / (narrow ? 1.5 : 1.75), (door.height - 74) / 1.5), social = new Form({
    anchors: doors.map(a => new Anchor(a, { x: .5, y: 1, dy: -74 - dp * .62, z: dp * .9 })), cells: doors.map((_, a) => ({ x: 0, y: 0, z: 0, w: dp, h: dp, d: dp, c: window.Wall.rgb(window.Wall.TOWER.tile), round: dp * .1, ...sign(list.length + a), a, o: a * .2, fine: true })), yaw: -.44, pitch: -.17, bump: dp * .12, reach: dp,
    asleep: () => ({ y: -H * .4, w: 1, h: 1, d: 1, pic: -1 }), awake: (cell, t) => calm || t > social.since + cell.o }); social.since = Infinity; face(social); pools.social = new Pool([social]); tilting.push({ form: social, yaw: social.yaw, pitch: social.pitch, more: 1.6, seen: () => social.anchors[0].y - H * .55 });

  // the end: the wall again, and the next brick is still free
  const end = $(".contact"), box = end.getBoundingClientRect(), endTop = box.top + scrollY, write = $(".write"), me = $(".me").getBoundingClientRect(), endHoles = []; write.style.cssText = ""; last = { top: endTop, h: box.height, end };
  const rows = Math.ceil(box.height / P); if (!narrow) { const c0 = Math.floor((margin - left) / P - .55), wide = Math.min(Math.round(W * .36 / P), Math.round(560 / P)), x1 = (c0 + wide - .55) * P + left - margin; write.style.width = x1 + "px"; const need = Math.ceil((write.offsetHeight + 24) / P + .7), r0 = Math.max(Math.ceil(bar / P), Math.round((rows - need) / 2)); endHoles.push([left + c0 * P, r0 * P, left + (c0 + wide) * P, (r0 + need) * P]); Object.assign(write.style, { left: margin + "px", top: r0 * P + "px", height: need * P + "px" }); last.slot = [left + (c0 + wide + 1.5) * P, (r0 + Math.round(need * .28) + .5) * P]; }
  else { const m = me.top + scrollY - endTop; endHoles.push([-P, m + me.height - P * 6, W + P, box.height + P * 4]); last.slot = [W - margin - P * 1.3, m + me.height * .36]; }
  const lastWall = []; { const rnd = random(5); for (let r = narrow ? 1 : 0; r < rows + 1; r++) for (let q = 0; q < cols; q++) {
    const x = left + (q + .5) * P, y = (r + .5) * P, busy = .5 + .5 * Math.sin(q * .42 + r * .5) * Math.sin(q * .17 + r * .23 + 1), a = busy * .85 + .45 * rnd() - .16, f = rnd(); if (endHoles.some(h => x > h[0] && x < h[2] && y > h[1] && y < h[3])) continue; if (y < P * 5 && f > y / (P * 5)) continue; if (Math.abs(x - last.slot[0]) < P * .6 && Math.abs(y - last.slot[1]) < P * .6) { last.slot = [x, y]; continue; }
    lastWall.push({ x, y, level: a < .30 ? 0 : a < .55 ? 1 : a < .80 ? 2 : 3, o: clamp(x / W) * .8 + rnd() * .2 }); } }
  const endForm = new Form({ anchors: [new Anchor(end, { x: 0, y: 0 })], cells: lastWall.map(asCell), asleep: flat, awake: (cell, t) => calm || t > endForm.since + cell.o * 1.0, bounce: true, bump: 15 * S, reach: P * 1.8 }); endForm.since = Infinity; pools.end = new Pool([endForm]); last.form = endForm;
  const free = dayCell(last.slot[0], last.slot[1], 4, P, {}); pools.next = new Pool([new Form({ anchors: [new Anchor(end, { x: 0, y: 0 })], cells: [{ ...free, x: free.x + P * (narrow ? -.1 : .25), y: free.y - P * 1.5, z: 96 * S, d: P * 1.1, w: P * 1.15, h: P * 1.15, seat: 0 }], yaw: 0, bump: 10, reach: P * 3 }), new Form({ anchors: [new Anchor(end, { x: 0, y: 0 })], cells: [free], bounce: true })], sent ? 1 : 0);
  const mk = me.height / 1000; last.man = [me.left + me.width / 2 - 585 * mk, me.bottom + scrollY - Portrait.h * mk * .955, Portrait.w * mk, Portrait.h * mk]; last.scale = mk / .768; last.foot = narrow ? me.bottom + scrollY + 30 : last.top + last.h + 260;

  // the lamps: every part of the wall that should be seen has one
  marks = years.map(o => new Anchor(o.box)).concat(new Anchor($(".towers"), { y: .55 }), new Anchor(show), new Anchor($(".social"), { y: .4 }));
  const at = (a, kx = .7, ky = .62) => () => [a.x, a.y, Math.max(a.w * kx, 240), Math.max(Math.min(a.h, H) * ky, 220)];
  lamps = [() => [hero.man[0] + hero.man[2] * .5 - 60 * S, hero.man[1] + hero.man[3] * .22, 600 * S, 430 * S], ...(narrow ? build.map(f => at(f.anchors[0], .9, .8)) : [at(build[0].anchors[0], .55, .52)]), ...years.map((_, i) => at(marks[i], .62, 1.5)), ...(narrow ? shots.map(f => at(f.anchors[0], .9, 1.1)) : [at(shots[0].anchors[0], .62, .5)]), at(marks[years.length], .62, .7), at(marks[years.length + 1], .78, lines > 1 ? .8 : 1.5), at(marks[years.length + 2], .75, 1.1), () => [last.man[0] + last.man[2] * .45, last.man[1] + last.man[3] * .24, narrow ? W : 720 * S, 520 * S]]; measure(); quiet = 0;
}
function measure() { parts = $$("section, article").map(e => { const r = e.getBoundingClientRect(); return { e, top: r.top + scrollY, h: r.height }; }); }          // where every part of the page is, to find the place again after the phone was turned
// an open story pushes everything below it down. The bricks go along in the same moment
function moveAlong(by) {
  for (const p of Object.values(pools)) for (const f of p.forms) for (const a of f.anchors) a.measure(); for (const a of marks) a.measure();
  for (const f of shots) f.trigger += by; last.top += by; last.foot += by; last.man[1] += by; measure(); quiet = 0;
}
// the logos share pictures, six in each. This is the number of the picture and the place of a logo in it.
// Every logo fills its own square with the colour of its brand, and its brick gets that colour on all sides
const LOGOS = ".towers img, .social img", logoAt = i => ({ pic: Math.floor(i / 6), cut: [i % 3 * .28125, i % 6 < 3 ? 0 : .5, .28125, .5] });
const rgbMix = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
// the pictures of the bricks: one for every project, then two photos in each, then two halves for every long picture, then the logos
const PROJECTS = $$(".projects article").length, LONG = $$(".show figure > img"), FIRST_LONG = PROJECTS + Math.ceil(photos.length / 2), FIRST_LOGO = FIRST_LONG + LONG.length * 2;
/* My days off. All hobbies share one wall, so each of them gets the same room. The wall goes on to the next one by itself, until somebody chooses. A mouse or an open photo holds it */
const show = $(".show"), figures = $$("figure", show), picks = $$(".picks button"), STAY = 6.5; let hobby = 0, chosen = calm, over = false, nextAt = Infinity, packed = false;
function turnTo(i) { hobby = i; nextAt = now + STAY; quiet = 0; figures.forEach((f, k) => f.classList.toggle("on", k === i)); picks.forEach((b, k) => b.setAttribute("aria-pressed", k === i)); pools.hobbies.go(i, now); }
function daysOff() {
  const wall = pools.hobbies.forms[0], a = wall.anchors[0]; if (wall.since === Infinity) { if (packed && a.y < scroll + H * .92) { wall.since = now; nextAt = now + STAY + 1; } return; }
  if (chosen) return; if (over || large.open || a.y < scroll || a.y > scroll + H) nextAt = Math.max(nextAt, now + 2.5); else if (now > nextAt) turnTo((hobby + 1) % figures.length);
}
// a photo under the mouse comes out of the wall
function lift(i, on) { const f = pools.hobbies?.forms[0]; if (!f) return; f.cells.forEach((k, j) => { if (k.photo === i) f.more[j] = on ? 13 : 0; }); quiet = 0; }
// a day with an open story comes out of its wall
function raise(one) { one.cells.forEach((k, i) => { one.form.more[i] = k.story >= 0 && one.stories[k.story].open ? one.p * 1.5 : 0; }); }

/* ---------- what happens at this place of the page ---------- */
function follow() {
  const reach = f => scroll + H * f; let goal = Opening?.speaking ? 4 : 0; if (scroll > hero.h * .40) { goal = 1; what.forEach((y, i) => { if (y < reach(narrow ? .74 : .66)) goal = i + 1; }); } pools.work.go(goal, now, pools.work.goal === 4 && !goal && Opening.at);
  for (const y of years) if (y.since === Infinity && y.form.anchors[0].top + y.form.anchors[0].h * .5 < reach(.92)) y.since = now;
  for (const f of narrow ? shots : shots.slice(0, 1)) { const a = f.anchors[0]; if (f.since === Infinity && a.y - a.h * (narrow ? .1 : .28) < reach(.92)) f.since = now; }
  if (!narrow) { let shot = 0; shots.forEach((f, i) => { if (f.trigger < reach(.66)) shot = i; }); if (shots[0].since < now - .2 || shot) { shots[0].since = Math.min(shots[0].since, now); pools.shots.go(shot, now); } }
  const t = pools.skills.forms[0], b = t.anchors[0]; if (t.since === Infinity && b.y - b.h * .35 < reach(.96)) t.since = now;
  const s = pools.social.forms[0]; if (s.since === Infinity && s.anchors[0].y < reach(.88)) s.since = now;
  daysOff();
  if (last.form.since === Infinity && last.top < reach(.7)) last.form.since = now;
}

/* ---------- one moment ---------- */
const brush = t => { let i = PATH.findIndex(p => p[2] > t); return i < 0 ? 1 : i ? mix(PATH[i - 1][0], PATH[i][0], (t - PATH[i - 1][2]) / Math.max(1e-6, PATH[i][2] - PATH[i - 1][2])) : PATH[0][0]; };   // how far to the right the brush is
let loading = false, openNow = null, loaded = false, alone = 0, quiet = 0, rest = 0, drawn = -1, drawnAt = 0;          // quiet: nothing moves at all. rest: only the breath is left
function step(dt) {
  now += dt; const before = scroll; scroll = scrollY; const by = last.end.getBoundingClientRect().top + scroll - last.top; if (Math.abs(by) > 1) moveAlong(by);
  const ease = k => 1 - Math.exp(-k * dt), top = scroll < hero.h + 200, bottom = scroll + H > last.top - 100;
  if (!loading && (Portrait.ready || scroll > 40 || alone > 5)) { loading = true; loadPictures(new Promise(r => { openNow = r; })); }          // the portrait comes first, the pictures of the projects are needed later. They are opened when the turn is over
  if (openNow && (Portrait.ready && !Portrait.turning || scroll > 40 || alone > 9)) { openNow(); openNow = null; } if (loaded && Portrait.ready && !Portrait.turning) { loaded = false; Portrait.done(); }
  Portrait.receive(calm); alone += dt; if (Opening?.step(dt, Portrait.ready, scroll)) { clock = -.62; waves.push({ ...Opening.at, t: now, power: 460 * S }); }          // the red brick has hit the wall
  if (!Opening?.speaking && (Portrait.ready || alone > 1.6)) { if (Portrait.ready && clock > -.5) shown = calm ? 1 : Math.min(1, shown + dt * 2.2); if (shown > .5 || alone > 1.6 || clock < -.5) clock += dt * hurry; } wake = Math.min(1, wake + dt * (calm ? 99 : 2.6));
  if (clock > 0) want = clock > WRITTEN * .8 ? 0 : Math.min(want, clamp((.50 - brush(clock)) / .43)); if (top || bottom || Portrait.turning) Portrait.step(dt, want);
  key += ((calm ? 1 : .75 + .25 * smooth(.1, .9, clock / WRITTEN)) - key) * ease(6); lean = lean.map((l, i) => l + (leanTo[i] - l) * ease(5)); view.eye = [W / 2 + lean[0] * 300 * S, H * .42 + lean[1] * 300 * S];
  // the objects turn a little with the mouse, and with the page while it scrolls
  for (const t of tilting) { const m = t.more || 1; t.form.yaw = t.yaw + lean[0] * .16 * m + (calm ? 0 : clamp((scroll - t.seen()) / H, -1, 1) * .24); t.form.pitch = t.pitch - lean[1] * .10; }
  if (!sent && !calm) { const f = pools.next.forms[0]; f.more[0] = 12 * Math.sin(now * 1.7); }
  follow(); waves = waves.filter(w => now - w.t < 2.2); let count = 0, moving = false; const m = hero.man, eye = { fine: 0, scroll, H: H + M, mouse, waves, calm, x: W / 2, y: H * .42, ex: view.eye[0], ey: view.eye[1], depth: view.depth, face: scroll < hero.h ? [m[0] + m[2] * .20 - 190, -900, m[0] + m[2] * .80 + 70, m[1] + m[3] * .68, 20 * S] : null };
  for (const p of Object.values(pools)) if (p.near(scroll - 320, scroll + H + 320) || p === pools.work && !p.settled && scroll < hero.h * 4) { count = p.step(dt, now, eye, count); moving ||= p.moving && (sent || p !== pools.next); }
  Opening?.write(eye); fine = eye.fine; const lively = moving || Opening?.brick || before !== scroll || waves.length || clock < WRITTEN + 1 || Portrait.turning || Math.abs(leanTo[0] - lean[0]) + Math.abs(leanTo[1] - lean[1]) > .002 || wake < 1, breathing = (top || bottom) && !calm; rest = lively ? 0 : rest + dt; quiet = lively || breathing ? 0 : quiet + 1; return count;
}
const sharp = () => Math.min(devicePixelRatio || 1, 2) * quality;          // screen pixels for one CSS pixel
function draw(count) {
  if (view.dpr !== sharp()) window.Wall.resize(W, H + M, sharp());
  held = sticky.some(e => Math.abs(e.getBoundingClientRect().top) < 1); canvas.style.position = held ? "" : "absolute"; canvas.style.transform = held ? "" : `translateY(${scroll}px)`;          // the wall travels with the page, see #wall in style.css
  const spots = lamps.map(l => l()).map(([x, y, rx, ry]) => [x, y - scroll, rx, ry]).sort((a, b) => Math.abs(a[1] - H / 2) - Math.abs(b[1] - H / 2)).slice(0, 3); while (spots.length < 3) spots.push([-9999, -9999, 1, 1]);
  const atTop = scroll < hero.h + 200, atEnd = scroll + H > last.top - 60, br = (now % 4.4) / 4.4, seen = Portrait.seen, m = atTop ? hero.man : last.man, s = atTop ? S : last.scale, foot = atTop ? hero.h + 190 : last.foot; let man = null;
  // on a phone the face would be cut off while it looks to the side, so it starts further right and slides to the middle
  const side = Math.max(0, 24 - m[0] - 270 / Portrait.w * m[2]) * smooth(0, 1, Portrait.left / Portrait.far);
  if (seen && (atTop || atEnd)) { const r = [m[0] + side, m[1] - scroll, m[2], m[3]], on = smooth(0, 1, shown); man = { a: { t: seen.a.t }, b: { t: seen.b.t }, rect: r, seen: [r[0] - lean[0] * 6 * s, r[1] - lean[1] * 6 * s, r[2], r[3]], scale: s, shown: on, z: 52 * S, values: { uRes: [Portrait.w, Portrait.h], uMix: seen.mix, uTight: smooth(.4, 5, Portrait.left), uBreath: calm ? 0 : br < .42 ? smooth(0, .42, br) : 1 - smooth(.42, 1, br), uRest: Portrait.rest, uTurn: smooth(0, Portrait.far, Portrait.left), uShown: on, uFoot: foot - scroll } }; }
  window.Wall.draw(count, {
    fine, time: now, key: atTop ? key : 1, wake: smooth(0, 1, wake), lamps: spots.flat(), bare: [.0044, .0037, .0033], plain: [.0225, .0174, .0134], open: [hero.h - scroll, last.top - scroll], hidden: held ? M : 0, man,
    name: atTop && edge ? { values: { uEdge: edge, uFlow: flow, uGrid: [hero.grid[0], hero.grid[1] - scroll, P, 0], uNow: calm ? 99 : clock, uEnd: WRITTEN, uPx: hero.px, uRange: N.range, uLod: Math.max(0, -Math.log2(hero.px * view.dpr)) }, parts: hero.rects.map((r, i) => ({ uRect: [r[0] - lean[0] * 3 * S, r[1] - scroll - lean[1] * 3 * S, r[2], r[3]], uPart: i ? [SPLIT, 0, 1, 1] : [0, 0, SPLIT, 1] })) } : null,
  });
}
/* A slow graphics chip gets fewer pixels, so everything still moves smoothly. Late pictures alone do not say that it is slow: a phone that saves its battery gives every page only 30 of them in a second.
   So `cost` measures it, in milliseconds for one picture. It draws the same picture again, and readPixels waits until the chip has finished it. Other programs can disturb, so the best of all tries counts. A value below `good` ends it at once */
let then = 0, late = 0, pictures = 0, pause = 0, chances = 2;
function cost(count, tries, good) {
  const pixel = new Uint8Array(4); let best = Infinity, t = performance.now(); const until = t + 250;
  for (let i = 0; i < tries && best > good && (i < 2 || t < until); i++) { draw(count); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); const n = performance.now(); best = Math.min(best, n - t); t = n; }
  return best;
}
const limit = () => devicePixelRatio > 1.4 ? 20 : 26;          // so many milliseconds are fine. On a very dense screen fewer pixels are hardly visible, so the wall gets softer earlier there
const fitting = ms => Math.round(clamp(quality * Math.sqrt((limit() * .8 - 3) / Math.max(1, ms - 3)), .45, 1) * 20) / 20;          // the sharpness that stays well below the limit. About 3 ms do not depend on the pixels
function keepUp(gap, count) {
  if (rest || gap > .3) return; late += gap; if (++pictures < 45) return; const mean = late / pictures; late = pictures = 0; if (mean < .023 || now < pause) return;
  const ms = cost(count, 5, limit()); if (ms > limit()) quality = fitting(ms); else pause = now + 20;
}
function frame(t) {
  if (gl.isContextLost()) return; requestAnimationFrame(frame); if (canvas.clientWidth && (canvas.clientWidth !== W || canvas.clientHeight !== H + M)) changed(); const gap = (t - (then || t - 16)) / 1000; let count = 0; for (let more = clamp(gap, .001, .1); more > 0; more -= .05) count = step(Math.min(more, .05));          // small steps, so nothing jumps, and the right speed down to 10 pictures a second
  const again = quality < 1 && rest > .6 && chances && now > pause; then = t;
  if (!again && view.dpr === sharp() && (quiet > 12 && drawn === scroll || rest > .3 && t - drawnAt < 30)) return;          // nothing has changed, or there is only the breath: 30 pictures a second are enough for that and save battery
  draw(count); if (again) { chances--; pause = now + 8; quality = Math.max(quality, fitting(cost(count, 5, 0))); } else keepUp(gap, count); drawn = scroll; drawnAt = t;          // again: nothing moves, so this is a good moment to look if more sharpness is possible
}

/* ---------- start ---------- */
const without3D = () => { root.classList.add("plain"); root.classList.remove("speaks"); };
(async () => {
  const [e, f] = await Promise.all([Portrait.open(N.edge), Portrait.open(N.flow), document.fonts.load("600 16px 'Wall Sans'").catch(() => {})]); edge = texture(e, { mips: true }); flow = texture(f, { mips: true });
  if (calm) { clock = WRITTEN + 9; want = 0; } layout();
  // everything is drawn once with the finished name and a stand-in for the portrait, before anybody can see it. The first time takes long, and it shows how sharp the wall can be on this device.
  // A computer without a graphics chip would only show a few pictures a second, it gets the page without 3D
  const count = step(.001), was = [Portrait.seen, shown, clock]; Portrait.seen = { a: edge, b: edge, mix: .5 }; shown = 1; clock = 99; draw(count); const ms = cost(count, 12, limit()); if (ms > 350) return without3D(); if (ms > limit()) quality = fitting(ms); [Portrait.seen, shown, clock] = was;
  requestAnimationFrame(frame);
})().catch(e => { without3D(); console.error(e); });

/* The pictures for the bricks are the <img> of the page. When the page is opened by a double click the browser does not let WebGL read image files,
   then data/pictures.js brings the same pictures along. */
async function loadPictures(turnIsOver) {
  const file = location.protocol === "file:", name = i => i.getAttribute("src").split("/").pop(), url = i => file ? window.PICTURES?.[name(i)] : i.src, sheet = color => { const c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true }); c.width = 1280; c.height = 720; g.fillStyle = color; g.fillRect(0, 0, 1280, 720); return g; };
  if (file) await new Promise(r => { const s = document.createElement("script"); s.src = "data/pictures.js"; s.onload = s.onerror = r; document.head.append(s); });
  const files = await Promise.all([...$$(".shot img"), ...photos.map(a => $("img", a)), ...LONG].map(i => fetch(url(i)).then(r => r.ok ? r.blob() : null).catch(() => null))); await turnIsOver;
  const big = await Promise.all(files.slice(0, PROJECTS).map(f => Portrait.open(f, { resizeWidth: 1280, resizeHeight: 720, resizeQuality: "high" }).then(b => { if (b.width === 1280 && b.height === 720) return b; const g = sheet("#000"); g.drawImage(b, 0, 0, 1280, 720); return g.canvas; }).catch(() => sheet("#4a3c2e").canvas)));
  const mine = Array.from({ length: FIRST_LOGO - PROJECTS }, () => sheet("#4a3c2e")); await Promise.all(files.slice(PROJECTS).map(async (f, i) => {
    const b = await Portrait.open(f).catch(() => null), n = i - photos.length, at = FIRST_LONG - PROJECTS + n * 2; if (!b) return; if (n < 0) mine[i >> 1].drawImage(b, i % 2 * 640, 0, 640, 720); else for (const half of [0, 1]) mine[at + half].drawImage(b, half * b.width / 2, 0, b.width / 2, b.height, 0, 0, 1280, 720); b.close(); }));
  const logos = await Promise.all($$(LOGOS).map(async i => { const p = new Image(); p.src = url(i) || ""; await p.decode().catch(() => {}); return p; })), sheets = Array.from({ length: Math.ceil(logos.length / 6) }, () => sheet(window.Wall.TOWER.tile));
  logos.forEach((p, i) => { const { pic, cut: [x, y, w, h] } = logoAt(i); if (p.naturalWidth) sheets[pic].drawImage(p, x * 1280, y * 720, w * 1280, h * 720); });
  await window.Wall.setPictures([...big, ...mine.map(g => g.canvas), ...sheets.map(g => g.canvas)]); quiet = 0; loaded = packed = true;
}

// the window has another size, or the phone was turned. The wall is always as high as the window without the bars of the browser, so nothing changes when they slide away.
// What was in the middle of the window stays there, as far as the browser has not already taken care of it
function changed() {
  const mid = scroll + H / 2, was = parts.filter(p => p.top <= mid && p.top + p.h > mid).pop(), once = () => [...shots, pools.skills.forms[0], pools.hobbies.forms[0], pools.social.forms[0], last.form, ...years], since = once().map(o => o.since);
  layout(); once().forEach((o, i) => { o.since = since[i] ?? Infinity; }); if (!was) return; const r = was.e.getBoundingClientRect(); if (r.top > H / 2 || r.bottom < H / 2) scrollBy({ top: r.top + (mid - was.top) / was.h * r.height - H / 2, behavior: "instant" });
}
addEventListener("scroll", () => { quiet = 0; }, { passive: true }); addEventListener("keydown", () => Opening?.skip());
addEventListener("pointermove", e => { quiet = 0; if (calm) return; mouse = { x: e.clientX, y: e.clientY }; if (e.pointerType === "mouse") leanTo = [e.clientX / W * 2 - 1, e.clientY / H * 2 - 1]; }, { passive: true });
const away = () => { leanTo = [0, 0]; mouse = null; quiet = 0; }; root.addEventListener("pointerleave", away); addEventListener("pointercancel", away); addEventListener("pointerup", e => { if (e.pointerType !== "mouse") away(); });
addEventListener("pointerdown", e => { quiet = 0; if (calm || e.target.closest("a, button, input, textarea, summary, dialog")) return; if (scroll < hero.h * .5 && clock < WRITTEN) { hurry = 7; Opening?.skip(); } waves.push({ x: e.clientX, y: e.clientY + scrollY, t: now, power: 330 * S }); });       // one tap ends the words and finishes the name, and a wave runs through the bricks

for (const d of $$(".days details")) d.addEventListener("toggle", () => { quiet = 0; years.forEach(raise); });
// the number and the date of a day. With a mouse for the square under it, with a finger for the nearest day with work, because the squares are small there. A red day also opens its story
const DATE = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }), finger = matchMedia("(hover: none)");
function watch(box) {
  if ($(".tip", box)) return; const tip = document.createElement("p"); tip.className = "tip"; tip.ariaHidden = "true"; box.append(tip); let off = 0;
  const find = e => {
    const one = years.find(y => y.box === box), r = box.getBoundingClientRect(), far = k => Math.max(Math.abs(k.x - e.clientX + r.left), Math.abs(k.y - e.clientY + r.top)) / one.p, near = (one?.cells || []).filter(k => far(k) < (finger.matches ? 1.4 : .8)).sort((a, b) => far(a) - far(b));
    return { one, day: near.find(k => k.story >= 0 || finger.matches && k.count) || near.find(k => far(k) <= .5) };
  };
  const show = ({ day: k }) => { box.style.cursor = k?.story >= 0 ? "pointer" : "default"; tip.classList.toggle("on", !!k); if (!k) return; tip.textContent = `${k.count || "No"} contribution${k.count === 1 ? "" : "s"}, ${DATE.format(new Date(k.date))}`; const half = tip.offsetWidth / 2; tip.style.left = clamp(k.x, half, box.clientWidth - half) + "px"; tip.style.top = k.y + "px"; };
  box.addEventListener("click", e => { const found = find(e), { one, day } = found; if (day?.story >= 0) one.stories[day.story].open = !one.stories[day.story].open; if (finger.matches) { show(found); clearTimeout(off); off = setTimeout(() => tip.classList.remove("on"), 2600); } });
  box.addEventListener("pointermove", e => { if (e.pointerType === "mouse") show(find(e)); }); box.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") tip.classList.remove("on"); });
}
$$(".graph").forEach(watch);
onDays = () => { if (!hero) return; $$(".graph").forEach(watch); if ($$(".year").length !== years.length || !years.every(one => one.renew())) changed(); quiet = 0; };
picks.forEach((b, i) => b.addEventListener("click", () => { chosen = true; if (pools.hobbies) turnTo(i); })); onLarge = () => { chosen = true; };
for (const e of [show, $(".picks")]) { e.addEventListener("pointerenter", e => { over = e.pointerType === "mouse"; }); e.addEventListener("pointerleave", () => { over = false; }); e.addEventListener("focusin", e => { if (e.target.matches(":focus-visible")) chosen = true; }); }
photos.forEach((a, i) => { for (const on of ["pointerenter", "focus"]) a.addEventListener(on, () => lift(i, a.matches(":hover, :focus-visible"))); for (const off of ["pointerleave", "blur"]) a.addEventListener(off, () => lift(i, false)); });
// a click on a picture opens the website of that project, and a logo turns around once when the mouse comes to it
const jobs = $$(".projects article"), visit = i => $(".links a", jobs[i]).click(); $(".frame").addEventListener("click", () => visit(pools.shots.goal)); jobs.forEach((a, i) => $(".shot", a).addEventListener("click", () => visit(i)));
const spin = (p, i) => { if (calm || !p) return; p.turns[p.forms[0].cells.findIndex(k => k.a === i && k.pic >= 0)] += 2; quiet = 0; };
$$(".towers li").forEach((l, i) => l.addEventListener("pointerenter", () => spin(pools.skills, i)));
$$(".social a").forEach((a, i) => { a.addEventListener("pointerenter", () => spin(pools.social, i)); a.addEventListener("focus", () => { if (a.matches(":focus-visible")) spin(pools.social, i); }); });
onSent = () => { sent = 1; quiet = 0; pools.next.go(1, now); setTimeout(() => waves.push({ x: last.slot[0], y: last.top + last.slot[1], t: now, power: 460 * S }), calm ? 0 : 620); };

window.Wall.runs = true;

})();
