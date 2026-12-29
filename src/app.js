import { createScene } from "./scene.js";
import { ROOM, a4, fit, swap } from "./fit.js";
const $ = (id) => document.getElementById(id);
const D = JSON.parse($("data").textContent);
const up = document.body.dataset.up;
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
const url = new URL(location.href);
const num = (v, lo, hi) => (v !== null && v !== "" && +v >= lo && +v <= hi ? +v : null);
let p = D.products.find((x) => x.id === D.now);
let counter = num(url.searchParams.get("c"), 40, 75) ?? num(store.get("counter"), 40, 75) ?? 60;
const saved = counter;
let gap = num(url.searchParams.get("g"), 0, 12) ?? num(store.get("gap"), 0, 12) ?? 5;
const back = !url.searchParams.has("c") && num(store.get("counter"), 40, 75) !== null; // 전에 조리대를 맞춘 적이 있는 사람
let yaw = 0, touched = false, shade = 0, iceOnly = false;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const n1 = (v) => (Math.round(v * 10) / 10).toString();
const left = () => counter - gap - p.d / 10;

/* ---------- 그림: 정수기는 scene.js가, 치수선과 숫자는 위에 겹친 캔버스가 그립니다. 단위는 cm ---------- */
const cv = $("scene"), g = cv.getContext("2d"), scene = createScene($("gl"));
const INK = "#1f2321", RED = "#d23d1f", CUP = 4.2;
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
  const head = $("say").offsetTop + $("say").offsetHeight, k = Math.max(1.5, Math.min(W / 82, (H - head - 206) / (h + 4 + w * sf)));
  const ox = W / 2 + zMid * S * k, oy = H - 146 + zMid * C * sf * k * 0.2;
  const P = (x, y, z) => [ox + (x * C - z * S) * k, oy - (y * cf - (x * S + z * C - zMid * C) * sf) * k];
  scene.draw({ W, H, r, C, S, cf, sf, k, ox, oy, w, d, h, counter, gap, look: p.look, color: p.look.colors[shade][1], cup: { show: cup.state !== "gone", y: cup.y, z: z1 + CUP + cup.push, tilt: cup.tilt, ground: cup.state === "stand" ? 1 : 0 } });
  if (!scene.ok) { // WebGL이 없는 기기: 크기만 맞는 간단한 그림
    const quad = (c, ...q) => { g.beginPath(); q.forEach((v, i) => g[i ? "lineTo" : "moveTo"](...P(...v))); g.closePath(); g.fillStyle = c; g.fill(); };
    const x = S < 0 ? -w / 2 : w / 2, far = 60 * C + w;
    g.fillStyle = "#f3f4f1"; g.fillRect(0, 0, W, H);
    quad("#e4e2da", [-far, 0, 0], [far, 0, 0], [far, 0, counter], [-far, 0, counter]); quad("#b9b7ae", [x, 0, 0], [x, 0, counter], [x, -4, counter], [x, -4, 0]);
    quad("#fff", [-w / 2, h, z0], [w / 2, h, z0], [w / 2, h, z1], [-w / 2, h, z1]); quad("#c9ccc8", [x, 0, z0], [x, h, z0], [x, h, z1], [x, 0, z1]); quad("#eeeeea", [-w / 2, 0, z1], [w / 2, 0, z1], [w / 2, h, z1], [-w / 2, h, z1]);
  }
  // 치수선과 숫자
  const size = Math.max(18, Math.min(30, W / 17)), font = (n) => `900 ${n}px ${css.fontFamily}`;
  const write = (text, x, y, color, n) => { g.font = font(n); g.textAlign = "center"; g.textBaseline = "middle"; const tw = g.measureText(text).width / 2 + 10; x = Math.max(tw, Math.min(W - tw, x)); g.fillStyle = color; g.fillText(text, x, y); };
  const rule = (x1, y1, x2, y2, color, tick) => { g.strokeStyle = color; g.lineWidth = 2; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); for (const [x, y] of [[x1, y1], [x2, y2]]) { g.moveTo(x, y - tick); g.lineTo(x, y + tick); } g.stroke(); };
  const measure = (a, b, text, color, alpha) => {
    if (alpha <= 0.02) return; g.globalAlpha = Math.min(1, alpha);
    const [x1, y1] = P(...a), [x2, y2] = P(...b); rule(x1, y1 - 6, x2, y2 - 6, color, 5);
    g.font = font(size); // 선이 기울면 글자 끝이 선에 닿지 않게 그만큼 더 올립니다.
    const lift = Math.min(Math.abs(y2 - y1), Math.abs((y2 - y1) / (x2 - x1 || 1)) * g.measureText(text).width) / 2;
    write(text, (x1 + x2) / 2, (y1 + y2) / 2 - 14 - lift - size * 0.62, color, size); g.globalAlpha = 1;
  };
  const near = S < 0 ? -w / 2 : w / 2;
  measure([-w / 2, h + 1.2, z0], [w / 2, h + 1.2, z0], `폭 ${n1(w)}cm`, INK, 1.6 - A * 4);
  const over = h + 1.2 + w * sf * A ** 4; // 옆에서는 윗면 뒤쪽이 위로 보이므로 그만큼 올립니다
  measure([near, over, z0], [near, over, z1], `깊이 ${n1(d)}cm`, RED, (A - 0.4) * 5);
  if (A > 0.8) { // 남는 자리는 조리대 아래에, 벽에는 벽이라고 적습니다
    g.globalAlpha = Math.min(1, (A - 0.8) * 5);
    const [xa, ya] = P(near, -5.4, rest > 0 ? z1 : counter), [xb] = P(near, -5.4, rest > 0 ? counter : z1), color = rest < ROOM ? RED : INK;
    rule(xa, ya + 6, xb, ya + 6, color, 5); write(rest > 0 ? `남는 자리 ${n1(rest)}cm` : `${n1(-rest)}cm 튀어나옴`, (xa + xb) / 2, ya + 16 + size * 0.6, color, size * 0.88);
    const [xw, yw] = P(near, 26, -2.5); g.font = `600 14px ${css.fontFamily}`; g.textAlign = "center"; g.fillStyle = "#62665f"; g.fillText("벽", xw, yw); g.globalAlpha = 1;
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
  if (!side()) return [`앞에서는 폭 ${n1(p.w / 10)}cm`, p.widthOnly * 2 > p.width ? "폭을 알려 준 AI 답은 대부분 여기서 끝납니다. 정수기를 옆으로 끌어 돌려 보세요." : "정수기를 옆으로 끌어 돌리면 깊이가 보입니다."];
  if (rest < 0) return [`조리대 밖으로 ${n1(-rest)}cm`, out + "이 자리에는 놓을 수 없습니다."];
  const big = `앞에 ${n1(rest)}cm 남습니다`;
  if (rest < CUP) return [big, out + "컵을 놓으면 떨어집니다."];
  if (rest < 10) return [big, out + "컵 하나 내려놓기도 빠듯합니다."];
  if (rest < 25) return [big, out + "컵은 놓고, 도마는 옆자리를 써야 합니다."];
  return [big, out + "작은 도마까지 놓입니다."];
}
function showFit() {
  const list = D.products.filter((x) => !iceOnly || x.ice), { all, good, need } = fit(list, counter, gap), kind = iceOnly ? "얼음정수기" : "정수기";
  $("fitHead").textContent = good.length ? `우리 집에 맞는 ${kind} ${good.length}개` : `맞는 ${kind}가 없습니다`;
  $("fitNote").textContent = good.length ? `조리대 ${counter}cm, 벽 틈 ${gap}cm에서 앞에 ${ROOM}cm 이상 남는 것을 셌습니다.` : `${all.length > 1 ? "가장 짧은 " : ""}${all[0].name}도 조리대가 ${n1(need)}cm는 되어야 컵 놓을 ${ROOM}cm가 남습니다.`;
  if (back && counter === saved) $("fitNote").textContent = `지난번에 맞춘 ${$("fitNote").textContent}`;
  if (iceOnly) $("fitNote").textContent += ` 여기서 크기를 확인한 얼음정수기는 아직 ${all.length}개입니다.`;
  for (const a of $("lineup").children) a.hidden = !all.some((x) => x.id === a.dataset.id);
  for (const b of $("kind").children) b.setAttribute("aria-pressed", (b.dataset.ice === "1") === iceOnly);
  for (const x of all) {
    const a = $("lineup").querySelector(`[data-id="${x.id}"]`), ok = x.rest >= ROOM;
    a.classList.toggle("no", !ok); a.querySelector("em").textContent = x.rest >= 0 ? `앞에 ${n1(x.rest)}cm` : `${n1(-x.rest)}cm 넘침`;
  }
  // 지금 정수기가 안 맞으면 같은 종류에서 바꿔 세울 것을 권합니다.
  const b = $("better"), { same, plain } = swap(D.products, p, counter, gap);
  b.hidden = !side() || !(same || plain); b.dataset.id = same?.id ?? "";
  if (!b.hidden) b.textContent = same ? `${same.name} 세워 보기 (앞에 ${n1(same.rest)}cm)` : `얼음이 없어도 되면 ${plain}개가 맞습니다`;
}
function showA4() {
  const { reach, sheets, more } = a4(p, gap);
  $("a4say").innerHTML = `벽에 A4 긴 쪽을 ${sheets > 1 ? `${sheets}번 이어` : ""} 대세요. 그 끝에서 <b>${n1(more)}cm</b> 더 나온 곳이 정수기의 앞 끝입니다.`;
  const total = Math.max(counter + 1, reach + 12), x = (v) => (v / total * 320).toFixed(1), sheet = Array.from({ length: sheets }, (_, i) => `<rect x="${x(i * 29.7)}" y="52" width="${x(29.7)}" height="34" class="s"/><text x="${x((i + 0.5) * 29.7)}" y="73">A4 29.7</text>`).join("");
  $("a4pic").innerHTML = `<rect x="0" y="86" width="${x(counter)}" height="7" class="c"/><rect x="${x(gap)}" y="8" width="${x(p.d / 10)}" height="34" class="p"/><text x="${x(gap + p.d / 20)}" y="29">정수기</text>${sheet}<path d="M${x(reach)} 4V86" class="e"/><path d="M${x(sheets * 29.7)} 69H${x(reach)}" class="m"/><text x="${x(reach)}" y="73" class="r" dx="6">+${n1(more)}cm</text>`;
}
function update() {
  $("counterOut").textContent = `${counter}cm`; $("gapOut").textContent = `${gap}cm`;
  for (const [id, v] of [["counter", counter], ["gap", gap]]) { const e = $(id); e.parentElement.style.setProperty("--p", `${(v - e.min) / (e.max - e.min) * 100}%`); }
  $("counter").value = counter; $("gap").value = gap; $("yaw").value = -yaw; $("yaw").setAttribute("aria-valuetext", `${Math.round(Math.abs(yaw))}도 돌림`);
  $("toFront").setAttribute("aria-pressed", !side()); $("toSide").setAttribute("aria-pressed", side());
  const [big, more] = verdict();
  if ($("big").textContent !== big) $("big").textContent = big;
  if ($("more").textContent !== more) $("more").textContent = more;
  $("verdict").classList.toggle("bad", side() && left() < ROOM);
  if ($("askText")) $("askText").textContent = `폭, 깊이, 높이를 모두 mm로 알려 줘. 깊이 ${counter}cm 조리대에 벽에서 ${gap}cm 띄워 놓으면 앞에 몇 cm가 남는지도 계산해 줘.`;
  showFit(); showA4();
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
  $("claim").innerHTML = p.claim; $("from").innerHTML = p.from; $("src").innerHTML = `<a href="${p.gr}">GenRank.com에서 ${p.name} 보기</a>, 측정 주 ${D.span}`;
  $("quotes").innerHTML = '<button id="load">이 정수기를 추천한 AI 답 더 읽기</button>'; $("load").onclick = quotes;
  document.querySelector("h1").className = "name"; document.querySelector("h1").innerHTML = `${p.name},<br>옆에서 보면?`; $("sub").textContent = `폭 ${n1(p.w / 10)}cm, 높이 ${n1(p.h / 10)}cm`;
  cv.setAttribute("aria-label", `${p.name}, 폭 ${n1(p.w / 10)}cm, 깊이 ${n1(p.d / 10)}cm`); swatches(); update();
}
$("lineup").addEventListener("click", (e) => {
  const a = e.target.closest("a"); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault(); choose(a.dataset.id);
});
for (const b of $("kind").children) b.onclick = () => { iceOnly = b.dataset.ice === "1"; $("lineup").scrollLeft = 0; showFit(); };
$("better").onclick = (e) => {
  const id = e.currentTarget.dataset.id;
  if (!id) { iceOnly = false; showFit(); $("lineup").scrollLeft = 0; $("fitHead").scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" }); return; }
  if (iceOnly && !D.products.find((x) => x.id === id).ice) iceOnly = false;
  choose(id); const a = $("lineup").querySelector("[aria-current]"); $("lineup").scrollLeft = a.offsetLeft - 20; $("toSide").focus({ preventScroll: true });
};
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
      m.append(`${q.ai}, 측정 주 ${q.week}. ${q.depth ? "깊이도 알려 줌" : "깊이는 안 알려 줌"}. `); a.href = `https://www.genrank.com/ko-kr/q/${q.slug}`; a.textContent = q.question; m.append(a);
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
if ($("ask")) $("ask").onclick = async () => { try { await navigator.clipboard.writeText($("askText").textContent); $("askDone").textContent = "복사했습니다. AI에게 물을 때 붙여 넣으세요."; } catch { prompt("길게 눌러 복사하세요", $("askText").textContent); } };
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
