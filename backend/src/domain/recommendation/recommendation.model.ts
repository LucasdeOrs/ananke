// Matches docs/Service-contracts.md "Recommendation Object" almost literally.
// `categoryId` is an approved extension (not in the doc) — without it, a
// budget-related recommendation can't be traced back to which category it's
// about, which a future AI Layer or UI would need.
//
// title/description are deterministic templates, not AI-generated text: they
// state facts (a percentage, a status), never behavioral advice ("you
// should..."). suggestedAction stays unpopulated in this phase to avoid any
// risk of drifting into advisory language.
export type RecommendationType =
  | 'BUDGET_WARNING'
  | 'BUDGET_EXCEEDED'
  | 'GOAL_AT_RISK'
  | 'SPENDING_PACE_WARNING'
  | 'SAFE_TO_SPEND';

export type RecommendationSeverity = 'info' | 'warning' | 'critical';

export interface Recommendation {
  type: RecommendationType;
  severity: RecommendationSeverity;
  title: string;
  description: string;
  suggestedAction?: string;
  categoryId?: string;
}
