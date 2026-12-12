import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useQueryClient } from '@tanstack/react-query';

import * as endpoints from '@/api/endpoints';
import { ApiError, getErrorMessage, getFieldErrors } from '@/api/errors';
import { Button, IconButton } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { InlineBanner } from '@/components/ui/States';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { useToast } from '@/components/feedback/Toast';
import { ListingFormFields } from '@/features/listings/ListingFormFields';
import { useImageSelection } from '@/features/listings/useImageSelection';
import { useHaptics } from '@/hooks/useHaptics';
import { listingFormSchema, MAX_LISTING_IMAGES } from '@/validation/schemas';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';
import { z } from 'zod';

type FormValues = z.output<typeof listingFormSchema>;

/** Sell tab — create a listing with photos (POST /listings, multipart). */
export function CreateListingScreen() {
  const theme = useTheme();
  const haptics = useHaptics();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const picker = useImageSelection();
  const [submitting, setSubmitting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [formError, setFormError] = useState('');
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});

  const form = useForm<FormValues>({
    resolver: zodResolver(listingFormSchema),
    defaultValues: {
      title: '',
      description: null,
      price: 0,
      category_id: '',
      condition: 'GOOD',
      negotiable: false,
      location: null,
    },
    mode: 'onTouched',
  });

  const submit = form.handleSubmit(async (values) => {
    setFormError('');
    setServerErrors({});
    setSubmitting(true);
    setProgress(0);
    try {
      const created = await endpoints.createListing(
        {
          title: values.title,
          description: values.description,
          price: values.price,
          category_id: values.category_id,
          condition: values.condition,
          negotiable: values.negotiable,
          location: values.location,
        },
        picker.images,
        { onUploadProgress: setProgress },
      );
      haptics.success();
      showToast('Listing published to your campus 🎉', 'success');
      picker.reset();
      form.reset();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['listings'] }),
        queryClient.invalidateQueries({ queryKey: ['myListings'] }),
      ]);
      router.replace({ pathname: '/listing/[id]', params: { id: created.id } });
    } catch (error) {
      haptics.error();
      const apiError = error instanceof ApiError ? error : null;
      const fields = getFieldErrors(error);
      if (Object.keys(fields).length > 0) {
        setServerErrors(
          Object.fromEntries(
            Object.entries(fields).map(([k, v]) => [k === 'category_id' ? 'category_id' : k, v]),
          ),
        );
        setFormError('Please fix the highlighted fields.');
      } else if (apiError?.fieldErrors && Object.keys(apiError.fieldErrors).length > 0) {
        setServerErrors(apiError.fieldErrors);
        setFormError('Please fix the highlighted fields.');
      } else {
        setFormError(getErrorMessage(error, 'Could not publish your listing. Please try again.'));
      }
    } finally {
      setSubmitting(false);
    }
  });


  return (
    <ScrollView
      style={[styles.root, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.colors.text }]}>Sell an item</Text>
        <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
          Photos + a clear title sell faster on campus.
        </Text>
      </View>

      {formError ? <InlineBanner message={formError} onDismiss={() => setFormError('')} /> : null}

      {/* ---- photos ---- */}
      <View style={styles.group}>
        <Text style={[styles.label, { color: theme.colors.textSecondary }]}>
          Photos ({picker.images.length}/{MAX_LISTING_IMAGES})
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photoRow}>
          {picker.images.map((img) => (
            <View key={img.uri} style={styles.photoWrap}>
              <Image source={{ uri: img.uri }} style={styles.photo} />
              <IconButton
                name="close-circle"
                size={22}
                color={theme.colors.danger}
                backgroundColor="rgba(255,255,255,0.95)"
                style={styles.photoRemove}
                onPress={() => picker.remove(img.uri)}
                accessibilityLabel="Remove photo"
              />
            </View>
          ))}
          {picker.canAdd ? (
            <Pressable
              onPress={() => void picker.pick()}
              disabled={picker.picking}
              accessibilityRole="button"
              accessibilityLabel="Add photos"
              style={({ pressed }) => [
                styles.addPhoto,
                {
                  backgroundColor: pressed ? theme.colors.primarySoft : theme.colors.surfaceSunken,
                  borderColor: theme.colors.border,
                },
              ]}
            >
              <Icon name="camera-outline" size={26} color={theme.colors.primary} />
              <Text style={[styles.addPhotoText, { color: theme.colors.textSecondary }]}>
                {picker.picking ? 'Opening…' : 'Add'}
              </Text>
            </Pressable>
          ) : null}
        </ScrollView>
        {picker.error ? (
          <InlineBanner message={picker.error} onDismiss={picker.clearError} />
        ) : (
          <Text style={[styles.hint, { color: theme.colors.textTertiary }]}>
            First photo becomes the cover. JPEG, PNG or WebP · up to 10 MB each.
          </Text>
        )}
      </View>

      <ListingFormFields form={form as never} serverErrors={serverErrors} />

      {submitting ? (
        <View style={styles.progressWrap}>
          <ProgressBar progress={progress} showLabel />
          <Text style={[styles.progressText, { color: theme.colors.textSecondary }]}>
            {progress < 100 ? 'Uploading photos…' : 'Publishing…'}
          </Text>
        </View>
      ) : null}

      <Button
        title="Publish listing"
        size="lg"
        icon="cloud-upload-outline"
        loading={submitting}
        onPress={() => void submit()}
      />
      <Text style={[styles.footerNote, { color: theme.colors.textTertiary }]}>
        Your listing is visible to students at your college only.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: spacing.gutter, paddingTop: spacing.lg, paddingBottom: spacing.huge },
  header: { marginBottom: spacing.xl },
  title: { ...typography.title },
  subtitle: { ...typography.caption, fontSize: 13.5, marginTop: 4 },
  group: { gap: spacing.sm, marginBottom: spacing.lg },
  label: { ...typography.label, marginLeft: 2 },
  photoRow: { gap: spacing.md, paddingVertical: 2, paddingRight: spacing.sm },
  photoWrap: { width: 96, height: 96, borderRadius: radius.md, overflow: 'hidden' },
  photo: { width: '100%', height: '100%', backgroundColor: '#EDEFF5' },
  photoRemove: { position: 'absolute', top: 2, right: 2, width: 28, height: 28 },
  addPhoto: {
    width: 96,
    height: 96,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  addPhotoText: { ...typography.micro, fontWeight: '600' },
  hint: { ...typography.caption, fontSize: 12, marginLeft: 2 },
  progressWrap: { gap: spacing.sm, marginTop: spacing.sm },
  progressText: { ...typography.caption, textAlign: 'center' },
  footerNote: { ...typography.caption, textAlign: 'center', marginTop: spacing.sm },
});
