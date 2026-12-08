import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BottomSheet } from '../components/ui/BottomSheet';
import {
  ChipSelector,
  PrimaryButton,
  SecondaryButton,
} from '../components/ui/FormField';
import { SubScreenHeader } from '../components/ui/ScreenHeader';
import { PillBadge } from '../components/ui/StatusBadge';
import { AppText } from '../components/ui/Typography';
import { useSession } from '../context/SessionContext';
import { useToast } from '../context/ToastContext';
import { colors } from '../theme/colors';
import { SPECIALTIES, type FunctionalUser } from '../types/models';
import { getHoursForWeek, todayYMD } from '../utils/dates';

export default function StaffScreen() {
  const {
    activeUser,
    allUsers,
    branches,
    shiftSlots,
    regenerateBranchCode,
    verifyEmployee,
    changeEmployeeSpecialty,
    removeEmployeeFromBranch,
  } = useSession();
  const { showToast } = useToast();

  const [selectedEmp, setSelectedEmp] = useState<FunctionalUser | null>(null);
  const [regenConfirmOpen, setRegenConfirmOpen] = useState(false);

  if (!activeUser) return null;

  const branchCode = activeUser.branchCode;
  const branchMax = branches[branchCode]?.maxWeeklyHours ?? 40;
  const today = todayYMD();

  const employees = allUsers.filter(
    (u) => u.role === 'employee' && u.branchCode === branchCode
  );
  const liveSelectedEmp = selectedEmp
    ? employees.find((e) => e.id === selectedEmp.id) ?? null
    : null;

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <SubScreenHeader
          title="Команда филиала"
          subtitle={`Подключено сотрудников: ${employees.length}`}
        />

        {/* Invite Code Banner */}
        <View style={styles.inviteCard}>
          <View style={{ flex: 1 }}>
            <AppText style={styles.inviteEyebrow}>КОД ПРИГЛАШЕНИЯ</AppText>
            <AppText style={styles.inviteCode}>{branchCode}</AppText>
            <AppText style={styles.inviteSub}>
              Сотрудники вводят этот код при регистрации
            </AppText>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => setRegenConfirmOpen(true)}
            style={styles.regenBtn}
          >
            <AppText style={styles.regenBtnText}>Обновить код</AppText>
          </Pressable>
        </View>

        {employees.length > 0 ? (
          employees.map((emp) => {
            const weeklyHrs = getHoursForWeek(shiftSlots, emp.id, today);
            const limit = Math.min(branchMax, emp.desiredMaxWeeklyHours ?? 40);

            return (
              <Pressable
                key={emp.id}
                accessibilityRole="button"
                onPress={() => setSelectedEmp(emp)}
                style={styles.empCard}
              >
                <View style={styles.empAvatar}>
                  <AppText style={styles.empAvatarText}>
                    {emp.fullName.charAt(0).toUpperCase()}
                  </AppText>
                </View>

                <View style={styles.empCopy}>
                  <View style={styles.empNameRow}>
                    <AppText style={styles.empName}>{emp.fullName}</AppText>
                    <PillBadge
                      label={
                        emp.verifiedByManager ? '✓ Подтверждён' : 'Новый'
                      }
                      tone={emp.verifiedByManager ? 'lime' : 'warning'}
                    />
                  </View>
                  <AppText style={styles.empMeta}>
                    {emp.specialty} · {weeklyHrs} / {limit} ч. на неделе
                  </AppText>
                  <AppText style={styles.empSubMeta}>
                    {emp.availableForSwaps === false
                      ? '🔕 Не беспокоить'
                      : '🟢 Готов к подменам'}
                  </AppText>
                </View>

                <AppText style={styles.chevron}>›</AppText>
              </Pressable>
            );
          })
        ) : (
          <View style={styles.emptyCard}>
            <AppText style={styles.emptyTitle}>В команде пока никого нет</AppText>
            <AppText style={styles.emptySub}>
              Отправьте сотрудникам код филиала {branchCode}, чтобы они
              подключились к расписанию и бирже смен.
            </AppText>
          </View>
        )}
      </ScrollView>

      {/* Employee Management Action Sheet */}
      <BottomSheet
        visible={liveSelectedEmp !== null}
        onClose={() => setSelectedEmp(null)}
        title={liveSelectedEmp?.fullName ?? ''}
        subtitle={liveSelectedEmp?.email}
      >
        {liveSelectedEmp ? (
          <View style={{ gap: 12 }}>
            {!liveSelectedEmp.verifiedByManager ? (
              <PrimaryButton
                title="Подтвердить аккаунт в филиале"
                icon="✓"
                onPress={() => {
                  const res = verifyEmployee(liveSelectedEmp.id);
                  showToast(res.message, res.ok ? 'success' : 'error');
                }}
              />
            ) : null}

            <View>
              <AppText style={styles.sheetLabel}>
                Изменить специальность сотрудника
              </AppText>
              <ChipSelector
                options={SPECIALTIES}
                selected={liveSelectedEmp.specialty ?? ''}
                onSelect={(spec) => {
                  const res = changeEmployeeSpecialty(liveSelectedEmp.id, spec);
                  showToast(res.message, res.ok ? 'success' : 'error');
                }}
              />
            </View>

            <SecondaryButton
              title="Отвязать сотрудника от филиала"
              tone="danger"
              onPress={() => {
                const res = removeEmployeeFromBranch(liveSelectedEmp.id);
                showToast(res.message, res.ok ? 'info' : 'error');
                setSelectedEmp(null);
              }}
            />
          </View>
        ) : null}
      </BottomSheet>

      {/* Regenerate Code Confirmation Sheet */}
      <BottomSheet
        visible={regenConfirmOpen}
        onClose={() => setRegenConfirmOpen(false)}
        title="Сгенерировать новый код?"
        subtitle="Текущие сотрудники автоматически перейдут на новый код филиала"
      >
        <View style={{ gap: 10 }}>
          <PrimaryButton
            title="Да, выпустить новый код"
            onPress={() => {
              const res = regenerateBranchCode();
              showToast(res.message, res.ok ? 'success' : 'error');
              setRegenConfirmOpen(false);
            }}
          />
          <SecondaryButton
            title="Отмена"
            onPress={() => setRegenConfirmOpen(false)}
          />
        </View>
      </BottomSheet>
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
    paddingBottom: 32,
  },
  inviteCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.limeSoft,
    borderRadius: 22,
    padding: 18,
    marginBottom: 16,
    gap: 12,
  },
  inviteEyebrow: {
    color: '#536538',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  inviteCode: {
    color: colors.textPrimary,
    fontSize: 23,
    fontWeight: '800',
    marginTop: 3,
  },
  inviteSub: {
    color: '#5B6A48',
    fontSize: 11,
    marginTop: 2,
  },
  regenBtn: {
    backgroundColor: '#20251D',
    borderRadius: 13,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  regenBtnText: {
    color: colors.lime,
    fontSize: 11,
    fontWeight: '800',
  },
  empCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 19,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    gap: 12,
  },
  empAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#E5F2CE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  empAvatarText: {
    color: '#3E5720',
    fontSize: 16,
    fontWeight: '800',
  },
  empCopy: {
    flex: 1,
    gap: 2,
  },
  empNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  empName: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '800',
  },
  empMeta: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  empSubMeta: {
    color: colors.textMuted,
    fontSize: 11,
  },
  chevron: {
    color: '#9BA299',
    fontSize: 22,
    fontWeight: '600',
  },
  sheetLabel: {
    color: '#40564A',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 8,
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: 21,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  emptyTitle: {
    color: colors.textPrimary,
    fontSize: 15,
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
