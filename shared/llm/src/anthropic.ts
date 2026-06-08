import { z } from "zod";
import type { ChatMessage, ChatOptions } from "./index.js";

const DEFAULT_MODEL = "claude-sonnet-4-6";

const AnthropicResponseSchema = z.object({
  content: z.array(z.object({ type: z.string(), text: z.string().optional() })).min(1),
});

export async function anthropicChat(
  messages: ChatMessage[],
  opts: ChatOptions = {},
): Promise<string> {
  const apiKey = process.env.LLM_API_KEY;
  const model = process.env.LLM_MODEL ?? DEFAULT_MODEL;

  if (!apiKey) {
    throw new Error(
      "LLM_API_KEY not set. Copy .env.example to .env and fill in your Anthropic API key.",
    );
  }

  // Split system message out — Anthropic takes it as a top-level field
  const system = messages.find((m) => m.role === "system")?.content;
  const userMessages = messages
    .filter((m) => m.role !== "system")
    .map((m) => ({ role: m.role, content: m.content }));

  const body: Record<string, unknown> = {
    model,
    max_tokens: opts.maxTokens ?? 8000,
    messages: userMessages,
  };
  if (system) body.system = system;

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Anthropic ${res.status}: ${detail.slice(0, 300)}`);
  }

  const parsed = AnthropicResponseSchema.parse(await res.json());
  const text = parsed.content.find((b) => b.type === "text")?.text;
  if (!text) throw new Error("Anthropic returned empty content");
  return text;
}
