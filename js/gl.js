/* gl.js draws the world with WebGL 2, without any library.
   Everything is measured in CSS pixels: x goes right, y goes down, z comes out of the wall towards the visitor.
   One picture is made in this order: shadows, portrait, bricks, wall, painted name, soft edge of the portrait.
   What is in front comes first, so the graphics card can skip everything that is hidden behind it. */
window.Wall = {};
(() => {
"use strict";
const canvas = document.querySelector("#wall"), root = document.documentElement; root.classList.add("plain");          // "plain" is the page without 3D. It stays when anything in here fails
const gl = canvas.getContext("webgl2", { alpha: false, antialias: true, stencil: false, powerPreference: "high-performance" });
if (!gl) return;

/* ---------- shared by all shaders ---------- */
const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow; precision highp sampler2DArray;
uniform vec4 uView;       // width, height, distance of the eye, screen pixels per CSS pixel
uniform vec2 uEye;        // where the visitor stands
uniform float uTime, uKey, uWake;
uniform vec4 uLamp[3];    // middle and reach of the light on the wall
const vec3 KEY = vec3(-.501, -.602, .622), WARM = vec3(1., .95, .88);

float h21(vec2 p) { uvec2 k = uvec2(ivec2(floor(p))) * uvec2(1597334677u, 3812015801u); uint n = (k.x ^ k.y) * 1597334677u; n ^= n >> 15; return float(n >> 8) / 16777216.; }
vec3 lin(vec3 c) { return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-6)), vec3(1. / 2.4)) - .055, step(.0031308, c)); }

// how much light reaches this part of the wall
float pool(vec2 p) { float s = 0.; for (int i = 0; i < 3; i++) { vec2 e = (p - uLamp[i].xy) / uLamp[i].zw; s += exp(-dot(e, e) * 1.1); } return min(s, 1.); }
float corners(vec2 p) { vec2 z = (p / uView.xy - .5) * vec2(1.05, 1.); return 1. - .55 * smoothstep(.20, .62, dot(z, z) * 1.5); }
vec4 place(vec3 p) { float w = 1. - p.z / uView.z; vec2 s = (p.xy - uEye + uEye * w) / uView.xy * 2. - w; return vec4(s.x, -s.y, 1.5455 * w - .7636, w); }
float layer(float z) { return 1.5455 - .7636 / (1. - z / uView.z); }
`;
const SCREEN = `
vec2 here() { return vec2(gl_FragCoord.x / uView.w, uView.y - gl_FragCoord.y / uView.w); }
vec3 finish(vec3 c) { float g = h21(gl_FragCoord.xy + floor(fract(uTime * 7.) * 97.) * vec2(17., 29.)) - .5; return srgb(c * uWake) + g * .016; }
`;
// n points spread evenly over a round spot
const spot = n => Array.from({ length: n }, (_, i) => { const r = Math.sqrt((i + .5) / n), t = i * 2.39996; return `vec2(${(r * Math.cos(t)).toFixed(4)}, ${(r * Math.sin(t)).toFixed(4)})`; });
const SHADOW = `
uniform sampler2DShadow uShadow; uniform sampler2D uDeep; uniform vec4 uCast;
// how much of the lamp can be seen from here: sharp close to the thing that is in the way, soft further away
float sun(vec3 p, vec3 n, float search) {
  float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2832, x = cos(a), y = sin(a); mat2 spin = mat2(x, y, -y, x);
  p += n * 1.5; vec2 s = (p.xy - KEY.xy / KEY.z * p.z - uCast.xy) * uCast.zw, lean = clamp(-n.xy * KEY.z / max(.05, dot(n, KEY)), -3., 3.) / 2400., o;
  float d = .5 - p.z / 2400. - .0004, near = 0., k = 0., z, lit = 0.;
  ${spot(6).map(v => `o = spin * ${v} * search; z = textureLod(uDeep, s + o * uCast.zw, 0.).r; if (z < d - dot(lean, o) - .0004) { near += z; k++; }`).join("\n  ")}
  if (k < .5) return 1.;
  spin *= clamp((d - near / k) * 2400. * .34, 1.2, 30.);
  ${spot(8).map(v => `o = spin * ${v}; lit += textureLod(uShadow, vec3(s + o * uCast.zw, d - dot(lean, o)), 0.);`).join("\n  ")}
  return lit / 8.;
}
`;

/* ---------- bricks ---------- */
const BRICK_IN = `
layout(location = 0) in vec3 aSide;    // which corner of the brick
layout(location = 1) in vec3 aOut;     // where its rounded edge looks
layout(location = 2) in vec4 iPos;     // middle, how round
layout(location = 3) in vec4 iTurn;    // rotation
layout(location = 4) in vec4 iSize;    // half the size, pictures on both sides
layout(location = 5) in vec4 iColor;   // colour, how much it sits in the wall
layout(location = 6) in vec4 iCut;     // its part of the picture
vec3 turn(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
vec3 corner(out vec3 n) { float r = min(iPos.w, min(iSize.x, min(iSize.y, iSize.z))); n = normalize(aOut); return aSide * (iSize.xyz - r) + n * r; }
`;
const brick = program(BRICK_IN + `
out vec3 vPos, vNormal, vOwn, vFace; out vec2 vLight; flat out vec4 vColor, vCut, vHalf; flat out vec2 vSides;
void main() {
  vec3 n, l = corner(n); vPos = iPos.xyz + turn(iTurn, l); vNormal = turn(iTurn, n); vOwn = l; vFace = n;
  vColor = vec4(lin(iColor.rgb), iColor.a); vCut = iCut; vHalf = vec4(iSize.xyz, iPos.w); float s = floor(iSize.w + .5); vSides = vec2(mod(s, 32.), floor(s / 32.)) - 1.;
  gl_Position = place(vPos); vec2 at = (gl_Position.xy / gl_Position.w * vec2(.5, -.5) + .5) * uView.xy; vLight = vec2(pool(at), corners(at));
}`, SCREEN + SHADOW + `
in vec3 vPos, vNormal, vOwn, vFace; in vec2 vLight; flat in vec4 vColor, vCut, vHalf; flat in vec2 vSides; out vec4 o;
uniform sampler2DArray uPictures; uniform sampler2D uShade, uGrain; uniform float uBig;
vec3 shot(vec2 p, float n, vec2 x, vec2 y) { return lin(textureGrad(uPictures, vec3(vCut.xy + p * vCut.zw, n), x * vCut.zw, y * vCut.zw).rgb); }
void main() {
  vec3 n = normalize(vNormal), c = vColor.rgb; vec2 p = here(), at = vOwn.xy / vHalf.xy * .5 + .5; float face = vHalf.w < 1.2 ? .05 : .8, side = vFace.z > face ? vSides.x : vFace.z < -face ? vSides.y : -1., one = side >= 0. ? 1. - smoothstep(.6, 1.6, vHalf.w) : 0.;
  n = normalize(mix(n, vec3(0., 0., 1.), one)); vec2 rim = min(at, 1. - at) * vHalf.xy * 2.; float seam = one * (1. - smoothstep(.1, 1.1, min(rim.x, rim.y)));          // bricks that have become one picture lie flat, only a fine line stays between them
  float lit = max(0., dot(n, KEY)), sun_ = lit > 0. ? sun(vPos, n, mix(26., 13., vColor.a)) : 0., bend = 1. - max(max(abs(vFace.x), abs(vFace.y)), abs(vFace.z)), is = 0.;
  at = clamp(at, 0., 1.); vec2 ax = dFdx(at), ay = dFdy(at), other = vec2(1. - at.x, at.y);
  if (uBig > .5) {                                         // a big brick has its picture on the front and on the back, and the colours at the edge of the picture go all around it
    float pic = max(vSides.x, vSides.y); if (pic >= 0.) { c = mix(shot(clamp(other, .05, .95), pic, ax, ay), shot(clamp(at, .05, .95), pic, ax, ay), vOwn.z / vHalf.z * .5 + .5); is = 1.; }
  } else if (side >= 0.) { c = shot(vFace.z < 0. ? other : at, side, ax, ay) * (1. - .16 * seam); is = 1.; }
  vec3 way = abs(vFace); vec2 g = (way.z > .7 ? vOwn.xy : way.x > .7 ? vOwn.zy : vOwn.xz) + vCut.xy * 911. + vColor.rg * 77.; float grain = (texture(uGrain, g * .9 / 256.).r - .5) * 1.8 * (1. - max(is * one, .45 * is));          // a logo is printed on the rough block, a picture made of bricks is smooth
  float ao = mix(1., .16 + .84 * exp(-(vHalf.z - vOwn.z) / 8.), vColor.a), pl = vLight.x;
  vec3 light = WARM * uKey * mix(.46, 1.16, pl); light = mix(light, vec3(mix(.98, 1.16, pl)), is);
  float sky = .20 * ao * (.9 - .35 * n.y) + .09 * max(0., dot(n, vec3(.75, .1, .35))); sky *= 1. + .7 * uBig;
  vec3 r = c * (sky + 1.02 * lit * sun_) * (1. + .10 * grain) * light;
  float gloss = pow(max(0., dot(n, normalize(KEY + vec3((uEye - p) / uView.z, 1.)))), 34.); r += light * (.075 * (.35 + bend * 2.2) * gloss * sun_) * mix(1. - .8 * is, 1.7, uBig) + light * uBig * (.004 + .018 * pow(1. - abs(n.z), 2.5));          // a big brick shines a little more, so also a black one can be seen on the dark wall
  o = vec4(finish(r * (1. - .74 * texture(uShade, gl_FragCoord.xy / uView.w / uView.xy).r) * mix(vLight.y, 1., is * .75)), 1.);
}`);
// for the shadows a brick is a simple box. It is a little smaller when the edges are very round, so that no brick throws a shadow on its own edge
const cast = program(BRICK_IN + `uniform vec4 uCast;
void main() { float r = min(iPos.w, min(iSize.x, min(iSize.y, iSize.z))); vec3 p = iPos.xyz + turn(iTurn, aSide * (iSize.xyz * .985 - .34 * max(0., r - 3.))); vec2 s = (p.xy - KEY.xy / KEY.z * p.z - uCast.xy) * uCast.zw; gl_Position = vec4(s * 2. - 1., -p.z / 1200., 1.); }`, `void main() {}`);

/* ---------- the wall behind the bricks ---------- */
const FULL = `void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., layer(0.), 1.); }`;
const back = program(FULL, SCREEN + SHADOW + `
uniform vec3 uBare, uPlain; uniform vec2 uOpen; uniform sampler2D uShade; out vec4 o;
void main() {
  vec2 p = here(); float pl = pool(p), plain = smoothstep(uOpen.x - 60., uOpen.x + 160., p.y) * (1. - smoothstep(uOpen.y - 160., uOpen.y + 60., p.y));
  float s = sun(vec3(p, 0.), vec3(0., 0., 1.), 26.); vec3 c = mix(uBare * .55, uPlain, plain) * WARM * uKey * mix(mix(.46, .30, plain), 1.16, pl) * (.24 + .63 * s);
  o = vec4(finish(c * (1. - .74 * texture(uShade, gl_FragCoord.xy / uView.w / uView.xy).r) * corners(p)), 1.);
}`);

/* ---------- flat things in the scene: the painted name, the portrait ---------- */
const QUAD = `uniform vec4 uRect; uniform float uZ; out vec2 vAt; void main() { vec2 a = vec2(gl_VertexID & 1, gl_VertexID >> 1); vAt = a; vec2 p = (uRect.xy + a * uRect.zw) / uView.xy * 2. - 1.; gl_Position = vec4(p.x, -p.y, layer(uZ), 1.); }`;
const paint = program(QUAD, SCREEN + `
in vec2 vAt; out vec4 o; uniform sampler2D uEdge, uFlow, uShade; uniform vec4 uPart, uRect, uGrid; uniform float uNow, uEnd, uPx, uRange, uLod;
const vec3 WHITE = vec3(.915, .890, .845);
void main() {
  vec2 p = here(), u = mix(uPart.xy, uPart.zw, vAt), f = textureLod(uFlow, u, max(0., uLod - 1.)).rg;
  float age = uNow - f.r * uEnd - (f.g - .42) * .10, d = (textureLod(uEdge, u, uLod).r - .5) * 2. * uRange - (1. - smoothstep(0., .13, age)) * 2.2;
  float cover = clamp(d * uPx * uView.w + .5, 0., 1.) * smoothstep(-.006, .012, age); if (cover <= 0.) discard;
  // solid white. Only the gaps between the bricks can still be felt a little
  vec2 g = (p - uGrid.xy) / uGrid.z, q = abs(fract(g) - .5) - .325; float gap = smoothstep(-.06, .04, length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .095);
  vec3 c = WHITE * (1. - .09 * gap) * (1. - .05 * smoothstep(.55, .85, f.g)) * (1. - .30 * texture(uShade, gl_FragCoord.xy / uView.w / uView.xy).r) * mix(.92, 1., pool(p)) * mix(.6, 1., uKey);
  o = vec4(finish(c), 1.) * cover;
}`);

const shade = program(FULL, SCREEN + `
uniform sampler2D uA; uniform vec4 uMan; uniform float uS, uShown; out vec4 o;
uniform float uFoot; float solid(vec2 p) { vec2 u = (p - uMan.xy) / uMan.zw; return u.x < 0. || u.x > 1. || u.y < 0. ? 0. : texture(uA, vec2(u.x, min(u.y, .99))).a; }
void main() { vec2 q = gl_FragCoord.xy * 4. / uView.w, p = vec2(q.x, uView.y - q.y) - vec2(118., 84.) * uS; float s = 0.; for (int i = 0; i < 24; i++) { float a = float(i) * 2.4; s += solid(p + vec2(cos(a), sin(a)) * 80. * uS * sqrt((float(i) + .5) / 24.)); } o = vec4(s / 24. * uShown * (1. - smoothstep(uFoot - 150., uFoot + 40., p.y))); }`);

const person = program(QUAD, SCREEN + `
in vec2 vAt; out vec4 o; uniform sampler2D uA, uB; uniform vec2 uRes; uniform float uMix, uTight, uBreath, uRest, uTurn, uShown, uFoot, uSolid;
const vec3 BEIGE = vec3(1., .86, .72);
vec4 look(vec2 p) { return uMix > .999 ? texture(uB, p) : mix(texture(uA, p), texture(uB, p), uMix); }
void main() {
  vec2 u = vec2(vAt.x, vAt.y * LONGER), p = here(); float chest = smoothstep(.52, .92, u.y), sh = smoothstep(.40, .62, u.y), body = smoothstep(.45, .56, u.y);
  u.y += uBreath * (1.55 + 2.9 * sh * (1. - .7 * chest)) / 1000.; u.x -= uBreath * .0052 * chest * (u.x - .5); u.y = min(u.y, .998);
  vec4 m = look(u); float foot = smoothstep(uFoot - 210., uFoot, p.y), al = smoothstep(mix(mix(.16, .42, body), .55, uTight), .98, m.a) * min(1., uShown * 6.) * (1. - foot * foot); if (uSolid > .5 ? al < .995 : al < .003 || al >= .995) discard;
  vec3 g = m.rgb; float v = max(g.r, max(g.g, g.b)), low = smoothstep(.645, .665, u.y), cap = .15 + .05 * smoothstep(.15, .5, v); g = mix(g, mix(vec3(v), g, .35) * min(1., cap / max(v, .001)), low);   // from here down there is only cloth
  v = max(g.r, max(g.g, g.b)); float coat = smoothstep(.25, .13, v) * smoothstep(.50, .60, u.y);
  vec2 k = floor(u * uRes * .8); float grain = (h21(k) + h21(k + 31.7) * .6 + h21(floor(k / 2.) + 7.3) * .7) / 2.3 - .5; vec3 a = lin(max(g + grain * .030 * coat * uRest * (.4 + 6. * v), 0.)); float y = dot(a, vec3(.2126, .7152, .0722)); a = mix(mix(vec3(y), a, .92), mix(vec3(y), a, .5) * 1.25, coat);
  vec2 px = 11.2 / uRes, away = vec2(0.); float near = 0.; for (int i = 0; i < 8; i++) { vec2 d = vec2(cos(float(i) * .7854), sin(float(i) * .7854)); float f = look(u + d * px).a; near += f; away -= d * f; } float edge = 1. - near / 8.;
  // which way the surface looks: an egg for the head, a wide barrel for the body, and small forms from the picture itself
  vec2 hc = (u - vec2(mix(.5, .455, uTurn), .29)) / vec2(mix(.185, .225, uTurn), .275); vec3 nh = vec3(hc * .92, sqrt(max(.10, 1. - dot(hc, hc) * .82))), nb = normalize(vec3((u.x - .5) * 1.7, -.30, 1.)); float head = 1. - smoothstep(.50, .60, u.y);
  vec2 f = 2.2 / uRes; vec3 lum = vec3(.3, .6, .1); vec2 bump = vec2(dot(look(u - vec2(f.x, 0.)).rgb - look(u + vec2(f.x, 0.)).rgb, lum), dot(look(u - vec2(0., f.y)).rgb - look(u + vec2(0., f.y)).rgb, lum));
  vec3 nn = normalize(mix(nb, normalize(nh), head) + vec3(away * .10 + bump * mix(2.6, 1.6, head), 0.)); float pl = pool(p);
  vec3 r = a * BEIGE * 1.22 * uKey * (.20 + 1.02 * max(0., dot(nn, normalize(vec3(-.52, -.40, .76))))) * mix(1., corners(p), body) + BEIGE * uKey * pl * edge * edge * mix(.045, .040, body);
  r *= (1. - .85 * foot) * uShown;                         // the coat goes on a little below the picture and fades into the wall. uShown: the person steps out of the dark
  o = vec4(finish(r), 1.) * (uSolid > .5 ? 1. : pow(al, .92));
}`.replace("LONGER", "1.4"));

/* ---------- helpers ---------- */
function program(vertex, fragment) {
  const p = gl.createProgram(), shaders = [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]].map(([type, source]) => { const s = gl.createShader(type); gl.shaderSource(s, COMMON + source); gl.compileShader(s); gl.attachShader(p, s); return s; });
  gl.linkProgram(p); return { p, shaders, at: {} };
}
// the browser builds all programs at the same time, as long as nobody asks for one of them. So this comes at the end
function ready({ p, shaders, at }) {
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(shaders.map(s => gl.getShaderInfoLog(s)).join("") + gl.getProgramInfoLog(p));
  for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const u = gl.getActiveUniform(p, i); at[u.name.replace("[0]", "")] = { where: gl.getUniformLocation(p, u.name), type: u.type }; }
}
function use(prog, ...sets) {
  gl.useProgram(prog.p); let unit = 0;
  for (const values of sets) for (const name in values) {
    const u = prog.at[name], v = values[name]; if (!u) continue;
    if (v.t) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(v.kind || gl.TEXTURE_2D, v.t); gl.bindSampler(unit, v.sampler || null); gl.uniform1i(u.where, unit++); }
    else if (u.type === gl.FLOAT) gl.uniform1f(u.where, v);
    else if (u.type === gl.FLOAT_VEC2) gl.uniform2fv(u.where, v);
    else if (u.type === gl.FLOAT_VEC3) gl.uniform3fv(u.where, v);
    else gl.uniform4fv(u.where, v);
  }
}
// a texture from a picture, or an empty one of w by h to draw into
function texture(image, { w, h, mips = false } = {}) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  if (image) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, image); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  if (mips) gl.generateMipmap(gl.TEXTURE_2D);
  clampTo(gl.TEXTURE_2D, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR, gl.LINEAR); return { t };
}
function clampTo(kind, min, mag) { for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, mag], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(kind, k, v); }
function target(w, h) { const t = texture(null, { w, h }), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.t, 0); return { ...t, f, w, h }; }
function drop(r) { if (r) { gl.deleteTexture(r.t); if (r.f) gl.deleteFramebuffer(r.f); } }

/* ---------- the shape of one brick: a box with rounded edges. The simple one has 108 triangles, the few big bricks get a finer one with 300 ---------- */
const STRIDE = 20, MOST = 4600, data = new Float32Array(MOST * STRIDE), store = gl.createBuffer(), shape = gl.createVertexArray(), fine = gl.createVertexArray(), box = gl.createVertexArray(), none = gl.createVertexArray();
let many = 0, manyFine = 0;
const hold = first => { for (let i = 0; i < 5; i++) gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, STRIDE * 4, (first * STRIDE + i * 4) * 4); };          // where the list of bricks starts
{
  const rounded = lines => {                                           // lines: how the lines of one side bend around its edges
    const side = [], out = [], index = [], n = lines.length;
    for (let face = 0; face < 6; face++) {
      const axis = face >> 1, sign = face & 1 ? -1 : 1, u = (axis + 1) % 3, v = (axis + 2) % 3, first = side.length / 3;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const s = [0, 0, 0], o = [0, 0, 0]; s[axis] = o[axis] = sign; s[u] = i < n / 2 ? -1 : 1; o[u] = lines[i]; s[v] = j < n / 2 ? -1 : 1; o[v] = lines[j]; side.push(...s); out.push(...o); }
      for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = first + j * n + i, b = a + 1, c = a + n, d = c + 1; index.push(...(sign > 0 ? [a, b, d, a, d, c] : [a, d, b, a, c, d])); }
    }
    return [side, out, index];
  };
  const cube = [-1, 1].flatMap(z => [-1, 1].flatMap(y => [-1, 1].flatMap(x => [x, y, z])));
  const build = (into, side, out, index) => {
    gl.bindVertexArray(into);
    [side, out].forEach((list, i) => { if (!list) return; gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 0, 0); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, store);
    for (let i = 0; i < (out ? 5 : 3); i++) { gl.enableVertexAttribArray(2 + i); gl.vertexAttribDivisor(2 + i, 1); } hold(0); return index.length;
  };
  many = build(shape, ...rounded([-1, 0, 0, 1])); manyFine = build(fine, ...rounded([-1, -.414, 0, 0, .414, 1])); build(box, cube, null, [0, 1, 3, 0, 3, 2, 4, 5, 7, 4, 7, 6, 0, 1, 5, 0, 5, 4, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 3, 7, 1, 7, 5]); gl.bindVertexArray(null);
}

/* ---------- shadows and pictures ---------- */
const compare = gl.createSampler(), plainly = gl.createSampler();
for (const s of [compare, plainly]) { gl.samplerParameteri(s, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.samplerParameteri(s, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); }
for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) { gl.samplerParameteri(compare, k, gl.LINEAR); gl.samplerParameteri(plainly, k, gl.NEAREST); }
gl.samplerParameteri(compare, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.samplerParameteri(compare, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
// fine and coarse grain of the bricks in one small picture that repeats
const grain = (() => {
  const n = 256, coarse = 64, a = Array.from({ length: n * n }, Math.random), b = Array.from({ length: coarse * coarse }, Math.random), out = new Uint8Array(n * n), soft = t => t * t * (3 - 2 * t);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / 4, v = y / 4, i = u | 0, j = v | 0, f = soft(u - i), g = soft(v - j), at = (i, j) => b[(j % coarse) * coarse + i % coarse], low = (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g; out[y * n + x] = ((a[y * n + x] - .5 + (low - .5) * .8) / 1.8 + .5) * 255; }
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, n, n, 0, gl.RED, gl.UNSIGNED_BYTE, out); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); return { t };
})();
let sunMap, castArea = [0, 0, 1, 1], soft, dark = texture(null, { w: 1, h: 1 }), pictures;
{ const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, 1, 1, 1); pictures = { t, kind: gl.TEXTURE_2D_ARRAY }; }

const view = { W: 1, H: 1, dpr: 1, eye: [0, 0], depth: 1500 };
function resize(W, H, dpr) {
  Object.assign(view, { W, H, dpr }); canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  const wide = W + 460, high = H + 560, k = Math.min(1, 1600 / wide, 1600 / high) * Math.min(1, dpr); castArea = [-60, -60, 1 / wide, 1 / high];
  if (sunMap) { gl.deleteTexture(sunMap.t); gl.deleteFramebuffer(sunMap.f); }
  const t = gl.createTexture(), f = gl.createFramebuffer(), w = Math.round(wide * k), h = Math.round(high * k); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, w, h);
  gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); sunMap = { t, f, w, h };
  drop(soft); softFor = ""; soft = target(Math.max(1, canvas.width >> 2), Math.max(1, canvas.height >> 2));
}
// all pictures that bricks can show, every one 1280 x 720. They go to the graphics card one by one, so nothing that moves has to wait for them
async function setPictures(list, w = 1280, h = 720) {
  const t = gl.createTexture(), kind = gl.TEXTURE_2D_ARRAY, turn = () => new Promise(requestAnimationFrame); gl.bindTexture(kind, t); gl.texStorage3D(kind, 1 + Math.floor(Math.log2(Math.max(w, h))), gl.RGBA8, w, h, Math.max(1, list.length));
  for (const [i, image] of list.entries()) { await turn(); gl.bindTexture(kind, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texSubImage3D(kind, 0, 0, 0, i, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, image); image.close?.(); }
  await turn(); gl.bindTexture(kind, t); gl.generateMipmap(kind); clampTo(kind, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR); gl.deleteTexture(pictures.t); pictures = { t, kind };
}

/* ---------- one picture of the world ---------- */
let softFor = "", softIds = new WeakMap(), softId = 0; const softKey = t => { if (!softIds.has(t)) softIds.set(t, ++softId); return softIds.get(t); };          // the shadow of the portrait is only made again when something changed
// the first `count` bricks of the list are simple ones, the s.fine fine ones stand at its end
function draw(count, s) {
  const all = count + s.fine; if (s.fine) data.copyWithin(count * STRIDE, (MOST - s.fine) * STRIDE);
  const shared = { uView: [view.W, view.H, view.depth, view.dpr], uEye: view.eye, uTime: s.time, uKey: s.key, uWake: s.wake, uLamp: s.lamps, uCast: castArea };
  gl.bindBuffer(gl.ARRAY_BUFFER, store); gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, all * STRIDE), gl.STREAM_DRAW);

  gl.bindFramebuffer(gl.FRAMEBUFFER, sunMap.f); gl.viewport(0, 0, sunMap.w, sunMap.h); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.clear(gl.DEPTH_BUFFER_BIT);
  use(cast, shared); gl.bindVertexArray(box); if (all) gl.drawElementsInstanced(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0, all);

  const man = s.man; let shadeMap = dark; gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(none);
  const same = man && [...man.rect, man.shown, man.values.uFoot, ...view.eye].map(v => v.toFixed(2)).join() + softKey(man.a.t) + soft.w;
  if (man && same === softFor) shadeMap = soft; else if (man) { softFor = same; gl.bindFramebuffer(gl.FRAMEBUFFER, soft.f); gl.viewport(0, 0, soft.w, soft.h); use(shade, shared, { uA: man.a, uMan: man.rect, uS: man.scale, uShown: man.shown, uFoot: man.values.uFoot }); gl.drawArrays(gl.TRIANGLES, 0, 3); shadeMap = soft; }

  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clear(gl.DEPTH_BUFFER_BIT);
  if (s.hidden) { gl.enable(gl.SCISSOR_TEST); gl.scissor(0, Math.floor(s.hidden * view.dpr), canvas.width, canvas.height); }          // nobody can see the lowest part now, so it is left out
  const lights = { uShadow: { t: sunMap.t, sampler: compare }, uDeep: { t: sunMap.t, sampler: plainly }, uShade: shadeMap, uGrain: grain };
  const drawMan = solid => { use(person, shared, { uA: man.a, uB: man.b, uRect: [man.seen[0], man.seen[1], man.seen[2], man.seen[3] * 1.4], uZ: man.z, uSolid: solid }, man.values); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  if (man) drawMan(1);
  if (all) {
    gl.enable(gl.CULL_FACE); gl.frontFace(gl.CW); use(brick, shared, lights, { uPictures: pictures, uBig: 0 }); gl.bindVertexArray(shape); if (count) gl.drawElementsInstanced(gl.TRIANGLES, many, gl.UNSIGNED_SHORT, 0, count);
    if (s.fine) { gl.uniform1f(brick.at.uBig.where, 1); gl.bindVertexArray(fine); hold(count); gl.drawElementsInstanced(gl.TRIANGLES, manyFine, gl.UNSIGNED_SHORT, 0, s.fine); }
    gl.disable(gl.CULL_FACE); gl.bindVertexArray(none);
  }
  gl.depthMask(false); use(back, shared, lights, { uBare: s.bare, uPlain: s.plain, uOpen: s.open }); gl.drawArrays(gl.TRIANGLES, 0, 3);

  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  if (s.name) for (const part of s.name.parts) { use(paint, shared, { uShade: shadeMap, uZ: 24 }, s.name.values, part); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  if (man) { gl.depthFunc(gl.LESS); drawMan(0); gl.depthFunc(gl.LEQUAL); }
  gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
}

[brick, cast, back, paint, shade, person].forEach(ready); Object.assign(window.Wall, { gl, canvas, view, resize, draw, data, STRIDE, MOST, texture, drop, setPictures }); root.classList.remove("plain");
// phones can take the graphics memory away while the page is in the background. Then the page without 3D comes, and the wall starts again, but not twice in one minute and never while somebody is writing a message
canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); root.classList.add("plain"); });
canvas.addEventListener("webglcontextrestored", () => { try { if (Date.now() - (sessionStorage.again || 0) < 60000 || [...document.querySelectorAll("input, textarea")].some(f => f.value)) return; sessionStorage.again = Date.now(); location.reload(); } catch {} });
})();
