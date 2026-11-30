import { createServer } from "node:http";
import { createRequire } from "node:module";
import { readFile, mkdir, realpath } from "node:fs/promises";
import { dirname, extname, resolve, relative, sep, isAbsolute } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import runGuidanceContextSuite from "./fixtures/guidance-context.browser.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const inside = (root, file) => { const rel = relative(root, file); return !isAbsolute(rel) && rel !== ".." && !rel.startsWith(`..${sep}`); };
const MIME = { ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".css": "text/css; charset=utf-8" };

// Serve the fixture and its static module dependency closure, never a repository directory.
export async function fixtureResources() {
  const resources = new Map();
  const pending = ["scripts/fixtures/guidance-context.html", "scripts/fixtures/guidance-context.js", "assets/os/styles.css"];
  const canonicalRoot = await realpath(ROOT);
  while (pending.length) {
    const name = pending.pop();
    if (resources.has(`/${name}`)) continue;
    if (!(name === "scripts/fixtures/guidance-context.html" || name === "scripts/fixtures/guidance-context.js" || /^assets\/os\/[\w/.-]+\.(js|css)$/.test(name))) throw Error("Fixture dependency outside allowlist");
    const file = await realpath(resolve(ROOT, name));
    if (!inside(canonicalRoot, file)) throw Error("Fixture symlink outside repository");
    const data = await readFile(file);
    resources.set(`/${name}`, { data, mime: MIME[extname(name)] });
    if (extname(name) === ".js") {
      const source = data.toString("utf8");
      const imports = source.matchAll(/(?:\bimport\s*(?:[^;]*?\sfrom\s*)?|\bexport\s+[^;]*?\sfrom\s*)["'](\.[^"']+)["']/g);
      for (const match of imports) {
        const dependency = resolve(dirname(file), match[1]);
        if (!inside(canonicalRoot, dependency)) throw Error("Fixture dependency escapes repository");
        pending.push(relative(canonicalRoot, dependency).split(sep).join("/"));
      }
    }
  }
  return resources;
}

export async function startFixtureServer() {
  const resources = await fixtureResources();
  const server = createServer((req, res) => {
    const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "X-Frame-Options": "DENY" };
    const deny = status => { res.writeHead(status, headers).end(); };
    const origin = `http://127.0.0.1:${server.address().port}`;
    if (req.headers.host !== new URL(origin).host || (req.headers.origin && req.headers.origin !== origin)) return deny(403);
    if (!["GET", "HEAD"].includes(req.method)) return deny(405);
    let pathname;
    try { pathname = decodeURIComponent(String(req.url || "").split("?")[0]); } catch { return deny(400); }
    if (!pathname.startsWith("/") || /[\\\0%]/.test(pathname) || pathname.split("/").includes("..")) return deny(403);
    const asset = resources.get(pathname);
    if (!asset) return deny(404);
    res.writeHead(200, { ...headers, "Content-Type": asset.mime });
    res.end(req.method === "HEAD" ? undefined : asset.data);
  });
  await new Promise((ok, fail) => { server.once("error", fail); server.listen(0, "127.0.0.1", ok); });
  return { server, origin: `http://127.0.0.1:${server.address().port}` };
}

export async function installOfflineRouting(context, origin, blocked) {
  await context.route("**/*", route => {
    if (new URL(route.request().url()).origin === origin) return route.continue();
    blocked.push("external-http"); // Record no URLs, query strings or payloads.
    return route.abort("blockedbyclient");
  });
  await context.routeWebSocket("**/*", socket => { blocked.push("websocket"); socket.close(); });
}

export async function runLocalGuidance({ launch, suite = runGuidanceContextSuite, onServerStarted = () => {} } = {}) {
  const artifactDir = resolve(process.env.STUDIO_LAS_E2E_ARTIFACT_DIR || resolve(ROOT, "output/playwright"));
  await mkdir(artifactDir, { recursive: true });
  const { server, origin } = await startFixtureServer();
  let browser;
  try {
    onServerStarted(origin);
    if (!launch) {
      const { chromium } = createRequire(import.meta.url)("playwright");
      const channel = process.env.STUDIO_LAS_E2E_BROWSER_CHANNEL || (process.platform === "win32" ? "msedge" : undefined);
      launch = () => chromium.launch({ headless: true, ...(channel ? {channel} : {}) });
    }
    browser = await launch();
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, serviceWorkers: "block" });
    const blocked = [];
    await installOfflineRouting(context, origin, blocked); // Before page creation/navigation.
    const page = await context.newPage();
    const summary = await suite(page, origin, artifactDir);
    if (blocked.length) throw Error(`Fixture attempted ${blocked.length} forbidden network requests`);
    return summary;
  } finally {
    try { await browser?.close(); }
    finally {
      await new Promise((ok, fail) => {
        server.close(err => err ? fail(err) : ok());
        server.closeAllConnections();
      });
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  console.log(JSON.stringify(await runLocalGuidance()));
}
