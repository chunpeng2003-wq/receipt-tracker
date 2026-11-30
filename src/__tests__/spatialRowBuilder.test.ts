import { buildSpatialRows } from '@/services/parser/spatialRowBuilder';
import type { OcrLine } from '@/types/receipt';

describe('buildSpatialRows', () => {
  it('clusters two-column OCR tokens on the same baseline left-to-right', () => {
    const lines: OcrLine[] = [
      { text: '12.90', frame: { left: 260, top: 102, width: 60, height: 22 } },
      { text: 'Organic Milk 1L', frame: { left: 20, top: 100, width: 160, height: 22 } },
      { text: '5.50', frame: { left: 270, top: 135, width: 50, height: 22 } },
      { text: 'Wholemeal Bread', frame: { left: 20, top: 133, width: 150, height: 22 } },
    ];

    const rows = buildSpatialRows(lines);
    expect(rows).toHaveLength(2);
    expect(rows[0].text).toBe('Organic Milk 1L   12.90');
    expect(rows[1].text).toBe('Wholemeal Bread   5.50');
    expect(rows[0].hasGeometry).toBe(true);
  });

  it('falls back cleanly when bounding boxes are absent', () => {
    const lines: OcrLine[] = [
      { text: 'JAYA GROCER' },
      { text: 'TOTAL   18.40' },
    ];

    const rows = buildSpatialRows(lines);
    expect(rows).toHaveLength(2);
    expect(rows[0].hasGeometry).toBe(false);
    expect(rows[1].text).toBe('TOTAL   18.40');
  });
});
