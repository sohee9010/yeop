import { createScene } from "./scene.js";
import { ROOM, fit } from "./fit.js";
const $ = (id) => document.getElementById(id);
const D = JSON.parse($("data").textContent);
const up = document.body.dataset.up;
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
const url = new URL(location.href);
const num = (v, lo, hi) => (v !== null && v !== "" && +v >= lo && +v <= hi ? +v : null);
let p = D.products.find((x) => x.id === D.now);
let counter = num(url.searchParams.get("c"), 40, 75) ?? num(store.get("counter"), 40, 75) ?? 60;
let gap = num(url.searchParams.get("g"), 0, 12) ?? num(store.get("gap"), 0, 12) ?? 5;
let yaw = 0, touched = false, shade = 0;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const n1 = (v) => (Math.round(v * 10) / 10).toString();
const left = () => counter - gap - p.d / 10;

/* ---------- 그림: 정수기는 scene.js가, 치수선과 화살표는 위에 겹친 캔버스가 그립니다. 단위는 cm ---------- */
const cv = $("scene"), g = cv.getContext("2d"), scene = createScene($("gl"));
const INK = "#14231d", TAPE = "#f4c21b", RED = "#d8391c", CUP = 4.2;
const cup = { state: "stand", y: 0, tilt: 0, push: 0, t0: 0 };
const side = () => Math.abs(yaw) >= 45;
const css = getComputedStyle(cv);
function draw() {
  const W = cv.clientWidth, H = cv.clientHeight, r = Math.min(devicePixelRatio || 1, 2);
  if (!W || !H) return;
  if (cv.width !== Math.round(W * r) || cv.height !== Math.round(H * r)) { cv.width = Math.round(W * r); cv.height = Math.round(H * r); }
  g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, W, H);
  const t = (yaw * Math.PI) / 180, f = 0.19, C = Math.cos(t), S = Math.sin(t), A = Math.abs(S), cf = Math.cos(f), sf = Math.sin(f);
  const w = p.w / 10, d = p.d / 10, h = p.h / 10, zMid = counter / 2, z0 = gap, z1 = gap + d, rest = counter - z1;
  // 제목 아래부터 앞·옆 단추 위까지에 들어가는 크기
  const head = $("say").offsetTop + $("say").offsetHeight, k = Math.max(1.5, Math.min(W / 82, (H - head - 206) / (h + 5)));
  const ox = W / 2 + zMid * S * k, oy = H - 146 + zMid * C * sf * k * 0.2;
  const P = (x, y, z) => [ox + (x * C - z * S) * k, oy - (y * cf - (x * S + z * C - zMid * C) * sf) * k];
  scene.draw({ W, H, r, C, S, cf, sf, k, ox, oy, w, d, h, counter, gap, look: p.look, color: p.look.colors[shade][1], cup: { show: cup.state !== "gone", y: cup.y, z: z1 + CUP + cup.push, tilt: cup.tilt, ground: cup.state === "stand" ? 1 : 0 } });
  if (!scene.ok) { // WebGL이 없는 기기: 크기만 맞는 간단한 그림
    const quad = (c, ...q) => { g.beginPath(); q.forEach((v, i) => g[i ? "lineTo" : "moveTo"](...P(...v))); g.closePath(); g.fillStyle = c; g.fill(); };
    const x = S < 0 ? -w / 2 : w / 2, far = 60 * C + w;
    g.fillStyle = "#123f32"; g.fillRect(0, 0, W, H);
    quad("#e4e2da", [-far, 0, 0], [far, 0, 0], [far, 0, counter], [-far, 0, counter]); quad("#b9b7ae", [x, 0, 0], [x, 0, counter], [x, -4, counter], [x, -4, 0]);
    quad("#fff", [-w / 2, h, z0], [w / 2, h, z0], [w / 2, h, z1], [-w / 2, h, z1]); quad("#c9ccc8", [x, 0, z0], [x, h, z0], [x, h, z1], [x, 0, z1]); quad("#eeeeea", [-w / 2, 0, z1], [w / 2, 0, z1], [w / 2, h, z1], [-w / 2, h, z1]);
  }
  // 줄자: 1cm마다 눈금, 5cm마다 긴 눈금. 가운데에 숫자표를 답니다.
  const size = Math.max(17, Math.min(26, W / 19));
  const tape = (a, b, cm, text, bg, fg, lift, alpha) => {
    if (alpha <= 0.02) return; g.globalAlpha = Math.min(1, alpha);
    const A0 = P(...a), B0 = P(...b), [x1, y1] = A0[0] < B0[0] ? A0 : B0, [x2, y2] = A0[0] < B0[0] ? B0 : A0, dx = x2 - x1, T = 11;
    if (dx > 3) {
      g.fillStyle = TAPE; g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x1, y1 - T); g.lineTo(x2, y2 - T); g.lineTo(x2, y2); g.lineTo(x1, y1); g.closePath(); g.fill(); g.stroke();
      if (dx / cm > 2.4) { g.lineWidth = 1; g.beginPath(); for (let i = 1; i < cm; i++) { const x = x1 + dx * i / cm, y = y1 + (y2 - y1) * i / cm; g.moveTo(x, y); g.lineTo(x, y - (i % 5 ? 4 : 8)); } g.stroke(); }
    }
    g.font = `900 ${size}px ${css.fontFamily}`; g.textAlign = "center"; g.textBaseline = "middle";
    const tw = g.measureText(text).width + 18, th = size * 1.5, x = Math.max(tw / 2 + 8, Math.min(W - tw / 2 - 8, (x1 + x2) / 2)), y = (y1 + y2) / 2 - T - lift - th / 2;
    g.fillStyle = bg; g.fillRect(x - tw / 2, y - th / 2, tw, th); g.fillStyle = fg; g.fillText(text, x, y + 1);
    g.globalAlpha = 1;
  };
  const near = S < 0 ? -w / 2 : w / 2;
  tape([-w / 2, h + 1.2, z0], [w / 2, h + 1.2, z0], w, `폭 ${n1(w)}cm`, "#fff", INK, 5, 1 - A * 1.8);
  tape([near, h + 1.2, z0], [near, h + 1.2, z1], d, `깊이 ${n1(d)}cm`, TAPE, INK, 5, (A - 0.3) * 3);
  if (A > 0.8) { // 남는 자리는 조리대 옆면에 적습니다
    const [xa, ya] = P(near, -4.6, rest > 0 ? z1 : counter), [xb] = P(near, -4.6, rest > 0 ? counter : z1), text = rest > 0 ? `남는 자리 ${n1(rest)}cm` : `${n1(-rest)}cm 튀어나옴`, bad = rest < 10;
    g.globalAlpha = Math.min(1, (A - 0.8) * 5); g.strokeStyle = bad ? RED : "#fff"; g.lineWidth = 3; g.beginPath(); g.moveTo(xa, ya + 1); g.lineTo(xa, ya + 9); g.lineTo(xb, ya + 9); g.lineTo(xb, ya + 1); g.stroke();
    g.font = `900 ${size * 0.9}px ${css.fontFamily}`; g.textAlign = "center"; g.textBaseline = "middle";
    const tw = g.measureText(text).width + 16, x = Math.max(tw / 2 + 8, Math.min(W - tw / 2 - 8, (xa + xb) / 2)), y = ya + 12 + size * 0.7;
    g.fillStyle = bad ? RED : "#fff"; g.fillRect(x - tw / 2, y - size * 0.68, tw, size * 1.36); g.fillStyle = bad ? "#fff" : INK; g.fillText(text, x, y + 1); g.globalAlpha = 1;
  }
  // 처음 한 번, 돌릴 수 있다는 화살표를 정수기 둘레에 그립니다.
  if (!touched) {
    const [cx, cy] = P(0, 10, z0 + d / 2), rx = (w / 2 + 11) * k, ry = rx * 0.34;
    for (const s of [-1, 1]) {
      const a0 = Math.PI / 2 - s * 0.66, a1 = Math.PI / 2 - s * 1.62, x = cx + rx * Math.cos(a1), y = cy + ry * Math.sin(a1);
      g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, a0, a1, s > 0); g.moveTo(x - 8, y + 9); g.lineTo(x, y - 1); g.lineTo(x + 8, y + 9);
      g.lineCap = g.lineJoin = "round"; g.strokeStyle = INK; g.lineWidth = 9; g.stroke(); g.strokeStyle = TAPE; g.lineWidth = 4.5; g.stroke();
    }
    g.lineCap = "butt";
  }
}

/* ---------- 소리와 컵: 자리가 모자라면 컵이 떨어집니다 ---------- */
let audio = null, quiet = store.get("quiet") === "1";
function wake() { if (quiet) return; try { audio ??= new (window.AudioContext || window.webkitAudioContext)(); if (audio.state !== "running") audio.resume(); } catch {} }
function ping(freq, when, len, vol) {
  if (quiet || audio?.state !== "running") return;
  const o = audio.createOscillator(), v = audio.createGain(), s = audio.currentTime + when;
  o.frequency.value = freq; v.gain.setValueAtTime(vol, s); v.gain.exponentialRampToValueAtTime(0.0001, s + len);
  o.connect(v).connect(audio.destination); o.start(s); o.stop(s + len);
}
const clatter = () => { [[0, 1], [0.13, 0.6], [0.22, 0.4], [0.28, 0.22]].forEach(([t, v], i) => [1130, 1790, 2870, 4210].forEach((f, j) => ping(f * (1 + i * 0.03), t, 0.16 - j * 0.025, (0.09 * v) / (j + 1)))); if (!quiet && touched) navigator.vibrate?.([25, 90, 15]); };
const thud = () => { ping(150, 0, 0.09, 0.22); ping(95, 0, 0.12, 0.2); };
function dropCup() {
  if (calm) { cup.state = "gone"; return; }
  cup.state = "fall"; const s = performance.now(); cup.t0 = s; let heard = false;
  const step = (now) => {
    if (cup.state !== "fall" || cup.t0 !== s) return;
    const t = Math.max(0, now - s) / 1000, a = Math.max(0, t - 0.22);
    cup.tilt = 1.6 * t + 7 * a; cup.push = 5 * t + 16 * a; cup.y = -330 * a * a;
    if (t > 0.62 && !heard) { heard = true; clatter(); }
    if (t > 0.8) cup.state = "gone";
    draw(); if (cup.state === "fall") requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function checkCup() {
  const fits = left() >= CUP;
  if (!fits && cup.state === "stand") dropCup();
  if (fits && cup.state !== "stand") Object.assign(cup, { state: "stand", y: 0, tilt: 0, push: 0 });
}

// [큰 글씨, 설명]
function verdict() {
  const rest = left(), out = `벽에서 ${gap}cm 띄우면 앞으로 ${n1(gap + p.d / 10)}cm까지 나옵니다. `;
  if (!side()) return [`앞에서는 폭 ${n1(p.w / 10)}cm`, p.widthOnly ? `폭을 적은 AI 답 ${p.width}건 중 ${p.widthOnly}건은 여기까지만 말했습니다.` : "옆으로 돌리면 깊이가 보입니다."];
  if (rest < 0) return [`조리대 밖으로 ${n1(-rest)}cm`, out + "이 자리에는 놓을 수 없습니다."];
  const big = `앞에 ${n1(rest)}cm 남습니다`;
  if (rest < CUP) return [big, out + "컵을 놓으면 떨어집니다."];
  if (rest < 10) return [big, out + "컵 하나 내려놓기도 빠듯합니다."];
  if (rest < 25) return [big, out + "컵은 놓고, 도마는 옆자리를 써야 합니다."];
  return [big, out + "작은 도마까지 놓입니다."];
}
function showFit() {
  const { all, good, need } = fit(D.products, counter, gap);
  $("fitHead").textContent = good.length === all.length ? `우리 집에 ${all.length}개 모두 맞습니다` : good.length ? `우리 집에 맞는 정수기 ${good.length}개` : "맞는 정수기가 없습니다";
  $("fitNote").textContent = good.length ? `조리대 ${counter}cm, 벽 틈 ${gap}cm에서 앞에 ${ROOM}cm 이상 남는 것을 셌습니다.` : `가장 짧은 ${all[0].name}도 조리대가 ${n1(need)}cm는 되어야 컵 놓을 ${ROOM}cm가 남습니다.`;
  for (const x of all) {
    const a = $("lineup").querySelector(`[data-id="${x.id}"]`), ok = x.rest >= ROOM;
    a.classList.toggle("no", !ok); a.querySelector("em").textContent = x.rest >= 0 ? `앞에 ${n1(x.rest)}cm` : `${n1(-x.rest)}cm 넘침`;
  }
  // 지금 정수기가 안 맞으면 바로 바꿔 세울 것을 권합니다.
  const b = $("better"), show = side() && left() < ROOM && good.length > 0;
  b.hidden = !show; if (show) { b.dataset.id = good[0].id; b.textContent = `${good[0].name} 세워 보기 (앞에 ${n1(good[0].rest)}cm)`; }
}
function update() {
  $("counterOut").textContent = `${counter}cm`; $("gapOut").textContent = `${gap}cm`;
  $("counter").value = counter; $("gap").value = gap; $("yaw").value = -yaw; $("yaw").setAttribute("aria-valuetext", `${Math.round(Math.abs(yaw))}도 돌림`);
  $("toFront").setAttribute("aria-pressed", !side()); $("toSide").setAttribute("aria-pressed", side());
  const [big, more] = verdict();
  if ($("big").textContent !== big) $("big").textContent = big;
  if ($("more").textContent !== more) $("more").textContent = more;
  $("verdict").classList.toggle("bad", side() && left() < ROOM);
  showFit();
  checkCup(); draw();
}
$("toFront").onclick = () => { touched = true; turnTo(0); };
$("toSide").onclick = () => { touched = true; if (!side()) turnTo(yaw < 0 ? -90 : 90); else turnTo(Math.sign(yaw) * 90); };
let turning = 0;
function turnTo(v) {
  const me = ++turning;
  if (calm) { yaw = v; return update(); }
  const from = yaw, s = performance.now();
  const step = (now) => { if (me !== turning) return; const q = Math.max(0, Math.min(1, (now - s) / 700)); yaw = from + (v - from) * (1 - (1 - q) ** 3); update(); if (q < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

// 손이 간 만큼만 돌고, 놓으면 그 자리에 섭니다. 왼쪽으로 끌면 왼쪽으로, 오른쪽으로 끌면 오른쪽으로 돕니다.
function setYaw(v) {
  const was = Math.abs(yaw); turning++; touched = true;
  yaw = Math.max(-90, Math.min(90, v));
  if (was < 90 && Math.abs(yaw) === 90) thud();
  update();
}
$("yaw").addEventListener("input", (e) => setYaw(-e.target.value));
let grab = null;
cv.addEventListener("pointerdown", (e) => { if (!e.isPrimary) return; turning++; grab = e.clientX; cv.setPointerCapture(e.pointerId); });
cv.addEventListener("pointermove", (e) => { if (grab === null || !e.isPrimary || e.clientX === grab) return; const by = grab - e.clientX; grab = e.clientX; setYaw(yaw + by * 90 / Math.min(230, cv.clientWidth * 0.5)); });
for (const ev of ["pointerup", "pointercancel"]) cv.addEventListener(ev, () => (grab = null));
$("counter").addEventListener("input", (e) => { counter = +e.target.value; store.set("counter", counter); touched = true; if (!side()) turnTo(yaw < 0 ? -90 : 90); update(); });
$("gap").addEventListener("input", (e) => { gap = +e.target.value; store.set("gap", gap); touched = true; if (!side()) turnTo(yaw < 0 ? -90 : 90); update(); });
for (const ev of ["pointerup", "keydown", "touchend"]) addEventListener(ev, wake, { passive: true });
const soundText = () => { $("sound").setAttribute("aria-pressed", !quiet); $("sound").title = quiet ? "소리 켜기" : "소리 끄기"; };
$("sound").onclick = () => { quiet = !quiet; store.set("quiet", quiet ? "1" : "0"); soundText(); wake(); };
soundText();
/* ---------- 제품과 색 고르기 ---------- */
function swatches() {
  const box = $("colors"), list = p.look.colors; box.textContent = "";
  $("colorName").textContent = list[shade][0];
  if (list.length > 1) list.forEach(([name, hex], i) => {
    const b = document.createElement("button"); b.type = "button"; b.style.setProperty("--c", hex); b.setAttribute("aria-label", name); b.setAttribute("aria-pressed", i === shade);
    b.onclick = () => { shade = i; for (const [j, x] of [...box.children].entries()) x.setAttribute("aria-pressed", j === i); $("colorName").textContent = name; draw(); }; box.append(b);
  });
}
function choose(id) {
  const a = $("lineup").querySelector(`[data-id="${id}"]`);
  p = D.products.find((x) => x.id === id); shade = 0; touched = true;
  for (const x of $("lineup").querySelectorAll("a")) x === a ? x.setAttribute("aria-current", "true") : x.removeAttribute("aria-current");
  $("claim").innerHTML = p.claim; $("src").innerHTML = `<a href="${p.gr}">GenRank.com에서 ${p.name} 보기</a>, 측정 주 ${D.span}`;
  $("quotes").innerHTML = '<button id="load">AI 답 원문 보기</button>'; $("load").onclick = quotes;
  document.querySelector("h1").className = "name"; document.querySelector("h1").innerHTML = `${p.name},<br>옆에서 보면?`; $("sub").textContent = `폭 ${n1(p.w / 10)}cm, 높이 ${n1(p.h / 10)}cm`;
  cv.setAttribute("aria-label", `${p.name}, 폭 ${n1(p.w / 10)}cm, 깊이 ${n1(p.d / 10)}cm`); swatches(); update();
}
$("lineup").addEventListener("click", (e) => {
  const a = e.target.closest("a"); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault(); choose(a.dataset.id);
});
$("better").onclick = (e) => { choose(e.currentTarget.dataset.id); const a = $("lineup").querySelector("[aria-current]"); $("lineup").scrollLeft = a.offsetLeft - 20; $("toSide").focus({ preventScroll: true }); };
swatches();
{ const l = $("lineup"), a = l.querySelector("[aria-current]"); if (a) l.scrollLeft = a.offsetLeft - 20; }

/* ---------- AI 답 원문: 느림, 실패, 빈 결과를 저마다 알립니다 ---------- */
async function quotes() {
  const box = $("quotes"), id = p.id, say = (t, again) => { box.innerHTML = `<p>${t}</p>${again ? '<button id="load">다시 부르기</button>' : ""}`; if (again) $("load").onclick = quotes; };
  say("AI 답을 부르는 중입니다.");
  const slow = setTimeout(() => say("3초가 넘었습니다. 연결이 느린 것 같아요. 조금만 더 기다려 주세요."), 3000);
  const stop = new AbortController(), cut = setTimeout(() => stop.abort(), 15000);
  try {
    const force = url.searchParams.get("state");
    if (force === "slow") await new Promise((r) => setTimeout(r, 4500));
    const res = await fetch(`${up}quotes/${force === "error" ? "none" : id}.json`, { signal: stop.signal });
    if (!res.ok) throw new Error(res.status);
    const list = force === "empty" ? [] : await res.json();
    if (id !== p.id) return;
    if (!list.length) return say("크기 숫자가 적힌 답이 없습니다. 이 제품을 추천하면서 폭도 깊이도 말하지 않았습니다.");
    box.textContent = "";
    for (const q of list) {
      const el = document.createElement("blockquote"), a = document.createElement("a"), t = document.createElement("p"), m = document.createElement("p");
      t.textContent = `“${q.quote}”`; m.className = "src";
      m.append(`${q.ai}, 측정 주 ${q.week}. ${q.depth ? "깊이도 말함" : "깊이는 말하지 않음"}. `); a.href = `https://www.genrank.com/ko-kr/q/${q.slug}`; a.textContent = q.question; m.append(a);
      if (!q.depth) el.className = "miss"; el.append(t, m); box.append(el);
    }
  } catch { say("AI 답을 부르지 못했습니다. 위의 크기 계산은 그대로 쓸 수 있어요.", true); }
  finally { clearTimeout(slow); clearTimeout(cut); }
}
$("load").onclick = quotes;

/* ---------- 이어서 할 일 ---------- */
const toast = (t) => { $("toast").textContent = t; };
async function copy(text, ok) { try { await navigator.clipboard.writeText(text); toast(ok); } catch { prompt("길게 눌러 복사하세요", text); } }
const link = () => `${D.site.startsWith("http") && location.hostname !== "localhost" ? location.origin + new URL(up, location.href).pathname : D.site + "/"}p/${p.id}/?c=${counter}&g=${gap}`;
$("share").onclick = async () => {
  const text = `${p.name}: 폭 ${n1(p.w / 10)}cm, 깊이 ${n1(p.d / 10)}cm. 조리대 ${counter}cm면 앞에 ${n1(left())}cm 남아요.`;
  if (navigator.share) { try { return await navigator.share({ title: "옆에서 보면", text, url: link() }); } catch (e) { if (e.name === "AbortError") return; } }
  copy(`${text}\n${link()}`, "결과와 주소를 복사했습니다. 같이 쓸 사람에게 붙여 넣으세요.");
};
$("memo").onclick = () => copy(`[${p.name} ${p.model} 설치 문의]\n- 조리대 깊이: ${counter}cm\n- 제품 깊이: ${n1(p.d / 10)}cm\n1. 호스와 전원 때문에 벽에서 몇 cm 띄워야 하나요?\n2. 조리대에 구멍을 뚫지 않고 설치할 수 있나요?\n3. 필터는 앞에서 빼나요, 옆이나 뒤에서 빼나요?`, "질문 3개를 복사했습니다. 상담 창에 붙여 넣으세요.");
$("print").onclick = () => {
  // A4 두 장에 실제 크기로 나눠 찍고 이어 붙입니다.
  const w = Math.min(p.w, 200), half = p.d / 2, part = (i) => `<section><svg width="${w}mm" height="${half}mm" viewBox="0 0 ${w} ${half}"><rect x=".5" y="${i ? -5 : 0.5}" width="${w - 1}" height="${half + 4.5}" fill="none" stroke="#000"/><path d="M0 ${i ? 0 : half}H${w}" stroke="#000" stroke-dasharray="4 3"/><text x="${w / 2}" y="${half / 2}" text-anchor="middle" font-size="9" font-weight="700">${i ? "앞쪽" : "벽쪽"}</text><text x="${w / 2}" y="${half / 2 + 11}" text-anchor="middle" font-size="5">${p.name} ${p.w}×${p.d}mm</text><path d="M10 ${half - 14}h100M10 ${half - 17}v6M110 ${half - 17}v6" stroke="#000"/><text x="60" y="${half - 17}" text-anchor="middle" font-size="4">이 선이 10cm인지 재 보세요 (인쇄 배율 100%)</text></svg></section>`;
  const old = document.getElementById("sheet"); old?.remove();
  const s = document.createElement("div"); s.id = "sheet"; s.innerHTML = part(0) + part(1); document.body.append(s);
  toast("배율을 100%(실제 크기)로 두고 인쇄한 뒤, 점선끼리 이어 조리대에 놓아 보세요."); window.print();
};

new ResizeObserver(draw).observe(cv);
scene.onRestore(draw);
document.fonts?.ready.then(draw);
if (url.searchParams.has("c")) { touched = true; yaw = 90; }
update();
