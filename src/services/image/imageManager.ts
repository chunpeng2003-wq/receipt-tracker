import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { createId } from '@/utils/date';

const RECEIPTS_DIR_NAME = 'receipts';

function getReceiptsDirectory(): Directory {
  const dir = new Directory(Paths.document, RECEIPTS_DIR_NAME);
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
  return dir;
}

/**
 * Downscales large camera photos to max 1600px width, normalizes orientation,
 * and persists a compressed JPEG copy inside the app's document directory.
 */
export async function prepareAndSaveReceiptImage(sourceUri: string): Promise<string> {
  const ctx = ImageManipulator.manipulate(sourceUri, { maxWidth: 1600 });
  const imageRef = await ctx.renderAsync();
  const saved = await imageRef.saveAsync({
    compress: 0.85,
    format: SaveFormat.JPEG,
  });

  const receiptsDir = getReceiptsDirectory();
  const fileName = `${createId('img')}.jpg`;
  const destFile = new File(receiptsDir, fileName);
  const tempFile = new File(saved.uri);
  await tempFile.copy(destFile);

  return destFile.uri;
}

export function deleteStoredReceiptImage(imageUri: string | null | undefined): void {
  if (!imageUri) return;
  try {
    const file = new File(imageUri);
    if (file.exists) {
      file.delete();
    }
  } catch {
    // Ignore cleanup failures for already-removed files
  }
}
