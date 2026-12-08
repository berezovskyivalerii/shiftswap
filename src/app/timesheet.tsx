import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BottomSheet } from '../components/ui/BottomSheet';
import { FormField, PrimaryButton } from '../components/ui/FormField';
import { SubScreenHeader } from '../components/ui/ScreenHeader';
import { ShiftStatusBadge } from '../components/ui/StatusBadge';
import { AppText } from '../components/ui/Typography';
import { useSession } from '../context/SessionContext';
import { useToast } from '../context/ToastContext';
import { colors } from '../theme/colors';
import { SHIFT_STATUS_LABELS } from '../types/models';
import {
  formatHumanDate,
  getHoursForWeek,
  todayYMD,
} from '../utils/dates';

export default function TimesheetScreen() {
  const {
    activeUser,
    allUsers,
    branches,
    shiftSlots,
    updateEmployeeProfile,
  } = useSession();
  const { showToast } = useToast();

  const [rateSheetOpen, setRateSheetOpen] = useState(false);
  const [rateInput, setRateInput] = useState(
    String(activeUser?.hourlyRate ?? 0)
  );
  const [reportSheetOpen, setReportSheetOpen] = useState(false);

  if (!activeUser) return null;

  const isManager = activeUser.role === 'manager';
  const branchCode = activeUser.branchCode;
  const branchObj = branches[branchCode];
  const today = todayYMD();

  if (isManager) {
    const now = new Date();
    const monthPrefix = `${now.getFullYear()}-${String(
      now.getMonth() + 1
    ).padStart(2, '0')}`;
    const employees = allUsers.filter(
      (u) => u.role === 'employee' && u.branchCode === branchCode
    );
    const branchMonthShifts = shiftSlots.filter(
      (s) => s.branchCode === branchCode && s.date.startsWith(monthPrefix)
    );

    const rows = employees.map((emp) => {
      const empShifts = branchMonthShifts.filter(
        (s) => s.assignedEmployeeId === emp.id
      );
      const scheduledHrs = empShifts.reduce(
        (acc, s) => acc + s.hoursDuration,
        0
      );
      const completedHrs = empShifts
        .filter((s) => s.checkedOut || s.status === 'COMPLETED')
        .reduce((acc, s) => acc + s.hoursDuration, 0);
      return {
        emp,
        shiftsCount: empShifts.length,
        scheduledHrs,
        completedHrs,
      };
    });

    const totalBranchHours = rows.reduce((a, r) => a + r.scheduledHrs, 0);

    return (
      <SafeAreaView style={styles.screen}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <SubScreenHeader
            title="Табель команды"
            subtitle={`Период: ${monthPrefix} · Филиал ${branchCode}`}
          />

          <View style={styles.heroCard}>
            <AppText style={styles.heroEyebrow}>СВОДКА ЗА МЕСЯЦ</AppText>
            <AppText style={styles.heroBig}>{totalBranchHours} ч.</AppText>
            <AppText style={styles.heroSub}>
              Распределено между {employees.length} сотрудниками в{' '}
              {branchMonthShifts.length} сменах
            </AppText>
          </View>

          {rows.length > 0 ? (
            rows.map(({ emp, shiftsCount, scheduledHrs, completedHrs }) => (
              <View key={emp.id} style={styles.empRowCard}>
                <View style={{ flex: 1 }}>
                  <AppText style={styles.empName}>{emp.fullName}</AppText>
                  <AppText style={styles.empMeta}>
                    {emp.specialty} · смен: {shiftsCount}
                  </AppText>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <AppText style={styles.hrsMain}>{scheduledHrs} ч.</AppText>
                  <AppText style={styles.hrsSub}>
                    закрыто: {completedHrs} ч.
                  </AppText>
                </View>
              </View>
            ))
          ) : (
            <View style={styles.emptyCard}>
              <AppText style={styles.emptyText}>
                В филиале пока нет сотрудников для расчёта табеля.
              </AppText>
            </View>
          )}

          <View style={{ marginTop: 12 }}>
            <PrimaryButton
              title="Сформировать текстовую сводку"
              icon="↗"
              disabled={rows.length === 0}
              onPress={() => setReportSheetOpen(true)}
            />
          </View>
        </ScrollView>

        <BottomSheet
          visible={reportSheetOpen}
          onClose={() => setReportSheetOpen(false)}
          title={`Сводка табеля за ${monthPrefix}`}
          subtitle={branchObj?.branchName ?? branchCode}
        >
          <View style={styles.reportBox}>
            {rows.map((r) => (
              <AppText key={r.emp.id} style={styles.reportLine}>
                • {r.emp.fullName} ({r.emp.specialty}): по графику{' '}
                {r.scheduledHrs} ч. / отработано {r.completedHrs} ч. (
                {r.shiftsCount} смен)
              </AppText>
            ))}
          </View>
        </BottomSheet>
      </SafeAreaView>
    );
  }

  // ================= EMPLOYEE EARNINGS & HOURS =================
  const myShifts = shiftSlots
    .filter((s) => s.assignedEmployeeId === activeUser.id)
    .sort((a, b) => a.date.localeCompare(b.date));

  const totalHours = myShifts.reduce((a, s) => a + s.hoursDuration, 0);
  const completedHours = myShifts
    .filter((s) => s.checkedOut || s.status === 'COMPLETED')
    .reduce((a, s) => a + s.hoursDuration, 0);
  const weeklyHours = getHoursForWeek(myShifts, activeUser.id, today);
  const effectiveWeeklyLimit = Math.min(
    branchObj?.maxWeeklyHours ?? 40,
    activeUser.desiredMaxWeeklyHours ?? 40
  );

  const rate = activeUser.hourlyRate ?? 0;
  const projectedPay = Math.round(totalHours * rate * 100) / 100;
  const earnedPay = Math.round(completedHours * rate * 100) / 100;

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <SubScreenHeader
          title="Часы и доход"
          subtitle={`${activeUser.fullName} · ${activeUser.specialty}`}
          rightActionLabel={`Ставка: ${rate}/ч.`}
          onRightAction={() => {
            setRateInput(String(rate));
            setRateSheetOpen(true);
          }}
        />

        {/* Hero Earnings Card */}
        <View style={styles.heroCard}>
          <AppText style={styles.heroEyebrow}>ОЖИДАЕМЫЙ ЗАРАБОТОК</AppText>
          <AppText style={styles.heroBig}>{projectedPay}</AppText>
          <AppText style={styles.heroSub}>
            Начислено по закрытым сменам: {earnedPay} · Почасовая ставка:{' '}
            {rate}/ч.
          </AppText>
        </View>

        {/* Stats Grid */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <AppText style={styles.statLabel}>На этой неделе</AppText>
            <AppText style={styles.statValue}>
              {weeklyHours} / {effectiveWeeklyLimit} ч.
            </AppText>
          </View>
          <View style={styles.statCard}>
            <AppText style={styles.statLabel}>Всего в графике</AppText>
            <AppText style={styles.statValue}>
              {totalHours} ч. ({myShifts.length})
            </AppText>
          </View>
        </View>

        <PrimaryButton
          title="Открыть полный отчёт по сменам"
          icon="📄"
          onPress={() => setReportSheetOpen(true)}
        />

        <AppText style={styles.listHeader}>МОИ СМЕНЫ ({myShifts.length})</AppText>
        {myShifts.length > 0 ? (
          myShifts.map((s) => (
            <Pressable
              key={s.id}
              accessibilityRole="button"
              onPress={() => router.push(`/shifts/${s.id}`)}
              style={styles.empRowCard}
            >
              <View style={{ flex: 1 }}>
                <AppText style={styles.empName}>
                  {formatHumanDate(s.date)}
                </AppText>
                <AppText style={styles.empMeta}>
                  {s.startTime}–{s.endTime} ({s.hoursDuration} ч.)
                </AppText>
              </View>
              <ShiftStatusBadge status={s.status} />
            </Pressable>
          ))
        ) : (
          <View style={styles.emptyCard}>
            <AppText style={styles.emptyText}>
              В вашем расписании пока нет смен.
            </AppText>
          </View>
        )}
      </ScrollView>

      {/* Hourly Rate Editor Sheet */}
      <BottomSheet
        visible={rateSheetOpen}
        onClose={() => setRateSheetOpen(false)}
        title="Почасовая ставка"
        subtitle="Используется в личном калькуляторе дохода"
      >
        <FormField
          label="Ставка за 1 час работы"
          value={rateInput}
          onChangeText={setRateInput}
          keyboardType="numeric"
        />
        <PrimaryButton
          title="Сохранить ставку"
          icon="✓"
          onPress={() => {
            const res = updateEmployeeProfile({
              fullName: activeUser.fullName,
              specialty: activeUser.specialty ?? 'Бариста',
              branchCode: activeUser.branchCode,
              hourlyRate: Number(rateInput),
            });
            showToast(res.message, res.ok ? 'success' : 'error');
            if (res.ok) setRateSheetOpen(false);
          }}
        />
      </BottomSheet>

      {/* Personal Timesheet Report Sheet */}
      <BottomSheet
        visible={reportSheetOpen}
        onClose={() => setReportSheetOpen(false)}
        title="Личный отчёт по сменам"
        subtitle={`Сформирован ${new Date().toLocaleDateString('ru-RU')}`}
      >
        <View style={styles.reportBox}>
          <AppText style={styles.reportLine}>
            Сотрудник: {activeUser.fullName} ({activeUser.specialty})
          </AppText>
          <AppText style={styles.reportLine}>
            Филиал: {activeUser.branchCode}
          </AppText>
          <AppText style={styles.reportLine}>
            Часов по графику: {totalHours} ч. · Отработано: {completedHours} ч.
          </AppText>
          <AppText style={styles.reportLine}>
            Доход (ставка {rate}/ч.): план {projectedPay} · факт {earnedPay}
          </AppText>
          {myShifts.map((s) => (
            <AppText key={s.id} style={styles.reportLine}>
              • {s.date} ({s.startTime}–{s.endTime}, {s.hoursDuration} ч.) —{' '}
              {SHIFT_STATUS_LABELS[s.status]}
            </AppText>
          ))}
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
  heroCard: {
    backgroundColor: colors.limeSoft,
    borderRadius: 23,
    padding: 20,
    marginBottom: 14,
  },
  heroEyebrow: {
    color: '#546638',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  heroBig: {
    color: colors.textPrimary,
    fontSize: 32,
    fontWeight: '800',
    marginTop: 5,
  },
  heroSub: {
    color: '#5A6947',
    fontSize: 12,
    marginTop: 4,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  statCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  statLabel: {
    color: colors.textMuted,
    fontSize: 11,
  },
  statValue: {
    color: colors.textPrimary,
    fontSize: 17,
    fontWeight: '800',
    marginTop: 4,
  },
  listHeader: {
    color: '#899081',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
    marginTop: 20,
    marginBottom: 10,
    paddingHorizontal: 4,
  },
  empRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: 15,
    marginBottom: 9,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    gap: 10,
  },
  empName: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '800',
    textTransform: 'capitalize',
  },
  empMeta: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  hrsMain: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
  hrsSub: {
    color: colors.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: 13,
    textAlign: 'center',
  },
  reportBox: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: 15,
    padding: 14,
    gap: 7,
  },
  reportLine: {
    color: colors.textPrimary,
    fontSize: 12,
    lineHeight: 18,
  },
});
