import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import * as endpoints from '@/api/endpoints';
import { queryKeys } from '@/api/queryClient';
import { getErrorMessage } from '@/api/errors';
import { Badge } from '@/components/ui/Avatar';
import { Button, IconButton } from '@/components/ui/Button';
import { Icon, IconName } from '@/components/ui/Icon';
import { AppHeader } from '@/components/ui/Screen';
import { PickerModal } from '@/components/ui/PickerModal';
import { TextField } from '@/components/ui/TextField';
import { EmptyState, ErrorState, InlineBanner, Skeleton } from '@/components/ui/States';
import { useToast } from '@/components/feedback/Toast';
import { useAuth } from '@/features/auth/AuthProvider';
import { fullTime } from '@/utils/formatters';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';
import type { ReportStatus, SafetyCategory } from '@/types/api';
import * as ImagePicker from 'expo-image-picker';

type Tab = 'file' | 'mine';

/** Safety incident categories — exact server pattern (report schema). */
const SAFETY_CATEGORIES: { value: SafetyCategory; label: string }[] = [
  { value: 'SCAM_FAKE_LISTING', label: 'Scam / Fake listing' },
  { value: 'HARASSMENT', label: 'Harassment' },
  { value: 'NO_SHOW_UNSAFE_MEETUP', label: 'No-show / Unsafe meetup' },
  { value: 'PROHIBITED_ITEM', label: 'Prohibited item' },
  { value: 'FAKE_LISTING', label: 'Fake listing' },
  { value: 'SCAM', label: 'Scam / Fraud' },
  { value: 'BUG', label: 'Product issue' },
  { value: 'OTHER', label: 'Other safety concern' },
];

const STATUS_META: Record<ReportStatus, { label: string; tone: 'primary' | 'warning' | 'success' | 'neutral' }> = {
  PENDING: { label: 'Submitted', tone: 'primary' },
  UNDER_REVIEW: { label: 'Under review', tone: 'warning' },
  RESOLVED: { label: 'Resolved', tone: 'success' },
  DISMISSED: { label: 'Closed', tone: 'neutral' },
};

const CATEGORY_LABELS: Record<string, string> = Object.fromEntries(
  SAFETY_CATEGORIES.map((c) => [c.value, c.label]),
);
CATEGORY_LABELS.OTHER = 'Other safety concern';

/**
 * Reports hub — file a safety incident (with optional evidence) and track
 * your own reports. Admins get a link to the moderation queue.
 */
export function ReportsScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<Tab>('file');
  const [category, setCategory] = useState<SafetyCategory | null>(null);
  const [description, setDescription] = useState('');
  const [reference, setReference] = useState('');
  const [evidence, setEvidence] = useState<{ uri: string; name: string; type: string } | null>(null);
  const [formError, setFormError] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);

  const myReports = useQuery({
    queryKey: queryKeys.myReports,
    queryFn: ({ signal }) => endpoints.listMyReports({ signal }),
    staleTime: 20_000,
    enabled: tab === 'mine',
  });

  const submit = useMutation({
    mutationFn: () => {
      if (!category) throw new Error('category');
      return endpoints.createSafetyIncident(
        {
          category,
          description: description.trim() || null,
          target_reference: reference.trim() || null,
        },
        evidence,
      );
    },
    onSuccess: () => {
      showToast('Report submitted — thank you for keeping campus safe', 'success');
      setCategory(null);
      setDescription('');
      setReference('');
      setEvidence(null);
      setFormError('');
      setTab('mine');
      void queryClient.invalidateQueries({ queryKey: queryKeys.myReports });
    },
    onError: (error) => {
      setFormError(
        error instanceof Error && error.message === 'category'
          ? 'Choose what happened first.'
          : getErrorMessage(error, 'Could not submit your report.'),
      );
    },
  });

  const pickEvidence = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showToast('Photo library access is needed to attach a screenshot.', 'error');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      if (asset.fileSize && asset.fileSize > 5 * 1024 * 1024) {
        showToast('Screenshots must be 5 MB or smaller.', 'error');
        return;
      }
      setEvidence({
        uri: asset.uri,
        name: asset.fileName ?? `evidence-${Date.now()}.jpg`,
        type: asset.mimeType ?? 'image/jpeg',
      });
    } catch {
      showToast('Could not open the photo picker.', 'error');
    }
  };

  const descriptionValid =
    description.trim().length === 0 || (description.trim().length >= 8 && description.length <= 1000);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader
        title="Reports & problems"
        subtitle="Private — only you and the moderation team see this"
        right={
          user?.is_admin ? (
            <IconButton
              name="construct-outline"
              variant="soft"
              onPress={() => router.push('/admin/reports')}
              accessibilityLabel="Moderation queue"
            />
          ) : undefined
        }
      />

      <View style={styles.tabs}>
        {([
          { key: 'file', label: 'File a report', icon: 'flag-outline' as IconName },
          { key: 'mine', label: 'My reports', icon: 'document-text-outline' as IconName },
        ] as const).map((t) => {
          const selected = tab === t.key;
          return (
            <Pressable
              key={t.key}
              onPress={() => setTab(t.key)}
              style={[
                styles.tab,
                {
                  backgroundColor: selected ? theme.colors.primary : theme.colors.surface,
                  borderColor: selected ? theme.colors.primary : theme.colors.border,
                },
              ]}
            >
              <Icon
                name={t.icon}
                size={15}
                color={selected ? '#FFFFFF' : theme.colors.textSecondary}
              />
              <Text
                style={[
                  styles.tabText,
                  { color: selected ? '#FFFFFF' : theme.colors.textSecondary },
                ]}
              >
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.huge }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          tab === 'mine' ? (
            <RefreshControl
              refreshing={myReports.isRefetching && !myReports.isLoading}
              onRefresh={() => void myReports.refetch()}
              tintColor={theme.colors.primary}
              colors={[theme.colors.primary]}
            />
          ) : undefined
        }
      >
        {tab === 'file' ? (
          <View style={{ gap: spacing.lg }}>
            <InlineBanner
              tone="info"
              message="Reports go to the campus moderation team. For immediate danger, call 112 first."
            />

            {formError ? <InlineBanner message={formError} onDismiss={() => setFormError('')} /> : null}

            <View style={styles.group}>
              <Text style={[styles.label, { color: theme.colors.textSecondary }]}>
                What happened? <Text style={{ color: theme.colors.danger }}>*</Text>
              </Text>
              <Button
                title={category ? CATEGORY_LABELS[category] : 'Choose a category'}
                variant="ghost"
                icon="alert-circle-outline"
                iconAfter="chevron-down"
                onPress={() => setPickerOpen(true)}
                style={styles.select}
              />
            </View>

            <TextField
              label="Details"
              icon="document-text-outline"
              placeholder="What happened? Include dates, amounts, and what felt wrong. (8–1000 characters, or leave blank.)"
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={5}
              textAlignVertical="top"
              maxLength={1000}
              error={
                descriptionValid
                  ? undefined
                  : 'Provide at least 8 characters of detail, or leave the field blank.'
              }
              hint={`${description.length}/1000`}
            />

            <TextField
              label="Reference (optional)"
              icon="link-outline"
              placeholder="Listing title, @username, order number…"
              value={reference}
              onChangeText={setReference}
              maxLength={300}
              hint="Helps moderators find the right context"
            />

            <View style={styles.group}>
              <Text style={[styles.label, { color: theme.colors.textSecondary }]}>
                Screenshot evidence (optional)
              </Text>
              <Pressable
                onPress={() => void pickEvidence()}
                style={[
                  styles.evidenceSlot,
                  {
                    borderColor: evidence ? theme.colors.primary : theme.colors.borderStrong,
                    borderStyle: evidence ? 'solid' : 'dashed',
                    backgroundColor: theme.colors.surface,
                  },
                ]}
              >
                <Icon
                  name={evidence ? 'checkmark-circle' : 'image-outline'}
                  size={22}
                  color={evidence ? theme.colors.success : theme.colors.textTertiary}
                />
                <View style={styles.flex}>
                  <Text style={[styles.evidenceTitle, { color: theme.colors.text }]}>
                    {evidence ? 'Screenshot attached ✓' : 'Attach a screenshot'}
                  </Text>
                  <Text style={[styles.evidenceHint, { color: theme.colors.textTertiary }]}>
                    PNG, JPG or WebP up to 5 MB — chats, listings, payment requests
                  </Text>
                </View>
                {evidence ? (
                  <Pressable onPress={() => setEvidence(null)} hitSlop={10}>
                    <Icon name="close-circle" size={20} color={theme.colors.danger} />
                  </Pressable>
                ) : (
                  <Icon name="chevron-forward" size={17} color={theme.colors.textTertiary} />
                )}
              </Pressable>
            </View>

            <Button
              title="Submit report"
              icon="flag-outline"
              size="lg"
              loading={submit.isPending}
              disabled={!category || !descriptionValid}
              onPress={() => submit.mutate()}
            />
            <Text style={[styles.footnote, { color: theme.colors.textTertiary }]}>
              False or malicious reports may lead to account restrictions. Blocking someone from a
              conversation or their profile is instant and doesn’t need a report.
            </Text>
          </View>
        ) : myReports.isLoading ? (
          <View style={{ gap: spacing.md }}>
            <Skeleton height={92} radius={16} />
            <Skeleton height={92} radius={16} />
            <Skeleton height={92} radius={16} />
          </View>
        ) : myReports.isError ? (
          <ErrorState
            title="Couldn’t load your reports"
            message={getErrorMessage(myReports.error)}
            onRetry={() => void myReports.refetch()}
          />
        ) : (myReports.data ?? []).length === 0 ? (
          <EmptyState
            icon="shield-checkmark-outline"
            title="No reports yet"
            message="When you submit a safety concern, you can track its progress here."
            actionLabel="File a report"
            onAction={() => setTab('file')}
          />
        ) : (
          <View style={{ gap: spacing.md }}>
            {(myReports.data ?? []).map((report) => {
              const status = STATUS_META[report.status];
              const categoryLabel =
                report.safety_category != null
                  ? (CATEGORY_LABELS[report.safety_category] ?? report.safety_category)
                  : (CATEGORY_LABELS[report.reason] ?? report.reason);
              return (
                <View
                  key={report.id}
                  style={[styles.reportCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
                >
                  <View style={styles.reportTop}>
                    <Text style={[styles.reportCategory, { color: theme.colors.text }]}>
                      {categoryLabel}
                    </Text>
                    <Badge label={status.label} tone={status.tone} />
                  </View>
                  {report.listing_title ? (
                    <View style={styles.reportRef}>
                      <Icon name="cube-outline" size={13} color={theme.colors.textTertiary} />
                      <Text style={[styles.reportRefText, { color: theme.colors.textTertiary }]} numberOfLines={1}>
                        {report.listing_title}
                      </Text>
                    </View>
                  ) : report.target_reference ? (
                    <View style={styles.reportRef}>
                      <Icon name="link-outline" size={13} color={theme.colors.textTertiary} />
                      <Text style={[styles.reportRefText, { color: theme.colors.textTertiary }]} numberOfLines={1}>
                        {report.target_reference}
                      </Text>
                    </View>
                  ) : null}
                  {report.description ? (
                    <Text style={[styles.reportDesc, { color: theme.colors.textSecondary }]} numberOfLines={3}>
                      {report.description}
                    </Text>
                  ) : null}
                  <View style={styles.reportMeta}>
                    <Text style={[styles.reportDate, { color: theme.colors.textTertiary }]}>
                      Submitted {fullTime(report.created_at)}
                    </Text>
                    {report.has_evidence ? (
                      <View style={styles.evidenceTag}>
                        <Icon name="image" size={11} color={theme.colors.primary} />
                        <Text style={[styles.evidenceTagText, { color: theme.colors.primary }]}>
                          Evidence attached
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              );
            })}
            <Text style={[styles.footnote, { color: theme.colors.textTertiary }]}>
              Status updates arrive in your notification center — keep an eye out for report_update
              notifications.
            </Text>
          </View>
        )}
      </ScrollView>

      <PickerModal
        visible={pickerOpen}
        title="What happened?"
        options={SAFETY_CATEGORIES.map((c) => ({ value: c.value, label: c.label }))}
        selectedValue={category}
        onSelect={(value) => setCategory(value as SafetyCategory)}
        onClose={() => setPickerOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  tabs: { flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.gutter, paddingVertical: spacing.sm },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  tabText: { ...typography.label, fontWeight: '700' },
  content: { paddingHorizontal: spacing.gutter, paddingTop: spacing.sm },
  group: { gap: spacing.sm },
  label: { ...typography.label, marginLeft: 2 },
  select: { alignSelf: 'stretch', justifyContent: 'flex-start', paddingHorizontal: spacing.lg },
  evidenceSlot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1.5,
  },
  evidenceTitle: { ...typography.bodyStrong, fontWeight: '700' },
  evidenceHint: { ...typography.micro, fontWeight: '500', marginTop: 2, fontSize: 11.5 },
  footnote: { ...typography.micro, fontWeight: '500', textAlign: 'center', lineHeight: 16 },
  reportCard: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: spacing.md, gap: spacing.sm },
  reportTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  reportCategory: { ...typography.bodyStrong, fontWeight: '800', flex: 1 },
  reportRef: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  reportRefText: { ...typography.micro, fontWeight: '500', flex: 1 },
  reportDesc: { ...typography.caption, fontSize: 13, lineHeight: 19 },
  reportMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  reportDate: { ...typography.micro, fontWeight: '500' },
  evidenceTag: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  evidenceTagText: { ...typography.micro, fontWeight: '700', fontSize: 10 },
});
