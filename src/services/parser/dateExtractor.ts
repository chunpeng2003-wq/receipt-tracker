import { getTodayIsoDate } from '@/utils/date';

const MONTH_MAP: Record<string, number> = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

function formatDateParts(year: number, month: number, day: number): string | null {
  if (year < 2000 || year > 2099 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const d = new Date(year, month - 1, day);
  if (
    d.getFullYear() !== year ||
    d.getMonth() !== month - 1 ||
    d.getDate() !== day
  ) {
    return null;
  }
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function extractDateFromRows(rows: string[]): {
  receiptDate: string;
  receiptTime: string | null;
  foundDate: boolean;
} {
  let receiptDate: string | null = null;
  let receiptTime: string | null = null;

  for (const rawRow of rows) {
    const row = rawRow.trim();
    if (!row) continue;

    if (!receiptDate) {
      // 1. YYYY-MM-DD, YYYY/MM/DD, YYYY年MM月DD日
      const ymd = row.match(/(\d{4})\s*[-/.年]\s*(\d{1,2})\s*[-/.月]\s*(\d{1,2})日?/);
      if (ymd) {
        receiptDate = formatDateParts(Number(ymd[1]), Number(ymd[2]), Number(ymd[3]));
      }
    }

    if (!receiptDate) {
      // 2. DD MMM YYYY or DD-MMM-YYYY or DD MMM YY
      const dmyNamed = row.match(
        /\b(\d{1,2})\s*[-\s/]\s*([A-Za-z]{3,9})\s*[-\s/,]\s*(\d{2,4})\b/
      );
      if (dmyNamed) {
        const month = MONTH_MAP[dmyNamed[2].toLowerCase()];
        const rawYear = Number(dmyNamed[3]);
        const year = rawYear < 100 ? 2000 + rawYear : rawYear;
        if (month) {
          receiptDate = formatDateParts(year, month, Number(dmyNamed[1]));
        }
      }
    }

    if (!receiptDate) {
      // 3. MMM DD, YYYY
      const mdyNamed = row.match(
        /\b([A-Za-z]{3,9})\s+(\d{1,2}),?\s+(\d{4})\b/
      );
      if (mdyNamed) {
        const month = MONTH_MAP[mdyNamed[1].toLowerCase()];
        if (month) {
          receiptDate = formatDateParts(Number(mdyNamed[3]), month, Number(mdyNamed[2]));
        }
      }
    }

    if (!receiptDate) {
      // 4. DD/MM/YYYY or DD-MM-YYYY or DD/MM/YY (falls back to MM/DD if second > 12)
      const dmyNum = row.match(/\b(\d{1,2})\s*[/\-.]\s*(\d{1,2})\s*[/\-.]\s*(\d{2,4})\b/);
      if (dmyNum) {
        const a = Number(dmyNum[1]);
        const b = Number(dmyNum[2]);
        const rawYear = Number(dmyNum[3]);
        const year = rawYear < 100 ? 2000 + rawYear : rawYear;
        if (b > 12 && a <= 12) {
          receiptDate = formatDateParts(year, a, b);
        } else {
          receiptDate = formatDateParts(year, b, a);
        }
      }
    }

    if (!receiptTime) {
      const timeMatch = row.match(/\b([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?\s*(AM|PM|am|pm)?\b/);
      if (timeMatch) {
        let hour = Number(timeMatch[1]);
        const min = timeMatch[2];
        const meridiem = timeMatch[3]?.toUpperCase();
        if (meridiem === 'PM' && hour < 12) hour += 12;
        if (meridiem === 'AM' && hour === 12) hour = 0;
        receiptTime = `${String(hour).padStart(2, '0')}:${min}`;
      }
    }

    if (receiptDate && receiptTime) break;
  }

  return {
    receiptDate: receiptDate ?? getTodayIsoDate(),
    receiptTime,
    foundDate: receiptDate !== null,
  };
}
