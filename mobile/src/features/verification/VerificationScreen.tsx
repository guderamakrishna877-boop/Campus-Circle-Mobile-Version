import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/features/auth/AuthProvider';
import { Button } from '@/components/ui/Button';
import { Icon, IconName } from '@/components/ui/Icon';
import { AppHeader } from '@/components/ui/Screen';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { InlineBanner } from '@/components/ui/States';
import { useToast } from '@/components/feedback/Toast';
import { getErrorMessage } from '@/api/errors';
import * as endpoints from '@/api/endpoints';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';
import type { VerificationStatus } from '@/types/api';

type Side = 'front' | 'back';

interface SideImage {
  uri: string;
  name: string;
  type: string;
}

const STATUS_META: Record<
  VerificationStatus,
  { title: string; message: string; icon: IconName; tone: 'success' | 'warning' | 'danger' | 'neutral' }
> = {
  VERIFIED: {
    title: 'You’re a verified student',
    message:
      'Your campus ID was approved by the campus team. The verified badge now shows on your profile and listings.',
    icon: 'shield-checkmark',
    tone: 'success',
  },
  PENDING: {
    title: 'Review in progress',
    message:
      'Your ID card is in the moderation queue. Reviews usually complete within a campus working day — you don’t need to do anything else.',
    icon: 'time',
    tone: 'warning',
  },
  REJECTED: {
    title: 'Submission not approved',
    message:
      'The photo wasn’t readable or didn’t match your account details. Upload a fresh, clear front and back photo to try again.',
    icon: 'alert-circle',
    tone: 'danger',
  },
  UNVERIFIED: {
    title: 'Verify your student status',
    message:
      'Upload both sides of your current college ID. Only the campus moderation team sees these images — they never appear on public profiles.',
    icon: 'shield-half-outline',
    tone: 'neutral',
  },
};

const STEPS: { icon: IconName; title: string; body: string }[] = [
  {
    icon: 'camera-outline',
    title: 'Photograph both sides',
    body: 'Front and back of your current college ID, readable and glare-free.',
  },
  {
    icon: 'lock-closed-outline',
    title: 'Private review',
    body: 'Images go straight to the campus moderation team — never to other students.',
  },
  {
    icon: 'checkmark-circle-outline',
    title: 'Get your badge',
    body: 'Approved accounts get a verified badge on profiles and listings.',
  },
];

/**
 * Verification status + ID re-submission (PUT /users/me/college-id).
 * The backend accepts a fresh front/back pair any time the status allows review.
 */
export function VerificationScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const { user, setUser } = useAuth();

  const [front, setFront] = useState<SideImage | null>(null);
  const [back, setBack] = useState<SideImage | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [formError, setFormError] = useState('');

  if (!user) return <View style={[styles.root, { backgroundColor: theme.colors.background }]} />;

  const meta = STATUS_META[user.verification_status];
  const canSubmit =
    user.verification_status === 'UNVERIFIED' || user.verification_status === 'REJECTED';

  const pick = async (side: Side) => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showToast('Photo library access is needed to upload your ID.', 'error');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.85,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      const image: SideImage = {
        uri: asset.uri,
        name: asset.fileName ?? `college-id-${side}.jpg`,
        type: asset.mimeType ?? 'image/jpeg',
      };
      if (side === 'front') setFront(image);
      else setBack(image);
    } catch {
      showToast('Could not open the photo picker.', 'error');
    }
  };

  const submit = async () => {
    setFormError('');
    if (!front || !back) {
      setFormError('Both the front and back photos are required.');
      return;
    }
    setBusy(true);
    setProgress(0);
    try {
      const updated = await endpoints.submitCollegeId(front, back, {
        onUploadProgress: setProgress,
      });
      setUser(updated);
      showToast('Submitted for review', 'success');
      setFront(null);
      setBack(null);
    } catch (error) {
      setFormError(getErrorMessage(error, 'Could not submit your ID.'));
    } finally {
      setBusy(false);
      setProgress(0);
    }
  };

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + spacing.xs, paddingBottom: insets.bottom + spacing.huge },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <AppHeader
        title="Student verification"
        subtitle="How your account earns its verified badge"
      />

      {/* status hero */}
      <View
        style={[
          styles.hero,
          {
            backgroundColor:
              meta.tone === 'success'
                ? theme.colors.successSoft
                : meta.tone === 'danger'
                  ? theme.colors.dangerSoft
                  : meta.tone === 'warning'
                    ? theme.colors.warningSoft
                    : theme.colors.primarySoft,
          },
        ]}
      >
        <View
          style={[
            styles.heroIcon,
            {
              backgroundColor:
                meta.tone === 'success'
                  ? theme.colors.success
                  : meta.tone === 'danger'
                    ? theme.colors.danger
                    : meta.tone === 'warning'
                      ? theme.colors.warning
                      : theme.colors.primary,
            },
          ]}
        >
          <Icon name={meta.icon} size={26} color="#FFFFFF" />
        </View>
        <Text style={[styles.heroTitle, { color: theme.colors.text }]}>{meta.title}</Text>
        <Text style={[styles.heroBody, { color: theme.colors.textSecondary }]}>{meta.message}</Text>
        {user.verification_status === 'VERIFIED' && user.hall_ticket_number ? (
          <View style={[styles.hallTicket, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
            <Icon name="card-outline" size={15} color={theme.colors.textSecondary} />
            <Text style={[styles.hallTicketText, { color: theme.colors.textSecondary }]}>
              {user.hall_ticket_number}
            </Text>
          </View>
        ) : null}
      </View>

      {formError ? <InlineBanner message={formError} onDismiss={() => setFormError('')} /> : null}

      {/* how it works */}
      <View style={styles.steps}>
        {STEPS.map((step, index) => (
          <View key={step.title} style={styles.step}>
            <View style={[styles.stepIndex, { backgroundColor: theme.colors.surfaceSunken }]}>
              <Text style={[styles.stepIndexText, { color: theme.colors.primary }]}>
                {index + 1}
              </Text>
            </View>
            <View style={styles.flex}>
              <Text style={[styles.stepTitle, { color: theme.colors.text }]}>{step.title}</Text>
              <Text style={[styles.stepBody, { color: theme.colors.textSecondary }]}>
                {step.body}
              </Text>
            </View>
            <Icon name={step.icon} size={20} color={theme.colors.textTertiary} />
          </View>
        ))}
      </View>

      {/* resubmission */}
      {canSubmit ? (
        <View style={[styles.formCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <Text style={[styles.formTitle, { color: theme.colors.text }]}>
            {user.verification_status === 'REJECTED' ? 'Re-submit your ID' : 'Upload your college ID'}
          </Text>

          <View style={styles.sidesRow}>
            {(['front', 'back'] as const).map((side) => {
              const image = side === 'front' ? front : back;
              return (
                <Pressable
                  key={side}
                  onPress={() => void pick(side)}
                  style={[
                    styles.sideSlot,
                    {
                      backgroundColor: image ? theme.colors.surfaceSunken : theme.colors.background,
                      borderColor: image ? theme.colors.primary : theme.colors.borderStrong,
                      borderStyle: image ? 'solid' : 'dashed',
                    },
                  ]}
                >
                  <Icon
                    name={image ? 'checkmark-circle' : 'image-outline'}
                    size={24}
                    color={image ? theme.colors.success : theme.colors.textTertiary}
                  />
                  <Text style={[styles.sideLabel, { color: theme.colors.textSecondary }]}>
                    {side === 'front' ? 'Front' : 'Back'}
                  </Text>
                  <Text style={[styles.sideHint, { color: theme.colors.textTertiary }]}>
                    {image ? 'Selected ✓' : 'Tap to choose'}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {busy ? (
            <View style={styles.progressWrap}>
              <ProgressBar progress={progress} showLabel />
            </View>
          ) : null}

          <Button
            title={user.verification_status === 'REJECTED' ? 'Re-submit for review' : 'Submit for review'}
            icon="cloud-upload-outline"
            size="lg"
            loading={busy}
            disabled={!front || !back}
            onPress={() => void submit()}
          />
          <Text style={[styles.formFootnote, { color: theme.colors.textTertiary }]}>
            JPG, PNG or WebP up to 5 MB per side. Resubmission resets your status to “review in
            progress”.
          </Text>
        </View>
      ) : user.verification_status === 'PENDING' ? (
        <View style={[styles.pendingCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <Icon name="hourglass-outline" size={22} color={theme.colors.warning} />
          <Text style={[styles.pendingText, { color: theme.colors.textSecondary }]}>
            Already submitted? Sit tight — the campus team reviews IDs in order. You can keep
            browsing and trading basics while you wait.
          </Text>
          <Button
            title="Back to home"
            variant="ghost"
            fullWidth={false}
            onPress={() => router.replace('/(tabs)')}
          />
        </View>
      ) : null}

      <View style={[styles.privacy, { backgroundColor: theme.colors.surfaceSunken }]}>
        <Icon name="eye-off-outline" size={16} color={theme.colors.textSecondary} />
        <Text style={[styles.privacyText, { color: theme.colors.textSecondary }]}>
          Your ID images are stored privately, viewed only by moderators handling verification,
          and are never shown on your public profile or listings.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  content: { paddingHorizontal: spacing.gutter, gap: spacing.lg },
  hero: { borderRadius: radius.xl, padding: spacing.xl, alignItems: 'center', gap: spacing.sm },
  heroIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  heroTitle: { ...typography.h2, textAlign: 'center' },
  heroBody: { ...typography.caption, textAlign: 'center', lineHeight: 20, fontSize: 13.5 },
  hallTicket: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    marginTop: spacing.sm,
  },
  hallTicketText: { ...typography.label, fontWeight: '600' },
  steps: { gap: spacing.sm },
  step: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: 'transparent',
  },
  stepIndex: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepIndexText: { ...typography.label, fontWeight: '800' },
  stepTitle: { ...typography.bodyStrong, fontWeight: '700' },
  stepBody: { ...typography.caption, fontSize: 12.5, marginTop: 2 },
  formCard: { borderRadius: radius.xl, borderWidth: StyleSheet.hairlineWidth, padding: spacing.lg, gap: spacing.lg },
  formTitle: { ...typography.h3 },
  sidesRow: { flexDirection: 'row', gap: spacing.md },
  sideSlot: {
    flex: 1,
    height: 118,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  sideLabel: { ...typography.label, fontWeight: '700' },
  sideHint: { ...typography.micro, fontWeight: '500' },
  progressWrap: {},
  formFootnote: { ...typography.micro, fontWeight: '500', textAlign: 'center', lineHeight: 15 },
  pendingCard: {
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.lg,
    alignItems: 'center',
    gap: spacing.md,
  },
  pendingText: { ...typography.caption, textAlign: 'center', lineHeight: 20, fontSize: 13.5 },
  privacy: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    alignItems: 'flex-start',
  },
  privacyText: { ...typography.caption, flex: 1, fontSize: 12.5, lineHeight: 18 },
});
