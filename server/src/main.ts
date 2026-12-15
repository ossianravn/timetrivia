// The service. In M1 it hands out the built app and answers the health check; Endless runs in the
// browser (PRD P2). The Daily's calls come here in M2.

import { existsSync } from "node:fs";
import path from "node:path";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { compress } from "hono/compress";
import { secureHeaders } from "hono/secure-headers";

const dist = path.join(import.meta.dirname, "../../app/dist");
const port = Number(process.env.SERVICE_PORT ?? 4832);

const app = new Hono();
app.use(compress());
app.use(secureHeaders());

app.get("/api/health", (c) => (existsSync(path.join(dist, "index.html")) ? c.json({ ok: true }) : c.json({ ok: false }, 503)));
app.all("/api/*", (c) => c.json({ error: "Not found." }, 404));

// A built file's name changes with its content, so it can be kept for good; everything else is asked for again.
const files = serveStatic({
  root: dist,
  onFound: (file, c) => c.header("Cache-Control", /[\\/]assets[\\/]/.test(file) ? "public, max-age=31536000, immutable" : "no-cache"),
});
app.get("*", files);
// An old build's file is gone: say so, rather than answering with the page.
app.get("/assets/*", (c) => c.notFound());
// Every other address is a view of the app.
app.get("*", serveStatic({ root: dist, path: "index.html", onFound: (_, c) => c.header("Cache-Control", "no-cache") }));

const server = serve({ fetch: app.fetch, port }, () => console.log(`TimeTrivia on http://localhost:${port}`));
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => server.close(() => process.exit(0)));
