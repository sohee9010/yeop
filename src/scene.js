// 정수기와 조리대를 WebGL로 그립니다. 외부 라이브러리 없음, 단위는 cm.
// 모든 부품은 "모서리가 둥근 상자" 도형 하나를 크기만 바꿔 쓰고, 컵 손잡이만 고리 도형을 씁니다.
const VS = `
attribute vec4 a, b;
uniform vec3 T, half_; uniform vec2 rad; uniform mat3 M; uniform float ring, taper;
uniform vec4 cam, view; uniform vec2 tilt;
varying vec3 vN, vW; varying vec2 vUV;
void main() {
  vec3 q, n;
  if (ring > .5) { n = vec3(a.w * a.x, a.w * a.y, a.z); q = vec3((rad.x + rad.y * a.w) * a.x, (rad.x + rad.y * a.w) * a.y, rad.y * a.z); }
  else {
    n = vec3(a.x * a.w, a.z, a.y * a.w);
    q.xz = b.w > .5 ? vec2(0.) : b.xz * (half_.xz - rad.x) + a.xy * (rad.x - rad.y + rad.y * a.w);
    q.y = b.y * (half_.y - rad.y) + rad.y * a.z;
    q.xz *= 1. + taper * q.y / half_.y;
  }
  vUV = q.xz / half_.xz * .5 + .5;
  vec3 w = T + M * q; vN = M * n; vW = w;
  float toward = w.x * cam.y + w.z * cam.x;
  vec2 s = vec2(view.x + (w.x * cam.x - w.z * cam.y) * cam.z, view.y - (w.y * tilt.x - (toward - cam.w * cam.x) * tilt.y) * cam.z);
  gl_Position = vec4(2. * s.x / view.z - 1., 1. - 2. * s.y / view.w, -(toward * tilt.x + w.y * tilt.y) / 260., 1.);
}`;
const FS = `
#extension GL_OES_standard_derivatives : enable
precision highp float;
varying vec3 vN, vW; varying vec2 vUV;
uniform sampler2D tex;
uniform vec4 cam, foot, cupAt; uniform vec2 tilt; uniform vec3 color; uniform float gloss, kind, under, deep;
float box(vec2 p, vec2 c, vec2 h) { vec2 d = abs(p - c) - h; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
float line(float v, float w) { float f = fwidth(v) + 1e-4; return 1. - smoothstep(w, w + f, abs(v)); }
void main() {
  if (kind > 6.5) { vec4 d = texture2D(tex, vUV); if (d.a < .01) discard; gl_FragColor = d; return; } // 조작부 그림
  vec3 n = normalize(vN), c = color;
  if (kind > 3.5 && kind < 5.5 && n.z > .5 && (kind < 4.5 || abs(vW.x) > foot.z * .6)) { // 세로 골
    float fade = 1. - smoothstep(.35, .8, fwidth(vW.x / .5)); n = normalize(n + vec3(sin(vW.x * 12.566) * .45 * fade, 0., 0.));
  }
  if (kind > 5.5) { vec2 q = vec2(fract(vW.z / 1.1), fract(vW.y / .62)); c *= 1. - .62 * step(.22, q.x) * step(.45, q.y); } // 옆면 바람 구멍
  float t = n.x * cam.y + n.z * cam.x;
  vec3 v = vec3(n.x * cam.x - n.z * cam.y, n.y * tilt.x - t * tilt.y, t * tilt.x + n.y * tilt.y);
  float shade = 1.;
  if (kind > .5 && kind < 1.5) { // 조리대 윗면: 정수기와 컵의 그림자
    if (color.r > color.b * 1.3) { float s = vW.z * 1.7 + sin(vW.x * .11 + vW.z * .5) * .8; c *= .97 + .035 * sin(s * 3.1) + .02 * sin(s * 11.); } // 나뭇결
    if (n.y > .5) {
      float d = box(vW.xz, foot.xy + vec2(.6, .8), foot.zw - 1.);
      shade *= 1. - .5 * exp(-max(d, 0.) * .42);
      shade *= 1. - cupAt.w * .42 * exp(-max(length(vW.xz - cupAt.xz) - 3., 0.) * .8);
      shade *= 1. - .22 * exp(-vW.z * .3);
    }
  } else if (kind > 1.5 && kind < 2.5) { // 벽 타일
    if (n.z > .5) {
      // 세로로 쌓은 타일(6×18cm)은 55cm까지, 그 위는 칠한 벽
      vec2 g = vec2(mod(vW.x + 3., 6.) - 3., mod(vW.y, 18.) - 9.);
      float grout = max(line(abs(g.x) - 3., .07), line(abs(g.y) - 9., .07)), tiled = step(vW.y, 54.);
      c = mix(vec3(.925, .93, .915), mix(c, c * .86, grout), tiled);
      c *= 1.3 - .13 * line(vW.y - 54., .12);
      float d = box(vW.xy, vec2(foot.x + 2., deep * .5), vec2(foot.z - 1., deep * .5 - 1.));
      shade *= 1. - .24 * exp(-max(d, 0.) * .2);
      shade *= 1. - .16 * exp(-max(vW.y, 0.) * .35);
    }
  } else if (kind > 2.5 && kind < 3.5) { // 서랍장 문 틈
    c *= 1.2;
    if (n.z > .5) c *= 1. - .35 * line(mod(vW.x + 22.5, 45.) - 22.5, .12);
    shade *= 1. - .35 * exp((vW.y + 4.) * .35);
  }
  if (under > 0. && vW.y < under) shade *= 1. - .4 * smoothstep(.1, .9, n.z) * (1. - smoothstep(0., deep * .42, under - vW.y)); // 머리 밑 그늘
  vec3 L = normalize(vec3(-.5, .72, .62));
  float key = max(dot(v, L), 0.), sky = .5 + .5 * v.y;
  vec3 lit = c * shade * (vec3(.5, .53, .55) + .2 * sky + vec3(.56, .53, .48) * key + vec3(.26, .26, .25) * max(dot(v, vec3(.83, .05, .55)) - .5, 0.) * 2.);
  vec3 r = reflect(vec3(0., 0., -1.), v);
  float soft = smoothstep(.25, .75, r.y) * (1. - smoothstep(.1, .85, abs(r.x + .3)));
  float edge = pow(1. - max(v.z, 0.), 3.);
  lit += gloss * shade * (.34 * soft + .3 * edge + .5 * pow(max(dot(r, L), 0.), 42.));
  lit = mix(lit, .8 + .17 * (1. - exp((.8 - lit) * 4.)), step(.8, lit)); // 밝은 면이 하얗게 날아가지 않게
  gl_FragColor = vec4(lit, 1.);
}`;

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const UP = [1, 0, 0, 0, 1, 0, 0, 0, 1];      // 세워 둔 도형
const FRONT = [1, 0, 0, 0, 0, 1, 0, 1, 0];   // 납작한 면이 앞(z)을 봄
const SIDE = [0, 1, 0, 1, 0, 0, 0, 0, 1];    // 납작한 면이 옆(x)을 봄

function roundBox() {
  const a = [], b = [], ix = [], N = 7;
  const lons = [], lats = [];
  for (let q = 0; q < 4; q++) for (let i = 0; i <= N; i++) { const t = (q + i / N) * Math.PI / 2, m = (q + 0.5) * Math.PI / 2; lons.push([Math.cos(t), Math.sin(t), Math.sign(Math.cos(m)), Math.sign(Math.sin(m))]); }
  for (const s of [-1, 1]) for (let i = 0; i <= N; i++) { const t = (s < 0 ? i / N - 1 : i / N) * Math.PI / 2; lats.push([Math.sin(t), Math.cos(t), s]); }
  const put = (o, l, cap) => { a.push(o[0], o[1], l[0], l[1]); b.push(o[2], l[2], o[3], cap); };
  const R = lons.length;
  put(lons[0], lats[0], 1);
  for (const l of lats) for (const o of lons) put(o, l, 0);
  put(lons[0], lats.at(-1), 1);
  const last = lats.length * R + 1;
  for (let i = 0; i < R; i++) {
    const j = (i + 1) % R;
    ix.push(0, 1 + i, 1 + j, last, last - R + i, last - R + j);
    for (let k = 0; k < lats.length - 1; k++) { const p = 1 + k * R; ix.push(p + i, p + j, p + R + i, p + j, p + R + j, p + R + i); }
  }
  return { a, b, ix };
}
function ringMesh() {
  const a = [], b = [], ix = [], U = 28, V = 10;
  for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) { const u = i / U * 2 * Math.PI, v = j / V * 2 * Math.PI; a.push(Math.cos(u), Math.sin(u), Math.sin(v), Math.cos(v)); b.push(0, 0, 0, 0); }
  for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const p = i * (V + 1) + j; ix.push(p, p + 1, p + V + 1, p + 1, p + V + 2, p + V + 1); }
  return { a, b, ix };
}

// 조작부 그림. 제품마다 버튼 배치가 다릅니다. 상표는 그리지 않습니다.
function drawPanel(ui, color, ratio) {
  const cv = document.createElement("canvas"); cv.width = cv.height = 512;
  const g = cv.getContext("2d"), H = 100, W = H * ratio, [r0, g0, b0] = rgb(color);
  g.scale(512 / W, 512 / H);
  const ink = r0 * 0.3 + g0 * 0.59 + b0 * 0.11 > 0.8 ? "#7f8886" : "#ffffff";
  const seg = { 3: "abcdg", 0: "abcdef", 1: "bc", 2: "abged", 5: "afgcd" };
  const digits = (text, x, y, s, c = ink) => { g.strokeStyle = c; g.lineWidth = s * 0.13; g.lineCap = "round"; g.beginPath(); [...text].forEach((ch, i) => { const X = x + i * s * 0.85, w = s * 0.5, m = { a: [0, 0, w, 0], b: [w, 0, w, s / 2], c: [w, s / 2, w, s], d: [0, s, w, s], e: [0, s / 2, 0, s], f: [0, 0, 0, s / 2], g: [0, s / 2, w, s / 2] }; for (const k of seg[ch]) { const [a, b, e, f] = m[k]; g.moveTo(X + a, y + b); g.lineTo(X + e, y + f); } }); g.stroke(); };
  const ring = (x, y, r, c = ink, lw = 1.6) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); };
  const dot = (x, y, r, c = ink) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const icon = (t, x, y, r = 4, c = ink) => {
    g.strokeStyle = c; g.lineWidth = r * 0.32; g.lineCap = g.lineJoin = "round"; g.beginPath();
    if (t === "drop") { g.moveTo(x, y - r); g.bezierCurveTo(x + r * 1.2, y + r * 0.3, x + r * 0.6, y + r, x, y + r); g.bezierCurveTo(x - r * 0.6, y + r, x - r * 1.2, y + r * 0.3, x, y - r); }
    if (t === "ice") for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3 + Math.PI / 6; g.moveTo(x - r * Math.cos(a), y - r * Math.sin(a)); g.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)); }
    if (t === "hot") for (const i of [-1, 0, 1]) { g.moveTo(x + i * r * 0.7, y - r); g.quadraticCurveTo(x + i * r * 0.7 + r * 0.5, y - r * 0.3, x + i * r * 0.7, y); g.quadraticCurveTo(x + i * r * 0.7 - r * 0.5, y + r * 0.5, x + i * r * 0.7, y + r); }
    if (t === "cup") { g.moveTo(x - r * 0.8, y - r); g.lineTo(x - r * 0.55, y + r); g.lineTo(x + r * 0.55, y + r); g.lineTo(x + r * 0.8, y - r); g.closePath(); }
    if (t === "lock") { g.rect(x - r * 0.75, y - r * 0.1, r * 1.5, r * 1.1); g.moveTo(x - r * 0.45, y - r * 0.1); g.arc(x, y - r * 0.3, r * 0.45, Math.PI, 0); }
    g.stroke(); g.fillStyle = c; g.globalAlpha = 0.6; g.fillRect(x - r * 0.9, y + r * 1.7, r * 1.8, r * 0.3); g.globalAlpha = 1;
  };
  const row = (list, y, r, spread = 0.2) => list.forEach((t, i) => icon(t, W / 2 + (i - (list.length - 1) / 2) * W * spread, y, r));
  const mid = W / 2;
  if (ui === "icon3") { digits("250", mid - 14, 22, 17); row(["hot", "drop", "ice", "cup"], 59, 4); ring(mid, 84, 7.5); }
  if (ui === "icon2") { digits("120", mid - 11, 27, 15); row(["hot", "drop", "ice", "cup"], 60, 4); dot(mid, 84, 3.4); }
  if (ui === "ice") { digits("120", mid - 11, 27, 15); row(["ice", "drop", "hot", "cup"], 58, 4); ring(mid, 82, 7); icon("drop", mid, 81, 3); }
  if (ui === "icestd" || ui === "icemax") { digits("1230", mid - 13, 31, 9); row(["ice", "drop", "hot", "drop", "ice", "cup"], 56, 2.6, 0.125); if (ui === "icestd") ring(mid, 80, 3.4, ink, 1); else for (const x of [0.28, 0.72]) ring(W * x, 80, 4, ink, 1); }
  if (ui === "megaice") { digits("120", mid - 7, 25, 10); icon("ice", W * 0.16, 28, 2.6); icon("cup", W * 0.84, 28, 2.6); row(["ice", "drop", "hot", "cup", "lock"], 57, 2.8, 0.16); dot(mid, 80, 1.8); }
  if (ui === "cuckoo") { icon("hot", W * 0.2, 25); digits("120", mid - 9, 18, 13); icon("cup", W * 0.8, 25); row(["cup", "drop", "ice", "lock"], 57, 4, 0.2); icon("drop", mid, 83, 5); }
  if (ui === "skplus") { g.fillStyle = "#16191a"; g.fillRect(mid - 27, 10, 54, 21); icon("ice", mid - 16, 18, 4, "#fff"); g.fillStyle = "#777"; g.fillRect(mid - 6, 13, 0.7, 15); digits("120", mid + 1, 14.5, 12, "#fff"); g.globalAlpha = 0.5; row(["ice", "drop", "hot", "cup"], 48, 3.5); g.globalAlpha = 1; g.strokeStyle = "#8ccbe6"; g.lineWidth = 1.8; g.beginPath(); g.roundRect(mid - 8, 69, 16, 16, 4); g.stroke(); }
  if (ui === "skmini") ring(mid, 27, 9, ink === "#ffffff" ? "#ffffff" : "#59636b", 1.8);
  if (ui === "lovely") { digits("120", mid - 10, 22, 14); row(["hot", "drop", "ice"], 56, 4, 0.22); g.fillStyle = "rgba(255,255,255,.28)"; g.fillRect(0, 77, W, 23); g.fillStyle = "rgba(0,0,0,.14)"; g.fillRect(0, 76.4, W, 0.7); dot(mid, 88, 3, ink === "#ffffff" ? ink : "#9aa09d"); }
  if (ui === "hyundai") { g.fillStyle = "#d3cfcb"; g.fillRect(0, 0, W, 100); g.strokeStyle = "#7f8886"; g.lineWidth = 1; g.beginPath(); g.roundRect(W * 0.17, 20, W * 0.66, 9, 4.5); g.stroke(); row(["ice", "drop", "hot"], 41, 3, 0.27); row(["lock", "cup", "drop"], 55, 3, 0.27); ring(mid, 80, 12, "#86b9ea", 2); }
  return cv;
}

export function createScene(canvas) {
  let gl, U, meshes, panelKey = "";
  function init() {
    gl = canvas.getContext("webgl", { antialias: true, alpha: true });
    if (!gl || !gl.getExtension("OES_standard_derivatives")) return false;
    const pr = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(pr, s); }
    gl.bindAttribLocation(pr, 0, "a"); gl.bindAttribLocation(pr, 1, "b"); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return false;
    gl.useProgram(pr);
    U = new Proxy({}, { get: (o, k) => (k in o ? o[k] : (o[k] = gl.getUniformLocation(pr, k))) });
    const load = (m) => {
      const buf = (data) => { const x = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, x); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); return x; };
      const a = buf(m.a), b = buf(m.b), ix = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ix); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(m.ix), gl.STATIC_DRAW);
      return { a, b, ix, n: m.ix.length };
    };
    meshes = [load(roundBox()), load(ringMesh())];
    gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1); gl.enable(gl.DEPTH_TEST);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); panelKey = "";
    return true;
  }
  function use(m) {
    gl.bindBuffer(gl.ARRAY_BUFFER, m.a); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, m.b); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ix);
  }
  // 부품 하나. half는 도형 자신의 축 기준 반쪽 크기, R은 큰 모서리, r은 테두리 둥글기
  function part(at, half, R, r, color, { gloss = 0, kind = 0, M = UP, taper = 0, under = 0, ring = 0 } = {}) {
    gl.uniform3fv(U.T, at); gl.uniform3fv(U.half_, half); gl.uniform2f(U.rad, R, r); gl.uniformMatrix3fv(U.M, false, M);
    gl.uniform3fv(U.color, rgb(color)); gl.uniform1f(U.gloss, gloss); gl.uniform1f(U.kind, kind); gl.uniform1f(U.taper, taper); gl.uniform1f(U.under, under); gl.uniform1f(U.ring, ring);
    gl.drawElements(gl.TRIANGLES, meshes[ring].n, gl.UNSIGNED_SHORT, 0);
  }
  function panel(ui, color, ratio) {
    const key = ui + color; if (key === panelKey) return; panelKey = key;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, drawPanel(ui, color, ratio)); gl.generateMipmap(gl.TEXTURE_2D);
  }
  let ok = init();
  function draw(s) {
    if (!ok || gl.isContextLost()) return;
    const { W, H, r, C, S, k, ox, oy, w, d, h, counter, gap, cup, look: L, color, bare } = s;
    if (canvas.width !== Math.round(W * r) || canvas.height !== Math.round(H * r)) { canvas.width = Math.round(W * r); canvas.height = Math.round(H * r); }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(...(bare ? [0, 0, 0, 0] : [...rgb("#f3f4f1"), 1])); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform4f(U.cam, C, S, k, counter / 2); gl.uniform4f(U.view, ox, oy, W, H); gl.uniform2f(U.tilt, s.cf, s.sf);
    const z0 = gap, zc = gap + d / 2, z1 = gap + d;
    gl.uniform4f(U.foot, 0, zc, w / 2, d / 2); gl.uniform4f(U.cupAt, 0, 0, cup.z, cup.ground); gl.uniform1f(U.deep, h);
    use(meshes[0]);
    // 부엌: 벽, 서랍장, 조리대
    const reach = 95 * C + (w / 2 + 6) * Math.abs(S);
    if (!bare) {
    part([0, 50, -2.5], [reach, 130, 2.5], 0.05, 0.05, "#dfe2dd", { kind: 2, gloss: 0.05 });
    part([0, -44, (counter - 3) / 2], [reach - 0.3, 40, (counter - 3) / 2], 0.2, 0.2, "#eceae5", { kind: 3 });
    part([0, -2, counter / 2], [reach, 2, counter / 2], 0.5, 0.5, "#d3a878", { kind: 1, gloss: 0.08 });
    const rest = counter - z1;
    if (rest > 0.2) part([0, 0.03, z1 + rest / 2], [w / 2, 0.05, rest / 2], 0.05, 0.02, "#f6f1e6", { kind: 1 });
    }
    // 정수기. 폭·깊이·높이는 실제 크기, 겉모양은 판매 사진을 보고 어림해 그림
    const stem = d * L.stem, neck = h * (1 - L.head), R = L.round ?? 1.1, th = h * 0.05, zs = z0 + stem, body = L.side ?? color;
    const g1 = L.metal ? 0.9 : 0.45, dim = (c, m) => "#" + rgb(c).map((v) => Math.round(Math.min(1, v * m) * 255).toString(16).padStart(2, "0")).join("");
    for (const [x, z] of [[-1, 3], [1, 3], [-1, d - 3], [1, d - 3]]) part([x * (w / 2 - 2.2), 0.3, z0 + z], [0.9, 0.3, 0.9], 0.9, 0.1, "#2a2d2c");
    part([0, h / 2 + 0.25, z0 + stem / 2], [w / 2, h / 2 - 0.25, stem / 2], R, 0.45, body, { gloss: g1 });
    // 앞판
    part([0, h / 2 + 0.25, zs - 0.6], [w / 2 + 0.02, h / 2 - 0.23, 0.72], Math.min(R, 0.7), 0.35, color, { gloss: g1, under: neck, kind: L.ribs === "all" ? 4 : L.ribs === "edge" ? 5 : 0 });
    // 물받이: 얇은 판과 물 빠지는 구멍
    const tz = (zs + z1) / 2 - 0.5, td = (z1 - zs) / 2 + 0.5;
    part([0, 0.5 + th / 2, tz], [w / 2, th / 2, td], 0.9, 0.3, dim(color, 0.94), { gloss: g1 });
    part([0, 0.5 + th, tz + 0.5], [w / 2 - 1, 0.06, td - 1.3], 0.7, 0.04, dim(color, 0.84), { gloss: g1 });
    part([0, 0.56 + th, tz + 0.6], [1.7, 0.06, 0.8], 0.8, 0.04, "#2a2f2d", { gloss: 0.3 });
    // 머리: 폭 전체로 나온 것과 가운데만 나온 것
    const hw = L.block ? w * L.block / 2 : w / 2, top = h * (1 - (L.top ?? 0)) - (L.block && !L.top ? 0.05 : 0), zf = z0 + d * (L.reach ?? 1), back = L.block ? zs - 1 : z0, hh = (top - neck) / 2, hy = (top + neck) / 2;
    part([0, hy, (back + zf) / 2], [hw + (L.block ? 0 : 0.03), hh, (zf - back) / 2], L.block ? 0.8 : R, 0.45, color, { gloss: g1 });
    if (L.block && !L.top) part([0, neck, zs + 0.13], [w / 2 - 0.1, 0.05, 0.02], 0.02, 0.01, dim(color, 0.6));
    if (!L.block) for (const x of [-1, 1]) part([x * (w / 2 + 0.03), hy, zs - 0.6], [hh - 0.4, 0.02, 0.05], 0.05, 0.01, dim(color, 0.62), { M: SIDE });
    if (L.lip) part([0, neck + 0.1, zf - 0.6], [w / 2 - 1.2, 0.25, 0.75], 0.3, 0.15, "#8d9496", { gloss: 1 });
    // 물 나오는 꼭지
    const nz = Math.min(zf - 2.4, (zs + zf) / 2 + 0.6);
    if (L.nozzle) { part([0, neck - 0.2, nz], [1.7, 0.35, 1.7], 1.7, 0.15, "#b9bfc0", { gloss: 1 }); part([0, neck - 1.2, nz], [0.95, 1, 0.95], 0.95, 0.2, "#a7aeb0", { gloss: 1 }); }
    else part([0, neck - 0.45, nz], [w * 0.21, 0.6, 1.5], 0.4, 0.2, dim(color, 1.08), { gloss: 0.9 });
    // 옆면 바람 구멍
    if (L.vent !== "none") for (const x of [-1, 1]) { const low = L.vent === "low"; part([x * w / 2, low ? h * 0.3 : h * 0.5, z0 + (low ? stem * 0.36 : 2.4)], [low ? h * 0.075 : h * 0.4, 0.03, low ? stem * 0.24 : 1.1], 0.05, 0.01, body, { M: SIDE, kind: 6 }); }
    // 조작부
    panel(L.ui, color, hw / hh);
    gl.enable(gl.BLEND); part([0, hy, zf + 0.03], [hw - 0.35, 0.02, hh - 0.35], 0.02, 0.01, "#ffffff", { M: FRONT, kind: 7 }); gl.disable(gl.BLEND);
    if (L.ui === "hyundai") for (const x of [-1, 1]) for (const [y, z, hy2, hz] of [[0.6, 0.12, 0.32, 0.05], [0.6, 0.62, 0.32, 0.05]]) part([x * w / 2, h * y, z0 + stem * z], [h * hy2, 0.03, hz], 0.04, 0.01, dim(color, 0.72), { M: SIDE });
    // 벽으로 가는 호스: 틈이 필요한 까닭
    if (gap > 0.5 && !bare) for (const x of [-2, 2]) part([x, h * 0.16, gap / 2 + 0.4], [0.6, gap / 2 + 0.4, 0.6], 0.6, 0.1, x < 0 ? "#8fb4c4" : "#eceeea", { M: FRONT, gloss: 0.4 });
    // 컵
    if (cup.show) {
      const t = cup.tilt, ct = Math.cos(t), st = Math.sin(t), q = Math.SQRT1_2;
      // 손잡이가 앞과 옆 어디서나 보이게 45도 돌리고, 앞(z)으로 넘어뜨림
      const M = [q, -st * q, ct * q, 0, ct, st, -q, -st * q, ct * q];
      const at = (x, y, z) => [M[0] * x + M[3] * y + M[6] * z, cup.y + 4.6 + M[1] * x + M[4] * y + M[7] * z, cup.z + M[2] * x + M[5] * y + M[8] * z];
      part(at(0, 0, 0), [3.7, 4.5, 3.7], 3.7, 0.35, "#d8492c", { M, gloss: 0.6, taper: 0.07 });
      part(at(0, 4.46, 0), [3.55, 0.1, 3.55], 3.55, 0.05, "#7c2415", { M });
      use(meshes[1]); part(at(4, 0.2, 0), [1, 1, 1], 2.1, 0.5, "#d8492c", { M, gloss: 0.6, ring: 1 });
    }
  }
  return { get ok() { return ok; }, draw, onRestore(fn) {
    canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
    canvas.addEventListener("webglcontextrestored", () => { ok = init(); fn(); });
  } };
}
