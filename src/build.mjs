import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { analyze } from "./analyze.mjs";
import { readRaw } from "./fetch.mjs";
import { ROOM, fit, roomLeft } from "./fit.js";

const here = (p) => new URL(`../${p}`, import.meta.url);
const SITE = (process.env.SITE_URL ?? "https://sohee9010.github.io/yeop").replace(/\/$/, "");
const REPO = process.env.REPO_URL ?? "https://github.com/sohee9010/yeop";
const GR = "https://www.genrank.com/ko-kr";
const CAT = "products-home-water-purifiers";
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const c1 = (mm) => (mm / 10).toFixed(1).replace(/\.0$/, "");
const day = (w) => { const [, m, d] = w.split("-"); return `${+m}월 ${+d}일 주`; };

export async function build() {
  const products = JSON.parse(readFileSync(here("data/products.json")));
  if (!existsSync(here("data/raw/index.json"))) throw new Error("받아 둔 답이 없어요. 먼저 node go.mjs 를 실행해 주세요.");
  const idx = readRaw("index.json");
  const results = idx.weeks.flatMap((w) => idx.questions.map((q) => { try { return readRaw(`${w}/q-${q.slug}.json`); } catch { return null; } })).filter(Boolean);
  const a = analyze(results, products);
  const rank = Object.fromEntries((readRaw(`${idx.latest}/rankings.json`).rankings ?? []).map((r) => [r.slug, r]));
  const first = [...idx.weeks].sort()[0];
  const span = first === idx.latest ? day(idx.latest) : `${day(first)}~${day(idx.latest)}`;
  const list = products
    .map((p) => ({ ...p, ...a.byProduct[p.id], slug: a.slugs[p.id], rank: rank[a.slugs[p.id]]?.rank ?? null }))
    .filter((p) => p.mentions > 0)
    .sort((x, y) => y.mentions - x.mentions);
  if (!list.length) throw new Error("답에서 아는 제품을 찾지 못했어요. data/products.json의 이름 규칙을 확인해 주세요.");
  const lead = list[0];
  const T = a.total;

  rmSync(here("dist"), { recursive: true, force: true });
  mkdirSync(here("dist"), { recursive: true });
  cpSync(here("public"), here("dist"), { recursive: true });
  for (const f of ["app.js", "scene.js", "fit.js"]) copyFileSync(here(`src/${f}`), here(`dist/${f}`));
  copyFileSync(here("src/style.css"), here("dist/style.css"));
  const urls = [];
  const grProduct = (p) => (p.slug ? `${GR}/e/${encodeURIComponent(p.slug)}` : `${GR}/c/${CAT}`);

  const pic = (id) => (existsSync(here(`public/og/${id}.png`)) ? `og/${id}.png` : "og/main.png");

  const page = (path, { title, desc, og = "og/main.png", body, data }) => {
    const up = "../".repeat(path.split("/").filter(Boolean).length) || "./";
    const html = `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}/${path}"><meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${SITE}/${path}"><meta property="og:image" content="${SITE}/${og}">
<meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#123f32"><link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cpath fill='%23f4c21b' d='M0 0h32v32H0z'/%3E%3Cpath stroke='%2314231d' stroke-width='3' d='M5 32V18M12 32v-8M19 32v-8M26 32V18'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Gothic+A1:wght@400;600;900&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${up}style.css"></head><body data-up="${up}">
<header class="top"><a class="logo" href="${up}">옆에서 보면</a><nav><a href="${up}c/">정수기 전체</a><a href="${up}ai/">AI별 비교</a><a href="${up}about/">센 방법</a></nav></header>
${body(up)}
<footer><p>출처: <a href="${GR}/c/${CAT}">GenRank.com</a> 정수기 답변, 측정 주 ${span}. 답변 수는 품질이나 판매 순위가 아닙니다.</p>
<p>그림은 판매 사진을 보고 직접 그린 것으로, 폭·깊이·높이는 표기 크기 그대로이고 나머지 비율과 색은 어림입니다. 제품 크기는 판매처·제조사 표기입니다. 주문 전에 모델 번호로 한 번 더 확인하세요. <a href="${REPO}">코드</a></p></footer>
${data ? `<script type="application/json" id="data">${JSON.stringify(data).replace(/</g, "\\u003c")}</script><script src="${up}app.js" type="module"></script>` : ""}
</body></html>`;
    mkdirSync(here(`dist/${path}`), { recursive: true });
    writeFileSync(here(`dist/${path}index.html`), html);
    if (path !== "404/") urls.push(path);
  };

  // 답 하나를 눈금 하나로: 빨간 눈금은 깊이를 빠뜨린 답
  const ticks = (miss, all) => `<span class="ticks" aria-hidden="true">${'<i class="x"></i>'.repeat(miss)}${"<i></i>".repeat(all - miss)}</span>`;
  const claim = (p) => p.width
    ? `<b>폭을 적은 답 ${p.width}건 중 ${p.widthOnly}건이 깊이를 빠뜨렸습니다.</b>${ticks(p.widthOnly, p.width)}<small><i class="x"></i>깊이 없음 <i></i>깊이도 말함</small>`
    : `<b>이 제품을 추천한 답 ${p.mentions}건에는 크기 숫자가 없습니다.</b>`;
  const src = (p) => `<a href="${grProduct(p)}">GenRank.com에서 ${esc(p.name)} 보기</a>, 측정 주 ${span}`;

  const byDepth = [...list].sort((x, y) => x.d - y.d), home = fit(list, 60, 5);
  const marks = (lo, hi, list) => list.map((n) => `<b style="left:${((n - lo) / (hi - lo) * 100).toFixed(2)}%">${n}</b>`).join("");
  const ruler = (id, label, lo, hi, value, list) => `<label class="measure"><span>${label}<output id="${id}Out">${value}cm</output></span><span class="ruler" style="--n:${hi - lo}"><span class="nums" aria-hidden="true">${marks(lo, hi, list)}</span><input id="${id}" type="range" min="${lo}" max="${hi}" value="${value}"></span></label>`;
  const stage = (p, h1, sub, up) => `
<main><section class="tool" aria-label="정수기 돌려 보기">
<div class="scene"><canvas id="gl" aria-hidden="true"></canvas><canvas id="scene" role="img" aria-label="${esc(p.name)}, 폭 ${c1(p.w)}cm, 깊이 ${c1(p.d)}cm"></canvas>
<div class="say" id="say"><p class="when">원룸 조리대에 놓을 정수기를 고르는 중이라면</p><h1${h1.startsWith("폭") ? "" : ' class="name"'}>${h1}</h1><p id="sub">${sub}</p></div>
<button id="sound" type="button" aria-label="소리" aria-pressed="true"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path class="on" d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/><path class="off" d="M16 9.5l5 5M21 9.5l-5 5"/></svg></button>
<div class="turn"><button id="toFront" type="button" aria-pressed="true">앞모습</button><button id="toSide" type="button" aria-pressed="false">옆모습</button><input id="yaw" type="range" min="-90" max="90" value="0" aria-label="정수기 돌리기"></div></div>
<div class="panel"><div id="verdict" class="verdict" aria-live="polite"><strong id="big">폭 ${c1(p.w)}cm, 깊이 ${c1(p.d)}cm</strong><p id="more">${esc(p.name)}의 크기입니다.</p><button id="better" type="button" hidden></button></div>
<div class="set">${ruler("counter", "우리 집 조리대 깊이", 40, 75, 60, [40, 45, 50, 55, 60, 65, 70, 75])}${ruler("gap", "벽에서 띄울 틈 (호스와 콘센트)", 0, 12, 5, [0, 2, 4, 6, 8, 10, 12])}</div>
<div class="choose"><h2 id="fitHead">우리 집에 맞는 정수기 ${home.good.length}개</h2><p id="fitNote">조리대 60cm, 벽 틈 5cm에서 앞에 ${ROOM}cm 이상 남는 것을 셌습니다.</p><nav id="lineup" class="lineup" aria-label="정수기 고르기">${byDepth.map((x) => `<a href="${up}p/${x.id}/" data-id="${x.id}"${x.id === p.id ? ' aria-current="true"' : ""}${roomLeft(x, 60, 5) < ROOM ? ' class="no"' : ""}><img src="${up}pic/${x.id}.webp" width="120" height="120" alt="" loading="lazy"><span>${esc(x.name)}</span><em>앞에 ${roomLeft(x, 60, 5)}cm</em></a>`).join("")}</nav>
<div class="paint"><span>색 <b id="colorName">${esc(p.look.colors[0][0])}</b></span><div id="colors"></div></div></div>
<div class="acts"><button id="print" class="main">바닥 자리 실물 크기로 인쇄</button><button id="share">이 결과 보내기</button><button id="memo">설치 기사님께 물어볼 것 복사</button><p id="toast" role="status"></p></div></div></section>
<section class="told"><h2>${esc("AI가 빠뜨린 것")}</h2>
<div id="claim">${claim(p)}</div><p class="src" id="src">${src(p)}</p>
<div id="quotes"><button id="load">AI 답 원문 보기</button></div></section>`;

  const appData = {
    products: list.map(({ match, ...p }) => ({ ...p, gr: grProduct(p), claim: claim(p) })), span, site: SITE,
  };
  // 깊이를 60cm 조리대에 댄 줄자 길이로 보여 줍니다.
  const table = (up, rows) => `<table><caption>노란 줄자는 깊이 60cm 조리대에 댄 제품 깊이입니다. "4건 중 1건"은 폭을 적은 AI 답 4건 가운데 1건에 깊이가 없었다는 뜻입니다. 측정 주 ${span}, 출처 GenRank.com</caption><thead><tr><th>제품</th><th>폭</th><th>깊이</th><th>깊이 빠뜨린 답</th></tr></thead><tbody>${rows
    .map((p) => `<tr><td><a href="${up}p/${p.id}/">${esc(p.name)}</a></td><td>${c1(p.w)}cm</td><td class="deep"><span style="--d:${(p.d / 6).toFixed(1)}%"><b>${c1(p.d)}cm</b></span></td><td><a href="${grProduct(p)}">${p.width}건 중 ${p.widthOnly}건</a></td></tr>`).join("")}</tbody></table>`;

  // AI별: 답 10개가 안 되면 우연일 수 있어 맨 앞에 세우지 않습니다.
  const enough = a.byAi.filter((x) => x.width >= 10), worst = enough[0], best = enough.at(-1);
  const says = (x) => `${x.width}개 중 ${x.widthOnly}개`;
  const aiFact = worst && best !== worst ? `폭을 말한 ${worst.ai} 답은 ${says(worst)}${worst.width === worst.widthOnly ? " 모두" : "에"} 깊이 숫자가 없었습니다. 가장 적게 빠뜨린 ${best.ai}도 ${says(best)}를 빠뜨렸습니다.` : "";
  const aiRows = `<ul class="ais">${a.byAi.map((x) => `<li><b>${esc(x.ai)}</b><span>${says(x)}</span>${ticks(x.widthOnly, x.width)}</li>`).join("")}</ul><p class="src"><i class="x"></i>깊이 없음 <i></i>깊이도 말함. <a href="${GR}/c/${CAT}">GenRank.com 정수기 답변</a>, 측정 주 ${span}. 답이 10개보다 적은 AI는 참고만 하세요.</p>`;
  const deepest = byDepth.at(-1), shortest = byDepth[0];
  const fact = `정수기 폭을 숫자로 말한 AI 답 ${T.width}개 중 ${T.widthOnly}개는 깊이가 몇 cm인지 말하지 않았습니다.`;
  page("", {
    title: "옆에서 보면: AI가 추천한 한 뼘 정수기, 깊이는 몇 cm?", desc: `${fact} 정수기를 옆으로 돌려 우리 집 조리대에 남는 자리를 확인하세요.`,
    data: { ...appData, now: lead.id },
    body: (up) => stage(lead, `폭 ${c1(lead.w)}cm 정수기,<br>옆에서 보면?`, `AI 답 ${T.width}개 중 ${T.widthOnly}개가 깊이 숫자를 빠뜨렸습니다.`, up) + `
<section class="found"><h2>${T.width}개 중 ${T.widthOnly}개</h2>${ticks(T.widthOnly, T.width)}<p>${fact} 폭은 비슷해도 깊이는 ${c1(shortest.d)}cm(${esc(shortest.name)})부터 ${c1(deepest.d)}cm(${esc(deepest.name)})까지 벌어집니다.</p>${table(up, byDepth)}</section>
<section><h2>어느 AI가 자주 빠뜨렸나</h2><p>${esc(aiFact)}</p>${aiRows}<p class="next"><a href="${up}ai/">AI별로 실제 답 읽어 보기</a></p></section>
<section><h2>AI에게 한 질문</h2><ul class="qs">${idx.questions.map((q) => `<li><a href="${up}q/${q.slug}/">${esc(q.text)}</a></li>`).join("")}</ul></section></main>`,
  });
  for (const p of list)
    page(`p/${p.id}/`, {
      title: `${p.name} 깊이 ${c1(p.d)}cm, 우리 집 조리대에 맞을까 | 옆에서 보면`, og: pic(p.id),
      desc: `${p.name}(${p.model}) 폭 ${c1(p.w)}, 깊이 ${c1(p.d)}, 높이 ${c1(p.h)}cm. AI 답 ${p.mentions}건에 나왔고 폭을 적은 ${p.width}건 중 ${p.widthOnly}건은 깊이를 빠뜨렸습니다.`,
      data: { ...appData, now: p.id },
      body: (up) => stage(p, `${esc(p.name)},<br>옆에서 보면?`, `폭 ${c1(p.w)}cm, 높이 ${c1(p.h)}cm`, up) + `
<section><h2>크기를 확인한 곳</h2><p>${esc(p.model)}: ${p.w}×${p.d}×${p.h}mm (폭×깊이×높이). <a href="${p.spec}">${esc(p.specName)}</a>, 2026년 12월 29일 확인</p></section></main>`,
    });
  for (const q of idx.questions) {
    const rows = a.rows.filter((r) => r.slug === q.slug);
    const ps = byDepth.filter((p) => rows.some((r) => r.id === p.id));
    const t = a.tally(a.answers.filter((x) => x.slug === q.slug));
    page(`q/${q.slug}/`, {
      title: `"${q.text}" AI 답에 깊이가 있었나 | 옆에서 보면`, desc: `이 질문의 AI 답 ${t.all}개 중 폭을 말한 답은 ${t.width}개, 그중 깊이가 없는 답은 ${t.widthOnly}개입니다.`,
      body: (up) => `<main class="read"><h1>${esc(q.text)}</h1><p>AI 답 ${t.all}개 중 폭을 말한 답은 ${t.width}개, 그중 ${t.widthOnly}개에 깊이가 없습니다. <a href="${GR}/q/${q.slug}">GenRank.com에서 이 질문 보기</a>, 측정 주 ${span}</p>${ps.length ? table(up, ps) : "<p>이 질문의 답에는 크기를 확인한 제품이 아직 없습니다. <a href='../../c/'>크기를 확인한 정수기 보기</a></p>"}</main>`,
    });
  }
  page("c/", { title: "AI가 추천한 정수기, 깊이가 짧은 순서 | 옆에서 보면", desc: `정수기 ${list.length}종의 폭과 깊이를 짧은 순서로 봅니다.`,
    body: (up) => `<main class="read"><h1>깊이가 짧은 정수기부터</h1>${table(up, byDepth)}</main>` });
  page("ai/", { title: "정수기 깊이를 가장 자주 빠뜨린 AI | 옆에서 보면", desc: aiFact || fact,
    body: (up) => `<main class="read"><h1>어느 AI가 깊이를 자주 빠뜨렸나</h1><p>정수기 폭을 숫자로 말한 답만 모아, 깊이가 몇 cm인지도 말했는지 셌습니다. ${esc(aiFact)}</p>${aiRows}<h2>깊이를 빠뜨린 답은 이렇게 말했습니다</h2>${a.byAi.map((x) => { const q = a.rows.filter((r) => r.ai === x.ai && r.missed && r.width).sort((m, n) => n.week.localeCompare(m.week))[0], p = q && list.find((y) => y.id === q.id); return p ? `<blockquote><p>“${esc(q.quote)}”</p><p class="src">${esc(x.ai)}, 측정 주 ${q.week}. <a href="${GR}/q/${q.slug}">${esc(q.question)}</a></p><p class="next"><a href="${up}p/${p.id}/">${esc(p.name)}, 실제 깊이 ${c1(p.d)}cm 보기</a></p></blockquote>` : ""; }).join("")}<h2>읽을 때 주의할 점</h2><p>깊이를 빠뜨렸다고 나쁜 AI라는 뜻은 아닙니다. 질문에 크기를 묻지 않은 경우가 많습니다. AI 이름은 측정할 때 쓴 모델 이름이라, 중간에 모델이 바뀌면 따로 셉니다.</p></main>` });
  page("about/", { title: "센 방법과 한계 | 옆에서 보면", desc: "AI 답에서 폭과 깊이를 어떻게 셌는지, 무엇을 모르는지 적었습니다.",
    body: () => `<main class="read"><h1>센 방법</h1><p>GenRank.com이 매주 AI 서비스에 정수기를 묻고 받은 답 원문을 읽습니다. 측정 주는 ${span}, 질문은 ${idx.questions.length}개, 답은 ${T.all}개입니다.</p><p>첫 화면의 ${T.width}개 중 ${T.widthOnly}개는 답 하나를 통째로 보고 센 값입니다. 폭 숫자가 있는 답 가운데 깊이나 세로 숫자, 크기를 곱한 표기가 하나도 없는 답을 셌습니다. 애매하면 깊이를 말한 쪽에 넣었습니다.</p><p>제품별 숫자는 답에서 제품 이름이 나온 자리부터 다음 제품 이름 전까지(최대 420자)를 그 제품 이야기로 봅니다. 거기에 “폭·너비·가로”와 cm·mm 숫자가 있으면 폭을 말한 것으로, “깊이·앞뒤”와 숫자가 있거나 폭×깊이×높이가 함께 있으면 깊이도 말한 것으로 셉니다.</p><h2>한계</h2><p>제품별 숫자에서 “세로”는 높이로도 쓰여 깊이로 세지 않습니다. 실제 폭과 크게 다른 숫자는 다른 제품 이야기로 보고 뺍니다. 표나 이미지로만 전한 크기는 놓칠 수 있습니다. 크기를 확인한 ${products.length}종만 셉니다. 기본 조리대 깊이 60cm와 벽 틈 5cm는 가정값이니 직접 재서 바꿔 주세요.</p></main>` });
  page("404/", { title: "없는 주소 | 옆에서 보면", desc: "주소를 찾지 못했습니다.", body: (up) => `<main class="read"><h1>여기엔 정수기가 없습니다</h1><p><a href="${SITE}/">첫 화면에서 정수기 돌려 보기</a></p></main>` });
  copyFileSync(here("dist/404/index.html"), here("dist/404.html"));

  // 답 원문 발췌는 제품별로 나눠, 누를 때만 받습니다.
  mkdirSync(here("dist/quotes"), { recursive: true });
  const ord = [...a.rows].sort((x, y) => (y.week + (y.width ? 1 : 0)).localeCompare(x.week + (x.width ? 1 : 0)));
  for (const p of list) writeFileSync(here(`dist/quotes/${p.id}.json`), JSON.stringify(ord.filter((r) => r.id === p.id && r.width).slice(0, 6).map(({ ai, week, slug, quote, width, depth, question }) => ({ ai, week, slug, quote, width, depth, question }))));
  writeFileSync(here("dist/sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((u) => `<url><loc>${SITE}/${u}</loc><lastmod>${idx.latest}</lastmod></url>`).join("")}</urlset>`);
  writeFileSync(here("dist/robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
  writeFileSync(here("dist/.nojekyll"), "");
  console.log(`  ${urls.length}쪽 완성. 폭을 말한 답 ${T.width}개 중 깊이가 없는 답 ${T.widthOnly}개`);
  for (const p of list) console.log(`   - ${p.name}: 추천 ${p.mentions}, 폭 ${p.width}, 폭만 ${p.widthOnly}`);
}
