import { chat, loadSoul } from "@foru-workshop/llm";
import { OutputSchema, type Input, type Output } from "./contract.js";

export async function brain(input: Input): Promise<Output> {
  const soul = await loadSoul(import.meta.url);

  const raw = await chat(
    [
      { role: "system", content: soul },
      {
        role: "user",
        content: JSON.stringify({
          projectTitle: input.projectTitle,
          drpMarkdown: input.drpMarkdown,
        }),
      },
    ],
    { maxTokens: 16000 },
  );

  // Strip markdown fences if present
  const stripped = raw.replace(/^\s*```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "").trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(stripped);
  } catch {
    throw new Error(`Visual Designer did not return valid JSON: ${stripped.slice(0, 200)}`);
  }

  return OutputSchema.parse(parsed);
}
