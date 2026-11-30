import { createServer } from "node:http";
import { createRequire } from "node:module";
import { readFile, mkdir } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import runGuidanceContextSuite from "./fixtures/guidance-context.browser.js";

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require("playwright"));
} catch {
  throw new Error("Missing 'playwright' package. Install Playwright or set NODE_PATH to an existing Playwright node_modules directory.");
}

const ROOT = resolve(".");
const ARTIFACT_DIR = process.env.STUDIO_LAS_E2E_ARTIFACT_DIR || "output/playwright";
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png"
};

function startStaticServer() {
  const server = createServer(async (req, res) => {
    try {
      const urlPath = new URL(req.url, "http://127.0.0.1").pathname;
      const safePath = resolve(join(ROOT, urlPath === "/" ? "studio-las-os.html" : urlPath));
      if (!safePath.startsWith(ROOT)) {
        res.writeHead(403).end("Forbidden");
        return;
      }
      const data = await readFile(safePath);
      res.writeHead(200, { "content-type": MIME[extname(safePath)] || "application/octet-stream" });
      res.end(data);
    } catch {
      res.writeHead(404).end("Not found");
    }
  });
  return new Promise(resolveServer => {
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolveServer({ server, origin: `http://127.0.0.1:${port}` });
    });
  });
}

await mkdir(ARTIFACT_DIR, { recursive: true });
const { server, origin } = await startStaticServer();
const browserChannel = process.env.STUDIO_LAS_E2E_BROWSER_CHANNEL || (process.platform === "win32" ? "msedge" : undefined);
const browser = await chromium.launch({
  headless: true,
  ...(browserChannel ? { channel: browserChannel } : {})
});

const externalRequests = [];
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on("request", request => {
    const url = new URL(request.url());
    if (!["http:", "https:"].includes(url.protocol)) return;
    if (url.origin !== origin) externalRequests.push(request.url());
  });

  const summary = await runGuidanceContextSuite(page, origin);
  if (externalRequests.length > 0) {
    throw new Error(`Unexpected external requests: ${externalRequests.join(", ")}`);
  }
  console.log(JSON.stringify(summary));
} finally {
  await browser.close();
  server.close();
}
