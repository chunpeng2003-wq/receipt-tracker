import TextRecognition, {
  TextRecognitionScript,
  type TextRecognitionResult,
} from '@react-native-ml-kit/text-recognition';
import type { OcrLine, OcrResult, OcrScriptPreference } from '@/types/receipt';

export interface OcrEngine {
  recognize(imageUri: string, scriptPreference: OcrScriptPreference): Promise<OcrResult>;
}

function mapResultToLines(result: TextRecognitionResult): OcrLine[] {
  const lines: OcrLine[] = [];
  for (const block of result.blocks ?? []) {
    for (const line of block.lines ?? []) {
      const trimmed = line.text.trim();
      if (!trimmed) continue;
      lines.push({
        text: trimmed,
        frame: line.frame
          ? {
              left: line.frame.left,
              top: line.frame.top,
              width: line.frame.width,
              height: line.frame.height,
            }
          : undefined,
      });
    }
  }

  if (lines.length === 0 && result.text.trim().length > 0) {
    return result.text
      .split(/\r?\n/)
      .map((t) => t.trim())
      .filter(Boolean)
      .map((text) => ({ text }));
  }

  return lines;
}

function containsCjk(text: string): boolean {
  return /[\u4e00-\u9fff]/.test(text);
}

export class MlKitOcrEngine implements OcrEngine {
  async recognize(
    imageUri: string,
    scriptPreference: OcrScriptPreference = 'both'
  ): Promise<OcrResult> {
    if (scriptPreference === 'latin') {
      const latinResult = await TextRecognition.recognize(
        imageUri,
        TextRecognitionScript.LATIN
      );
      return {
        rawText: latinResult.text,
        lines: mapResultToLines(latinResult),
      };
    }

    if (scriptPreference === 'chinese') {
      const zhResult = await TextRecognition.recognize(
        imageUri,
        TextRecognitionScript.CHINESE
      );
      return {
        rawText: zhResult.text,
        lines: mapResultToLines(zhResult),
      };
    }

    // 'both': Run Latin first; also run Chinese if enabled so bilingual receipts
    // preserve Chinese merchant/item names while keeping crisp Latin digits/prices.
    const latinResult = await TextRecognition.recognize(
      imageUri,
      TextRecognitionScript.LATIN
    );
    let zhResult: TextRecognitionResult | null = null;
    try {
      zhResult = await TextRecognition.recognize(
        imageUri,
        TextRecognitionScript.CHINESE
      );
    } catch {
      zhResult = null;
    }

    if (zhResult && containsCjk(zhResult.text)) {
      const zhLines = mapResultToLines(zhResult);
      const latinLines = mapResultToLines(latinResult);
      // Prefer the Chinese recognizer when CJK characters are genuinely present and line count is healthy
      if (zhLines.length >= Math.floor(latinLines.length * 0.7)) {
        return {
          rawText: zhResult.text,
          lines: zhLines,
        };
      }
    }

    return {
      rawText: latinResult.text,
      lines: mapResultToLines(latinResult),
    };
  }
}

export const defaultOcrEngine: OcrEngine = new MlKitOcrEngine();
