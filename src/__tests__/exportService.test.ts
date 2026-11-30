import {
  escapeCsvCell,
  generateJsonBackup,
  generateLineItemsCsv,
  generateReceiptsSummaryCsv,
} from '@/services/export/exportService';
import type { Receipt } from '@/types/receipt';

const SAMPLE_RECEIPT: Receipt = {
  id: 'rcpt_1',
  merchantName: 'Kopitiam "Ah Seng", KL',
  merchantAddress: null,
  receiptDate: '2026-11-30',
  receiptTime: '09:15',
  currency: 'MYR',
  subtotalCents: 1500,
  taxCents: 90,
  serviceChargeCents: 0,
  discountCents: 0,
  totalCents: 1590,
  paymentMethod: 'Touch \'n Go',
  categoryId: 'food',
  confidence: 'high',
  rawOcrText: null,
  imageUri: null,
  notes: null,
  createdAt: '2026-11-30T01:15:00Z',
  updatedAt: '2026-11-30T01:15:00Z',
  items: [
    {
      id: 'item_1',
      receiptId: 'rcpt_1',
      name: 'Kopi O Kosong',
      quantity: 2,
      unitPriceCents: 250,
      totalPriceCents: 500,
      sortOrder: 0,
    },
    {
      id: 'item_2',
      receiptId: 'rcpt_1',
      name: 'Nasi Lemak',
      quantity: 1,
      unitPriceCents: 1000,
      totalPriceCents: 1000,
      sortOrder: 1,
    },
  ],
};

describe('exportService', () => {
  it('escapes commas and double quotes in CSV cells', () => {
    expect(escapeCsvCell('Kopitiam "Ah Seng", KL')).toBe('"Kopitiam ""Ah Seng"", KL"');
  });

  it('generates summary CSV and line-items CSV cleanly', () => {
    const summaryCsv = generateReceiptsSummaryCsv([SAMPLE_RECEIPT]);
    expect(summaryCsv).toContain('Receipt ID,Date,Time,Merchant');
    expect(summaryCsv).toContain('"Kopitiam ""Ah Seng"", KL"');
    expect(summaryCsv).toContain('15.90');

    const itemsCsv = generateLineItemsCsv([SAMPLE_RECEIPT]);
    const lines = itemsCsv.split('\r\n');
    expect(lines).toHaveLength(3); // 1 header + 2 items
    expect(lines[1]).toContain('Kopi O Kosong,2,2.50,5.00');
  });

  it('generates structured JSON backup', () => {
    const parsed = JSON.parse(generateJsonBackup([SAMPLE_RECEIPT]));
    expect(parsed.receiptCount).toBe(1);
    expect(parsed.receipts[0].items).toHaveLength(2);
  });
});
