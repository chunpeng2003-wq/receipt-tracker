import { CATEGORY_KEYWORDS } from '@/constants/categories';
import { listMerchantRules, normalizeMerchantPattern } from '@/db/receiptRepository';
import type { MerchantRule, ReceiptDraft } from '@/types/receipt';

export interface CategorySuggestion {
  categoryId: string;
  matchedRule: boolean;
}

export function classifyFromRulesAndKeywords(
  merchantName: string,
  itemNames: string[],
  learnedRules: MerchantRule[]
): CategorySuggestion {
  const normalizedMerchant = normalizeMerchantPattern(merchantName);

  // 1. Exact or substring match against user's learned merchant rules
  if (normalizedMerchant) {
    const exact = learnedRules.find((r) => r.merchantPattern === normalizedMerchant);
    if (exact) {
      return { categoryId: exact.categoryId, matchedRule: true };
    }

    const partial = learnedRules.find(
      (r) =>
        normalizedMerchant.includes(r.merchantPattern) ||
        r.merchantPattern.includes(normalizedMerchant)
    );
    if (partial) {
      return { categoryId: partial.categoryId, matchedRule: true };
    }
  }

  // 2. Score categories using bilingual merchant + line-item keywords
  const merchantText = merchantName.toLowerCase();
  const itemsText = itemNames.join(' ').toLowerCase();
  let bestCategory = 'other';
  let bestScore = 0;

  for (const [categoryId, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    let score = 0;
    for (const kw of keywords) {
      if (merchantText.includes(kw)) {
        score += 3; // Merchant name matches carry higher weight
      } else if (itemsText.includes(kw)) {
        score += 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestCategory = categoryId;
    }
  }

  return { categoryId: bestCategory, matchedRule: false };
}

export async function classifyReceiptDraft(
  draft: ReceiptDraft
): Promise<CategorySuggestion> {
  const rules = await listMerchantRules();
  return classifyFromRulesAndKeywords(
    draft.merchantName,
    draft.items.map((i) => i.name),
    rules
  );
}
