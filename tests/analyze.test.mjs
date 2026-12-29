import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { depthSaid, analyze, answerSays, readSizes, splitByProduct } from "../src/analyze.mjs";
import { a4, fit, swap } from "../src/fit.js";
const products = JSON.parse(readFileSync(new URL("../data/products.json", import.meta.url)));

test("크기 읽기", () => {
  assert.deepEqual(readSizes("162×365×341mm, 약 9kg"), { width: 16.2, depth: 36.5, triple: true });
  assert.equal(readSizes("폭이 16.2cm에 불과한").width, 16.2);
  assert.equal(readSizes("폭이 16.2cm에 불과한").depth, null);
  assert.equal(readSizes("너비가 단 19cm밖에").width, 19);
  assert.equal(readSizes("폭 18cm, 깊이 50.4cm, 높이 41.2cm").depth, 50.4);
  assert.equal(readSizes("180 x 385 x 390 mm의").depth, 38.5);
  assert.equal(readSizes("4개월마다 교체, 월 32,900원").width, null);
});
test("제품마다 따로 셈", () => {
  const r = { week_start: "2026-12-27", question: { slug: "q", text: "Q" }, models: [{ model_id: "m", name: "AI" }],
    responses: [{ model_id: "m", status: "ok", entities: [{ name: "쿠쿠 인스퓨어 MINI100 정수기", slug: "s" }],
      response_text: "쿠쿠 인스퓨어 미니100은 가로 폭 16cm예요.\nSK매직 초소형 플러스는 164×395×345mm예요.\n코웨이 아이콘 정수기 2는 조용해요." }] };
  const a = analyze([r], products);
  assert.deepEqual(a.total, { all: 1, width: 1, widthOnly: 0 });
  assert.equal(a.byProduct["cuckoo-mini100"].widthOnly, 1);
  assert.equal(a.slugs["cuckoo-mini100"], "s");
  assert.equal(a.byProduct["coway-icon2"].width, 0);
});
test("플러스와 일반형을 섞지 않음", () => {
  const re = (id) => new RegExp(products.find((p) => p.id === id).match, "i");
  assert.ok(!re("sk-mini").test("SK매직 초소형 플러스 직수"));
  assert.ok(re("sk-mini").test("SK매직 초소형 직수 정수기"));
  assert.ok(!re("coway-icon2").test("코웨이 아이콘 정수기 3"));
});
test("답 전체로 셈", () => {
  assert.deepEqual(answerSays("가로 폭 **16cm**로 슬림해요"), { width: true, depth: false });
  assert.deepEqual(answerSays("폭 18cm, 깊이 50.4cm"), { width: true, depth: true });
  assert.deepEqual(answerSays("가로 18cm, 세로 34cm"), { width: true, depth: true });
  assert.deepEqual(answerSays("초슬림이라 좁은 주방에 좋아요"), { width: false, depth: false });
});

test("이름표가 붙은 곱 표기와 영어 깊이도 깊이로 센다", () => {
  assert.deepEqual(readSizes("가로 180 × 깊이 340 × 높이 385 mm로"), { width: 18, depth: 34, triple: false });
  assert.deepEqual(readSizes("가로 16 × 깊이 36.8 × 높이 38.5cm라"), { width: 16, depth: 36.8, triple: false });
  assert.equal(readSizes("width 20cm, depth 43cm, 0.42kg").depth, 43);
  assert.equal(readSizes("폭·깊이 확인 (예: 코웨이 아이콘3 16cm)").triple, false);
});

test("조리대에 맞는 정수기", () => {
  const list = [{ id: "a", name: "A", d: 340 }, { id: "b", name: "B", d: 505 }];
  assert.deepEqual(fit(list, 60, 5).good.map((x) => x.id), ["a"]);
  assert.equal(fit(list, 60, 5).all[1].rest, 4.5);
  assert.deepEqual(fit(list, 40, 5).good, []);
  assert.equal(fit(list, 40, 5).need, 49);
  assert.equal(fit(list, 49, 5).good.length, 1);
});
test("AI별로 셈", () => {
  const says = (model_id, response_text) => ({ model_id, status: "ok", response_text });
  const r = { week_start: "2026-12-27", question: { slug: "q", text: "?" }, models: [{ model_id: "m1", name: "하나" }, { model_id: "m2", name: "둘" }], responses: [says("m1", "폭 18cm, 깊이 34cm"), says("m2", "폭 18cm로 좁아요"), says("m2", "좁아요")] };
  assert.deepEqual(analyze([r], products).byAi, [{ ai: "둘", all: 2, width: 1, widthOnly: 1 }, { ai: "하나", all: 1, width: 1, widthOnly: 0 }]);
});
test("A4로 재기", () => {
  assert.deepEqual(a4({ d: 368 }, 5), { reach: 41.8, sheets: 1, more: 12.1 });
  assert.deepEqual(a4({ d: 504.8 }, 12), { reach: 62.5, sheets: 2, more: 3.1 });
});
test("다른 제품의 폭을 앞 제품에 붙이지 않음", () => {
  const parts = splitByProduct("코웨이 아이콘 얼음정수기 미니는 작습니다. SK MEGA ICE mini는 폭이 195mm입니다.", products);
  assert.equal(readSizes(parts["coway-ice-mini"].join(" ")).width, null);
});

test("얼음정수기 대신 얼음이 안 나오는 것을 권하지 않는다", () => {
  const ice = { id: "ice", name: "ice", d: 435, ice: true }, ice2 = { id: "ice2", name: "ice2", d: 380, ice: true }, a = { id: "a", name: "a", d: 340, ice: false }, b = { id: "b", name: "b", d: 500, ice: false };
  assert.deepEqual(swap([ice, a, b], ice, 55, 5), { same: null, plain: 1 });
  assert.equal(swap([ice, ice2, a], ice, 55, 5).same.id, "ice2");
  assert.equal(swap([ice, a, b], b, 55, 5).same.id, "a");
  assert.deepEqual(swap([ice, a], ice, 60, 5), { same: null, plain: 0 });
  assert.deepEqual(swap([ice, b], b, 40, 5), { same: null, plain: 0 });
});

test("주별, 질문별로 나눠 세어도 전체와 맞는다", () => {
  const one = (week, slug, text, response_text) => ({ week_start: week, question: { slug, text }, models: [], responses: [{ status: "ok", model_id: "m", response_text }] });
  const a = analyze([one("2026-12-20", "s", "원룸용 소형 추천", "폭 16cm, 깊이 36cm"), one("2026-12-27", "s", "원룸용 소형 추천", "폭 16cm"), one("2026-12-27", "o", "직수형 추천", "폭 18cm")], []);
  assert.deepEqual(a.byWeek, [{ week: "2026-12-27", all: 2, width: 2, widthOnly: 2 }, { week: "2026-12-20", all: 1, width: 1, widthOnly: 0 }]);
  assert.deepEqual(a.asked, { space: { all: 2, width: 2, widthOnly: 1 }, other: { all: 1, width: 1, widthOnly: 1 } });
});

test("제조사 깊이와 맞는 답만 깊이 근거로 쓴다", () => {
  const p = { id: "x", d: 368 }, rows = [{ id: "x", depth: 36.8, week: "2026-12-06" }, { id: "x", depth: 38.5, week: "2026-12-27" }, { id: "x", depth: null, week: "2026-12-27" }, { id: "y", depth: 36.8, week: "2026-12-27" }, { id: "x", depth: 37, week: "2026-12-13" }];
  assert.deepEqual(depthSaid(rows, p).map((r) => r.week), ["2026-12-13", "2026-12-06"]);
});

test("이름표 없이 두 숫자만 적은 크기도 제조사 표기와 맞으면 읽는다", () => {
  const p = [{ id: "m", w: 280, d: 545, match: "맥스" }], one = (t) => analyze([{ week_start: "2026-11-08", question: { slug: "s", text: "q" }, models: [], responses: [{ status: "ok", model_id: "m", response_text: t }] }], p).rows[0];
  assert.equal(one("맥스는 크기가 28×54.5cm입니다").depth, 54.5);
  assert.equal(one("맥스는 화면이 28×30cm입니다").depth, null);
});
