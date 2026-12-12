import { zodResolver } from '@hookform/resolvers/zod';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useQuery, useQueryClient } from '@tanstack/react-query';

import * as endpoints from '@/api/endpoints';
import { queryKeys } from '@/api/queryClient';
import { ApiError, getErrorMessage, getFieldErrors } from '@/api/errors';
import { mediaUrl } from '@/api/media';
import { Button, IconButton } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { AppHeader } from '@/components/ui/Screen';
import { ErrorState, InlineBanner, Skeleton } from '@/components/ui/States';
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { useToast } from '@/components/feedback/Toast';
import { ListingFormFields } from '@/features/listings/ListingFormFields';
import { useImageSelection } from '@/features/listings/useImageSelection';
import { useHaptics } from '@/hooks/useHaptics';
import { listingFormSchema, MAX_LISTING_IMAGES } from '@/validation/schemas';
import { STATUS_LABELS } from '@/utils/formatters';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';
import { z } from 'zod';

type FormValues = z.output<typeof listingFormSchema>;

/** Edit listing — owner-only form + image management + status + delete. */
export function EditListingScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const haptics = useHaptics();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ id: string }>();
  const id = String(params.id ?? '');
  const picker = useImageSelection();

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [statusAction, setStatusAction] = useState<'ACTIVE' | 'RESERVED' | 'SOLD' | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const listing = useQuery({
    queryKey: queryKeys.listing(id),
    queryFn: ({ signal }) => endpoints.getListing(id, { signal }),
    enabled: Boolean(id),
  });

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

  // Prefill once when the listing arrives.
  useEffect(() => {
    const data = listing.data;
    if (!data) return;
    form.reset({
      title: data.title,
      description: data.description,
      price: data.price,
      category_id: data.category_id,
      condition: data.condition,
      negotiable: data.negotiable,
      location: data.location,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listing.data?.id]);

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['listing', id] }),
      queryClient.invalidateQueries({ queryKey: ['listings'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      queryClient.invalidateQueries({ queryKey: ['listings', 'mine'] }),
      queryClient.invalidateQueries({ queryKey: queryKeys.myListingsOverview }),
    ]);
  };

  const submit = form.handleSubmit(async (values) => {
    setFormError('');
    setServerErrors({});
    setSaving(true);
    try {
      await endpoints.updateListing(id, {
        title: values.title,
        description: values.description,
        price: values.price,
        category_id: values.category_id,
        condition: values.condition,
        negotiable: values.negotiable,
        location: values.location,
      });
      haptics.success();
      showToast('Listing updated', 'success');
      await invalidate();
      router.back();
    } catch (error) {
      haptics.error();
      const fields = getFieldErrors(error);
      if (Object.keys(fields).length > 0) {
        setServerErrors(fields);
        setFormError('Please fix the highlighted fields.');
      } else {
        setFormError(getErrorMessage(error, 'Could not save the listing.'));
      }
    } finally {
      setSaving(false);
    }
  });

  const changeStatus = async () => {
    if (!statusAction) return;
    setBusy(true);
    try {
      await endpoints.updateListing(id, { status: statusAction });
      haptics.success();
      showToast(
        statusAction === 'SOLD'
          ? 'Marked as sold 🎉'
          : statusAction === 'RESERVED'
            ? 'Marked as reserved'
            : 'Listing is active again',
        'success',
      );
      setStatusAction(null);
      await invalidate();
    } catch (error) {
      showToast(getErrorMessage(error, 'Could not update the status.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const removeListing = async () => {
    setBusy(true);
    try {
      await endpoints.deleteListing(id);
      haptics.success();
      showToast('Listing deleted', 'success');
      setDeleteOpen(false);
      await invalidate();
      router.replace('/my-listings');
    } catch (error) {
      showToast(getErrorMessage(error, 'Could not delete the listing.'), 'error');
      setDeleteOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const addPhotos = async () => {
    const picked = await picker.pick();
    if (picked.length === 0) return;
    setBusy(true);
    try {
      await endpoints.addListingImages(id, picked);
      showToast(picked.length > 1 ? `${picked.length} photos added` : 'Photo added', 'success');
      await invalidate();
      picker.reset();
    } catch (error) {
      showToast(getErrorMessage(error, 'Could not upload the photo.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  if (listing.isLoading && !listing.data) {
    return (
      <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
        <AppHeader title="Edit listing" />
        <View style={styles.loadingBody}>
          <Skeleton height={160} radius={18} />
          <Skeleton height={26} width="70%" />
          <Skeleton height={52} radius={14} />
          <Skeleton height={52} radius={14} />
          <Skeleton height={52} radius={14} />
        </View>
      </View>
    );
  }

  const data = listing.data;
  if (listing.isError || !data) {
    const apiError = listing.error instanceof ApiError ? listing.error : null;
    return (
      <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
        <AppHeader title="Edit listing" />
        <ErrorState
          icon={apiError?.isNotFound ? 'lock-closed-outline' : 'cloud-offline-outline'}
          title={apiError?.isNotFound ? 'You can’t edit this listing' : 'Couldn’t load the listing'}
          message={
            apiError?.isNotFound
              ? 'It may have been removed, or it belongs to another seller.'
              : getErrorMessage(listing.error)
          }
          onRetry={apiError?.isNotFound ? undefined : () => void listing.refetch()}
        />
      </View>
    );
  }

  const remainingSlots = MAX_LISTING_IMAGES - data.media.length;

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader title="Edit listing" subtitle={data.title} />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + spacing.huge },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {formError ? <InlineBanner message={formError} onDismiss={() => setFormError('')} /> : null}

        {/* ---- current photos ---- */}
        <View style={styles.group}>
          <Text style={[styles.label, { color: theme.colors.textSecondary }]}>
            Photos ({data.media.length}/{MAX_LISTING_IMAGES})
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photoRow}>
            {data.media.map((media) => (
              <View key={media.id} style={styles.photoWrap}>
                <Image
                  source={{ uri: mediaUrl(media.url) ?? undefined }}
                  style={styles.photo}
                  contentFit="cover"
                />
                {media.is_primary ? (
                  <View style={[styles.primaryTag, { backgroundColor: theme.colors.primary }]}>
                    <Text style={styles.primaryTagText}>Cover</Text>
                  </View>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Make cover photo"
                    onPress={async () => {
                      try {
                        await endpoints.setPrimaryImage(id, media.id);
                        await invalidate();
                      } catch (error) {
                        showToast(getErrorMessage(error), 'error');
                      }
                    }}
                    style={[styles.photoAction, { backgroundColor: 'rgba(255,255,255,0.94)' }]}
                  >
                    <Icon name="image-outline" size={16} color={theme.colors.textSecondary} />
                  </Pressable>
                )}
                <IconButton
                  name="close-circle"
                  size={22}
                  color={theme.colors.danger}
                  backgroundColor="rgba(255,255,255,0.95)"
                  style={styles.photoRemove}
                  onPress={async () => {
                    if (data.media.length <= 1) {
                      showToast('A listing needs at least one photo.', 'error');
                      return;
                    }
                    try {
                      await endpoints.removeListingImage(id, media.id);
                      await invalidate();
                    } catch (error) {
                      showToast(getErrorMessage(error), 'error');
                    }
                  }}
                  accessibilityLabel="Remove photo"
                />
              </View>
            ))}
            {remainingSlots > 0 ? (
              <Pressable
                onPress={() => void addPhotos()}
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
                <Icon name="camera-outline" size={24} color={theme.colors.primary} />
                <Text style={[styles.addPhotoText, { color: theme.colors.textSecondary }]}>Add</Text>
              </Pressable>
            ) : null}
          </ScrollView>
          {picker.error ? <InlineBanner message={picker.error} onDismiss={picker.clearError} /> : null}
        </View>

        <ListingFormFields form={form as never} serverErrors={serverErrors} />

        <Button
          title="Save changes"
          size="lg"
          icon="save-outline"
          loading={saving}
          onPress={() => void submit()}
        />

        {/* ---- status actions ---- */}
        <View style={styles.statusSection}>
          <Text style={[styles.sectionLabel, { color: theme.colors.textSecondary }]}>
            Availability · currently {STATUS_LABELS[data.status] ?? data.status}
          </Text>
          <View style={styles.statusRow}>
            {(['ACTIVE', 'RESERVED', 'SOLD'] as const).map((status) => (
              <Pressable
                key={status}
                onPress={() => data.status !== status && setStatusAction(status)}
                disabled={busy}
                style={[
                  styles.statusBtn,
                  {
                    backgroundColor:
                      data.status === status ? theme.colors.primary : theme.colors.surface,
                    borderColor: data.status === status ? theme.colors.primary : theme.colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.statusBtnText,
                    { color: data.status === status ? '#FFFFFF' : theme.colors.text },
                  ]}
                >
                  {STATUS_LABELS[status]}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <Button
          title="Delete listing"
          variant="ghost"
          icon="trash-outline"
          onPress={() => setDeleteOpen(true)}
          style={styles.deleteBtn}
        />
      </ScrollView>

      <ConfirmDialog
        visible={statusAction !== null}
        title={
          statusAction === 'SOLD'
            ? 'Mark this item as sold?'
            : statusAction === 'RESERVED'
              ? 'Mark this item as reserved?'
              : 'Make this listing active again?'
        }
        message={
          statusAction === 'SOLD'
            ? 'It will be moved to your sold history and hidden from marketplace search.'
            : statusAction === 'RESERVED'
              ? 'Buyers will see it as reserved while you hold it for someone.'
              : 'It will reappear in marketplace search for your campus.'
        }
        confirmLabel="Confirm"
        tone={statusAction === 'ACTIVE' ? 'primary' : 'danger'}
        icon={statusAction === 'SOLD' ? 'bag-check-outline' : 'time-outline'}
        loading={busy}
        onConfirm={() => void changeStatus()}
        onCancel={() => setStatusAction(null)}
      />

      <ConfirmDialog
        visible={deleteOpen}
        title="Delete this listing?"
        message="The listing will be removed from the marketplace for everyone. This can’t be undone."
        confirmLabel="Delete"
        tone="danger"
        loading={busy}
        onConfirm={() => void removeListing()}
        onCancel={() => setDeleteOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  loadingBody: { padding: spacing.xxl, gap: spacing.lg },
  content: { paddingHorizontal: spacing.gutter, paddingTop: spacing.md, gap: spacing.lg },
  group: { gap: spacing.sm },
  label: { ...typography.label, marginLeft: 2 },
  photoRow: { gap: spacing.md, paddingVertical: 2, paddingRight: spacing.sm },
  photoWrap: { width: 96, height: 96, borderRadius: radius.md, overflow: 'hidden' },
  photo: { width: '100%', height: '100%', backgroundColor: '#EDEFF5' },
  photoRemove: { position: 'absolute', top: 2, right: 2, width: 28, height: 28 },
  photoAction: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryTag: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: 999,
  },
  primaryTagText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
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
  statusSection: { gap: spacing.md, marginTop: spacing.sm },
  sectionLabel: { ...typography.label, marginLeft: 2 },
  statusRow: { flexDirection: 'row', gap: spacing.sm },
  statusBtn: {
    flex: 1,
    height: 44,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusBtnText: { ...typography.label, fontWeight: '700' },
  deleteBtn: { marginTop: spacing.sm },
});
