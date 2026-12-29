// 제품 작은 그림(public/pic)과 공유 그림(public/og)을 다시 뽑습니다.
// 미리보기(node go.mjs)를 켠 채 실행: node tools/pictures.mjs   크롬 위치가 다르면 CHROME=경로
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const at = (p) => new URL(`../${p}`, import.meta.url), port = 9335, wait = (ms) => new Promise((r) => setTimeout(r, ms));
const site = process.env.PREVIEW ?? "http://localhost:4173/";
const chrome = spawn(process.env.CHROME ?? "C:/Program Files/Google/Chrome/Application/chrome.exe", ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), "yeop-"))}`, "--enable-unsafe-swiftshader", "--no-first-run", "about:blank"], { stdio: "ignore" });
try {
  let tabs; for (let i = 0; i < 50 && !tabs; i++) { await wait(200); tabs = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).catch(() => null); }
  const ws = new WebSocket(tabs.find((t) => t.type === "page").webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  let id = 0; const done = {}; ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) done[d.id](d); };
  const cmd = (method, params = {}) => new Promise((r) => { done[++id] = (d) => r(d.result ?? d); ws.send(JSON.stringify({ id, method, params })); });
  const js = async (expression) => { const r = await cmd("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result?.value; };
  const products = JSON.parse(readFileSync(at("data/products.json")));
  const { questions } = JSON.parse(readFileSync(at("data/raw/index.json")));
  mkdirSync(at("public/pic"), { recursive: true }); mkdirSync(at("public/og"), { recursive: true });
  await cmd("Emulation.setDeviceMetricsOverride", { width: 1200, height: 630, deviceScaleFactor: 1, mobile: false });
  await cmd("Page.navigate", { url: site }); await wait(1500);
  for (const p of products) { // 모두 같은 배율로 그려 크기를 견줄 수 있게 합니다.
    const data = await js(`(async()=>{const {createScene}=await import(${JSON.stringify(site + "scene.js")});const c=document.createElement("canvas"),p=${JSON.stringify(p)},W=280,k=5.3,t=.66,C=Math.cos(t),S=Math.sin(t),d=p.d/10;
      createScene(c).draw({W,H:W,r:1,C,S,cf:Math.cos(.19),sf:Math.sin(.19),k,ox:W/2+d/2*S*k,oy:W-27,w:p.w/10,d,h:p.h/10,counter:d,gap:0,look:p.look,color:p.look.colors[0][1],cup:{},bare:true});return c.toDataURL("image/webp",.9)})()`);
    writeFileSync(at(`public/pic/${p.id}.webp`), Buffer.from(data.split(",")[1], "base64"));
  }
  for (const [name, path, head, size = 64] of [["main", "", "AI는 정수기<br>앞모습만<br>말했습니다"], ...products.map((p) => [p.id, `p/${p.id}/`, `${p.name},<br>옆에서 보면?`]),
    ["ai", "", "깊이를 잘<br>안 알려 주는<br>AI"], ["all", "", "깊이가 짧은<br>정수기부터"], ...[["coway", "coway-icon3", "코웨이"], ["sk", "sk-plus", "SK매직"], ["cuckoo", "cuckoo-mini100", "쿠쿠"], ["chungho", "chungho-lovelytree", "청호나이스"], ["hyundai", "hyundai-myfit", "현대큐밍"]].map(([b, id, n]) => [`b-${b}`, `p/${id}/`, `${n} 정수기,<br>깊이는<br>몇 cm?`]), ...questions.map((q) => [`q-${q.slug}`, "", `“${q.text}”`, 48])]) {
    await cmd("Page.navigate", { url: `${site}${path}?c=60&g=5` }); await wait(900);
    await js(`(()=>{const s=document.querySelector(".scene");document.body.append(s);for(const e of [...document.body.children])if(e!==s)e.style.display="none";s.style.cssText="position:fixed;inset:0;height:630px;min-height:0";for(const c of s.querySelectorAll("canvas"))c.style.cssText="left:400px;width:800px";
      document.body.style.background="#f3f4f1";for(const q of [".turn","#sound"])document.querySelector(q).style.display="none";const y=document.getElementById("say");y.innerHTML=${JSON.stringify(`<h1 style="font-size:${size}px;word-break:keep-all">${head}</h1>`)};y.style.cssText="left:56px;right:auto;top:0;width:430px;height:0;padding-top:0";y.firstChild.style.marginTop="56px"})()`);
    await wait(400);
    writeFileSync(at(`public/og/${name}.png`), Buffer.from((await cmd("Page.captureScreenshot")).data, "base64"));
  }
  console.log(`그림 ${products.length * 2 + 8 + questions.length}장을 뽑았습니다.`);
  await cmd("Browser.close");
} finally { chrome.kill(); }
