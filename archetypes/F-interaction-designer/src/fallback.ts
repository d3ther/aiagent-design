// No-LLM template path. Used when LLM_API_KEY is missing or the rate-limit
// cap is hit. Returns a structurally valid output matching the DRP template.

import type { Input, Output } from "./contract.js";

export async function fallback(input: Input): Promise<Output> {
  const today = new Date().toLocaleDateString("en-GB", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });

  return {
    problemStatement:
      `[Fallback] The document "${input.documentTitle}" describes solution deliverables ` +
      `but the underlying user problem has not been validated through research.`,

    problemChallenges: [
      {
        challenge: "The document specifies deliverables without a validated problem statement grounded in user research.",
        rationale: "Teams frequently conflate product goals with user needs. Without evidence that users experience the stated problem, deliverables may solve a non-issue.",
        severity: "critical",
      },
      {
        challenge: "Success metrics appear to measure output (features shipped) rather than outcome (measurable user behaviour change).",
        rationale: "Output metrics create an illusion of progress. Baseline user behaviour must be established before metrics are meaningful.",
        severity: "major",
      },
    ],

    drp: {
      header: {
        projectCode: "TBD",
        buFunction: "TBD — derive from document",
        designBriefOwner: "TBD",
        designResearchPic: "TBD — to be assigned",
        documentCreatedOn: today,
      },

      section1_objectives: [
        {
          id: 1,
          objective: "Validate whether the problem framed in the document reflects a genuine, recurring user need.",
          subPoints: [
            "Understand the frequency and severity of the stated problem from the user's perspective.",
            "Determine whether users are aware of and affected by this problem in their current workflow.",
            "Identify how users currently work around the problem and the cost of those workarounds.",
          ],
        },
        {
          id: 2,
          objective: "Understand what success looks like from the user's perspective — independent of proposed solutions.",
          subPoints: [
            "Identify what users consider an acceptable resolution to the problem.",
            "Surface any unstated constraints or needs that the document may have missed.",
          ],
        },
      ],

      section2_contextualInfo: {
        competitorBenchmarks: [
          "Identify 2-3 comparable products in the same domain to benchmark against.",
          "Review internal prior research or related projects within the organisation.",
        ],
        literatureReview: [
          "Search for published research on user behaviour in this domain.",
          "Review any existing analytics or behavioural data the team already has.",
        ],
        summary:
          "No desk research has been conducted yet. This fallback response indicates the LLM was unavailable. " +
          "Contextual information should be gathered before research sessions begin.",
      },

      section3_hypotheses: [
        {
          id: 1,
          hypotheses: [
            "Users may not experience the problem described in the document as a primary pain point.",
            "The proposed deliverables may address a symptom rather than the root cause.",
          ],
          hmwStatements: [
            "HMW validate whether the stated problem is the most impactful one to solve for users?",
            "HMW identify the root cause rather than designing for the visible symptom?",
          ],
          linkedObjectives: ["Objective 1"],
        },
        {
          id: 2,
          hypotheses: [
            "Users have developed workarounds that reveal deeper unmet needs not captured in the document.",
          ],
          hmwStatements: [
            "HMW uncover the workarounds users rely on and understand what they reveal about unmet needs?",
          ],
          linkedObjectives: ["Objective 1", "Objective 2"],
        },
      ],

      section4_researchQuestions: [
        {
          linkedObjectiveAndHmw: "Objective 1 + HMW #1: Validate the problem",
          questions: [
            "Walk me through the last time you encountered this situation. What happened?",
            "How often does this happen? What do you typically do?",
            "What feels most frustrating about the current experience?",
            "What would have to change for this to feel resolved?",
          ],
        },
        {
          linkedObjectiveAndHmw: "Objective 2 + HMW #2: Understand success from the user's perspective",
          questions: [
            "If you could change one thing about how this currently works, what would it be?",
            "What does a good outcome look like to you — in your own words?",
            "Are there other tools or products you use that handle this better? What do they do differently?",
          ],
        },
      ],

      section5_methodology: [
        {
          priority: "P0",
          name: "Contextual inquiry",
          rationale:
            "Observe users performing the relevant tasks in their natural environment to surface undocumented behaviours, workarounds, and pain points that cannot be recalled accurately in interviews.",
        },
        {
          priority: "P0",
          name: "Problem framing interview",
          rationale:
            "Understand how users articulate the problem in their own language. Validates or challenges the problem statement in the document before any solution design begins.",
        },
        {
          priority: "P1",
          name: "Competitor benchmarking",
          rationale:
            "Identify how comparable products handle the same problem space. Provides a baseline for what users may already expect.",
        },
      ],

      section6_sampling: [
        {
          segment: "Users who encounter the problem described in the document regularly",
          why: "Direct experience with the problem ensures feedback is grounded in real behaviour, not speculation.",
          howRecruited: "Internal recruitment pool or product analytics to identify active users matching the target profile.",
          minimizeBias: "Screen for users who have not been briefed on the proposed solution. Use open-ended screening questions.",
        },
        {
          segment: "Users who have found workarounds for the same problem",
          why: "Workaround users reveal the true cost of the problem and surface needs the document may have missed.",
          howRecruited: "Identify via support tickets, customer success logs, or community forums.",
          minimizeBias: "Avoid recruiting users who are advocates for the existing product — they may understate frustrations.",
        },
      ],

      section7_timeline: [
        {
          period: "Week 1",
          activities: [
            "Complete and align on Design Research Plan",
            "Desk research and competitor benchmarking",
            "Draft discussion guide and screening criteria",
          ],
        },
        {
          period: "Week 2",
          activities: [
            "Participant recruitment",
            "DRP review and sign-off",
          ],
        },
        {
          period: "Week 3",
          activities: [
            "Conduct research sessions (contextual inquiry + interviews)",
            "Begin synthesis",
          ],
        },
        {
          period: "Week 4",
          activities: [
            "Complete synthesis and affinity mapping",
            "Share research findings and recommendations",
          ],
        },
      ],

      section8_expenses: "Participant compensation to be confirmed per company SOP. No tool or platform costs anticipated at this stage.",

      section9_approvalNotes:
        "DRP requires sign-off from Design Lead and Product Owner before recruitment begins. " +
        "If participant compensation is involved, budget approval must be obtained in advance.",

      section10_addendum: "No addendum at this stage.",
    },
  };
}
