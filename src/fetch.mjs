// 끝난 측정 주를 확인하고, 아직 저장하지 않은 주의 답만 받아 data/raw/{주}/ 에 둡니다.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
const BASE = process.env.GENRANK_BASE ?? "https://www.genrank.com/api/v2";
const GAP = Number(process.env.GAP_MS ?? 2200);
const WEEKS = Number(process.env.WEEKS ?? 10);
export const CATEGORY = "products-home-water-purifiers";
const root = new URL("../data/raw/", import.meta.url);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(path, tries = 3) {
  await sleep(GAP);
  const res = await fetch(`${BASE}${path}`, { headers: { Authorization: `Bearer ${process.env.GENRANK_API_KEY}` } });
  const body = await res.json().catch(() => ({}));
  if (res.ok) return body;
  if ((res.status === 503 || (res.status === 429 && body.code !== "QUOTA_EXCEEDED")) && tries > 1) {
    await sleep((Number(res.headers.get("retry-after")) || 30) * 1000);
    return get(path, tries - 1);
  }
  throw Object.assign(new Error(`${res.status} ${body.code ?? ""} ${body.error ?? ""}`.trim()), { status: res.status });
}
const save = (rel, data) => {
  const url = new URL(rel, root);
  mkdirSync(new URL(".", url), { recursive: true });
  writeFileSync(url, JSON.stringify(data));
};

export async function fetchAll() {
  if (!process.env.GENRANK_API_KEY) throw new Error("GENRANK_API_KEY가 없어요. .env.local을 확인해 주세요.");
  const { runs } = await get(`/runs?language=ko&weeks=${WEEKS}`);
  const weeks = [...new Set(runs.filter((r) => r.status === "completed").map((r) => r.week_start))].sort().reverse();
  if (!weeks.length) throw new Error("끝난 측정 주가 없어요.");
  const latest = weeks[0];
  const { questions } = await get(`/categories/${CATEGORY}/questions?language=ko`);
  if (!existsSync(new URL(`${latest}/rankings.json`, root)))
    save(`${latest}/rankings.json`, await get(`/categories/${CATEGORY}/rankings?language=ko&limit=100`));
  let got = 0;
  for (const week of weeks)
    for (const q of questions) {
      if (q.first_measured_week && q.first_measured_week > week) continue;
      const rel = `${week}/q-${q.slug}.json`;
      if (existsSync(new URL(rel, root))) continue;
      try {
        const r = await get(`/questions/${encodeURIComponent(q.slug)}/results?language=ko&week=${week}`);
        if (r.week_start !== week) { save(rel, { responses: [], question: r.question, week_start: week }); continue; }
        save(rel, r); got++;
        process.stdout.write(`\r  답변 ${got}개 질문·주 저장`);
      } catch (e) {
        if (e.status !== 404) throw e;
        save(rel, { responses: [], question: q, week_start: week });
      }
    }
  save("index.json", { latest, weeks, questions: questions.map(({ slug, text }) => ({ slug, text })) });
  console.log(`\n  최근 측정 주 ${latest}, 새로 받은 것 ${got}개`);
}
export const readRaw = (rel) => JSON.parse(readFileSync(new URL(rel, root)));
