import { classifyFromRulesAndKeywords } from '@/services/categorizer/categoryClassifier';
import type { MerchantRule } from '@/types/receipt';

describe('classifyFromRulesAndKeywords', () => {
  it('prefers learned user merchant rules over keyword defaults', () => {
    const rules: MerchantRule[] = [
      {
        id: 'rule_1',
        merchantPattern: 'starbucks',
        categoryId: 'entertainment',
        defaultCurrency: 'MYR',
        hitCount: 3,
        updatedAt: '2026-11-30T00:00:00Z',
      },
    ];

    const result = classifyFromRulesAndKeywords(
      'Starbucks Reserve Mid Valley',
      ['Caramel Macchiato'],
      rules
    );
    expect(result.categoryId).toBe('entertainment');
    expect(result.matchedRule).toBe(true);
  });

  it('classifies English and Chinese merchants accurately via offline keywords', () => {
    expect(
      classifyFromRulesAndKeywords('99 Speedmart Sdn Bhd', ['Cooking Oil'], []).categoryId
    ).toBe('groceries');

    expect(
      classifyFromRulesAndKeywords('Shell Station Jalan Ampang', ['RON95 Fuel'], []).categoryId
    ).toBe('transport');

    expect(
      classifyFromRulesAndKeywords('瑞幸咖啡 Luckin Coffee', ['生椰拿铁'], []).categoryId
    ).toBe('food');
  });
});
