import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { Camera, ImagePlus, X, Zap, ZapOff } from 'lucide-react-native';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ReceiptReviewForm } from '@/components/ReceiptReviewForm';
import { usePalette } from '@/constants/palette';
import { useDatabase } from '@/db/DatabaseContext';
import { saveReceiptWithItems } from '@/db/receiptRepository';
import { deleteStoredReceiptImage } from '@/services/image/imageManager';
import { scanReceiptFromImageUri } from '@/services/scan/receiptScanner';
import type { ReceiptDraft } from '@/types/receipt';

export default function ScanScreen() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const palette = usePalette();
  const { categories, settings, notifyChanged } = useDatabase();

  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [flashOn, setFlashOn] = useState(false);

  const [processingText, setProcessingText] = useState<string | null>(null);
  const [draftQueue, setDraftQueue] = useState<ReceiptDraft[]>([]);
  const [saving, setSaving] = useState(false);
  const galleryAutoLaunched = useRef(false);

  const processImageUris = useCallback(
    async (uris: string[]) => {
      if (uris.length === 0) return;
      const reviewDrafts: ReceiptDraft[] = [];
      let autoSavedCount = 0;

      try {
        for (let i = 0; i < uris.length; i++) {
          setProcessingText(
            uris.length > 1
              ? `Scanning receipt ${i + 1} of ${uris.length}...`
              : 'Reading receipt details...'
          );

          const draft = await scanReceiptFromImageUri(uris[i], settings);

          if (settings.autoSaveHighConfidence && draft.confidence === 'high') {
            await saveReceiptWithItems(draft);
            autoSavedCount++;
          } else {
            reviewDrafts.push(draft);
          }
        }

        if (autoSavedCount > 0) {
          notifyChanged();
        }

        if (reviewDrafts.length > 0) {
          setDraftQueue(reviewDrafts);
        } else if (autoSavedCount > 0) {
          Alert.alert(
            'Recorded Automatically',
            `${autoSavedCount} receipt${autoSavedCount > 1 ? 's' : ''} scanned and saved.`,
            [{ text: 'Done', onPress: () => router.back() }]
          );
        }
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to scan this image. Please try again.';
        Alert.alert('Scan Error', message);
      } finally {
        setProcessingText(null);
      }
    },
    [notifyChanged, settings]
  );

  const handlePickFromGallery = useCallback(async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      quality: 0.95,
    });

    if (result.canceled || !result.assets?.length) return;
    await processImageUris(result.assets.map((a) => a.uri));
  }, [processImageUris]);

  useEffect(() => {
    if (mode === 'gallery' && !galleryAutoLaunched.current) {
      galleryAutoLaunched.current = true;
      void handlePickFromGallery();
    }
  }, [mode, handlePickFromGallery]);

  const handleCapturePhoto = async () => {
    if (!cameraRef.current || !cameraReady || processingText) return;
    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.9,
      });
      if (photo?.uri) {
        await processImageUris([photo.uri]);
      }
    } catch (err) {
      Alert.alert(
        'Camera Error',
        err instanceof Error ? err.message : 'Failed to capture photo.'
      );
    }
  };

  const activeDraft = draftQueue[0];

  const handleSaveReviewed = async (finalDraft: ReceiptDraft) => {
    setSaving(true);
    try {
      await saveReceiptWithItems(finalDraft);
      notifyChanged();

      if (draftQueue.length > 1) {
        setDraftQueue((prev) => prev.slice(1));
      } else {
        router.back();
      }
    } catch (err) {
      Alert.alert(
        'Save Failed',
        err instanceof Error ? err.message : 'Could not save receipt.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDiscardDraft = () => {
    if (activeDraft?.imageUri) {
      deleteStoredReceiptImage(activeDraft.imageUri);
    }
    if (draftQueue.length > 1) {
      setDraftQueue((prev) => prev.slice(1));
    } else {
      setDraftQueue([]);
    }
  };

  if (activeDraft) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
        <View
          style={[
            styles.reviewHeader,
            { backgroundColor: palette.surface, borderBottomColor: palette.border },
          ]}>
          <Pressable onPress={handleDiscardDraft} hitSlop={10}>
            <Text style={{ color: palette.danger, fontSize: 14, fontWeight: '600' }}>
              Discard
            </Text>
          </Pressable>
          <Text style={[styles.reviewTitle, { color: palette.text }]}>
            {draftQueue.length > 1
              ? `Review Receipt (1 of ${draftQueue.length} left)`
              : 'Review & Save'}
          </Text>
          <View style={{ width: 52 }} />
        </View>

        <ReceiptReviewForm
          key={activeDraft.imageUri ?? activeDraft.merchantName}
          initialDraft={activeDraft}
          categories={categories}
          submitLabel={draftQueue.length > 1 ? 'Save & Next' : 'Save Receipt'}
          saving={saving}
          onSubmit={handleSaveReviewed}
        />
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.cameraContainer}>
      {permission?.granted ? (
        <CameraView
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={flashOn}
          onCameraReady={() => setCameraReady(true)}
        />
      ) : (
        <View style={[styles.permissionBox, { backgroundColor: palette.background }]}>
          <Camera size={42} color={palette.primary} />
          <Text style={[styles.permTitle, { color: palette.text }]}>
            Camera Permission Needed
          </Text>
          <Text style={[styles.permDesc, { color: palette.textMuted }]}>
            Allow camera access to scan paper receipts instantly, or pick an existing receipt photo from your gallery.
          </Text>
          <Pressable
            onPress={() => void requestPermission()}
            style={[styles.permBtn, { backgroundColor: palette.primary }]}>
            <Text style={{ color: palette.primaryText, fontWeight: '700' }}>
              Enable Camera
            </Text>
          </Pressable>
          <Pressable
            onPress={() => void handlePickFromGallery()}
            style={[styles.permBtnSecondary, { borderColor: palette.border }]}>
            <Text style={{ color: palette.text, fontWeight: '600' }}>
              Import From Gallery Instead
            </Text>
          </Pressable>
        </View>
      )}

      {/* Top Controls */}
      <SafeAreaView style={styles.overlayTop} edges={['top']}>
        <Pressable onPress={() => router.back()} style={styles.circleBtn}>
          <X size={22} color="#FFFFFF" />
        </Pressable>

        {permission?.granted ? (
          <Pressable onPress={() => setFlashOn((f) => !f)} style={styles.circleBtn}>
            {flashOn ? <Zap size={20} color="#FACC15" /> : <ZapOff size={20} color="#FFFFFF" />}
          </Pressable>
        ) : null}
      </SafeAreaView>

      {/* Framing Guide */}
      {permission?.granted && !processingText ? (
        <View pointerEvents="none" style={styles.guideWrap}>
          <View style={styles.guideBox} />
          <Text style={styles.guideHint}>
            Align receipt inside the frame for crisp OCR
          </Text>
        </View>
      ) : null}

      {/* Bottom Shutter Bar */}
      {permission?.granted ? (
        <SafeAreaView style={styles.overlayBottom} edges={['bottom']}>
          <Pressable onPress={() => void handlePickFromGallery()} style={styles.galleryBtn}>
            <ImagePlus size={22} color="#FFFFFF" />
            <Text style={styles.galleryText}>Gallery</Text>
          </Pressable>

          <Pressable
            onPress={() => void handleCapturePhoto()}
            disabled={!cameraReady || Boolean(processingText)}
            style={({ pressed }) => [
              styles.shutterOuter,
              { opacity: pressed || !cameraReady ? 0.75 : 1 },
            ]}>
            <View style={styles.shutterInner} />
          </Pressable>

          <View style={{ width: 64 }} />
        </SafeAreaView>
      ) : null}

      {/* Processing Overlay */}
      {processingText ? (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color="#FFFFFF" />
          <Text style={styles.loadingText}>{processingText}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  reviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  reviewTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  cameraContainer: {
    flex: 1,
    backgroundColor: '#000000',
  },
  overlayTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  circleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  guideWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 12,
  },
  guideBox: {
    width: '100%',
    height: '62%',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.65)',
    borderStyle: 'dashed',
    borderRadius: 18,
  },
  guideHint: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  overlayBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 28,
    paddingBottom: 24,
    paddingTop: 16,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  galleryBtn: {
    width: 64,
    alignItems: 'center',
    gap: 4,
  },
  galleryText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
  },
  shutterOuter: {
    width: 74,
    height: 74,
    borderRadius: 37,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#FFFFFF',
  },
  permissionBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 12,
  },
  permTitle: {
    fontSize: 19,
    fontWeight: '700',
  },
  permDesc: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
  },
  permBtn: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 6,
  },
  permBtnSecondary: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0,0,0,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  loadingText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
});
