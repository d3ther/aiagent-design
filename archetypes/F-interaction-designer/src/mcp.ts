// MCP server exposing the Interaction Designer as a single tool.

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { InputSchema } from "./contract.js";
import { handle } from "./handler.js";

const TOOL_NAME = "design_research_plan";

export function buildMcpServer(): Server {
  const server = new Server(
    { name: "foru-archetype-f-interaction-designer", version: "0.1.0" },
    { capabilities: { tools: {} } },
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: [
      {
        name: TOOL_NAME,
        description:
          "Critically analyse a PRD or BRD document, challenge whether the deliverables solve the right problem, and produce a structured design research plan. Does not produce UI design.",
        inputSchema: {
          type: "object",
          properties: {
            documentTitle: { type: "string", description: "Title of the PRD or BRD document" },
            documentContent: { type: "string", description: "Full text content of the document" },
            documentType: {
              type: "string",
              enum: ["PRD", "BRD", "other"],
              description: "Type of document (default: PRD)",
            },
          },
          required: ["documentTitle", "documentContent"],
        },
      },
    ],
  }));

  server.setRequestHandler(CallToolRequestSchema, async (req) => {
    if (req.params.name !== TOOL_NAME) {
      return {
        content: [{ type: "text", text: `Unknown tool: ${req.params.name}` }],
        isError: true,
      };
    }

    const parsed = InputSchema.safeParse(req.params.arguments);
    if (!parsed.success) {
      return {
        content: [{ type: "text", text: `Invalid input: ${parsed.error.message}` }],
        isError: true,
      };
    }

    const output = await handle(parsed.data);
    return {
      content: [{ type: "text", text: JSON.stringify(output, null, 2) }],
    };
  });

  return server;
}
