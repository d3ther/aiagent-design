import { z } from "zod";

// ── Header ──────────────────────────────────────────────────────────────────

const DrpHeaderSchema = z.object({
  projectCode: z.string(),
  buFunction: z.string(),
  designBriefOwner: z.string(),
  designResearchPic: z.string(),
  documentCreatedOn: z.string(),
});

// ── Section 1: Research Objectives ──────────────────────────────────────────

const ResearchObjectiveSchema = z.object({
  id: z.number(),
  objective: z.string(),
  subPoints: z.array(z.string()),
});

// ── Section 2: Contextual Information ───────────────────────────────────────

const ContextualInfoSchema = z.object({
  competitorBenchmarks: z.array(z.string()),
  literatureReview: z.array(z.string()),
  summary: z.string(),
});

// ── Section 3: Hypotheses ────────────────────────────────────────────────────

const HypothesisClusterSchema = z.object({
  id: z.number(),
  hypotheses: z.array(z.string()),
  hmwStatements: z.array(z.string()),
  linkedObjectives: z.array(z.string()),
});

// ── Section 4: Design Research Questions ────────────────────────────────────

const DrQuestionGroupSchema = z.object({
  linkedObjectiveAndHmw: z.string(),
  questions: z.array(z.string()),
});

// ── Section 5: Methodology ───────────────────────────────────────────────────

const MethodSchema = z.object({
  priority: z.enum(["P0", "P1", "P2"]),
  name: z.string(),
  rationale: z.string(),
});

// ── Section 6: Sampling Strategy ────────────────────────────────────────────

const ParticipantGroupSchema = z.object({
  segment: z.string(),
  why: z.string(),
  howRecruited: z.string(),
  minimizeBias: z.string(),
});

// ── Section 7: Timeline ──────────────────────────────────────────────────────

const TimelinePhaseSchema = z.object({
  period: z.string(),
  activities: z.array(z.string()),
});

// ── Problem Challenges (pre-research critique of the input document) ─────────

const ProblemChallengeSchema = z.object({
  challenge: z.string(),
  rationale: z.string(),
  severity: z.enum(["critical", "major", "minor"]),
});

// ── Full output ──────────────────────────────────────────────────────────────

export const InteractionDesignerOutputSchema = z.object({
  problemStatement: z.string(),
  problemChallenges: z.array(ProblemChallengeSchema),
  drp: z.object({
    header: DrpHeaderSchema,
    section1_objectives: z.array(ResearchObjectiveSchema),
    section2_contextualInfo: ContextualInfoSchema,
    section3_hypotheses: z.array(HypothesisClusterSchema),
    section4_researchQuestions: z.array(DrQuestionGroupSchema),
    section5_methodology: z.array(MethodSchema),
    section6_sampling: z.array(ParticipantGroupSchema),
    section7_timeline: z.array(TimelinePhaseSchema),
    section8_expenses: z.string(),
    section9_approvalNotes: z.string(),
    section10_addendum: z.string(),
  }),
});

// ── Input ────────────────────────────────────────────────────────────────────

export const InteractionDesignerInputSchema = z.object({
  documentTitle: z.string(),
  documentContent: z.string(),
  documentType: z.enum(["PRD", "BRD", "other"]).optional().default("PRD"),
});

export type InteractionDesignerInput = z.infer<typeof InteractionDesignerInputSchema>;
export type InteractionDesignerOutput = z.infer<typeof InteractionDesignerOutputSchema>;

export const INTERACTION_DESIGNER_SAMPLE_INPUT: InteractionDesignerInput = {
  documentTitle: "PRD: Trader Portfolio Dashboard v2",
  documentContent: `## Overview\nWe will build a new portfolio dashboard that shows real-time P&L, open positions, and one-click close buttons.\n\n## Goals\n- Reduce time-to-close a position from 4 clicks to 1 click\n- Show live P&L in the header\n\n## Deliverables\n- Redesigned dashboard layout\n- One-click close modal\n- Real-time P&L ticker`,
  documentType: "PRD",
};
