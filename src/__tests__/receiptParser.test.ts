import { parseReceiptFromOcr } from '@/services/parser/receiptParser';
import type { OcrResult } from '@/types/receipt';

describe('parseReceiptFromOcr', () => {
  it('parses a spatial two-column Malaysian supermarket receipt with high confidence', () => {
    const ocr: OcrResult = {
      rawText: '',
      lines: [
        { text: 'TAX INVOICE', frame: { left: 100, top: 10, width: 120, height: 20 } },
        { text: 'JAYA GROCER', frame: { left: 90, top: 36, width: 140, height: 24 } },
        { text: 'Lot 12, Jalan Bukit Bintang', frame: { left: 40, top: 64, width: 220, height: 18 } },
        { text: '30/11/2026  14:25', frame: { left: 20, top: 90, width: 140, height: 18 } },
        { text: '2 x Fresh Milk 1L', frame: { left: 20, top: 130, width: 160, height: 20 } },
        { text: 'RM 15.80', frame: { left: 250, top: 131, width: 70, height: 20 } },
        { text: 'Sourdough Loaf', frame: { left: 20, top: 158, width: 140, height: 20 } },
        { text: '9.50 SR', frame: { left: 260, top: 159, width: 60, height: 20 } },
        { text: 'Subtotal', frame: { left: 20, top: 196, width: 80, height: 20 } },
        { text: '25.30', frame: { left: 260, top: 196, width: 60, height: 20 } },
        { text: 'SST 6%', frame: { left: 20, top: 222, width: 70, height: 20 } },
        { text: '1.52', frame: { left: 270, top: 222, width: 50, height: 20 } },
        { text: 'TOTAL', frame: { left: 20, top: 252, width: 70, height: 22 } },
        { text: 'RM 26.82', frame: { left: 245, top: 252, width: 75, height: 22 } },
        { text: 'Paid via DuitNow QR', frame: { left: 20, top: 285, width: 160, height: 18 } },
      ],
    };

    const draft = parseReceiptFromOcr(ocr, { defaultCurrency: 'USD' });

    expect(draft.merchantName).toBe('JAYA GROCER');
    expect(draft.merchantAddress).toContain('Jalan Bukit Bintang');
    expect(draft.receiptDate).toBe('2026-11-30');
    expect(draft.receiptTime).toBe('14:25');
    expect(draft.currency).toBe('MYR');
    expect(draft.subtotalCents).toBe(2530);
    expect(draft.taxCents).toBe(152);
    expect(draft.totalCents).toBe(2682);
    expect(draft.paymentMethod).toBe('DuitNow QR');
    expect(draft.confidence).toBe('high');
    expect(draft.items).toHaveLength(2);
    expect(draft.items[0]).toMatchObject({
      name: 'Fresh Milk 1L',
      quantity: 2,
      totalPriceCents: 1580,
    });
    expect(draft.items[1]).toMatchObject({
      name: 'Sourdough Loaf',
      quantity: 1,
      totalPriceCents: 950,
    });
  });

  it('ignores tendered cash & change and handles wrapped item lines in SGD', () => {
    const rawText = [
      'Kopi & Toast Bistro',
      'Date: 29 Nov 2026 08:45 AM',
      'KAYA BUTTER TOAST SET',
      '2 x 6.50   13.00',
      'Iced Kopi C   3.20',
      'Subtotal   16.20',
      'Service Charge 10%   1.62',
      'GST 9%   1.46',
      'Grand Total   S$19.28',
      'CASH   50.00',
      'CHANGE   30.72',
      'THANK YOU',
    ].join('\n');

    const draft = parseReceiptFromOcr(
      {
        rawText,
        lines: rawText.split('\n').map((text) => ({ text })),
      },
      { defaultCurrency: 'MYR' }
    );

    expect(draft.merchantName).toBe('Kopi & Toast Bistro');
    expect(draft.receiptDate).toBe('2026-11-29');
    expect(draft.receiptTime).toBe('08:45');
    expect(draft.currency).toBe('SGD');
    expect(draft.serviceChargeCents).toBe(162);
    expect(draft.taxCents).toBe(146);
    expect(draft.totalCents).toBe(1928);
    expect(draft.paymentMethod).toBe('Cash');
    expect(draft.items).toHaveLength(2);
    expect(draft.items[0]).toMatchObject({
      name: 'KAYA BUTTER TOAST SET',
      quantity: 2,
      unitPriceCents: 650,
      totalPriceCents: 1300,
    });
    expect(draft.confidence).toBe('high');
  });

  it('parses Chinese bilingual receipts with discounts and WeChat Pay', () => {
    const rawText = [
      '小票',
      '瑞幸咖啡 Luckin Coffee',
      '2026年11月30日 10:15',
      '生椰拿铁 x2   36.00',
      '美式咖啡   14.00',
      '小计   50.00',
      '优惠折扣   -10.00',
      '实付合计   ¥40.00',
      '微信支付',
    ].join('\n');

    const draft = parseReceiptFromOcr({
      rawText,
      lines: rawText.split('\n').map((text) => ({ text })),
    });

    expect(draft.merchantName).toBe('瑞幸咖啡 Luckin Coffee');
    expect(draft.receiptDate).toBe('2026-11-30');
    expect(draft.receiptTime).toBe('10:15');
    expect(draft.currency).toBe('CNY');
    expect(draft.discountCents).toBe(1000);
    expect(draft.totalCents).toBe(4000);
    expect(draft.paymentMethod).toBe('WeChat Pay');
    expect(draft.items).toHaveLength(2);
    expect(draft.confidence).toBe('high');
  });

  it('estimates total from items with warning when total line is unreadable', () => {
    const rawText = [
      'Neighborhood Pharmacy',
      '30/11/2026',
      'Vitamin C 1000mg   24.90',
      'Bandages   6.10',
    ].join('\n');

    const draft = parseReceiptFromOcr({
      rawText,
      lines: rawText.split('\n').map((text) => ({ text })),
    });

    expect(draft.totalCents).toBe(3100);
    expect(draft.warnings?.length).toBeGreaterThan(0);
  });
});
