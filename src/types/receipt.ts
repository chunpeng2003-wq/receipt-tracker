export type ConfidenceLevel = 'high' | 'medium' | 'low';

export type OcrScriptPreference = 'both' | 'latin' | 'chinese';

export interface OcrFrame {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface OcrLine {
  text: string;
  frame?: OcrFrame;
}

export interface OcrResult {
  rawText: string;
  lines: OcrLine[];
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  isDefault: boolean;
}

export interface ReceiptItem {
  id: string;
  receiptId: string;
  name: string;
  quantity: number;
  unitPriceCents: number | null;
  totalPriceCents: number;
  sortOrder: number;
}

export interface ReceiptItemInput {
  id?: string;
  name: string;
  quantity: number;
  unitPriceCents: number | null;
  totalPriceCents: number;
}

export interface Receipt {
  id: string;
  merchantName: string;
  merchantAddress: string | null;
  receiptDate: string; // YYYY-MM-DD
  receiptTime: string | null; // HH:MM
  currency: string;
  subtotalCents: number | null;
  taxCents: number;
  serviceChargeCents: number;
  discountCents: number;
  totalCents: number;
  paymentMethod: string | null;
  categoryId: string;
  confidence: ConfidenceLevel;
  rawOcrText: string | null;
  imageUri: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  items: ReceiptItem[];
}

export interface ReceiptDraft {
  merchantName: string;
  merchantAddress: string | null;
  receiptDate: string;
  receiptTime: string | null;
  currency: string;
  subtotalCents: number | null;
  taxCents: number;
  serviceChargeCents: number;
  discountCents: number;
  totalCents: number;
  paymentMethod: string | null;
  categoryId: string;
  confidence: ConfidenceLevel;
  rawOcrText: string | null;
  imageUri: string | null;
  notes: string | null;
  items: ReceiptItemInput[];
  reconciliationDiffCents?: number;
  warnings?: string[];
}

export interface MerchantRule {
  id: string;
  merchantPattern: string;
  categoryId: string;
  defaultCurrency: string | null;
  hitCount: number;
  updatedAt: string;
}

export interface AppSettings {
  defaultCurrency: string;
  ocrScript: OcrScriptPreference;
  autoSaveHighConfidence: boolean;
}

export interface ReceiptFilter {
  searchQuery?: string;
  categoryId?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  limit?: number;
  offset?: number;
}

export interface CurrencyTotals {
  currency: string;
  todayCents: number;
  weekCents: number;
  monthCents: number;
  receiptCount: number;
}

export interface CategorySpend {
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  categoryIcon: string;
  currency: string;
  totalCents: number;
  receiptCount: number;
}

export interface DailySpendPoint {
  date: string;
  currency: string;
  totalCents: number;
}

export interface MerchantSpend {
  merchantName: string;
  currency: string;
  totalCents: number;
  visitCount: number;
}

export interface SpendSummary {
  totalsByCurrency: CurrencyTotals[];
  byCategory: CategorySpend[];
  dailySeries: DailySpendPoint[];
  topMerchants: MerchantSpend[];
}
