import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors } from '../../theme/colors';
import type { ShiftSlot } from '../../types/models';
import { dayLabel, parseDateYMD } from '../../utils/dates';
import { ShiftStatusBadge } from '../ui/StatusBadge';
import { AppText } from '../ui/Typography';

type ShiftCardProps = {
  slot: ShiftSlot;
  branchLabel?: string;
  isManager?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  hintText?: string;
};

export function ShiftCard({
  slot,
  branchLabel,
  isManager = false,
  onPress,
  onLongPress,
  hintText,
}: ShiftCardProps) {
  const dateObj = parseDateYMD(slot.date);
  const accentColor =
    slot.status === 'SWAP_REQUESTED'
      ? '#E4A838'
      : slot.status === 'PENDING_APPROVAL'
        ? '#4B82DF'
        : slot.status === 'UNASSIGNED'
          ? '#BCC4B7'
          : '#B9EC45';

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={360}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      <View style={styles.mainRow}>
        <View style={styles.dateCol}>
          <AppText style={styles.weekday}>
            {dayLabel(dateObj, { weekday: 'short' }).replace('.', '')}
          </AppText>
          <AppText style={styles.dayNum}>
            {dayLabel(dateObj, { day: 'numeric' })}
          </AppText>
          <AppText style={styles.monthShort}>
            {dayLabel(dateObj, { month: 'short' }).replace('.', '')}
          </AppText>
        </View>

        <View style={[styles.accentBar, { backgroundColor: accentColor }]} />

        <View style={styles.detailsCol}>
          <View style={styles.topMetaRow}>
            <AppText style={styles.title} numberOfLines={1}>
              {slot.shiftNote || `${slot.requiredSpecialty} · смена`}
            </AppText>
          </View>

          <AppText style={styles.meta} numberOfLines={1}>
            {isManager
              ? slot.assignedEmployeeName
                ? `${slot.assignedEmployeeName} · ${slot.requiredSpecialty}`
                : `Свободный слот · ${slot.requiredSpecialty}`
              : `${slot.requiredSpecialty}${branchLabel ? ` · ${branchLabel}` : ''}`}
          </AppText>

          <View style={styles.badgesRow}>
            <ShiftStatusBadge status={slot.status} />
            {slot.checkedIn && !slot.checkedOut ? (
              <View style={styles.livePill}>
                <AppText style={styles.livePillText}>НА СМЕНЕ</AppText>
              </View>
            ) : null}
            {slot.swapUrgency === 'Urgent' &&
            slot.status === 'SWAP_REQUESTED' ? (
              <View style={styles.urgentPill}>
                <AppText style={styles.urgentPillText}>СРОЧНО</AppText>
              </View>
            ) : null}
          </View>
        </View>

        <View style={styles.timeCol}>
          <AppText style={styles.timeText}>{slot.startTime}</AppText>
          <AppText style={styles.timeDash}>—</AppText>
          <AppText style={styles.timeText}>{slot.endTime}</AppText>
          <AppText style={styles.hoursCaption}>{slot.hoursDuration} ч.</AppText>
        </View>
      </View>

      {hintText ? <AppText style={styles.hint}>{hintText}</AppText> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 19,
    paddingHorizontal: 13,
    paddingVertical: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  cardPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
  mainRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dateCol: {
    width: 42,
    alignItems: 'center',
  },
  weekday: {
    color: '#8E948C',
    fontSize: 10,
    textTransform: 'capitalize',
  },
  dayNum: {
    color: '#282D24',
    fontSize: 18,
    lineHeight: 22,
    fontWeight: '800',
  },
  monthShort: {
    color: '#9BA199',
    fontSize: 9,
    textTransform: 'lowercase',
  },
  accentBar: {
    width: 3.5,
    height: 46,
    borderRadius: 2,
    marginHorizontal: 11,
  },
  detailsCol: {
    flex: 1,
    gap: 3,
  },
  topMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    color: '#262B22',
    fontSize: 13,
    fontWeight: '800',
  },
  meta: {
    color: '#888E85',
    fontSize: 11,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 5,
    marginTop: 4,
  },
  livePill: {
    backgroundColor: colors.limeSoft,
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  livePillText: {
    color: '#34491A',
    fontSize: 9,
    fontWeight: '800',
  },
  urgentPill: {
    backgroundColor: colors.dangerBg,
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  urgentPillText: {
    color: colors.dangerText,
    fontSize: 9,
    fontWeight: '800',
  },
  timeCol: {
    alignItems: 'flex-end',
    marginLeft: 8,
  },
  timeText: {
    color: '#2E342A',
    fontSize: 11,
    fontWeight: '800',
  },
  timeDash: {
    color: '#A5ABA2',
    fontSize: 8,
    lineHeight: 10,
  },
  hoursCaption: {
    color: '#939990',
    fontSize: 9,
    marginTop: 3,
  },
  hint: {
    color: '#969D94',
    fontSize: 10,
    marginTop: 8,
    paddingTop: 7,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
});
