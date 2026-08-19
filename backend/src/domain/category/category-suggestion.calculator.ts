// Pure calculation — no persistence, no I/O. "Better Categorization" (Phase
// 3.7, Product-roadmap.md Phase 2), approved Option A: no new domain
// concept, no persisted merchant->category mapping. This just picks the
// most frequent category out of the user's own past expenses for a given
// merchant — the AI decides how much to trust it (Rule "AI reasons, the
// system executes"), this only ever returns a deterministic fact, never a
// recommendation to act on blindly.
//
// Phase 3.8 added `correctionCounts`: an explicit category correction (the
// user manually moved an expense away from a category) is a stronger signal
// than passive history and takes priority outright — not blended/weighted,
// since a blend would still let stale majority history override a correction
// the user made on purpose.
export interface CategorySuggestion {
  categoryId: string;
  occurrences: number;
  totalMatches: number;
  source: 'correction' | 'history';
}

// Both count maps are already scoped to one merchant (case-insensitive
// match) and one user — see CategorySuggestionService. Ties broken by
// first-seen order in the input, which in practice is insertion order from
// a SQL GROUP BY with no further tiebreak; not meaningful enough to sort on
// deliberately.
export function suggestCategoryForMerchant(
  historyCounts: Record<string, number>,
  correctionCounts: Record<string, number>,
): CategorySuggestion | null {
  const correctionSuggestion = pickMajority(correctionCounts);
  if (correctionSuggestion) {
    return { ...correctionSuggestion, source: 'correction' };
  }

  const historySuggestion = pickMajority(historyCounts);
  if (historySuggestion) {
    return { ...historySuggestion, source: 'history' };
  }

  return null;
}

function pickMajority(categoryCounts: Record<string, number>): Omit<CategorySuggestion, 'source'> | null {
  const entries = Object.entries(categoryCounts);
  if (entries.length === 0) {
    return null;
  }

  const [categoryId, occurrences] = entries.reduce((max, entry) => (entry[1] > max[1] ? entry : max));
  const totalMatches = entries.reduce((sum, [, count]) => sum + count, 0);

  return { categoryId, occurrences, totalMatches };
}
