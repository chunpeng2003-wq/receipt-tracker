import type { OcrLine } from '@/types/receipt';

export interface SpatialToken {
  text: string;
  left: number;
  right: number;
  top: number;
  bottom: number;
  height: number;
}

export interface SpatialRow {
  text: string;
  tokens: SpatialToken[];
  centerY: number;
  height: number;
  hasGeometry: boolean;
}

function median(values: number[]): number {
  if (values.length === 0) return 20;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

/**
 * Reconstructs visual horizontal receipt rows from OCR lines using bounding-box
 * Y-center clustering, preserving two-column [Item ... Price] alignment.
 */
export function buildSpatialRows(lines: OcrLine[]): SpatialRow[] {
  const validLines = lines
    .map((l) => ({ ...l, text: l.text.trim() }))
    .filter((l) => l.text.length > 0);

  if (validLines.length === 0) return [];

  const framedCount = validLines.filter((l) => Boolean(l.frame && l.frame.height > 0)).length;
  if (framedCount < Math.ceil(validLines.length * 0.5)) {
    return validLines.map((line, index) => ({
      text: line.text,
      tokens: [
        {
          text: line.text,
          left: 0,
          right: line.text.length * 10,
          top: index * 24,
          bottom: index * 24 + 20,
          height: 20,
        },
      ],
      centerY: index * 24 + 10,
      height: 20,
      hasGeometry: false,
    }));
  }

  const heights = validLines
    .map((l) => l.frame?.height ?? 0)
    .filter((h) => h > 0);
  const medianHeight = median(heights);

  const itemsWithCenter = validLines
    .filter((l): l is Required<OcrLine> => Boolean(l.frame))
    .map((l) => ({
      text: l.text,
      frame: l.frame,
      centerY: l.frame.top + l.frame.height / 2,
    }))
    .sort((a, b) => a.centerY - b.centerY);

  const clusters: {
    anchorY: number;
    anchorHeight: number;
    items: typeof itemsWithCenter;
  }[] = [];

  for (const item of itemsWithCenter) {
    const last = clusters[clusters.length - 1];
    const tolerance = Math.max(8, (last ? last.anchorHeight : medianHeight) * 0.55);

    if (last && Math.abs(item.centerY - last.anchorY) <= tolerance) {
      last.items.push(item);
      // Update running average anchorY
      const sumY = last.items.reduce((acc, cur) => acc + cur.centerY, 0);
      last.anchorY = sumY / last.items.length;
    } else {
      clusters.push({
        anchorY: item.centerY,
        anchorHeight: item.frame.height || medianHeight,
        items: [item],
      });
    }
  }

  return clusters.map((cluster) => {
    const sortedTokens = [...cluster.items].sort((a, b) => a.frame.left - b.frame.left);
    const tokens: SpatialToken[] = sortedTokens.map((t) => ({
      text: t.text,
      left: t.frame.left,
      right: t.frame.left + t.frame.width,
      top: t.frame.top,
      bottom: t.frame.top + t.frame.height,
      height: t.frame.height,
    }));

    return {
      text: tokens.map((t) => t.text).join('   '),
      tokens,
      centerY: cluster.anchorY,
      height: cluster.anchorHeight,
      hasGeometry: true,
    };
  });
}
