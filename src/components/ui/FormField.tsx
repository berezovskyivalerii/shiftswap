import React from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type TextInputProps,
} from 'react-native';
import { colors } from '../../theme/colors';
import { AppText, AppTextInput } from './Typography';

type FormFieldProps = {
  label: string;
  value: string;
  onChangeText: (val: string) => void;
  placeholder?: string;
  hint?: string;
  secureTextEntry?: boolean;
  keyboardType?: TextInputProps['keyboardType'];
  autoCapitalize?: TextInputProps['autoCapitalize'];
};

export function FormField({
  label,
  value,
  onChangeText,
  placeholder,
  hint,
  secureTextEntry = false,
  keyboardType = 'default',
  autoCapitalize = 'sentences',
}: FormFieldProps) {
  return (
    <View style={styles.fieldWrap}>
      <AppText style={styles.label}>{label}</AppText>
      <AppTextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textPlaceholder}
        secureTextEntry={secureTextEntry}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
      />
      {hint ? <AppText style={styles.hint}>{hint}</AppText> : null}
    </View>
  );
}

export function ChipSelector<T extends string>({
  options,
  selected,
  onSelect,
  renderLabel,
}: {
  options: readonly T[];
  selected: string;
  onSelect: (item: T) => void;
  renderLabel?: (item: T) => string;
}) {
  return (
    <View style={styles.chipRow}>
      {options.map((opt) => {
        const isSelected = selected === opt;
        return (
          <Pressable
            key={opt}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            onPress={() => onSelect(opt)}
            style={[styles.chip, isSelected && styles.chipActive]}
          >
            <AppText
              style={[styles.chipText, isSelected && styles.chipTextActive]}
            >
              {renderLabel ? renderLabel(opt) : opt}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

export function PrimaryButton({
  title,
  onPress,
  disabled = false,
  icon,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  icon?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.primaryBtn,
        disabled && styles.btnDisabled,
        pressed && !disabled && styles.primaryBtnPressed,
      ]}
    >
      <AppText style={styles.primaryBtnText}>{title}</AppText>
      {icon ? <AppText style={styles.primaryBtnIcon}>{icon}</AppText> : null}
    </Pressable>
  );
}

export function SecondaryButton({
  title,
  onPress,
  disabled = false,
  tone = 'default',
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: 'default' | 'danger';
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.secondaryBtn,
        tone === 'danger' && styles.dangerBtn,
        disabled && styles.btnDisabled,
        pressed && !disabled && styles.secondaryBtnPressed,
      ]}
    >
      <AppText
        style={[
          styles.secondaryBtnText,
          tone === 'danger' && styles.dangerBtnText,
        ]}
      >
        {title}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fieldWrap: {
    marginBottom: 14,
  },
  label: {
    color: '#40564A',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 7,
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 13,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: colors.textPrimary,
    backgroundColor: colors.surfaceSubtle,
    fontSize: 14,
  },
  hint: {
    color: colors.textMuted,
    fontSize: 11,
    marginTop: 5,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    paddingVertical: 8,
    paddingHorizontal: 13,
    backgroundColor: colors.surfaceSubtle,
  },
  chipActive: {
    borderColor: colors.limeBorder,
    backgroundColor: '#F0F7E5',
  },
  chipText: {
    color: '#77847B',
    fontSize: 12,
    fontWeight: '700',
  },
  chipTextActive: {
    color: '#4E6F24',
  },
  primaryBtn: {
    minHeight: 50,
    borderRadius: 15,
    backgroundColor: colors.lime,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    gap: 8,
  },
  primaryBtnPressed: {
    backgroundColor: colors.limePressed,
  },
  primaryBtnText: {
    color: colors.limeDarkText,
    fontSize: 14,
    fontWeight: '800',
  },
  primaryBtnIcon: {
    color: colors.limeDarkText,
    fontSize: 17,
    fontWeight: '800',
  },
  secondaryBtn: {
    minHeight: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  secondaryBtnPressed: {
    backgroundColor: colors.surfaceMuted,
  },
  secondaryBtnText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  dangerBtn: {
    borderColor: colors.dangerBorder,
    backgroundColor: colors.dangerBg,
  },
  dangerBtnText: {
    color: colors.dangerText,
  },
  btnDisabled: {
    opacity: 0.45,
  },
});
