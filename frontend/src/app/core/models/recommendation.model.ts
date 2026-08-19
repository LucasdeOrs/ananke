// Mirrors the backend's Recommendation object (docs/Service-contracts.md).
// Generated exclusively by the backend's Recommendation Engine — the
// frontend never creates or derives these itself.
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
