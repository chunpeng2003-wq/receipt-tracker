import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Text, View } from 'react-native';
import { ReceiptReviewForm } from '@/components/ReceiptReviewForm';
import { usePalette } from '@/constants/palette';
import { useDatabase } from '@/db/DatabaseContext';
import {
  deleteReceipt,
  getReceiptById,
  updateReceiptWithItems,
} from '@/db/receiptRepository';
import { deleteStoredReceiptImage } from '@/services/image/imageManager';
import type { Receipt, ReceiptDraft } from '@/types/receipt';

export default function ReceiptDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const palette = usePalette();
  const { categories, notifyChanged } = useDatabase();

  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      if (!id) {
        setLoading(false);
        return;
      }
      const found = await getReceiptById(id);
      if (mounted) {
        setReceipt(found);
        setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [id]);

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.background }}>
        <ActivityIndicator size="large" color={palette.primary} />
      </View>
    );
  }

  if (!receipt) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: palette.background }}>
        <Text style={{ color: palette.text, fontSize: 16, fontWeight: '700' }}>
          Receipt not found
        </Text>
      </View>
    );
  }

  const initialDraft: ReceiptDraft = {
    merchantName: receipt.merchantName,
    merchantAddress: receipt.merchantAddress,
    receiptDate: receipt.receiptDate,
    receiptTime: receipt.receiptTime,
    currency: receipt.currency,
    subtotalCents: receipt.subtotalCents,
    taxCents: receipt.taxCents,
    serviceChargeCents: receipt.serviceChargeCents,
    discountCents: receipt.discountCents,
    totalCents: receipt.totalCents,
    paymentMethod: receipt.paymentMethod,
    categoryId: receipt.categoryId,
    confidence: receipt.confidence,
    rawOcrText: receipt.rawOcrText,
    imageUri: receipt.imageUri,
    notes: receipt.notes,
    items: receipt.items.map((i) => ({
      id: i.id,
      name: i.name,
      quantity: i.quantity,
      unitPriceCents: i.unitPriceCents,
      totalPriceCents: i.totalPriceCents,
    })),
  };

  const handleUpdate = async (draft: ReceiptDraft) => {
    setSaving(true);
    try {
      await updateReceiptWithItems(receipt.id, draft);
      notifyChanged();
      router.back();
    } catch (err) {
      Alert.alert(
        'Update Failed',
        err instanceof Error ? err.message : 'Unable to update receipt.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    Alert.alert(
      'Delete Receipt',
      `Remove "${receipt.merchantName}" from your records?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const removedUri = await deleteReceipt(receipt.id);
            deleteStoredReceiptImage(removedUri);
            notifyChanged();
            router.back();
          },
        },
      ]
    );
  };

  return (
    <>
      <Stack.Screen options={{ title: receipt.merchantName }} />
      <ReceiptReviewForm
        initialDraft={initialDraft}
        categories={categories}
        submitLabel="Update Receipt"
        saving={saving}
        onSubmit={handleUpdate}
        onDelete={handleDelete}
      />
    </>
  );
}
