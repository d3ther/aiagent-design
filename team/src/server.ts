// Product Design Team — lightweight proxy server
//
//   GET  /           → team page (public/index.html)
//   GET  /health     → liveness check for F and G
//   POST /run        → orchestrates F → G sequentially, streams progress via SSE

import { promises as fs } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(HERE, "../public");
const PORT = Number(process.env.TEAM_PORT ?? 8090);

const F_URL = `http://localhost:${process.env.PORT ?? 9010}`;
const G_URL = `http://localhost:${process.env.VISUAL_DESIGNER_PORT ?? 8087}`;

const MAX_BODY = 2 * 1024 * 1024;

async function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => {
      size += c.length;
      if (size > MAX_BODY) { reject(new Error("Body too large")); req.destroy(); return; }
      chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

async function serveStatic(res: ServerResponse, filePath: string, contentType: string) {
  try {
    const body = await fs.readFile(filePath);
    res.writeHead(200, { "Content-Type": contentType, "Cache-Control": "no-store" });
    res.end(body);
  } catch {
    res.writeHead(404).end("Not found");
  }
}

function sendJson(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
}

// SSE helpers
function sseWrite(res: ServerResponse, event: string, data: unknown) {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

async function handleRun(req: IncomingMessage, res: ServerResponse) {
  // Start SSE stream
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    "Connection": "keep-alive",
    "Access-Control-Allow-Origin": "*",
  });

  try {
    const raw = await readBody(req);
    const { documentTitle, documentContent, documentType } = JSON.parse(raw);

    // ── Step 1: Interaction Designer → DRP ───────────────────────────────────
    sseWrite(res, "progress", { step: 1, message: "Interaction Designer is generating the Design Research Plan…" });

    const fRes = await fetch(`${F_URL}/generate-drp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ documentTitle, documentContent, documentType }),
    });

    if (!fRes.ok) {
      const err = await fRes.json().catch(() => ({ error: `HTTP ${fRes.status}` }));
      sseWrite(res, "error", { step: 1, message: err.error ?? "Interaction Designer failed" });
      res.end();
      return;
    }

    const { markdown, pdfBase64, filename } = await fRes.json() as { markdown: string; pdfBase64: string; filename: string };
    sseWrite(res, "drp_done", { pdfBase64, filename });

    // ── Step 2: Visual Designer → UI mockup ──────────────────────────────────
    sseWrite(res, "progress", { step: 2, message: "Visual Designer is generating the UI mockup from the DRP…" });

    let gRes: Response;
    try {
      gRes = await fetch(`${G_URL}/invoke`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectTitle: documentTitle, drpMarkdown: markdown }),
      });
    } catch {
      sseWrite(res, "error", {
        step: 2,
        message: "Visual Designer (Archetype G) is not running. Start it with: npm run dev inside archetypes/G-visual-designer",
        recoverable: true,
      });
      res.end();
      return;
    }

    if (!gRes.ok) {
      const err = await gRes.json().catch(() => ({ error: `HTTP ${gRes.status}` }));
      sseWrite(res, "error", { step: 2, message: err.error ?? "Visual Designer failed", recoverable: true });
      res.end();
      return;
    }

    const uiData = await gRes.json() as { html: string; rationale: { decision: string; reason: string }[] };
    sseWrite(res, "ui_done", uiData);
    sseWrite(res, "complete", { message: "All done." });
  } catch (err) {
    sseWrite(res, "error", { message: err instanceof Error ? err.message : String(err) });
  }

  res.end();
}

async function handleHealth(res: ServerResponse) {
  const check = async (url: string, name: string) => {
    try {
      const r = await fetch(`${url}/health`, { signal: AbortSignal.timeout(2000) });
      const j = await r.json() as { role?: string };
      return { name, online: true, role: j.role ?? name };
    } catch {
      return { name, online: false };
    }
  };
  const [f, g] = await Promise.all([check(F_URL, "Interaction Designer"), check(G_URL, "Visual Designer")]);
  sendJson(res, 200, { agents: [f, g] });
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://localhost`);

  if (req.method === "GET" && url.pathname === "/health") { await handleHealth(res); return; }
  if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html")) {
    await serveStatic(res, path.join(PUBLIC_DIR, "index.html"), "text/html; charset=utf-8");
    return;
  }
  if (req.method === "POST" && url.pathname === "/run") { await handleRun(req, res); return; }

  res.writeHead(404).end("Not found");
});

server.listen(PORT, () => {
  process.stdout.write(`[Product Design Team] listening on http://0.0.0.0:${PORT}\n`);
});
