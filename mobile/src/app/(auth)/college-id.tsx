import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import * as endpoints from '@/api/endpoints';
import { ApiError, getErrorMessage } from '@/api/errors';
import { Button, IconButton } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { InlineBanner } from '@/components/ui/States';
import { AuthShell } from '@/features/auth/AuthShell';
import { useRegistration } from '@/features/auth/RegistrationProvider';
import { RegistrationGuard } from '@/features/auth/RegistrationGuard';
import { useHaptics } from '@/hooks/useHaptics';
import {
  ID_CARD_MAX_BYTES,
  ID_CARD_TYPES,
} from '@/validation/schemas';
import { formatBytes } from '@/utils/formatters';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';

const INVALID_FILE = 'Please upload a PNG, JPG or JPEG image up to 5 MB.';

interface PickedFile {
  uri: string;
  name: string;
  type: string;
  size?: number;
}

function CollegeIdStep() {
  const theme = useTheme();
  const haptics = useHaptics();
  const { registrationToken, idCardUploaded, idCardPreview, setIdCard } = useRegistration();

  const [file, setFile] = useState<PickedFile | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');

  const pick = async () => {
    setError('');
    setFormError('');
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setError('Photo library access is needed to upload your college ID.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.9,
        allowsEditing: false,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      const picked: PickedFile = {
        uri: asset.uri,
        // Stable name — the server generates its own storage keys per upload.
        name: asset.fileName ?? 'college-id.jpg',
        type: asset.mimeType ?? 'image/jpeg',
        size: asset.fileSize,
      };

      const typeOk = ID_CARD_TYPES.includes(picked.type) || /\.(png|jpe?g)$/i.test(picked.name);
      if (!typeOk || (picked.size && picked.size > ID_CARD_MAX_BYTES)) {
        setFile(picked);
        setError(INVALID_FILE);
        return;
      }

      setFile(picked);
      await upload(picked);
    } catch {
      setError('Could not open the photo picker. Please try again.');
    }
  };

  const upload = async (picked: PickedFile) => {
    if (!registrationToken) {
      setFormError('Your registration session expired. Please start again.');
      return;
    }
    setUploading(true);
    setProgress(0);
    setError('');
    setFormError('');
    try {
      await endpoints.uploadCollegeId(
        registrationToken,
        picked,
        { onUploadProgress: setProgress },
      );
      setIdCard(true, picked.uri);
      haptics.success();
    } catch (err) {
      const apiError = err instanceof ApiError ? err : null;
      if (apiError?.status === 401) {
        setFormError('Your registration session expired. Please start again.');
      } else {
        setFormError(getErrorMessage(err, 'Upload failed. Please try again.'));
      }
      setIdCard(false, null);
    } finally {
      setUploading(false);
    }
  };

  const remove = async () => {
    setError('');
    setFormError('');
    try {
      if (registrationToken) await endpoints.removeCollegeId(registrationToken);
    } catch {
      // Don't block choosing a new file if the server call fails (web parity).
    }
    setFile(null);
    setIdCard(false, null);
  };

  const continueToPassword = () => {
    if (!idCardUploaded) {
      setFormError('Please upload your college ID to continue.');
      return;
    }
    haptics.tap();
    router.push('/(auth)/create-password');
  };

  return (
    <AuthShell
      step={4}
      title="Verify your student identity"
      description="Upload a clear photo of your college ID card to verify that you’re a student."
      onBack={() => router.replace('/(auth)/account-setup')}
    >
      {formError ? <InlineBanner message={formError} onDismiss={() => setFormError('')} /> : null}

      <Pressable
        accessibilityRole="button"
        onPress={() => !uploading && pick()}
        style={[
          styles.dropzone,
          {
            backgroundColor: idCardUploaded ? theme.colors.successSoft : theme.colors.surfaceSunken,
            borderColor: error
              ? theme.colors.danger
              : idCardUploaded
                ? theme.colors.success
                : theme.colors.border,
            borderStyle: 'dashed',
          },
        ]}
      >
        {idCardUploaded && idCardPreview ? (
          <View style={styles.previewWrap}>
            <Image source={{ uri: idCardPreview }} style={styles.preview} resizeMode="cover" />
            {!uploading ? (
              <IconButton
                name="close-circle"
                color={theme.colors.danger}
                backgroundColor={theme.colors.surfaceRaised}
                style={styles.removeBtn}
                onPress={remove}
                accessibilityLabel="Remove uploaded ID"
              />
            ) : null}
          </View>
        ) : (
          <View style={styles.dropInner}>
            <View style={[styles.dropIcon, { backgroundColor: theme.colors.primarySoft }]}>
              <Icon
                name={uploading ? 'cloud-upload-outline' : 'image-outline'}
                size={26}
                color={theme.colors.primary}
              />
            </View>
            <Text style={[styles.dropTitle, { color: theme.colors.text }]}>
              {uploading ? 'Uploading…' : file ? 'Tap to choose a different photo' : 'Tap to upload your college ID'}
            </Text>
            <Text style={[styles.dropHint, { color: theme.colors.textSecondary }]}>
              PNG or JPG · up to 5 MB · both sides can be added later from Profile
            </Text>
          </View>
        )}
      </Pressable>

      {uploading ? (
        <View style={styles.progressWrap}>
          <ProgressBar progress={progress} showLabel />
        </View>
      ) : null}

      {error ? <InlineBanner message={error} onDismiss={() => setError('')} /> : null}

      {idCardUploaded && !uploading ? (
        <View style={[styles.doneRow, { backgroundColor: theme.colors.successSoft }]}>
          <Icon name="checkmark-circle" size={18} color={theme.colors.success} />
          <Text style={[styles.doneText, { color: theme.colors.success }]}>
            College ID uploaded — {file ? formatBytes(file.size ?? 0) : 'photo'} received
          </Text>
        </View>
      ) : null}

      <Button
        title="Continue"
        size="lg"
        iconAfter="arrow-forward"
        disabled={uploading}
        onPress={continueToPassword}
      />
      <Text style={[styles.note, { color: theme.colors.textTertiary }]}>
        Your ID is stored privately and reviewed only by the campus team.
      </Text>
    </AuthShell>
  );
}

export default function CollegeId() {
  return (
    <RegistrationGuard>
      <CollegeIdStep />
    </RegistrationGuard>
  );
}

const styles = StyleSheet.create({
  dropzone: {
    borderWidth: 1.5,
    borderRadius: radius.lg,
    minHeight: 200,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  dropInner: { alignItems: 'center', gap: spacing.sm, padding: spacing.xl },
  dropIcon: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  dropTitle: { ...typography.bodyStrong, textAlign: 'center' },
  dropHint: { ...typography.caption, textAlign: 'center' },
  previewWrap: { height: 220, width: '100%' },
  preview: { width: '100%', height: '100%' },
  removeBtn: { position: 'absolute', top: 10, right: 10 },
  progressWrap: { marginTop: -spacing.sm },
  doneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  doneText: { ...typography.caption, flex: 1, fontWeight: '600' },
  note: { ...typography.caption, textAlign: 'center', marginTop: -spacing.sm },
});
