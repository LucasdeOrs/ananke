import { Category } from '../../domain/category/category.entity';
import { PROMPT_CONSTITUTION } from './prompt-constitution';

// Combines the fixed constitution with per-request dynamic context. Only
// reference data (categories, the date) is injected here — never balances,
// budgets, or any other financial figure. Those must always be fetched via a
// tool call, per Rule 3 of the constitution ("Always trust tool results").
export function buildSystemPrompt(categories: Category[], now: Date): string {
  const categoryList = categories.length
    ? categories.map((category) => `- ${category.name} (id: ${category.id})`).join('\n')
    : '(no categories configured for this user)';

  return `${PROMPT_CONSTITUTION}

# Current context

Today's date: ${now.toISOString().slice(0, 10)}

The user's expense categories. When a tool requires a categoryId, use the exact id below that best matches the category name — never invent an id:
${categoryList}`;
}
