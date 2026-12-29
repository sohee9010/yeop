// AI 답변 원문에서 제품마다 "폭을 말했나, 깊이도 말했나"를 셉니다.
const N = "(\\d{2,4}(?:\\.\\d+)?)";
const TRIPLE = new RegExp(`${N}\\s*(?:mm|cm|㎜)?\\s*(?:\\([WDH가-힣]+\\))?\\s*[x×X*]\\s*${N}\\s*(?:mm|cm|㎜)?\\s*(?:\\([WDH가-힣]+\\))?\\s*[x×X*]\\s*${N}\\s*(mm|cm|㎜)?`);
const WIDTH = new RegExp(`(?:폭|너비|가로)[^\\d\\n]{0,14}${N}\\s*(cm|mm|㎜|센티)`);
const WIDTH_AFTER = new RegExp(`${N}\\s*(cm|mm|㎜)\\s*(?:의\\s*)?(?:폭|너비)`);
const DEPTH = new RegExp(`(?:깊이|앞뒤|depth)[^\\d\\n]{0,14}${N}\\s*(cm|mm|㎜|센티)`, "i");
// “가로 180 × 깊이 340 × 높이 385 mm”처럼 이름표가 붙은 곱 표기
const LABELED = new RegExp(`(?:폭|너비|가로|width)\\s*:?\\s*${N}\\s*(?:mm|cm|㎜)?\\s*[x×X*,]\\s*(?:깊이|depth)\\s*:?\\s*${N}\\s*(mm|cm|㎜)?`, "i");
const cm = (v, u) => (/mm|㎜/.test(u ?? "") || +v > 100 ? +v / 10 : +v);

export function readSizes(text) {
  const t = text.match(TRIPLE);
  if (t) return { width: cm(t[1], t[4]), depth: cm(t[2], t[4]), triple: true };
  const l = text.match(LABELED);
  if (l) return { width: cm(l[1], l[3]), depth: cm(l[2], l[3]), triple: false };
  const w = text.match(WIDTH) ?? text.match(WIDTH_AFTER);
  const d = text.match(DEPTH);
  return { width: w ? cm(w[1], w[2]) : null, depth: d ? cm(d[1], d[2]) : null, triple: false };
}

// 답을 제품 이름이 나온 자리에서 끊어, 다음 제품이 나오기 전까지를 그 제품 이야기로 봅니다.
// 크기를 모르는 다른 제품 이름도 끊는 자리로 써서, 그 제품의 폭이 앞 제품에 붙지 않게 합니다.
const OTHERS = /MEGA\s*ICE|메가\s*아이스|원코크|퓨리케어|비스포크|슬림원|리비온|퓨온|아이콘\s*(?:정수기\s*)?프로|제로\s*100|투워터|스스로\s*(?:직수|정수기)/gi;
export function splitByProduct(text, products) {
  const hits = [...text.matchAll(OTHERS)].map((m) => ({ id: null, at: m.index }));
  for (const p of products)
    for (const m of text.matchAll(new RegExp(p.match, "gi"))) hits.push({ id: p.id, at: m.index });
  const all = hits.sort((a, b) => a.at - b.at);
  // 이름 바로 뒤 괄호 속 모델 번호는 같은 이야기로 잇습니다.
  const keep = all.filter((h, i) => !(i && all[i - 1].id === h.id && h.at - all[i - 1].at < 45));
  const parts = {};
  keep.forEach((h, i) => {
    if (!h.id) return;
    let end = Math.min(keep[i + 1]?.at ?? text.length, h.at + 420);
    const br = text.lastIndexOf("\n", end); // 다음 제품 이름 앞의 브랜드명이 딸려 오지 않게 줄에서 끊습니다.
    if (keep[i + 1] && br > h.at + 5) end = br;
    (parts[h.id] ??= []).push(text.slice(h.at, end));
  });
  return parts;
}

const plain = (s) => s.replace(/\*\*|__|`|#+ /g, "").replace(/\s*\|\s*/g, " ").replace(/\[(\d+)\]/g, "").replace(/\s+/g, " ").trim();

// 강조 기호와 역슬래시를 걷어 내야 “아이콘 정수기 **3**”도 읽힙니다.
const clean = (t) => t.replace(/\\(?=[^\w\s])/g, "").replace(/\*\*|__|`/g, "");
const LOOSE_DEPTH = new RegExp(`세로[^\\d\\n]{0,14}${N}\\s*(cm|mm|㎜)`);
const PAIR = new RegExp(`${N}\\s*(?:mm|cm|㎜)?\\s*(?:\\([^)]*\\))?\\s*[x×X*]\\s*${N}`);

// 답 하나를 통째로 봅니다. 애매하면 깊이를 말한 쪽으로 셉니다(세로, 두 숫자 곱 포함).
export function answerSays(text) {
  const t = clean(text), s = readSizes(t);
  const pair = PAIR.test(t);
  return { width: Boolean(s.width) || pair, depth: Boolean(s.depth) || pair || LOOSE_DEPTH.test(t) };
}

// 폭 숫자가 나온 줄까지만 보여 줍니다.
function excerpt(text) {
  const m = text.match(WIDTH) ?? text.match(WIDTH_AFTER) ?? text.match(TRIPLE);
  const nl = m ? text.indexOf("\n", m.index + m[0].length) : -1;
  const s = plain(text.slice(0, nl < 0 ? undefined : nl).replace(/\n\s*[*\-•]\s*/g, " · ").replace(/\(\[?https?:[^)]*\)|\(\[[^\]]*\]\([^)]*\)\)/g, ""));
  if (s.length <= 120) return s;
  const cut = m ? Math.max(120, plain(text.slice(0, m.index + m[0].length)).length + 12) : 120;
  return s.slice(0, cut) + "…";
}

// 답에 적힌 깊이 가운데 제조사 표기와 1cm 안으로 맞는 것. 최근 답이 먼저 옵니다.
// 크기를 폭×높이×깊이 순서로 적은 답은 둘째 숫자가 높이라서 여기서 걸러집니다.
export const depthSaid = (rows, p) => rows.filter((r) => r.id === p.id && r.depth && Math.abs(r.depth - p.d / 10) <= 1).sort((x, y) => y.week.localeCompare(x.week));

const SPACE = /소형|원룸|좁은|작은|슬림|공간/;
export function analyze(results, products) {
  const rows = [];
  const answers = [];
  const names = {};
  const spec = Object.fromEntries(products.map((p) => [p.id, p.w / 10])), deep = Object.fromEntries(products.map((p) => [p.id, p.d / 10]));
  // “28×54.5cm”처럼 이름표 없이 두 숫자만 곱해 적은 크기. 폭과 깊이가 모두 제조사 표기와 맞을 때만 그 제품 것으로 봅니다.
  const bare = (text, id) => {
    const m = text.match(PAIR); if (!m) return null;
    const [width, depth] = [cm(m[1]), cm(m[2])];
    return Math.abs(width - spec[id]) <= 1 && Math.abs(depth - deep[id]) <= 1 ? { width, depth } : null;
  };
  for (const r of results) {
    const ais = Object.fromEntries((r.models ?? []).map((m) => [m.model_id, m.name]));
    for (const a of r.responses ?? []) {
      if (a.status !== "ok" || !a.response_text) continue;
      const text = clean(a.response_text);
      const says = answerSays(text), ai = ais[a.model_id] ?? a.model_id;
      answers.push({ week: r.week_start, slug: r.question.slug, question: r.question.text, ai, ...says });
      for (const p of products)
        for (const e of a.entities ?? []) if (new RegExp(p.match, "i").test(e.name)) ((names[p.id] ??= {})[e.slug] = (names[p.id][e.slug] ?? 0) + 1);
      const parts = splitByProduct(text, products);
      for (const [id, list] of Object.entries(parts)) {
        // 실제 폭과 크게 다른 숫자는 뒤에 이어진 다른 제품의 크기로 보고 버립니다.
        const near = (w) => Math.abs(w - spec[id]) <= 1;
        const sizes = list.map((t) => { const s = readSizes(t); return s.width || s.depth ? s : bare(t, id) ?? s; }).map((s) => (s.width && !near(s.width) ? { width: null, depth: null } : s));
        const width = sizes.find((s) => s.width)?.width ?? null;
        const depth = sizes.find((s) => s.depth)?.depth ?? null;
        const i = Math.max(0, sizes.findIndex((s) => s.width));
        rows.push({
          id, width, depth,
          week: r.week_start, slug: r.question.slug, question: r.question.text,
          ai, missed: says.width && !says.depth,
          quote: excerpt(list[i]),
        });
      }
    }
  }
  const count = (list) => {
    const said = list.filter((x) => x.width);
    return { mentions: list.length, width: said.length, widthOnly: said.filter((x) => !x.depth).length };
  };
  const slugs = Object.fromEntries(Object.entries(names).map(([id, c]) => [id, Object.entries(c).sort((a, b) => b[1] - a[1])[0][0]]));
  const byProduct = Object.fromEntries(products.map((p) => [p.id, count(rows.filter((x) => x.id === p.id))]));
  const tally = (list) => { const w = list.filter((x) => x.width); return { all: list.length, width: w.length, widthOnly: w.filter((x) => !x.depth).length }; };
  // AI마다 폭을 말한 답 가운데 깊이를 빠뜨린 비율. 많이 빠뜨린 순서
  const byAi = [...new Set(answers.map((x) => x.ai))].map((ai) => ({ ai, ...tally(answers.filter((x) => x.ai === ai)) })).filter((x) => x.width)
    .sort((x, y) => y.widthOnly / y.width - x.widthOnly / x.width || y.width - x.width);
  const byWeek = [...new Set(answers.map((x) => x.week))].sort().reverse().map((week) => ({ week, ...tally(answers.filter((x) => x.week === week)) }));
  // 질문에 “소형·원룸·좁은”처럼 자리를 말했는지에 따라 깊이를 챙기는 정도가 달라지는지
  const roomy = new Set(answers.filter((x) => SPACE.test(x.question ?? "")).map((x) => x.slug));
  const asked = { space: tally(answers.filter((x) => roomy.has(x.slug))), other: tally(answers.filter((x) => !roomy.has(x.slug))) };
  return { rows, answers, tally, byWeek, asked, byAi, slugs, total: tally(answers), byProduct };
}
