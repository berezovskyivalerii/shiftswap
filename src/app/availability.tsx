import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MonthCalendar } from '../components/shifts/MonthCalendar';
import { FormField, PrimaryButton } from '../components/ui/FormField';
import { SubScreenHeader } from '../components/ui/ScreenHeader';
import { AppText } from '../components/ui/Typography';
import { useSession } from '../context/SessionContext';
import { useToast } from '../context/ToastContext';
import { colors } from '../theme/colors';
import { formatHumanDate } from '../utils/dates';

export default function AvailabilityScreen() {
  const {
    activeUser,
    shiftSlots,
    updateEmployeePreferences,
    toggleUnavailableDate,
  } = useSession();
  const { showToast } = useToast();

  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());

  const [available, setAvailable] = useState(
    activeUser?.availableForSwaps !== false
  );
  const [maxHours, setMaxHours] = useState(
    String(activeUser?.desiredMaxWeeklyHours ?? 40)
  );
  const [onlyMySpec, setOnlyMySpec] = useState(
    activeUser?.notifyOnlyMySpecialty !== false
  );

  if (!activeUser) return null;

  const myShifts = shiftSlots.filter(
    (s) => s.assignedEmployeeId === activeUser.id
  );
  const unavailableDates = activeUser.unavailableDates ?? [];

  const handleSavePrefs = () => {
    const res = updateEmployeePreferences({
      availableForSwaps: available,
      desiredMaxWeeklyHours: Number(maxHours),
      notifyOnlyMySpecialty: onlyMySpec,
    });
    showToast(res.message, res.ok ? 'success' : 'error');
  };

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <SubScreenHeader
          title="Доступность"
          subtitle="Статус подмен, лимит часов и выходные дни"
        />

        {/* Status Toggle Cards */}
        <AppText style={styles.sectionHeader}>СТАТУС ДЛЯ КОЛЛЕГ И ПУШЕЙ</AppText>
        <View style={styles.twoCardsRow}>
          <Pressable
            accessibilityRole="button"
            onPress={() => setAvailable(true)}
            style={[styles.statusCard, available && styles.statusCardActive]}
          >
            <AppText style={styles.statusEmoji}>🟢</AppText>
            <AppText style={styles.statusTitle}>Открыт к сменам</AppText>
            <AppText style={styles.statusSub}>
              Могу брать свободные смены на бирже
            </AppText>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => setAvailable(false)}
            style={[
              styles.statusCard,
              !available && styles.statusCardDndActive,
            ]}
          >
            <AppText style={styles.statusEmoji}>🔕</AppText>
            <AppText style={styles.statusTitle}>Не беспокоить</AppText>
            <AppText style={styles.statusSub}>
              Временно не беру подмены
            </AppText>
          </Pressable>
        </View>

        {/* Weekly Hours & Push Filter */}
        <View style={styles.card}>
          <FormField
            label="Желаемый максимум часов в неделю"
            value={maxHours}
            onChangeText={setMaxHours}
            keyboardType="numeric"
            hint="Защищает от случайного превышения вашей нормы часов."
          />

          <AppText style={styles.fieldLabel}>Фильтр уведомлений о бирже</AppText>
          <View style={styles.segmentedRow}>
            <Pressable
              accessibilityRole="button"
              onPress={() => setOnlyMySpec(true)}
              style={[
                styles.segOption,
                onlyMySpec && styles.segOptionActive,
              ]}
            >
              <AppText
                style={[
                  styles.segText,
                  onlyMySpec && styles.segTextActive,
                ]}
              >
                Только {activeUser.specialty}
              </AppText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => setOnlyMySpec(false)}
              style={[
                styles.segOption,
                !onlyMySpec && styles.segOptionActive,
              ]}
            >
              <AppText
                style={[
                  styles.segText,
                  !onlyMySpec && styles.segTextActive,
                ]}
              >
                Все роли точки
              </AppText>
            </Pressable>
          </View>

          <PrimaryButton
            title="Сохранить настройки"
            icon="✓"
            onPress={handleSavePrefs}
          />
        </View>

        {/* Interactive Time-Off Calendar */}
        <AppText style={styles.sectionHeader}>
          КАЛЕНДАРЬ ВЫХОДНЫХ ({unavailableDates.length})
        </AppText>
        <AppText style={styles.calendarHint}>
          Нажмите на любой день в календаре, чтобы отметить или снять личный
          выходной (красные дни «вых» заблокированы для подмен).
        </AppText>

        <MonthCalendar
          year={year}
          month={month}
          selectedDate={null}
          onSelectDate={(ymd) => {
            const res = toggleUnavailableDate(ymd);
            showToast(res.message, res.ok ? 'info' : 'error');
          }}
          onPrevMonth={() => {
            if (month === 0) {
              setYear((y) => y - 1);
              setMonth(11);
            } else {
              setMonth((m) => m - 1);
            }
          }}
          onNextMonth={() => {
            if (month === 11) {
              setYear((y) => y + 1);
              setMonth(0);
            } else {
              setMonth((m) => m + 1);
            }
          }}
          getShiftCountForDate={(ymd) =>
            myShifts.filter((s) => s.date === ymd).length
          }
          unavailableDates={unavailableDates}
        />

        {unavailableDates.length > 0 ? (
          <View style={styles.offListCard}>
            <AppText style={styles.offListTitle}>Отмеченные дни отсутствия</AppText>
            <View style={styles.chipsWrap}>
              {unavailableDates.map((d) => (
                <Pressable
                  key={d}
                  accessibilityRole="button"
                  onPress={() => {
                    const res = toggleUnavailableDate(d);
                    showToast(res.message, 'info');
                  }}
                  style={styles.offChip}
                >
                  <AppText style={styles.offChipText}>
                    {formatHumanDate(d)} ✕
                  </AppText>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>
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
  sectionHeader: {
    color: '#899081',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  twoCardsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  statusCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 19,
    padding: 14,
    borderWidth: 1.5,
    borderColor: colors.borderSoft,
  },
  statusCardActive: {
    borderColor: colors.limeBorder,
    backgroundColor: '#F5FBE8',
  },
  statusCardDndActive: {
    borderColor: colors.warningBorder,
    backgroundColor: colors.warningBg,
  },
  statusEmoji: {
    fontSize: 18,
    marginBottom: 6,
  },
  statusTitle: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '800',
  },
  statusSub: {
    color: colors.textMuted,
    fontSize: 11,
    lineHeight: 15,
    marginTop: 3,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 21,
    padding: 16,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  fieldLabel: {
    color: '#40564A',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 8,
  },
  segmentedRow: {
    flexDirection: 'row',
    backgroundColor: colors.bg,
    borderRadius: 12,
    padding: 4,
    marginBottom: 16,
  },
  segOption: {
    flex: 1,
    minHeight: 38,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segOptionActive: {
    backgroundColor: colors.surface,
  },
  segText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  segTextActive: {
    color: colors.textPrimary,
    fontWeight: '800',
  },
  calendarHint: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 10,
    paddingHorizontal: 4,
  },
  offListCard: {
    backgroundColor: colors.surface,
    borderRadius: 19,
    padding: 15,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  offListTitle: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 10,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  offChip: {
    backgroundColor: colors.dangerBg,
    borderRadius: 11,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  offChipText: {
    color: colors.dangerText,
    fontSize: 11,
    fontWeight: '700',
  },
});
