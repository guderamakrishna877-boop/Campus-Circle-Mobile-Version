import React, { useState } from 'react';
import {
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';

import { Icon, IconName } from './Icon';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';

interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  error?: string | null;
  hint?: string;
  icon?: IconName;
  /** Rendered inside the field on the right (e.g. clear button). */
  trailing?: React.ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
  /** Styles for the text input itself (multiline sizing etc). */
  inputStyle?: StyleProp<TextInputProps['style']>;
  /** Field is inside a filled card look (used on auth screens). */
  filled?: boolean;
}

export function TextField({
  label,
  error,
  hint,
  icon,
  trailing,
  containerStyle,
  inputStyle,
  filled = true,
  secureTextEntry,
  ...rest
}: TextFieldProps) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(Boolean(secureTextEntry));

  const borderColor = error
    ? theme.colors.danger
    : focused
      ? theme.colors.primary
      : theme.colors.border;

  return (
    <View style={[styles.container, containerStyle]}>
      {label ? (
        <Text style={[styles.label, { color: theme.colors.textSecondary }]}>{label}</Text>
      ) : null}
      <View
        style={[
          styles.field,
          {
            backgroundColor: filled ? theme.colors.surfaceSunken : theme.colors.surface,
            borderColor,
            borderWidth: focused || error ? 1.5 : StyleSheet.hairlineWidth,
          },
          rest.multiline ? styles.fieldMultiline : null,
        ]}
      >
        {icon ? (
          <Icon
            name={icon}
            size={18}
            color={focused ? theme.colors.primary : theme.colors.textTertiary}
          />
        ) : null}
        <TextInput
          style={[styles.input, { color: theme.colors.text }, inputStyle]}
          placeholderTextColor={theme.colors.textTertiary}
          secureTextEntry={hidden}
          onFocus={(e) => {
            setFocused(true);
            rest.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
          {...rest}
        />
        {secureTextEntry ? (
          <Pressable
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
            onPress={() => setHidden((v) => !v)}
          >
            <Icon
              name={hidden ? 'eye-outline' : 'eye-off-outline'}
              size={19}
              color={theme.colors.textTertiary}
            />
          </Pressable>
        ) : null}
        {trailing ?? null}
      </View>
      {error ? (
        <View style={styles.messageRow}>
          <Icon name="alert-circle" size={14} color={theme.colors.danger} />
          <Text style={[styles.message, { color: theme.colors.danger }]}>{error}</Text>
        </View>
      ) : hint ? (
        <Text style={[styles.message, { color: theme.colors.textTertiary }]}>{hint}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  label: {
    ...typography.label,
    marginLeft: 2,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    height: 52,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  fieldMultiline: {
    minHeight: 116,
    height: undefined,
    alignItems: 'flex-start',
    paddingVertical: spacing.md,
  },
  input: {
    flex: 1,
    ...typography.body,
    paddingVertical: 0,
  },
  messageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginLeft: 2,
  },
  message: {
    ...typography.caption,
    flex: 1,
    marginLeft: 2,
  },
});
