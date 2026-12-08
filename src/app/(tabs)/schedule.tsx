import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AssignEmployeeSheet,
  CreateShiftSheet,
  RequestSwapSheet,
} from '../../components/shifts/Modals';
import { MonthCalendar } from '../../components/shifts/MonthCalendar';
import { ShiftCard } from '../../components/shifts/ShiftCard';
import { PrimaryButton } from '../../components/ui/FormField';
import { BrandTopBar } from '../../components/ui/ScreenHeader';
import { AppText } from '../../components/ui/Typography';
import { useSession } from '../../context/SessionContext';
import { colors } from '../../theme/colors';
import type { ShiftSlot } from '../../types/models';
import {
  dateKey,
  dayLabel,
  formatHumanDate,
  todayYMD,
} from '../../utils/dates';

export default function ScheduleTabScreen() {
  const { activeUser, branches, shiftSlots } = useSession();

  const now = new Date();
  const [viewMode, setViewMode] = useState<'week' | 'month'>('month');
  const [calendarYear, setCalendarYear] = useState(now.getFullYear());
  const [calendarMonth, setCalendarMonth] = useState(now.getMonth());
  const [selectedDay, setSelectedDay] = useState<string | null>(todayYMD());

  const [createSheetOpen, setCreateSheetOpen] = useState(false);
  const [swapSheetSlot, setSwapSheetSlot] = useState<ShiftSlot | null>(null);
  const [assignSheetSlot, setAssignSheetSlot] = useState<ShiftSlot | null>(
    null
  );

  if (!activeUser) return null;

  const isManager = activeUser.role === 'manager';
  const branchName =
    branches[activeUser.branchCode]?.branchName ??
    activeUser.branchName ??
    `Филиал ${activeUser.branchCode}`;

  const myOrBranchShifts = shiftSlots
    .filter((s) => {
      if (s.branchCode !== activeUser.branchCode) return false;
      return isManager || s.assignedEmployeeId === activeUser.id;
    })
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime)
    );

  const displayedShifts = selectedDay
    ? myOrBranchShifts.filter((s) => s.date === selectedDay)
    : myOrBranchShifts;

  const weekDays = Array.from({ length: 7 }, (_, idx) => {
    const d = new Date();
    d.setDate(d.getDate() + idx);
    return d;
  });

  const handlePrevMonth = () => {
    if (calendarMonth === 0) {
      setCalendarYear((y) => y - 1);
      setCalendarMonth(11);
    } else {
      setCalendarMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (calendarMonth === 11) {
      setCalendarYear((y) => y + 1);
      setCalendarMonth(0);
    } else {
      setCalendarMonth((m) => m + 1);
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <BrandTopBar />

        <View style={styles.titleRow}>
          <View style={{ flex: 1 }}>
            <AppText style={styles.pageEyebrow}>ВАШЕ ВРЕМЯ</AppText>
            <AppText style={styles.pageTitle}>Расписание</AppText>
          </View>

          {/* Segmented Week / Month switch */}
          <View style={styles.modeSwitch}>
            {(['week', 'month'] as const).map((m) => (
              <Pressable
                key={m}
                accessibilityRole="button"
                onPress={() => setViewMode(m)}
                style={[
                  styles.modePill,
                  viewMode === m && styles.modePillActive,
                ]}
              >
                <AppText
                  style={[
                    styles.modePillText,
                    viewMode === m && styles.modePillTextActive,
                  ]}
                >
                  {m === 'week' ? 'Неделя' : 'Месяц'}
                </AppText>
              </Pressable>
            ))}
          </View>
        </View>

        {viewMode === 'week' ? (
          <View style={styles.weekSelector}>
            {weekDays.map((d) => {
              const key = dateKey(d);
              const selected = key === selectedDay;
              const count = myOrBranchShifts.filter(
                (s) => s.date === key
              ).length;
              return (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  onPress={() => setSelectedDay(key)}
                  style={[
                    styles.selectorDay,
                    selected && styles.selectorDaySelected,
                  ]}
                >
                  <AppText
                    style={[
                      styles.selectorWeekday,
                      selected && styles.selectorTextSelected,
                    ]}
                  >
                    {dayLabel(d, { weekday: 'short' }).replace('.', '')}
                  </AppText>
                  <AppText
                    style={[
                      styles.selectorNumber,
                      selected && styles.selectorTextSelected,
                    ]}
                  >
                    {d.getDate()}
                  </AppText>
                  {count > 0 ? <View style={styles.shiftDot} /> : null}
                </Pressable>
              );
            })}
          </View>
        ) : (
          <MonthCalendar
            year={calendarYear}
            month={calendarMonth}
            selectedDate={selectedDay}
            onSelectDate={setSelectedDay}
            onPrevMonth={handlePrevMonth}
            onNextMonth={handleNextMonth}
            getShiftCountForDate={(ymd) =>
              myOrBranchShifts.filter((s) => s.date === ymd).length
            }
            unavailableDates={
              isManager ? [] : activeUser.unavailableDates ?? []
            }
          />
        )}

        {/* Filter & Add Header */}
        <View style={styles.filterHeader}>
          <View>
            <AppText style={styles.selectedDateTitle}>
              {selectedDay ? formatHumanDate(selectedDay) : 'Все смены'}
            </AppText>
            <AppText style={styles.selectedDateCount}>
              {displayedShifts.length}{' '}
              {displayedShifts.length === 1 ? 'смена' : 'смен'}
            </AppText>
          </View>

          <View style={styles.filterActions}>
            {selectedDay ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => setSelectedDay(null)}
                style={styles.filterResetChip}
              >
                <AppText style={styles.filterResetText}>Все дни</AppText>
              </Pressable>
            ) : null}
            <Pressable
              accessibilityRole="button"
              onPress={() => setCreateSheetOpen(true)}
              style={styles.addSmallBtn}
            >
              <AppText style={styles.addSmallBtnText}>+ Смена</AppText>
            </Pressable>
          </View>
        </View>

        {displayedShifts.length > 0 ? (
          displayedShifts.map((slot) => (
            <ShiftCard
              key={slot.id}
              slot={slot}
              branchLabel={branchName}
              isManager={isManager}
              onPress={() => router.push(`/shifts/${slot.id}`)}
              onLongPress={() => {
                if (
                  !isManager &&
                  (slot.status === 'CONFIRMED' || slot.status === 'SWAPPED')
                ) {
                  setSwapSheetSlot(slot);
                } else if (
                  isManager &&
                  (slot.status === 'UNASSIGNED' ||
                    slot.status === 'OPEN_MARKET')
                ) {
                  setAssignSheetSlot(slot);
                }
              }}
            />
          ))
        ) : (
          <View style={styles.emptyCard}>
            <AppText style={styles.emptyTitle}>Смен на этот период нет</AppText>
            <AppText style={styles.emptySub}>
              {isManager
                ? 'Создайте слот для команды или сразу опубликуйте свободную смену на бирже.'
                : 'Добавьте свою рабочую смену в график или загляните на биржу открытых смен.'}
            </AppText>
          </View>
        )}

        <View style={{ marginTop: 12 }}>
          <PrimaryButton
            title={isManager ? 'Создать слот смены' : 'Добавить смену в график'}
            icon="+"
            onPress={() => setCreateSheetOpen(true)}
          />
        </View>
      </ScrollView>

      <CreateShiftSheet
        visible={createSheetOpen}
        onClose={() => setCreateSheetOpen(false)}
        initialDate={selectedDay}
      />
      <RequestSwapSheet
        visible={swapSheetSlot !== null}
        onClose={() => setSwapSheetSlot(null)}
        slot={swapSheetSlot}
      />
      <AssignEmployeeSheet
        visible={assignSheetSlot !== null}
        onClose={() => setAssignSheetSlot(null)}
        slot={assignSheetSlot}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scroll: {
    flex: 1,
  },
  content: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 28,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginBottom: 16,
    gap: 10,
  },
  pageEyebrow: {
    color: '#899081',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.3,
  },
  pageTitle: {
    color: colors.textPrimary,
    fontSize: 27,
    lineHeight: 33,
    fontWeight: '800',
    marginTop: 2,
  },
  modeSwitch: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: 13,
    padding: 3,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  modePill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  modePillActive: {
    backgroundColor: '#D8F3A5',
  },
  modePillText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  modePillTextActive: {
    color: '#2B3A1B',
    fontWeight: '800',
  },
  weekSelector: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: 21,
    paddingHorizontal: 8,
    paddingVertical: 11,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  selectorDay: {
    flex: 1,
    height: 58,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectorDaySelected: {
    backgroundColor: '#C8F07B',
  },
  selectorWeekday: {
    color: '#8D938A',
    fontSize: 10,
    textTransform: 'capitalize',
  },
  selectorNumber: {
    color: '#3C4139',
    fontSize: 13,
    fontWeight: '700',
    marginTop: 3,
  },
  selectorTextSelected: {
    color: '#26331A',
    fontWeight: '800',
  },
  shiftDot: {
    position: 'absolute',
    bottom: 4,
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#75A928',
  },
  filterHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    gap: 10,
  },
  selectedDateTitle: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '800',
    textTransform: 'capitalize',
  },
  selectedDateCount: {
    color: colors.textMuted,
    fontSize: 11,
    marginTop: 1,
  },
  filterActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  filterResetChip: {
    borderRadius: 11,
    backgroundColor: colors.surface,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  filterResetText: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '700',
  },
  addSmallBtn: {
    borderRadius: 11,
    backgroundColor: '#20251D',
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  addSmallBtnText: {
    color: colors.lime,
    fontSize: 11,
    fontWeight: '800',
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: 19,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  emptyTitle: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '800',
  },
  emptySub: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 5,
  },
});
