import { z } from "zod";

export const VisualDesignerInputSchema = z.object({
  projectTitle: z.string(),
  drpMarkdown: z.string(),
});

export const DesignRationaleItemSchema = z.object({
  decision: z.string(),
  reason: z.string(),
});

export const VisualDesignerOutputSchema = z.object({
  html: z.string(),
  rationale: z.array(DesignRationaleItemSchema),
});

export const InputSchema = VisualDesignerInputSchema;
export const OutputSchema = VisualDesignerOutputSchema;

export type Input = z.infer<typeof VisualDesignerInputSchema>;
export type Output = z.infer<typeof VisualDesignerOutputSchema>;
