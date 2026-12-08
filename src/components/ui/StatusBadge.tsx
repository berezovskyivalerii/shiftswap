import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors } from '../../theme/colors';
import { SHIFT_STATUS_LABELS, type ShiftStatus } from '../../types/models';
import { AppText } from './Typography';

const STATUS_THEMES: Record<
  ShiftStatus,
  { bg: string; text: string }
> = {
  CONFIRMED: { bg: colors.successBg, text: colors.successText },
  SWAPPED: { bg: colors.successBg, text: colors.successText },
  OPEN_MARKET: { bg: colors.limeTint, text: colors.limeAccentText },
  SWAP_REQUESTED: { bg: colors.warningBg, text: colors.warningText },
  PENDING_APPROVAL: { bg: colors.infoBg, text: colors.infoText },
  UNASSIGNED: { bg: colors.surfaceMuted, text: colors.textSecondary },
  COMPLETED: { bg: '#E7EAE4', text: '#565E52' },
};

export function ShiftStatusBadge({ status }: { status: ShiftStatus }) {
  const theme = STATUS_THEMES[status];
  return (
    <View style={[styles.badge, { backgroundColor: theme.bg }]}>
      <AppText style={[styles.badgeText, { color: theme.text }]}>
        {SHIFT_STATUS_LABELS[status]}
      </AppText>
    </View>
  );
}

export function PillBadge({
  label,
  tone = 'lime',
}: {
  label: string;
  tone?: 'lime' | 'warning' | 'danger' | 'info' | 'neutral';
}) {
  const palette =
    tone === 'warning'
      ? { bg: colors.warningBg, text: colors.warningText }
      : tone === 'danger'
        ? { bg: colors.dangerBg, text: colors.dangerText }
        : tone === 'info'
          ? { bg: colors.infoBg, text: colors.infoText }
          : tone === 'neutral'
            ? { bg: colors.surfaceMuted, text: colors.textSecondary }
            : { bg: colors.limeTint, text: colors.limeAccentText };

  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]}>
      <AppText style={[styles.badgeText, { color: palette.text }]}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderRadius: 9,
    paddingHorizontal: 8,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
});
