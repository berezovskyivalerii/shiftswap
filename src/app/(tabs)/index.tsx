import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AssignEmployeeSheet,
  CreateShiftSheet,
  RequestSwapSheet,
} from '../../components/shifts/Modals';
import { ShiftCard } from '../../components/shifts/ShiftCard';
import { BrandTopBar } from '../../components/ui/ScreenHeader';
import { ShiftStatusBadge } from '../../components/ui/StatusBadge';
import { AppText } from '../../components/ui/Typography';
import { useSession } from '../../context/SessionContext';
import { useToast } from '../../context/ToastContext';
import { colors } from '../../theme/colors';
import type { ShiftSlot } from '../../types/models';
import {
  dateKey,
  dayLabel,
  employeeNoun,
  formatHumanDate,
  parseDateYMD,
  requestNoun,
  shiftNoun,
  todayYMD,
} from '../../utils/dates';

export default function HomeTabScreen() {
  const {
    activeUser,
    allUsers,
    branches,
    shiftSlots,
    checkInShift,
    checkOutShift,
    cancelSwapRequest,
    approveSwapRequest,
    rejectSwapRequest,
  } = useSession();
  const { showToast } = useToast();

  const [selectedDay, setSelectedDay] = useState<string>(todayYMD());
  const [createSheetOpen, setCreateSheetOpen] = useState(false);
  const [swapSheetSlot, setSwapSheetSlot] = useState<ShiftSlot | null>(null);
  const [assignSheetSlot, setAssignSheetSlot] = useState<ShiftSlot | null>(
    null
  );

  if (!activeUser) return null;

  const isManager = activeUser.role === 'manager';
  const firstName = activeUser.fullName.trim().split(/\s+/)[0];
  const branchCode = activeUser.branchCode;
  const branchName =
    branches[branchCode]?.branchName ??
    activeUser.branchName ??
    `Филиал ${branchCode}`;

  const today = todayYMD();
  const branchSlots = shiftSlots
    .filter((s) => s.branchCode === branchCode)
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime)
    );

  const upcomingShifts = branchSlots.filter((slot) => {
    if (slot.date < today || slot.status === 'COMPLETED') return false;
    return isManager || slot.assignedEmployeeId === activeUser.id;
  });

  const nextShift = upcomingShifts[0] ?? null;

  const branchEmployees = allUsers.filter(
    (u) => u.role === 'employee' && u.branchCode === branchCode
  );
  const unverifiedCount = branchEmployees.filter(
    (u) => !u.verifiedByManager
  ).length;

  const actionableSwaps = branchSlots.filter((slot) =>
    isManager
      ? slot.status === 'PENDING_APPROVAL'
      : slot.assignedEmployeeId !== activeUser.id &&
        (slot.status === 'OPEN_MARKET' || slot.status === 'SWAP_REQUESTED')
  );

  const weekDays = Array.from({ length: 7 }, (_, idx) => {
    const d = new Date();
    d.setDate(d.getDate() + idx);
    return d;
  });

  const dayFilteredShifts = upcomingShifts.filter(
    (s) => s.date === selectedDay
  );

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <BrandTopBar />

        {/* Welcome Header */}
        <View style={styles.welcomeRow}>
          <View style={{ flex: 1 }}>
            <AppText style={styles.greeting}>
              {branchName} · {branchCode}
            </AppText>
            <AppText style={styles.greetingName}>
              Привет, {firstName} 👋
            </AppText>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/(tabs)/profile')}
            style={styles.avatar}
          >
            <AppText style={styles.avatarText}>
              {firstName.charAt(0).toUpperCase()}
            </AppText>
          </Pressable>
        </View>

        {/* Hero Summary Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroCopy}>
            <AppText style={styles.heroEyebrow}>
              {isManager ? 'ПУЛЬТ РУКОВОДИТЕЛЯ' : 'ВАША НЕДЕЛЯ'}
            </AppText>
            <AppText style={styles.heroTitle}>
              {isManager ? 'Смены под контролем' : 'Всё по графику'}
            </AppText>
            <AppText style={styles.heroSubtitle}>
              {isManager
                ? `${branchEmployees.length} ${employeeNoun(branchEmployees.length)} · ${actionableSwaps.length} ${requestNoun(actionableSwaps.length)} ждут решения`
                : `${upcomingShifts.length} ${shiftNoun(upcomingShifts.length)} в вашем расписании`}
            </AppText>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/(tabs)/schedule')}
            style={styles.progressCircle}
          >
            <AppText style={styles.progressValue}>
              {upcomingShifts.length}
            </AppText>
            <AppText style={styles.progressCaption}>
              {shiftNoun(upcomingShifts.length)}
            </AppText>
          </Pressable>
        </View>

        {/* Quick Mobile Action Strip (Sub-pages & Popups!) */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.quickStrip}
        >
          <Pressable
            accessibilityRole="button"
            onPress={() => setCreateSheetOpen(true)}
            style={[styles.quickChip, styles.quickChipPrimary]}
          >
            <AppText style={styles.quickChipPrimaryText}>
              + {isManager ? 'Новая смена' : 'Моя смена'}
            </AppText>
          </Pressable>

          {isManager ? (
            <>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/staff')}
                style={styles.quickChip}
              >
                <AppText style={styles.quickChipText}>
                  👥 Команда ({branchEmployees.length})
                </AppText>
                {unverifiedCount > 0 ? <View style={styles.alertDot} /> : null}
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/branch-settings')}
                style={styles.quickChip}
              >
                <AppText style={styles.quickChipText}>⚙️ Правила</AppText>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/timesheet')}
                style={styles.quickChip}
              >
                <AppText style={styles.quickChipText}>📊 Табель</AppText>
              </Pressable>
            </>
          ) : (
            <>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/availability')}
                style={styles.quickChip}
              >
                <AppText style={styles.quickChipText}>
                  {activeUser.availableForSwaps === false
                    ? '🔕 Не беспокоить'
                    : '🟢 Доступность'}
                </AppText>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/timesheet')}
                style={styles.quickChip}
              >
                <AppText style={styles.quickChipText}>💰 Доход и часы</AppText>
              </Pressable>
            </>
          )}
        </ScrollView>

        {/* Employee Accent Active / Nearest Shift Card */}
        {!isManager && nextShift ? (
          <View style={styles.activeShiftCard}>
            {/* Tappable info area (separate from action buttons to avoid nested <button> on web) */}
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push(`/shifts/${nextShift.id}`)}
              onLongPress={() => {
                if (
                  nextShift.status === 'CONFIRMED' ||
                  nextShift.status === 'SWAPPED'
                ) {
                  setSwapSheetSlot(nextShift);
                }
              }}
              delayLongPress={360}
            >
              <View style={styles.activeTopRow}>
                <ShiftStatusBadge status={nextShift.status} />
                <AppText style={styles.activeDateLabel}>
                  {nextShift.date === today
                    ? 'Сегодня'
                    : formatHumanDate(nextShift.date)}
                </AppText>
              </View>

              <AppText style={styles.activeHours}>
                {nextShift.startTime} – {nextShift.endTime}
              </AppText>
              <AppText style={styles.activeMeta}>
                {nextShift.shiftNote || `${nextShift.requiredSpecialty} · ${branchName}`}{' '}
                ({nextShift.hoursDuration} ч.)
              </AppText>
            </Pressable>

            <View style={styles.activeActionsRow}>
              {!nextShift.checkedIn &&
              (nextShift.status === 'CONFIRMED' ||
                nextShift.status === 'SWAPPED') ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    const res = checkInShift(nextShift.id);
                    showToast(res.message, res.ok ? 'success' : 'error');
                  }}
                  style={styles.activePrimaryBtn}
                >
                  <AppText style={styles.activePrimaryBtnText}>
                    Выйти на смену
                  </AppText>
                </Pressable>
              ) : nextShift.checkedIn && !nextShift.checkedOut ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    const res = checkOutShift(nextShift.id);
                    showToast(res.message, res.ok ? 'success' : 'error');
                  }}
                  style={styles.activePrimaryBtn}
                >
                  <AppText style={styles.activePrimaryBtnText}>
                    Завершить смену ✓
                  </AppText>
                </Pressable>
              ) : null}

              {nextShift.status === 'CONFIRMED' ||
              nextShift.status === 'SWAPPED' ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setSwapSheetSlot(nextShift)}
                  style={styles.activeSecondaryBtn}
                >
                  <AppText style={styles.activeSecondaryBtnText}>
                    Запросить подмену
                  </AppText>
                </Pressable>
              ) : nextShift.status === 'SWAP_REQUESTED' ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    const res = cancelSwapRequest(nextShift.id);
                    showToast(res.message, res.ok ? 'info' : 'error');
                  }}
                  style={styles.activeSecondaryBtn}
                >
                  <AppText style={styles.activeSecondaryBtnText}>
                    Отменить обмен
                  </AppText>
                </Pressable>
              ) : null}
            </View>
          </View>
        ) : null}

        {/* Metrics Row */}
        <View style={styles.metricsRow}>
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              router.push(isManager ? '/staff' : '/(tabs)/schedule')
            }
            style={styles.metricCard}
          >
            <View style={styles.metricIcon}>
              <AppText style={styles.metricIconText}>
                {isManager ? '👥' : '◷'}
              </AppText>
            </View>
            <AppText style={styles.metricLabel}>
              {isManager ? 'Команда точки' : 'Ближайшая смена'}
            </AppText>
            <AppText style={styles.metricValue}>
              {isManager
                ? branchEmployees.length
                : nextShift
                  ? `${nextShift.startTime}–${nextShift.endTime}`
                  : 'Нет смен'}
            </AppText>
            <AppText style={styles.metricCaption}>
              {isManager
                ? unverifiedCount > 0
                  ? `${unverifiedCount} ждут подтверждения`
                  : `Код: ${branchCode}`
                : nextShift
                  ? formatHumanDate(nextShift.date)
                  : 'Нажмите + Моя смена'}
            </AppText>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/(tabs)/swaps')}
            style={styles.metricCard}
          >
            <View style={[styles.metricIcon, styles.swapMetricIcon]}>
              <AppText style={styles.swapMetricIconText}>⇄</AppText>
            </View>
            <AppText style={styles.metricLabel}>
              {isManager ? 'Заявки на обмен' : 'Биржа филиала'}
            </AppText>
            <AppText style={styles.metricValue}>
              {actionableSwaps.length}
            </AppText>
            <AppText style={styles.metricCaption}>
              {isManager ? 'ожидают решения' : 'свободных предложений'}
            </AppText>
          </Pressable>
        </View>

        {/* Actionable Requests / Open Market Preview */}
        <View style={styles.requestsCard}>
          <View style={styles.sectionTitleRow}>
            <AppText style={styles.sectionTitle}>
              {isManager
                ? `Входящие отклики (${actionableSwaps.length})`
                : `Свободные смены (${actionableSwaps.length})`}
            </AppText>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/(tabs)/swaps')}
              hitSlop={8}
            >
              <AppText style={styles.sectionAction}>Все →</AppText>
            </Pressable>
          </View>

          {actionableSwaps.length > 0 ? (
            actionableSwaps.slice(0, 2).map((item) => (
              <View key={item.id} style={styles.requestItem}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push(`/shifts/${item.id}`)}
                  style={styles.requestHeader}
                >
                  <View style={styles.requestAvatar}>
                    <AppText style={styles.requestAvatarText}>
                      {(
                        item.claimCandidateName ??
                        item.assignedEmployeeName ??
                        item.requiredSpecialty
                      )
                        .charAt(0)
                        .toUpperCase()}
                    </AppText>
                  </View>
                  <View style={styles.requestCopy}>
                    <AppText style={styles.requestName}>
                      {isManager
                        ? `${item.assignedEmployeeName ?? 'Слот'} → ${item.claimCandidateName ?? 'Кандидат'}`
                        : item.assignedEmployeeName
                          ? `Подмена: ${item.assignedEmployeeName}`
                          : `Открытый слот · ${item.requiredSpecialty}`}
                    </AppText>
                    <AppText style={styles.requestMeta}>
                      {formatHumanDate(item.date)} · {item.startTime}–
                      {item.endTime} ({item.hoursDuration} ч.)
                    </AppText>
                  </View>
                </Pressable>

                {isManager ? (
                  <View style={styles.inlineApprovalRow}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        const res = approveSwapRequest(item.id);
                        showToast(res.message, res.ok ? 'success' : 'error');
                      }}
                      style={styles.inlineApproveBtn}
                    >
                      <AppText style={styles.inlineApproveText}>
                        ✓ Одобрить
                      </AppText>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        const res = rejectSwapRequest(item.id);
                        showToast(res.message, res.ok ? 'info' : 'error');
                      }}
                      style={styles.inlineRejectBtn}
                    >
                      <AppText style={styles.inlineRejectText}>
                        Отклонить
                      </AppText>
                    </Pressable>
                  </View>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => router.push('/(tabs)/swaps')}
                    style={styles.inlineOpenMarketBtn}
                  >
                    <AppText style={styles.inlineOpenMarketText}>
                      Перейти на биржу →
                    </AppText>
                  </Pressable>
                )}
              </View>
            ))
          ) : (
            <AppText style={styles.requestEmpty}>
              {isManager
                ? 'Новых откликов пока нет — все смены идут по плану.'
                : 'Свободных предложений от коллег пока нет.'}
            </AppText>
          )}
        </View>

        {/* Mini Week Strip */}
        <View style={styles.whiteCard}>
          <View style={styles.sectionTitleRow}>
            <AppText style={styles.sectionTitle}>Неделя</AppText>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/(tabs)/schedule')}
              hitSlop={8}
            >
              <AppText style={styles.sectionAction}>Календарь →</AppText>
            </Pressable>
          </View>

          <View style={styles.weekRow}>
            {weekDays.map((d) => {
              const key = dateKey(d);
              const selected = key === selectedDay;
              const count = upcomingShifts.filter((s) => s.date === key).length;
              return (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  onPress={() => setSelectedDay(key)}
                  style={[styles.weekDay, selected && styles.weekDaySelected]}
                >
                  <AppText
                    style={[
                      styles.weekdayName,
                      selected && styles.weekdaySelectedText,
                    ]}
                  >
                    {dayLabel(d, { weekday: 'short' }).replace('.', '')}
                  </AppText>
                  <AppText
                    style={[
                      styles.weekdayNumber,
                      selected && styles.weekdaySelectedText,
                    ]}
                  >
                    {d.getDate()}
                  </AppText>
                  {count > 0 ? <View style={styles.shiftDot} /> : null}
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Shifts for Selected Day or Nearest */}
        <View style={styles.sectionTitleRow}>
          <AppText style={styles.sectionTitle}>
            Смены · {dayLabel(parseDateYMD(selectedDay), { day: 'numeric', month: 'short' })}
          </AppText>
          <Pressable
            accessibilityRole="button"
            onPress={() => setCreateSheetOpen(true)}
            hitSlop={8}
          >
            <AppText style={styles.sectionAction}>+ Добавить</AppText>
          </Pressable>
        </View>

        {dayFilteredShifts.length > 0 ? (
          dayFilteredShifts.map((slot) => (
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
              hintText={
                !isManager &&
                (slot.status === 'CONFIRMED' || slot.status === 'SWAPPED')
                  ? 'Нажмите для деталей · Зажмите для запроса подмены'
                  : isManager && slot.status === 'UNASSIGNED'
                    ? 'Нажмите для деталей · Зажмите, чтобы назначить сотрудника'
                    : undefined
              }
            />
          ))
        ) : (
          <View style={styles.emptyBox}>
            <AppText style={styles.emptyBoxText}>
              На выбранный день смен нет.
            </AppText>
            <Pressable
              accessibilityRole="button"
              onPress={() => setCreateSheetOpen(true)}
              style={styles.emptyAddBtn}
            >
              <AppText style={styles.emptyAddBtnText}>
                + Запланировать смену
              </AppText>
            </Pressable>
          </View>
        )}
      </ScrollView>

      {/* Modals / Bottom Sheets */}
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
  welcomeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    gap: 12,
  },
  greeting: {
    color: '#7B8079',
    fontSize: 12,
    fontWeight: '600',
  },
  greetingName: {
    color: colors.textPrimary,
    fontSize: 23,
    fontWeight: '800',
    marginTop: 2,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#D5F2A0',
    borderWidth: 2,
    borderColor: colors.surface,
  },
  avatarText: {
    color: '#3D5522',
    fontSize: 17,
    fontWeight: '800',
  },
  heroCard: {
    minHeight: 132,
    backgroundColor: colors.limeSoft,
    borderRadius: 23,
    paddingHorizontal: 20,
    paddingVertical: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  heroCopy: {
    flex: 1,
    paddingRight: 10,
  },
  heroEyebrow: {
    color: '#596A3D',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  heroTitle: {
    color: '#22281B',
    fontSize: 19,
    lineHeight: 24,
    fontWeight: '800',
    marginTop: 6,
  },
  heroSubtitle: {
    color: '#5D6A4D',
    fontSize: 12,
    lineHeight: 17,
    marginTop: 4,
  },
  progressCircle: {
    width: 74,
    height: 74,
    borderRadius: 37,
    borderWidth: 6,
    borderColor: colors.limeBorder,
    backgroundColor: '#E9F9CC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressValue: {
    color: '#33441C',
    fontSize: 20,
    lineHeight: 23,
    fontWeight: '800',
  },
  progressCaption: {
    color: '#70804F',
    fontSize: 9,
  },
  quickStrip: {
    gap: 8,
    paddingBottom: 14,
  },
  quickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    gap: 6,
  },
  quickChipPrimary: {
    backgroundColor: '#20251D',
    borderColor: '#20251D',
  },
  quickChipPrimaryText: {
    color: colors.lime,
    fontSize: 12,
    fontWeight: '800',
  },
  quickChipText: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '700',
  },
  alertDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#E48928',
  },
  activeShiftCard: {
    backgroundColor: colors.surface,
    borderRadius: 22,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1.5,
    borderColor: '#CBEB85',
  },
  activeTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  activeDateLabel: {
    color: colors.limeAccentText,
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'capitalize',
  },
  activeHours: {
    color: colors.textPrimary,
    fontSize: 27,
    fontWeight: '800',
    marginTop: 8,
  },
  activeMeta: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  activeActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
  },
  activePrimaryBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: 12,
    backgroundColor: colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  activePrimaryBtnText: {
    color: colors.limeDarkText,
    fontSize: 12,
    fontWeight: '800',
  },
  activeSecondaryBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: 12,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  activeSecondaryBtnText: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '700',
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
  },
  metricCard: {
    flex: 1,
    minHeight: 124,
    borderRadius: 20,
    backgroundColor: colors.surface,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  metricIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F2F4F0',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  metricIconText: {
    color: '#7A9B41',
    fontSize: 16,
    fontWeight: '700',
  },
  swapMetricIcon: {
    backgroundColor: '#F0F6E5',
  },
  swapMetricIconText: {
    color: '#7DAD31',
    fontSize: 17,
    fontWeight: '800',
  },
  metricLabel: {
    color: '#7B8179',
    fontSize: 11,
  },
  metricValue: {
    color: colors.textPrimary,
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '800',
    marginTop: 3,
  },
  metricCaption: {
    color: '#949A92',
    fontSize: 10,
    marginTop: 2,
  },
  requestsCard: {
    backgroundColor: colors.surface,
    borderRadius: 21,
    paddingHorizontal: 15,
    paddingTop: 8,
    paddingBottom: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 11,
  },
  sectionTitle: {
    color: '#252921',
    fontSize: 16,
    fontWeight: '800',
  },
  sectionAction: {
    color: '#6E9A2B',
    fontSize: 12,
    fontWeight: '800',
  },
  requestItem: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: 15,
    padding: 12,
    marginBottom: 8,
  },
  requestHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  requestAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#E6F1D5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  requestAvatarText: {
    color: '#526B2D',
    fontSize: 13,
    fontWeight: '800',
  },
  requestCopy: {
    flex: 1,
    marginLeft: 10,
  },
  requestName: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '800',
  },
  requestMeta: {
    color: colors.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  inlineApprovalRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  inlineApproveBtn: {
    flex: 1,
    minHeight: 36,
    borderRadius: 10,
    backgroundColor: colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineApproveText: {
    color: colors.limeDarkText,
    fontSize: 12,
    fontWeight: '800',
  },
  inlineRejectBtn: {
    flex: 1,
    minHeight: 36,
    borderRadius: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineRejectText: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  inlineOpenMarketBtn: {
    marginTop: 8,
    paddingLeft: 46,
  },
  inlineOpenMarketText: {
    color: colors.limeAccentText,
    fontSize: 11,
    fontWeight: '800',
  },
  requestEmpty: {
    color: colors.textMuted,
    fontSize: 12,
    paddingBottom: 6,
  },
  whiteCard: {
    backgroundColor: colors.surface,
    borderRadius: 21,
    paddingHorizontal: 15,
    paddingTop: 8,
    paddingBottom: 15,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  weekRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  weekDay: {
    width: 40,
    height: 58,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekDaySelected: {
    backgroundColor: '#C8F07B',
  },
  weekdayName: {
    color: '#90958D',
    fontSize: 10,
    textTransform: 'capitalize',
  },
  weekdayNumber: {
    color: '#42473F',
    fontSize: 13,
    fontWeight: '700',
    marginTop: 3,
  },
  weekdaySelectedText: {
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
  emptyBox: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  emptyBoxText: {
    color: colors.textMuted,
    fontSize: 13,
  },
  emptyAddBtn: {
    marginTop: 11,
    borderRadius: 12,
    backgroundColor: colors.limeTint,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  emptyAddBtnText: {
    color: colors.limeAccentText,
    fontSize: 12,
    fontWeight: '800',
  },
});
