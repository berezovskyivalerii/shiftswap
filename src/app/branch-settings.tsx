import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  FormField,
  PrimaryButton,
} from '../components/ui/FormField';
import { SubScreenHeader } from '../components/ui/ScreenHeader';
import { AppText } from '../components/ui/Typography';
import { useSession } from '../context/SessionContext';
import { useToast } from '../context/ToastContext';
import { colors } from '../theme/colors';
import type { ApprovalMode } from '../types/models';

export default function BranchSettingsScreen() {
  const {
    activeUser,
    branches,
    updateBranchSettings,
    updateBranchRules,
  } = useSession();
  const { showToast } = useToast();

  const branchObj = activeUser ? branches[activeUser.branchCode] : undefined;

  const [branchName, setBranchName] = useState(
    branchObj?.branchName ?? activeUser?.branchName ?? ''
  );
  const [branchAddress, setBranchAddress] = useState(
    branchObj?.branchAddress ?? activeUser?.branchAddress ?? ''
  );
  const [branchHours, setBranchHours] = useState(
    branchObj?.branchHours ?? activeUser?.branchHours ?? ''
  );

  const [approvalMode, setApprovalMode] = useState<ApprovalMode>(
    branchObj?.approvalMode ?? 'manual'
  );
  const [maxWeeklyHours, setMaxWeeklyHours] = useState(
    String(branchObj?.maxWeeklyHours ?? 40)
  );
  const [timeoutHours, setTimeoutHours] = useState(
    String(branchObj?.approvalTimeoutHours ?? 4)
  );

  if (!activeUser) return null;

  const handleSaveAll = () => {
    const res1 = updateBranchSettings({
      branchName,
      branchAddress,
      branchHours,
    });
    if (!res1.ok) {
      showToast(res1.message, 'error');
      return;
    }
    const res2 = updateBranchRules({
      approvalMode,
      maxWeeklyHours: Number(maxWeeklyHours),
      approvalTimeoutHours: Number(timeoutHours),
    });
    if (!res2.ok) {
      showToast(res2.message, 'error');
      return;
    }
    showToast('Настройки филиала и правила обмена сохранены!', 'success');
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
          title="Правила и филиал"
          subtitle={`Код точки: ${activeUser.branchCode}`}
        />

        {/* Swap Approval Mode */}
        <AppText style={styles.sectionHeader}>РЕЖИМ СОГЛАСОВАНИЯ ПОДМЕН</AppText>
        <View style={styles.cardsStack}>
          {(
            [
              {
                id: 'manual',
                title: 'Ручное подтверждение',
                desc: 'Каждый отклик сотрудника попадает к вам на проверку перед изменением графика.',
              },
              {
                id: 'auto',
                title: 'Автоподтверждение ⚡',
                desc: 'Если совпадает роль, нет накладок и переработок — смена передаётся мгновенно.',
              },
            ] as const
          ).map((opt) => {
            const active = approvalMode === opt.id;
            return (
              <Pressable
                key={opt.id}
                accessibilityRole="button"
                onPress={() => setApprovalMode(opt.id)}
                style={[styles.modeCard, active && styles.modeCardActive]}
              >
                <View style={styles.radioOuter}>
                  {active ? <View style={styles.radioInner} /> : null}
                </View>
                <View style={{ flex: 1 }}>
                  <AppText style={styles.modeTitle}>{opt.title}</AppText>
                  <AppText style={styles.modeDesc}>{opt.desc}</AppText>
                </View>
              </Pressable>
            );
          })}
        </View>

        {/* Labor Limits */}
        <AppText style={styles.sectionHeader}>ТРУДОВЫЕ ЛИМИТЫ И ТАЙМАУТЫ</AppText>
        <View style={styles.card}>
          <FormField
            label="Максимум рабочих часов в неделю на сотрудника"
            value={maxWeeklyHours}
            onChangeText={setMaxWeeklyHours}
            keyboardType="numeric"
            hint="Система заблокирует отклик, если смена превысит этот лимит (1–168 ч.)."
          />
          <FormField
            label="Таймаут ответа руководителя (часов до смены)"
            value={timeoutHours}
            onChangeText={setTimeoutHours}
            keyboardType="numeric"
            hint="За сколько часов до начала смены неподтверждённый запрос возвращается владельцу."
          />
        </View>

        {/* Branch Information */}
        <AppText style={styles.sectionHeader}>ИНФОРМАЦИЯ О ФИЛИАЛЕ</AppText>
        <View style={styles.card}>
          <FormField
            label="Название филиала"
            value={branchName}
            onChangeText={setBranchName}
          />
          <FormField
            label="Адрес"
            value={branchAddress}
            onChangeText={setBranchAddress}
          />
          <FormField
            label="Часы работы точки"
            value={branchHours}
            onChangeText={setBranchHours}
          />
        </View>

        <PrimaryButton
          title="Сохранить все настройки"
          icon="✓"
          onPress={handleSaveAll}
        />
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
    marginTop: 4,
    paddingHorizontal: 4,
  },
  cardsStack: {
    gap: 10,
    marginBottom: 18,
  },
  modeCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.surface,
    borderRadius: 19,
    padding: 15,
    borderWidth: 1.5,
    borderColor: colors.borderSoft,
    gap: 12,
  },
  modeCardActive: {
    borderColor: colors.limeBorder,
    backgroundColor: '#F6FBE9',
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#75A529',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  radioInner: {
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: '#75A529',
  },
  modeTitle: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '800',
  },
  modeDesc: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 17,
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
});
