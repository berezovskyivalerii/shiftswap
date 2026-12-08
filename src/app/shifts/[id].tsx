import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AssignEmployeeSheet,
  RequestSwapSheet,
} from '../../components/shifts/Modals';
import { BottomSheet } from '../../components/ui/BottomSheet';
import {
  PrimaryButton,
  SecondaryButton,
} from '../../components/ui/FormField';
import { SubScreenHeader } from '../../components/ui/ScreenHeader';
import { PillBadge, ShiftStatusBadge } from '../../components/ui/StatusBadge';
import { AppText } from '../../components/ui/Typography';
import { useSession } from '../../context/SessionContext';
import { useToast } from '../../context/ToastContext';
import { colors } from '../../theme/colors';
import {
  formatHumanDate,
  formatTimeTimestamp,
} from '../../utils/dates';

export default function ShiftDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const {
    activeUser,
    branches,
    shiftSlots,
    checkInShift,
    checkOutShift,
    cancelSwapRequest,
    claimMarketShift,
    withdrawClaim,
    approveSwapRequest,
    rejectSwapRequest,
    forceReturnShift,
    publishSlotToMarket,
    deleteShiftSlot,
    unassignShiftSlot,
  } = useSession();
  const { showToast } = useToast();

  const [swapSheetOpen, setSwapSheetOpen] = useState(false);
  const [assignSheetOpen, setAssignSheetOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  if (!activeUser) return null;

  const slot = shiftSlots.find((s) => s.id === id) ?? null;

  if (!slot) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.content}>
          <SubScreenHeader title="Смена не найдена" />
          <View style={styles.card}>
            <AppText style={styles.emptyText}>
              Эта смена была удалена или больше не существует.
            </AppText>
            <PrimaryButton
              title="Вернуться назад"
              onPress={() => router.back()}
            />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const isManager = activeUser.role === 'manager';
  const isMyShift = slot.assignedEmployeeId === activeUser.id;
  const isMyClaim = slot.claimCandidateId === activeUser.id;
  const branchName =
    branches[slot.branchCode]?.branchName ?? `Филиал ${slot.branchCode}`;

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <SubScreenHeader
          title="Детали смены"
          subtitle={branchName}
        />

        {/* Hero Time & Status Card */}
        <View style={styles.heroCard}>
          <View style={styles.badgesRow}>
            <ShiftStatusBadge status={slot.status} />
            {slot.swapUrgency === 'Urgent' ? (
              <PillBadge label="СРОЧНО 🔥" tone="danger" />
            ) : null}
          </View>

          <AppText style={styles.dateTitle}>
            {formatHumanDate(slot.date)}
          </AppText>
          <AppText style={styles.hoursHero}>
            {slot.startTime} — {slot.endTime}
          </AppText>
          <AppText style={styles.durationText}>
            Длительность: {slot.hoursDuration} ч. · Роль:{' '}
            {slot.requiredSpecialty}
          </AppText>
        </View>

        {/* Details Table */}
        <View style={styles.card}>
          <DetailRow
            label="Назначенный сотрудник"
            value={slot.assignedEmployeeName ?? 'Свободный слот'}
          />
          <DetailRow label="Специальность" value={slot.requiredSpecialty} />
          <DetailRow label="Филиал" value={`${branchName} (${slot.branchCode})`} />
          {slot.shiftNote ? (
            <DetailRow label="Примечание" value={slot.shiftNote} />
          ) : null}
          {slot.swapReason ? (
            <DetailRow label="Причина подмены" value={slot.swapReason} />
          ) : null}
          {slot.claimCandidateName ? (
            <DetailRow
              label="Откликнулся кандидат"
              value={slot.claimCandidateName}
            />
          ) : null}
        </View>

        {/* Attendance Timeline Card */}
        <View style={styles.card}>
          <AppText style={styles.cardHeading}>Отметки присутствия</AppText>
          <View style={styles.timelineRow}>
            <View style={styles.timelineBox}>
              <AppText style={styles.timelineLabel}>Выход (Check-In)</AppText>
              <AppText style={styles.timelineValue}>
                {slot.checkedIn
                  ? `✓ ${formatTimeTimestamp(slot.checkedInAt)}`
                  : 'Не отмечен'}
              </AppText>
            </View>
            <View style={styles.timelineBox}>
              <AppText style={styles.timelineLabel}>
                Завершение (Check-Out)
              </AppText>
              <AppText style={styles.timelineValue}>
                {slot.checkedOut
                  ? `✓ ${formatTimeTimestamp(slot.checkedOutAt)}`
                  : 'Не отмечено'}
              </AppText>
            </View>
          </View>
        </View>

        {/* Role-specific Actions */}
        <View style={styles.actionsStack}>
          {!isManager && isMyShift ? (
            <>
              {!slot.checkedIn &&
              (slot.status === 'CONFIRMED' || slot.status === 'SWAPPED') ? (
                <PrimaryButton
                  title="Отметить начало смены (Check-In)"
                  icon="▶"
                  onPress={() => {
                    const res = checkInShift(slot.id);
                    showToast(res.message, res.ok ? 'success' : 'error');
                  }}
                />
              ) : null}

              {slot.checkedIn && !slot.checkedOut ? (
                <PrimaryButton
                  title="Завершить смену (Check-Out)"
                  icon="✓"
                  onPress={() => {
                    const res = checkOutShift(slot.id);
                    showToast(res.message, res.ok ? 'success' : 'error');
                  }}
                />
              ) : null}

              {slot.status === 'CONFIRMED' || slot.status === 'SWAPPED' ? (
                <SecondaryButton
                  title="Запросить подмену (выставить на биржу)"
                  onPress={() => setSwapSheetOpen(true)}
                />
              ) : null}

              {slot.status === 'SWAP_REQUESTED' ? (
                <SecondaryButton
                  title="Отменить запрос на подмену"
                  onPress={() => {
                    const res = cancelSwapRequest(slot.id);
                    showToast(res.message, res.ok ? 'info' : 'error');
                  }}
                />
              ) : null}

              <SecondaryButton
                title="Удалить смену из графика"
                tone="danger"
                onPress={() => setDeleteConfirmOpen(true)}
              />
            </>
          ) : null}

          {!isManager &&
          !isMyShift &&
          (slot.status === 'OPEN_MARKET' ||
            slot.status === 'SWAP_REQUESTED') ? (
            <PrimaryButton
              title="Забрать эту смену себе"
              icon="→"
              onPress={() => {
                const res = claimMarketShift(slot.id);
                showToast(res.message, res.ok ? 'success' : 'error');
              }}
            />
          ) : null}

          {!isManager && isMyClaim && slot.status === 'PENDING_APPROVAL' ? (
            <SecondaryButton
              title="Отозвать мой отклик"
              tone="danger"
              onPress={() => {
                const res = withdrawClaim(slot.id);
                showToast(res.message, res.ok ? 'info' : 'error');
              }}
            />
          ) : null}

          {isManager ? (
            <>
              {slot.status === 'PENDING_APPROVAL' ? (
                <>
                  <PrimaryButton
                    title={`Одобрить замену → ${slot.claimCandidateName}`}
                    icon="✓"
                    onPress={() => {
                      const res = approveSwapRequest(slot.id);
                      showToast(res.message, res.ok ? 'success' : 'error');
                    }}
                  />
                  <SecondaryButton
                    title="Отклонить отклик (вернуть на биржу)"
                    onPress={() => {
                      const res = rejectSwapRequest(slot.id);
                      showToast(res.message, res.ok ? 'info' : 'error');
                    }}
                  />
                  <SecondaryButton
                    title="Отменить обмен и вернуть владельцу"
                    onPress={() => {
                      const res = forceReturnShift(slot.id);
                      showToast(res.message, res.ok ? 'info' : 'error');
                    }}
                  />
                </>
              ) : null}

              {slot.status === 'UNASSIGNED' || slot.status === 'OPEN_MARKET' ? (
                <PrimaryButton
                  title="Назначить сотрудника"
                  icon="+"
                  onPress={() => setAssignSheetOpen(true)}
                />
              ) : null}

              {slot.status === 'UNASSIGNED' ? (
                <SecondaryButton
                  title="Опубликовать на бирже филиала"
                  onPress={() => {
                    const res = publishSlotToMarket(slot.id);
                    showToast(res.message, res.ok ? 'success' : 'error');
                  }}
                />
              ) : null}

              {(slot.status === 'CONFIRMED' || slot.status === 'SWAPPED') &&
              !slot.checkedIn &&
              !slot.checkedOut ? (
                <>
                  <PrimaryButton
                    title="Сменить сотрудника"
                    icon="⇄"
                    onPress={() => setAssignSheetOpen(true)}
                  />
                  <SecondaryButton
                    title="Снять сотрудника (оставить пустой слот)"
                    onPress={() => {
                      const res = unassignShiftSlot(slot.id);
                      showToast(res.message, res.ok ? 'info' : 'error');
                    }}
                  />
                  <SecondaryButton
                    title="Выставить на биржу филиала"
                    onPress={() => {
                      const res = publishSlotToMarket(slot.id);
                      showToast(res.message, res.ok ? 'success' : 'error');
                    }}
                  />
                </>
              ) : null}

              <SecondaryButton
                title="Удалить слот смены"
                tone="danger"
                onPress={() => setDeleteConfirmOpen(true)}
              />
            </>
          ) : null}
        </View>
      </ScrollView>

      <RequestSwapSheet
        visible={swapSheetOpen}
        onClose={() => setSwapSheetOpen(false)}
        slot={slot}
      />

      <AssignEmployeeSheet
        visible={assignSheetOpen}
        onClose={() => setAssignSheetOpen(false)}
        slot={slot}
      />

      <BottomSheet
        visible={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        title="Удалить смену?"
        subtitle="Это действие нельзя будет отменить"
      >
        <View style={{ gap: 10 }}>
          <SecondaryButton
            title="Да, удалить смену"
            tone="danger"
            onPress={() => {
              const res = deleteShiftSlot(slot.id);
              showToast(res.message, res.ok ? 'info' : 'error');
              setDeleteConfirmOpen(false);
              if (res.ok) router.back();
            }}
          />
          <SecondaryButton
            title="Отмена"
            onPress={() => setDeleteConfirmOpen(false)}
          />
        </View>
      </BottomSheet>
    </SafeAreaView>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <AppText style={styles.detailLabel}>{label}</AppText>
      <AppText style={styles.detailValue}>{value}</AppText>
    </View>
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
    paddingBottom: 32,
  },
  heroCard: {
    backgroundColor: colors.surface,
    borderRadius: 23,
    padding: 20,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  badgesRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 12,
  },
  dateTitle: {
    color: colors.limeAccentText,
    fontSize: 13,
    fontWeight: '800',
    textTransform: 'capitalize',
  },
  hoursHero: {
    color: colors.textPrimary,
    fontSize: 30,
    fontWeight: '800',
    marginTop: 4,
  },
  durationText: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 4,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 21,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  cardHeading: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 12,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
    gap: 12,
  },
  detailLabel: {
    color: colors.textMuted,
    fontSize: 12,
  },
  detailValue: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'right',
  },
  timelineRow: {
    flexDirection: 'row',
    gap: 10,
  },
  timelineBox: {
    flex: 1,
    backgroundColor: colors.surfaceMuted,
    borderRadius: 14,
    padding: 12,
  },
  timelineLabel: {
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: '700',
  },
  timelineValue: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '800',
    marginTop: 4,
  },
  actionsStack: {
    gap: 10,
    marginTop: 4,
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: 13,
    marginBottom: 14,
    textAlign: 'center',
  },
});
