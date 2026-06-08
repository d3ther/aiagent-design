// Standalone HTTP server for archetype F.
//
//   GET  /          → operating page (public/index.html)
//   GET  /soul      → SOUL.md as plain text
//   POST /invoke    → REST endpoint matching contract.ts
//   ANY  /mcp       → MCP Streamable HTTP transport
//   GET  /health    → liveness probe

import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { isInitializeRequest } from "@modelcontextprotocol/sdk/types.js";

import { InputSchema } from "./contract.js";
import { handle } from "./handler.js";
import { buildMcpServer } from "./mcp.js";
import { buildPdf } from "./pdf.js";
import { loadSoul, chat } from "@foru-workshop/llm";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(HERE, "../public");
const SOUL_PATH = path.resolve(HERE, "../SOUL.md");
const PORT = Number(process.env.PORT ?? 9010);
const VISUAL_DESIGNER_URL = `http://localhost:${process.env.VISUAL_DESIGNER_PORT ?? 8087}`;
const MAX_BODY_BYTES = 512 * 1024;
const MAX_PDF_BYTES = 20 * 1024 * 1024; // 20 MB

const META = { code: "F", role: "Interaction Designer" };

async function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error("Request body too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

async function readRawBody(req: IncomingMessage, maxBytes: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error("File too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

async function runDrp(documentTitle: string, documentContent: string, documentType: string): Promise<{ markdown: string; pdfBuffer: Buffer; filename: string }> {
  const soul = await loadSoul(import.meta.url);
  const markdown = await chat([
    { role: "system", content: soul },
    {
      role: "user",
      content: JSON.stringify({ documentType, documentTitle, documentContent }),
    },
  ], { maxTokens: 8000 });
  const pdfBuffer = await buildPdf(markdown, documentTitle);
  const filename = documentTitle.replace(/[^a-zA-Z0-9-_ ]/g, "").trim().replace(/\s+/g, "_") || "DRP";
  return { markdown, pdfBuffer, filename };
}

async function handleGeneratePdf(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    const raw = await readBody(req);
    const input = raw ? JSON.parse(raw) : {};
    const parsed = InputSchema.safeParse(input);
    if (!parsed.success) {
      sendJson(res, 400, { error: "Invalid input", detail: parsed.error.flatten() });
      return;
    }
    const { pdfBuffer, filename } = await runDrp(parsed.data.documentTitle, parsed.data.documentContent, parsed.data.documentType ?? "PRD");
    res.writeHead(200, {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}_DRP.pdf"`,
      "Cache-Control": "no-store",
    });
    res.end(pdfBuffer);
  } catch (err) {
    sendJson(res, 500, { error: err instanceof Error ? err.message : String(err) });
  }
}

// Returns both the PDF (base64) and the raw markdown — used by the team page for direct chaining
async function handleGenerateDrp(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    const raw = await readBody(req);
    const input = raw ? JSON.parse(raw) : {};
    const parsed = InputSchema.safeParse(input);
    if (!parsed.success) {
      sendJson(res, 400, { error: "Invalid input", detail: parsed.error.flatten() });
      return;
    }
    const { markdown, pdfBuffer, filename } = await runDrp(parsed.data.documentTitle, parsed.data.documentContent, parsed.data.documentType ?? "PRD");
    sendJson(res, 200, {
      markdown,
      pdfBase64: pdfBuffer.toString("base64"),
      filename: `${filename}_DRP.pdf`,
    });
  } catch (err) {
    sendJson(res, 500, { error: err instanceof Error ? err.message : String(err) });
  }
}

async function handleGenerateUi(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    const raw = await readBody(req);
    const { drpMarkdown, projectTitle } = raw ? JSON.parse(raw) : {};
    if (!drpMarkdown || !projectTitle) {
      sendJson(res, 400, { error: "drpMarkdown and projectTitle are required" });
      return;
    }
    // Chain to Archetype G — Visual Designer
    const gRes = await fetch(`${VISUAL_DESIGNER_URL}/invoke`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ drpMarkdown, projectTitle }),
    });
    const gBody = await gRes.json();
    if (!gRes.ok) {
      sendJson(res, 502, { error: gBody.error ?? `Visual Designer returned ${gRes.status}` });
      return;
    }
    sendJson(res, 200, gBody);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    // Surface a clear error if Archetype G is not running
    if (msg.includes("ECONNREFUSED") || msg.includes("fetch failed")) {
      sendJson(res, 503, { error: "Visual Designer (Archetype G) is not running. Start it with: npm run dev inside archetypes/G-visual-designer" });
    } else {
      sendJson(res, 500, { error: msg });
    }
  }
}

async function handleParsePdf(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    const buf = await readRawBody(req, MAX_PDF_BYTES);
    const pdfParse = (await import("pdf-parse")).default;
    const data = await pdfParse(buf);
    sendJson(res, 200, { text: data.text, pages: data.numpages });
  } catch (err) {
    sendJson(res, 500, { error: err instanceof Error ? err.message : String(err) });
  }
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(body));
}

async function serveStatic(
  res: ServerResponse,
  filePath: string,
  contentType: string,
): Promise<void> {
  try {
    const body = await fs.readFile(filePath);
    res.writeHead(200, { "Content-Type": contentType, "Cache-Control": "no-store" });
    res.end(body);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("Not found");
  }
}

async function handleInvoke(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    const raw = await readBody(req);
    const input = raw ? JSON.parse(raw) : {};
    const parsed = InputSchema.safeParse(input);
    if (!parsed.success) {
      sendJson(res, 400, { error: "Invalid input", detail: parsed.error.flatten() });
      return;
    }
    const output = await handle(parsed.data);
    sendJson(res, 200, output);
  } catch (err) {
    sendJson(res, 500, { error: err instanceof Error ? err.message : String(err) });
  }
}

const mcpTransports = new Map<string, StreamableHTTPServerTransport>();

async function handleMcp(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    let parsedBody: unknown;
    if (req.method === "POST") {
      const raw = await readBody(req);
      parsedBody = raw ? JSON.parse(raw) : undefined;
    }

    const sessionId = req.headers["mcp-session-id"];
    const sessionKey = Array.isArray(sessionId) ? sessionId[0] : sessionId;
    let transport = sessionKey ? mcpTransports.get(sessionKey) : undefined;

    if (!transport) {
      if (req.method !== "POST" || !isInitializeRequest(parsedBody)) {
        sendJson(res, 400, {
          jsonrpc: "2.0",
          error: { code: -32000, message: "Missing or unknown Mcp-Session-Id" },
          id: null,
        });
        return;
      }
      transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: () => randomUUID(),
        onsessioninitialized: (id) => { mcpTransports.set(id, transport!); },
      });
      transport.onclose = () => {
        if (transport!.sessionId) mcpTransports.delete(transport!.sessionId);
      };
      const server = buildMcpServer();
      await server.connect(transport);
    }

    await transport.handleRequest(req, res, parsedBody);
  } catch (err) {
    if (!res.headersSent) {
      sendJson(res, 500, { error: err instanceof Error ? err.message : String(err) });
    } else {
      res.end();
    }
  }
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);

  if (req.method === "GET" && url.pathname === "/health") {
    sendJson(res, 200, { ok: true, archetype: "F", role: META.role });
    return;
  }
  if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html")) {
    await serveStatic(res, path.join(PUBLIC_DIR, "index.html"), "text/html; charset=utf-8");
    return;
  }
  if (req.method === "GET" && url.pathname === "/soul") {
    await serveStatic(res, SOUL_PATH, "text/markdown; charset=utf-8");
    return;
  }
  if (req.method === "POST" && url.pathname === "/invoke") {
    await handleInvoke(req, res);
    return;
  }
  if (req.method === "POST" && url.pathname === "/parse-pdf") {
    await handleParsePdf(req, res);
    return;
  }
  if (req.method === "POST" && url.pathname === "/generate-pdf") {
    await handleGeneratePdf(req, res);
    return;
  }
  if (req.method === "POST" && url.pathname === "/generate-drp") {
    await handleGenerateDrp(req, res);
    return;
  }
  if (req.method === "POST" && url.pathname === "/generate-ui") {
    await handleGenerateUi(req, res);
    return;
  }
  if (url.pathname === "/mcp") {
    await handleMcp(req, res);
    return;
  }
  res.writeHead(404, { "Content-Type": "text/plain" });
  res.end("Not found");
});

server.listen(PORT, () => {
  process.stdout.write(
    `[archetype F · ${META.role}] listening on http://0.0.0.0:${PORT}\n`,
  );
});
