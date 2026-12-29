// 한 번에: 데이터 받기 → 페이지 만들기 → 미리보기
// node go.mjs            전부
// node go.mjs build      페이지만 다시 만들기
import { existsSync } from "node:fs";
for (const f of [".env.local", "../.env.local"]) if (!process.env.GENRANK_API_KEY && existsSync(f)) process.loadEnvFile(f);
const only = process.argv[2];
try {
  if (only !== "build") {
    console.log("1. GenRank.com에서 답변 받는 중 (처음엔 3분쯤 걸려요)");
    await (await import("./src/fetch.mjs")).fetchAll();
  }
  console.log("2. 페이지 만드는 중");
  await (await import("./src/build.mjs")).build();
  if (!only) await (await import("./src/serve.mjs")).serve();
} catch (e) {
  console.error(`멈췄어요: ${e.message}`);
  process.exitCode = 1;
}
