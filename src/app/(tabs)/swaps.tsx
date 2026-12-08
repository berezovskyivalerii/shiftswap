import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AssignEmployeeSheet,
  PostMarketOfferSheet,
} from '../../components/shifts/Modals';
import {
  PrimaryButton,
  SecondaryButton,
} from '../../components/ui/FormField';
import { BrandTopBar } from '../../components/ui/ScreenHeader';
import { PillBadge, ShiftStatusBadge } from '../../components/ui/StatusBadge';
import { AppText } from '../../components/ui/Typography';
import { useSession } from '../../context/SessionContext';
import { useToast } from '../../context/ToastContext';
import { colors } from '../../theme/colors';
import type { ShiftSlot } from '../../types/models';
import { formatHumanDate } from '../../utils/dates';

export default function SwapsTabScreen() {
  const {
    activeUser,
    branches,
    shiftSlots,
    claimMarketShift,
    cancelSwapRequest,
    withdrawClaim,
    confirmPendingClaimStandalone,
    approveSwapRequest,
    rejectSwapRequest,
    forceReturnShift,
  } = useSession();
  const { showToast } = useToast();

  const [subTab, setSubTab] = useState<'primary' | 'secondary'>('primary');
  const [onlyMySpecialty, setOnlyMySpecialty] = useState(true);
  const [postOfferOpen, setPostOfferOpen] = useState(false);
  const [assignSheetSlot, setAssignSheetSlot] = useState<ShiftSlot | null>(
    null
  );

  if (!activeUser) return null;

  const isManager = activeUser.role === 'manager';
  const branchCode = activeUser.branchCode;
  const connectedBranch = branches[branchCode];

  const branchSlots = shiftSlots
    .filter((s) => s.branchCode === branchCode)
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime)
    );

  // Manager collections
  const pendingApprovalList = branchSlots.filter(
    (s) => s.status === 'PENDING_APPROVAL'
  );
  const managerMarketList = branchSlots.filter(
    (s) => s.status === 'OPEN_MARKET' || s.status === 'SWAP_REQUESTED'
  );

  // Employee collections
  const allMarketOffers = branchSlots.filter(
    (s) =>
      s.assignedEmployeeId !== activeUser.id &&
      (s.status === 'OPEN_MARKET' || s.status === 'SWAP_REQUESTED')
  );
  const filteredMarketOffers = onlyMySpecialty
    ? allMarketOffers.filter(
        (s) => s.requiredSpecialty === activeUser.specialty
      )
    : allMarketOffers;

  const myOutgoingSwaps = branchSlots.filter(
    (s) =>
      s.assignedEmployeeId === activeUser.id &&
      (s.status === 'SWAP_REQUESTED' || s.status === 'PENDING_APPROVAL')
  );
  const myIncomingClaims = branchSlots.filter(
    (s) =>
      s.claimCandidateId === activeUser.id && s.status === 'PENDING_APPROVAL'
  );
  const myTotalActiveCount = myOutgoingSwaps.length + myIncomingClaims.length;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <BrandTopBar />

        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <AppText style={styles.pageEyebrow}>ГИБКИЙ ГРАФИК</AppText>
            <AppText style={styles.pageTitle}>
              {isManager ? 'Согласование' : 'Биржа смен'}
            </AppText>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => setPostOfferOpen(true)}
            style={styles.offerTopBtn}
          >
            <AppText style={styles.offerTopBtnText}>+ Слот на биржу</AppText>
          </Pressable>
        </View>

        {/* Segmented Sub-tabs */}
        <View style={styles.segmentedBar}>
          <Pressable
            accessibilityRole="button"
            onPress={() => setSubTab('primary')}
            style={[
              styles.segmentBtn,
              subTab === 'primary' && styles.segmentBtnActive,
            ]}
          >
            <AppText
              style={[
                styles.segmentText,
                subTab === 'primary' && styles.segmentTextActive,
              ]}
            >
              {isManager
                ? `Ждут решения (${pendingApprovalList.length})`
                : `Биржа (${filteredMarketOffers.length})`}
            </AppText>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => setSubTab('secondary')}
            style={[
              styles.segmentBtn,
              subTab === 'secondary' && styles.segmentBtnActive,
            ]}
          >
            <AppText
              style={[
                styles.segmentText,
                subTab === 'secondary' && styles.segmentTextActive,
              ]}
            >
              {isManager
                ? `На бирже (${managerMarketList.length})`
                : `Мои заявки (${myTotalActiveCount})`}
            </AppText>
          </Pressable>
        </View>

        {isManager ? (
          subTab === 'primary' ? (
            /* ================= MANAGER: INCOMING APPROVALS ================= */
            pendingApprovalList.length > 0 ? (
              pendingApprovalList.map((req) => (
                <View key={req.id} style={styles.swapCard}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => router.push(`/shifts/${req.id}`)}
                    style={styles.swapCardHeader}
                  >
                    <View style={styles.avatar}>
                      <AppText style={styles.avatarText}>
                        {(req.claimCandidateName ?? 'С')
                          .charAt(0)
                          .toUpperCase()}
                      </AppText>
                    </View>
                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <AppText style={styles.personName}>
                        {req.assignedEmployeeName ?? 'Открытый слот'} →{' '}
                        {req.claimCandidateName}
                      </AppText>
                      <AppText style={styles.personMeta}>
                        {req.requiredSpecialty} ·{' '}
                        {req.swapReason ?? 'Отклик с биржи'}
                      </AppText>
                    </View>
                    <PillBadge label="НА ПРОВЕРКЕ" tone="info" />
                  </Pressable>

                  <View style={styles.shiftSummaryBox}>
                    <AppText style={styles.summaryDate}>
                      {formatHumanDate(req.date).toUpperCase()}
                    </AppText>
                    <AppText style={styles.summaryHours}>
                      {req.startTime} — {req.endTime} ({req.hoursDuration} ч.)
                    </AppText>
                  </View>

                  <View style={styles.actionRow}>
                    <View style={{ flex: 1 }}>
                      <PrimaryButton
                        title="Одобрить"
                        icon="✓"
                        onPress={() => {
                          const res = approveSwapRequest(req.id);
                          showToast(
                            res.message,
                            res.ok ? 'success' : 'error'
                          );
                        }}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <SecondaryButton
                        title="Отклонить"
                        tone="danger"
                        onPress={() => {
                          const res = rejectSwapRequest(req.id);
                          showToast(res.message, res.ok ? 'info' : 'error');
                        }}
                      />
                    </View>
                  </View>

                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      const res = forceReturnShift(req.id);
                      showToast(res.message, res.ok ? 'info' : 'error');
                    }}
                    style={styles.returnLinkBtn}
                  >
                    <AppText style={styles.returnLinkText}>
                      Отменить обмен и вернуть смену владельцу
                    </AppText>
                  </Pressable>
                </View>
              ))
            ) : (
              <View style={styles.emptyCard}>
                <AppText style={styles.emptyTitle}>
                  Заявок на согласовании нет
                </AppText>
                <AppText style={styles.emptySub}>
                  Когда сотрудник нажмёт «Забрать» на свободную смену, заявка
                  появится здесь.
                </AppText>
              </View>
            )
          ) : (
            /* ================= MANAGER: CURRENT OPEN MARKET SLOTS ================= */
            managerMarketList.length > 0 ? (
              managerMarketList.map((slot) => (
                <View key={slot.id} style={styles.swapCard}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => router.push(`/shifts/${slot.id}`)}
                    style={styles.swapCardHeader}
                  >
                    <View style={styles.avatar}>
                      <AppText style={styles.avatarText}>
                        {slot.requiredSpecialty.charAt(0)}
                      </AppText>
                    </View>
                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <AppText style={styles.personName}>
                        {slot.assignedEmployeeName
                          ? `Ищет замену: ${slot.assignedEmployeeName}`
                          : `Открытый слот · ${slot.requiredSpecialty}`}
                      </AppText>
                      <AppText style={styles.personMeta}>
                        {formatHumanDate(slot.date)} · {slot.startTime}–
                        {slot.endTime}
                      </AppText>
                    </View>
                    <ShiftStatusBadge status={slot.status} />
                  </Pressable>

                  {slot.status === 'OPEN_MARKET' ? (
                    <View style={{ marginTop: 12 }}>
                      <SecondaryButton
                        title="Назначить сотрудника вручную"
                        onPress={() => setAssignSheetSlot(slot)}
                      />
                    </View>
                  ) : null}
                </View>
              ))
            ) : (
              <View style={styles.emptyCard}>
                <AppText style={styles.emptyTitle}>Биржа пуста</AppText>
                <AppText style={styles.emptySub}>
                  Нажмите «+ Слот на биржу», чтобы опубликовать свободную смену
                  для команды.
                </AppText>
              </View>
            )
          )
        ) : subTab === 'primary' ? (
          /* ================= EMPLOYEE: OPEN SHIFT MARKET ================= */
          <>
            {connectedBranch && !activeUser.verifiedByManager ? (
              <View style={styles.warningBanner}>
                <AppText style={styles.warningTitle}>
                  Ожидается подтверждение руководителя
                </AppText>
                <AppText style={styles.warningSub}>
                  Вы видите биржу филиала «{connectedBranch.branchName}», но
                  забрать смену можно после того, как руководитель подтвердит ваш
                  профиль.
                </AppText>
              </View>
            ) : null}

            <View style={styles.filterChipsRow}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setOnlyMySpecialty(true)}
                style={[
                  styles.filterChip,
                  onlyMySpecialty && styles.filterChipActive,
                ]}
              >
                <AppText
                  style={[
                    styles.filterChipText,
                    onlyMySpecialty && styles.filterChipTextActive,
                  ]}
                >
                  Моя роль ({activeUser.specialty})
                </AppText>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={() => setOnlyMySpecialty(false)}
                style={[
                  styles.filterChip,
                  !onlyMySpecialty && styles.filterChipActive,
                ]}
              >
                <AppText
                  style={[
                    styles.filterChipText,
                    !onlyMySpecialty && styles.filterChipTextActive,
                  ]}
                >
                  Все специальности ({allMarketOffers.length})
                </AppText>
              </Pressable>
            </View>

            {filteredMarketOffers.length > 0 ? (
              filteredMarketOffers.map((slot) => {
                const canClaim =
                  (!connectedBranch || Boolean(activeUser.verifiedByManager)) &&
                  slot.requiredSpecialty === activeUser.specialty;

                return (
                  <View key={slot.id} style={styles.swapCard}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => router.push(`/shifts/${slot.id}`)}
                      style={styles.swapCardHeader}
                    >
                      <View style={styles.avatar}>
                        <AppText style={styles.avatarText}>
                          {(
                            slot.assignedEmployeeName ?? slot.requiredSpecialty
                          )
                            .charAt(0)
                            .toUpperCase()}
                        </AppText>
                      </View>
                      <View style={{ flex: 1, marginLeft: 10 }}>
                        <AppText style={styles.personName}>
                          {slot.assignedEmployeeName
                            ? slot.assignedEmployeeName
                            : 'Открытая смена филиала'}
                        </AppText>
                        <AppText style={styles.personMeta}>
                          {slot.requiredSpecialty}
                          {slot.swapReason ? ` · ${slot.swapReason}` : ''}
                        </AppText>
                      </View>
                      {slot.swapUrgency === 'Urgent' ? (
                        <PillBadge label="СРОЧНО 🔥" tone="danger" />
                      ) : (
                        <PillBadge label="ОТКРЫТО" tone="lime" />
                      )}
                    </Pressable>

                    <View style={styles.shiftSummaryBox}>
                      <AppText style={styles.summaryDate}>
                        {formatHumanDate(slot.date).toUpperCase()}
                      </AppText>
                      <AppText style={styles.summaryHours}>
                        {slot.startTime} — {slot.endTime} ({slot.hoursDuration}{' '}
                        ч.)
                      </AppText>
                      {slot.shiftNote ? (
                        <AppText style={styles.summaryNote}>
                          {slot.shiftNote}
                        </AppText>
                      ) : null}
                    </View>

                    <View style={{ marginTop: 12 }}>
                      <PrimaryButton
                        title={
                          slot.requiredSpecialty !== activeUser.specialty
                            ? `Нужна роль: ${slot.requiredSpecialty}`
                            : 'Забрать смену'
                        }
                        icon={canClaim ? '→' : undefined}
                        disabled={!canClaim}
                        onPress={() => {
                          const res = claimMarketShift(slot.id);
                          showToast(
                            res.message,
                            res.ok ? 'success' : 'error'
                          );
                        }}
                      />
                    </View>
                  </View>
                );
              })
            ) : (
              <View style={styles.emptyCard}>
                <AppText style={styles.emptyTitle}>
                  Свободных смен пока нет
                </AppText>
                <AppText style={styles.emptySub}>
                  Как только коллега или руководитель опубликует смену для роли «
                  {onlyMySpecialty ? activeUser.specialty : 'любая'}», она сразу
                  появится здесь.
                </AppText>
              </View>
            )}
          </>
        ) : (
          /* ================= EMPLOYEE: MY REQUESTS & CLAIMS ================= */
          <>
            {myIncomingClaims.length > 0 ? (
              <View style={styles.groupBlock}>
                <AppText style={styles.groupTitle}>
                  Мои отклики на чужие смены ({myIncomingClaims.length})
                </AppText>
                {myIncomingClaims.map((claim) => (
                  <View key={claim.id} style={styles.swapCard}>
                    <AppText style={styles.personName}>
                      {formatHumanDate(claim.date)} · {claim.startTime}–
                      {claim.endTime} ({claim.hoursDuration} ч.)
                    </AppText>
                    <AppText style={styles.personMeta}>
                      {connectedBranch
                        ? 'Ожидает решения руководителя филиала'
                        : 'Автономный филиал — можно подтвердить самостоятельно'}
                    </AppText>

                    <View style={[styles.actionRow, { marginTop: 12 }]}>
                      {!connectedBranch ? (
                        <View style={{ flex: 1 }}>
                          <PrimaryButton
                            title="В мой график"
                            onPress={() => {
                              const res = confirmPendingClaimStandalone(
                                claim.id
                              );
                              showToast(
                                res.message,
                                res.ok ? 'success' : 'error'
                              );
                            }}
                          />
                        </View>
                      ) : null}
                      <View style={{ flex: 1 }}>
                        <SecondaryButton
                          title="Отозвать отклик"
                          tone="danger"
                          onPress={() => {
                            const res = withdrawClaim(claim.id);
                            showToast(res.message, res.ok ? 'info' : 'error');
                          }}
                        />
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            ) : null}

            {myOutgoingSwaps.length > 0 ? (
              <View style={styles.groupBlock}>
                <AppText style={styles.groupTitle}>
                  Мои смены в поиске замены ({myOutgoingSwaps.length})
                </AppText>
                {myOutgoingSwaps.map((own) => (
                  <View key={own.id} style={styles.swapCard}>
                    <View style={styles.swapCardHeader}>
                      <View style={{ flex: 1 }}>
                        <AppText style={styles.personName}>
                          {formatHumanDate(own.date)} · {own.startTime}–
                          {own.endTime}
                        </AppText>
                        <AppText style={styles.personMeta}>
                          {own.claimCandidateName
                            ? `Откликнулся(ась): ${own.claimCandidateName} (ждёт руководителя)`
                            : `Причина: ${own.swapReason ?? 'не указана'}`}
                        </AppText>
                      </View>
                      <ShiftStatusBadge status={own.status} />
                    </View>

                    {own.status === 'SWAP_REQUESTED' ? (
                      <View style={{ marginTop: 12 }}>
                        <SecondaryButton
                          title="Отменить запрос подмены"
                          onPress={() => {
                            const res = cancelSwapRequest(own.id);
                            showToast(res.message, res.ok ? 'info' : 'error');
                          }}
                        />
                      </View>
                    ) : null}
                  </View>
                ))}
              </View>
            ) : null}

            {myTotalActiveCount === 0 ? (
              <View style={styles.emptyCard}>
                <AppText style={styles.emptyTitle}>
                  У вас нет активных заявок
                </AppText>
                <AppText style={styles.emptySub}>
                  Чтобы передать свою смену, откройте её в «Графике» (или
                  зажмите карточку пальцем) и нажмите «Запросить подмену».
                </AppText>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>

      <PostMarketOfferSheet
        visible={postOfferOpen}
        onClose={() => setPostOfferOpen(false)}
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
  headerRow: {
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
  offerTopBtn: {
    backgroundColor: '#20251D',
    borderRadius: 13,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  offerTopBtnText: {
    color: colors.lime,
    fontSize: 11,
    fontWeight: '800',
  },
  segmentedBar: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: 15,
    padding: 4,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  segmentBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnActive: {
    backgroundColor: colors.limeSoft,
  },
  segmentText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  segmentTextActive: {
    color: '#283817',
    fontWeight: '800',
  },
  filterChipsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  filterChip: {
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  filterChipActive: {
    backgroundColor: '#20251D',
    borderColor: '#20251D',
  },
  filterChipText: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '700',
  },
  filterChipTextActive: {
    color: colors.lime,
  },
  warningBanner: {
    backgroundColor: colors.warningBg,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.warningBorder,
    padding: 14,
    marginBottom: 14,
  },
  warningTitle: {
    color: colors.warningText,
    fontSize: 13,
    fontWeight: '800',
  },
  warningSub: {
    color: colors.warningText,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 3,
  },
  swapCard: {
    backgroundColor: colors.surface,
    borderRadius: 21,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  swapCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EFF3E7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#5A6D40',
    fontSize: 14,
    fontWeight: '800',
  },
  personName: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '800',
  },
  personMeta: {
    color: colors.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  shiftSummaryBox: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: 14,
    padding: 13,
    marginTop: 13,
  },
  summaryDate: {
    color: '#8D938A',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  summaryHours: {
    color: colors.textPrimary,
    fontSize: 17,
    fontWeight: '800',
    marginTop: 4,
  },
  summaryNote: {
    color: colors.textSecondary,
    fontSize: 11,
    marginTop: 3,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 13,
  },
  returnLinkBtn: {
    alignItems: 'center',
    paddingTop: 11,
  },
  returnLinkText: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  groupBlock: {
    marginBottom: 14,
  },
  groupTitle: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 10,
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: 19,
    padding: 22,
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
    marginTop: 6,
  },
});
