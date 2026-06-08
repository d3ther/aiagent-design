// ============================================================================
// ARCHETYPE F — INTERACTION DESIGNER
// ============================================================================
//
//   Customize the agent by editing SOUL.md (persona, tone, output shape).
//   Edit here only to change document pre-processing or LLM parameters.
//
//   The brain's job:
//     1. Load the SOUL (persona) from SOUL.md
//     2. Pass the PRD/BRD document content to the LLM
//     3. Get back a structured problem challenge + research plan
//     4. Fall back to a template if the LLM is unavailable
//
// ============================================================================

import {
  agentRuntime,
  chatJson,
  codeBuddyChatJson,
  loadSoul,
  RateLimitError,
} from "@foru-workshop/llm";
import { OutputSchema, type Input, type Output } from "./contract.js";
import { fallback } from "./fallback.js";

export async function brain(input: Input): Promise<Output> {
  const soul = await loadSoul(import.meta.url);

  const messages = [
    { role: "system" as const, content: soul },
    {
      role: "user" as const,
      content: JSON.stringify({
        documentType: input.documentType,
        documentTitle: input.documentTitle,
        documentContent: input.documentContent,
      }),
    },
  ];

  const runtime = agentRuntime();
  try {
    if (runtime === "codebuddy") {
      return await codeBuddyChatJson(messages, OutputSchema, { maxTokens: 8000 });
    }
    return await chatJson(messages, OutputSchema, { temperature: 0.4, maxTokens: 8000 });
  } catch (err) {
    if (err instanceof RateLimitError) return fallback(input);
    throw err;
  }
}
