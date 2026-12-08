import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors } from '../../theme/colors';
import {
  buildCalendarWeeks,
  formatDateYMD,
  MONTH_NAMES,
  todayYMD,
  WEEK_DAYS,
} from '../../utils/dates';
import { AppText } from '../ui/Typography';

type MonthCalendarProps = {
  year: number;
  month: number;
  selectedDate: string | null;
  onSelectDate: (ymd: string) => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  getShiftCountForDate: (ymd: string) => number;
  unavailableDates?: string[];
};

export function MonthCalendar({
  year,
  month,
  selectedDate,
  onSelectDate,
  onPrevMonth,
  onNextMonth,
  getShiftCountForDate,
  unavailableDates = [],
}: MonthCalendarProps) {
  const weeks = buildCalendarWeeks(year, month);
  const today = todayYMD();

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Предыдущий месяц"
          onPress={onPrevMonth}
          style={styles.navBtn}
        >
          <AppText style={styles.navBtnText}>‹</AppText>
        </Pressable>

        <AppText style={styles.monthTitle}>
          {MONTH_NAMES[month]} {year}
        </AppText>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Следующий месяц"
          onPress={onNextMonth}
          style={styles.navBtn}
        >
          <AppText style={styles.navBtnText}>›</AppText>
        </Pressable>
      </View>

      <View style={styles.weekdaysRow}>
        {WEEK_DAYS.map((wd) => (
          <AppText key={wd} style={styles.weekdayLabel}>
            {wd}
          </AppText>
        ))}
      </View>

      {weeks.map((week, wIdx) => (
        <View key={wIdx} style={styles.weekRow}>
          {week.map((dayNum, dIdx) => {
            if (dayNum === null) {
              return <View key={`empty-${dIdx}`} style={styles.emptyCell} />;
            }
            const ymd = formatDateYMD(year, month, dayNum);
            const count = getShiftCountForDate(ymd);
            const isSelected = selectedDate === ymd;
            const isToday = today === ymd;
            const isUnavailable = unavailableDates.includes(ymd);

            return (
              <Pressable
                key={ymd}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                onPress={() => onSelectDate(ymd)}
                style={[
                  styles.dayCell,
                  isToday && !isSelected && styles.dayCellToday,
                  isUnavailable && !isSelected && styles.dayCellUnavailable,
                  isSelected && styles.dayCellSelected,
                ]}
              >
                <AppText
                  style={[
                    styles.dayNumber,
                    isUnavailable && !isSelected && styles.dayNumberUnavailable,
                    isSelected && styles.dayNumberSelected,
                  ]}
                >
                  {dayNum}
                </AppText>

                {count > 0 ? (
                  <View style={styles.dotsRow}>
                    <View
                      style={[
                        styles.shiftDot,
                        isSelected && styles.shiftDotSelected,
                      ]}
                    />
                    {count > 1 ? (
                      <AppText style={styles.countMicro}>{count}</AppText>
                    ) : null}
                  </View>
                ) : isUnavailable ? (
                  <AppText style={styles.offMicro}>вых</AppText>
                ) : (
                  <View style={styles.dotsSpacer} />
                )}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 22,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  monthTitle: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
  navBtn: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBtnText: {
    color: colors.textPrimary,
    fontSize: 20,
    lineHeight: 22,
    fontWeight: '700',
  },
  weekdaysRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  weekdayLabel: {
    flex: 1,
    textAlign: 'center',
    color: '#8D938A',
    fontSize: 11,
    fontWeight: '700',
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  emptyCell: {
    flex: 1,
    height: 44,
    marginHorizontal: 2,
  },
  dayCell: {
    flex: 1,
    height: 44,
    marginHorizontal: 2,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  dayCellToday: {
    borderWidth: 1.5,
    borderColor: colors.limeBorder,
  },
  dayCellUnavailable: {
    backgroundColor: colors.dangerBg,
  },
  dayCellSelected: {
    backgroundColor: '#C8F07B',
  },
  dayNumber: {
    color: '#343A31',
    fontSize: 13,
    fontWeight: '700',
  },
  dayNumberUnavailable: {
    color: colors.dangerText,
  },
  dayNumberSelected: {
    color: '#222F16',
    fontWeight: '800',
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 10,
    gap: 2,
  },
  dotsSpacer: {
    height: 10,
  },
  shiftDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#75A928',
  },
  shiftDotSelected: {
    backgroundColor: '#263616',
  },
  countMicro: {
    fontSize: 8,
    fontWeight: '800',
    color: '#46681B',
  },
  offMicro: {
    fontSize: 7,
    lineHeight: 10,
    fontWeight: '800',
    color: colors.dangerText,
  },
});
