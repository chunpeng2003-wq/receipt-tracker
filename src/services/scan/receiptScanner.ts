import { classifyReceiptDraft } from '@/services/categorizer/categoryClassifier';
import { prepareAndSaveReceiptImage } from '@/services/image/imageManager';
import { defaultOcrEngine, type OcrEngine } from '@/services/ocr/ocrEngine';
import { parseReceiptFromOcr } from '@/services/parser/receiptParser';
import type { AppSettings, ReceiptDraft } from '@/types/receipt';

export async function scanReceiptFromImageUri(
  sourceUri: string,
  settings: AppSettings,
  ocrEngine: OcrEngine = defaultOcrEngine
): Promise<ReceiptDraft> {
  const savedImageUri = await prepareAndSaveReceiptImage(sourceUri);
  const ocrResult = await ocrEngine.recognize(savedImageUri, settings.ocrScript);

  const draft = parseReceiptFromOcr(ocrResult, {
    defaultCurrency: settings.defaultCurrency,
    imageUri: savedImageUri,
  });

  const suggestion = await classifyReceiptDraft(draft);
  return {
    ...draft,
    categoryId: suggestion.categoryId,
  };
}
