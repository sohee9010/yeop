import http from "node:http";
import { readFile } from "node:fs/promises";
import { networkInterfaces } from "node:os";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
const dist = fileURLToPath(new URL("../dist/", import.meta.url));
const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".png": "image/png", ".xml": "application/xml", ".txt": "text/plain" };
export async function serve(port = Number(process.env.PORT ?? 4173)) {
  http.createServer(async (q, r) => {
    let p = normalize(decodeURIComponent(new URL(q.url, "http://x").pathname)).replace(/^([/\\]|\.\.)+/, "");
    if (!extname(p)) p = join(p, "index.html");
    try {
      const b = await readFile(join(dist, p));
      r.writeHead(200, { "content-type": `${types[extname(p)] ?? "application/octet-stream"}; charset=utf-8` }); r.end(b);
    } catch { r.writeHead(404, { "content-type": "text/html; charset=utf-8" }); r.end(await readFile(join(dist, "404.html")).catch(() => "404")); }
  }).listen(port, "0.0.0.0", () => {
    const ip = Object.entries(networkInterfaces()).filter(([name]) => !/vmware|vethernet|virtualbox|wsl|docker/i.test(name)).flatMap(([, list]) => list).find((i) => i.family === "IPv4" && !i.internal)?.address;
    console.log(`3. 미리보기\n   이 컴퓨터: http://localhost:${port}\n   휴대폰(같은 와이파이): http://${ip}:${port}\n   끝내려면 Ctrl+C`);
  });
}
