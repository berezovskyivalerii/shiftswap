import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BottomSheet } from '../../components/ui/BottomSheet';
import {
  ChipSelector,
  FormField,
  PrimaryButton,
} from '../../components/ui/FormField';
import { BrandTopBar } from '../../components/ui/ScreenHeader';
import { PillBadge } from '../../components/ui/StatusBadge';
import { AppText } from '../../components/ui/Typography';
import { useSession } from '../../context/SessionContext';
import { useToast } from '../../context/ToastContext';
import { colors } from '../../theme/colors';
import { SPECIALTIES } from '../../types/models';

export default function ProfileTabScreen() {
  const {
    activeUser,
    allUsers,
    branches,
    unreadNotificationsCount,
    updateEmployeeProfile,
    updateBranchSettings,
    signOut,
  } = useSession();
  const { showToast } = useToast();

  const [editSheetOpen, setEditSheetOpen] = useState(false);
  const [securitySheetOpen, setSecuritySheetOpen] = useState(false);

  // Edit profile form state
  const [fullNameEdit, setFullNameEdit] = useState('');
  const [specialtyEdit, setSpecialtyEdit] = useState('');
  const [branchCodeEdit, setBranchCodeEdit] = useState('');
  const [hourlyRateEdit, setHourlyRateEdit] = useState('');

  const [branchNameEdit, setBranchNameEdit] = useState('');
  const [branchAddressEdit, setBranchAddressEdit] = useState('');
  const [branchHoursEdit, setBranchHoursEdit] = useState('');

  if (!activeUser) return null;

  const isManager = activeUser.role === 'manager';
  const firstName = activeUser.fullName.trim().split(/\s+/)[0];
  const branchObj = branches[activeUser.branchCode];
  const availableBranchCodes = Object.keys(branches);

  const branchEmployeesCount = allUsers.filter(
    (u) => u.role === 'employee' && u.branchCode === activeUser.branchCode
  ).length;
  const unverifiedEmployeesCount = allUsers.filter(
    (u) =>
      u.role === 'employee' &&
      u.branchCode === activeUser.branchCode &&
      !u.verifiedByManager
  ).length;

  const openEditModal = () => {
    if (isManager) {
      setBranchNameEdit(branchObj?.branchName ?? activeUser.branchName ?? '');
      setBranchAddressEdit(
        branchObj?.branchAddress ?? activeUser.branchAddress ?? ''
      );
      setBranchHoursEdit(
        branchObj?.branchHours ?? activeUser.branchHours ?? ''
      );
    } else {
      setFullNameEdit(activeUser.fullName);
      setSpecialtyEdit(activeUser.specialty ?? SPECIALTIES[0]);
      setBranchCodeEdit(activeUser.branchCode);
      setHourlyRateEdit(String(activeUser.hourlyRate ?? 0));
    }
    setEditSheetOpen(true);
  };

  const handleSaveProfile = () => {
    if (isManager) {
      const res = updateBranchSettings({
        branchName: branchNameEdit,
        branchAddress: branchAddressEdit,
        branchHours: branchHoursEdit,
      });
      showToast(res.message, res.ok ? 'success' : 'error');
      if (res.ok) setEditSheetOpen(false);
    } else {
      const rate = hourlyRateEdit.trim() === '' ? 0 : Number(hourlyRateEdit);
      const res = updateEmployeeProfile({
        fullName: fullNameEdit,
        specialty: specialtyEdit,
        branchCode: branchCodeEdit,
        hourlyRate: rate,
      });
      showToast(res.message, res.ok ? 'success' : 'error');
      if (res.ok) setEditSheetOpen(false);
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

        <AppText style={styles.pageEyebrow}>ВАШ АККАУНТ</AppText>
        <AppText style={styles.pageTitle}>Профиль</AppText>

        {/* Main Profile Card */}
        <View style={styles.profileCard}>
          <View style={styles.profileAvatar}>
            <AppText style={styles.profileAvatarText}>
              {firstName.charAt(0).toUpperCase()}
            </AppText>
          </View>
          <AppText style={styles.profileName}>{activeUser.fullName}</AppText>
          <AppText style={styles.profileEmail}>{activeUser.email}</AppText>

          <View style={styles.badgesWrap}>
            <PillBadge
              label={isManager ? 'Руководитель' : activeUser.specialty ?? 'Сотрудник'}
              tone="lime"
            />
            {!isManager ? (
              <PillBadge
                label={
                  activeUser.verifiedByManager
                    ? '✓ Подтверждён'
                    : branchObj
                      ? 'Ждёт подтверждения'
                      : 'Автономный филиал'
                }
                tone={activeUser.verifiedByManager ? 'lime' : 'warning'}
              />
            ) : null}
          </View>

          <View style={styles.divider} />

          <InfoRow
            label={isManager ? 'Название филиала' : 'Филиал'}
            value={
              branchObj?.branchName ??
              activeUser.branchName ??
              activeUser.branchCode
            }
          />
          <InfoRow
            label={isManager ? 'Код приглашения команды' : 'Код филиала'}
            value={activeUser.branchCode}
          />
          {isManager ? (
            <>
              <InfoRow
                label="Адрес"
                value={branchObj?.branchAddress ?? activeUser.branchAddress ?? '—'}
              />
              <InfoRow
                label="Часы работы"
                value={branchObj?.branchHours ?? activeUser.branchHours ?? '—'}
              />
            </>
          ) : (
            <InfoRow
              label="Почасовая ставка"
              value={`${activeUser.hourlyRate ?? 0} / ч.`}
            />
          )}

          <Pressable
            accessibilityRole="button"
            onPress={openEditModal}
            style={styles.editInlineBtn}
          >
            <AppText style={styles.editInlineBtnText}>
              ✎ {isManager ? 'Изменить данные филиала' : 'Редактировать профиль'}
            </AppText>
          </Pressable>
        </View>

        {/* Sub-pages Navigation Menu */}
        <AppText style={styles.menuSectionLabel}>УПРАВЛЕНИЕ И НАСТРОЙКИ</AppText>
        <View style={styles.menuCard}>
          {isManager ? (
            <>
              <MenuRow
                icon="👥"
                title="Команда филиала"
                subtitle={`${branchEmployeesCount} сотр. · Код ${activeUser.branchCode}`}
                badgeCount={unverifiedEmployeesCount}
                onPress={() => router.push('/staff')}
              />
              <View style={styles.menuDivider} />
              <MenuRow
                icon="⚙️"
                title="Правила обмена и лимиты"
                subtitle={
                  branchObj?.approvalMode === 'auto'
                    ? `Автоподтверждение · до ${branchObj.maxWeeklyHours} ч./нед.`
                    : `Ручное согласование · до ${branchObj?.maxWeeklyHours ?? 40} ч./нед.`
                }
                onPress={() => router.push('/branch-settings')}
              />
              <View style={styles.menuDivider} />
              <MenuRow
                icon="📊"
                title="Табель и сводка часов"
                subtitle="Выгрузка отработанных часов за месяц"
                onPress={() => router.push('/timesheet')}
              />
            </>
          ) : (
            <>
              <MenuRow
                icon="🗓"
                title="Доступность и выходные"
                subtitle={
                  activeUser.availableForSwaps === false
                    ? 'Режим «Не беспокоить» включён'
                    : `Открыт к обменам · лимит ${activeUser.desiredMaxWeeklyHours ?? 40} ч./нед.`
                }
                onPress={() => router.push('/availability')}
              />
              <View style={styles.menuDivider} />
              <MenuRow
                icon="💰"
                title="Мои часы и калькулятор дохода"
                subtitle="Учёт смен, заработок и личный отчёт"
                onPress={() => router.push('/timesheet')}
              />
            </>
          )}

          <View style={styles.menuDivider} />
          <MenuRow
            icon="🔔"
            title="Центр уведомлений"
            subtitle="История пушей и событий филиала"
            badgeCount={unreadNotificationsCount}
            onPress={() => router.push('/notifications')}
          />

          <View style={styles.menuDivider} />
          <MenuRow
            icon="🔐"
            title="Безопасность аккаунта"
            subtitle="SHA-256 хеш пароля и данные регистрации"
            onPress={() => setSecuritySheetOpen(true)}
          />
        </View>

        <Pressable
          accessibilityRole="button"
          style={styles.signOutButton}
          onPress={() => {
            signOut();
            router.replace('/auth');
          }}
        >
          <AppText style={styles.signOutText}>Выйти из аккаунта</AppText>
        </Pressable>
      </ScrollView>

      {/* Edit Profile / Branch Bottom Sheet */}
      <BottomSheet
        visible={editSheetOpen}
        onClose={() => setEditSheetOpen(false)}
        title={isManager ? 'Данные филиала' : 'Редактировать профиль'}
        subtitle="Изменения сохраняются мгновенно"
      >
        {isManager ? (
          <>
            <FormField
              label="Название филиала"
              value={branchNameEdit}
              onChangeText={setBranchNameEdit}
              placeholder="Кофейня Центр"
            />
            <FormField
              label="Адрес филиала"
              value={branchAddressEdit}
              onChangeText={setBranchAddressEdit}
              placeholder="Улица, дом"
            />
            <FormField
              label="Часы работы"
              value={branchHoursEdit}
              onChangeText={setBranchHoursEdit}
              placeholder="08:00–22:00"
            />
          </>
        ) : (
          <>
            <FormField
              label="Имя и фамилия"
              value={fullNameEdit}
              onChangeText={setFullNameEdit}
            />
            <AppText style={styles.sheetFieldLabel}>Специальность</AppText>
            <ChipSelector
              options={SPECIALTIES}
              selected={specialtyEdit}
              onSelect={setSpecialtyEdit}
            />
            <FormField
              label="Код приглашения филиала"
              value={branchCodeEdit}
              onChangeText={setBranchCodeEdit}
              autoCapitalize="characters"
            />
            {availableBranchCodes.length > 0 ? (
              <View style={{ marginBottom: 10 }}>
                <AppText style={styles.sheetHint}>
                  Доступные филиалы:
                </AppText>
                <ChipSelector
                  options={availableBranchCodes}
                  selected={branchCodeEdit.trim().toUpperCase()}
                  onSelect={setBranchCodeEdit}
                  renderLabel={(c) => `${c} · ${branches[c].branchName}`}
                />
              </View>
            ) : null}
            <FormField
              label="Почасовая ставка (для расчёта дохода)"
              value={hourlyRateEdit}
              onChangeText={setHourlyRateEdit}
              keyboardType="numeric"
            />
          </>
        )}

        <PrimaryButton
          title="Сохранить изменения"
          icon="✓"
          onPress={handleSaveProfile}
        />
      </BottomSheet>

      {/* Account Security & Hash Bottom Sheet */}
      <BottomSheet
        visible={securitySheetOpen}
        onClose={() => setSecuritySheetOpen(false)}
        title="Безопасность аккаунта"
        subtitle="Криптографические параметры учётной записи"
      >
        <View style={styles.secBox}>
          <AppText style={styles.secLabel}>ID пользователя</AppText>
          <AppText style={styles.secMono}>{activeUser.id}</AppText>

          <AppText style={styles.secLabel}>Электронная почта</AppText>
          <AppText style={styles.secMono}>{activeUser.email}</AppText>

          <AppText style={styles.secLabel}>Соль пароля (Salt)</AppText>
          <AppText style={styles.secMono}>{activeUser.passwordSalt}</AppText>

          <AppText style={styles.secLabel}>Хеш пароля (Salted SHA-256)</AppText>
          <AppText style={styles.secMono}>{activeUser.passwordHash}</AppText>

          <AppText style={styles.secLabel}>Дата создания аккаунта</AppText>
          <AppText style={styles.secMono}>
            {new Date(activeUser.createdAt).toLocaleString('ru-RU')}
          </AppText>
        </View>
      </BottomSheet>
    </SafeAreaView>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <AppText style={styles.infoLabel}>{label}</AppText>
      <AppText style={styles.infoValue}>{value}</AppText>
    </View>
  );
}

function MenuRow({
  icon,
  title,
  subtitle,
  badgeCount = 0,
  onPress,
}: {
  icon: string;
  title: string;
  subtitle: string;
  badgeCount?: number;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.menuRow,
        pressed && styles.menuRowPressed,
      ]}
    >
      <View style={styles.menuIconBox}>
        <AppText style={styles.menuIcon}>{icon}</AppText>
      </View>
      <View style={styles.menuCopy}>
        <AppText style={styles.menuTitle}>{title}</AppText>
        <AppText style={styles.menuSubtitle} numberOfLines={1}>
          {subtitle}
        </AppText>
      </View>
      {badgeCount > 0 ? (
        <View style={styles.menuBadge}>
          <AppText style={styles.menuBadgeText}>{badgeCount}</AppText>
        </View>
      ) : null}
      <AppText style={styles.menuChevron}>›</AppText>
    </Pressable>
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
    marginBottom: 14,
  },
  profileCard: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 23,
    paddingHorizontal: 18,
    paddingTop: 22,
    paddingBottom: 16,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  profileAvatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#CFF28A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileAvatarText: {
    color: '#3B5124',
    fontSize: 25,
    fontWeight: '800',
  },
  profileName: {
    color: colors.textPrimary,
    fontSize: 19,
    fontWeight: '800',
    marginTop: 10,
  },
  profileEmail: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  badgesWrap: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 10,
  },
  divider: {
    width: '100%',
    height: 1,
    backgroundColor: colors.divider,
    marginVertical: 15,
  },
  infoRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    gap: 10,
  },
  infoLabel: {
    color: colors.textMuted,
    fontSize: 12,
  },
  infoValue: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'right',
  },
  editInlineBtn: {
    width: '100%',
    minHeight: 42,
    borderRadius: 13,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  editInlineBtnText: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '800',
  },
  menuSectionLabel: {
    color: '#899081',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
    marginTop: 20,
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  menuCard: {
    backgroundColor: colors.surface,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    overflow: 'hidden',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 14,
    gap: 12,
  },
  menuRowPressed: {
    backgroundColor: colors.surfaceMuted,
  },
  menuIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuIcon: {
    fontSize: 17,
  },
  menuCopy: {
    flex: 1,
  },
  menuTitle: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '800',
  },
  menuSubtitle: {
    color: colors.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  menuBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  menuBadgeText: {
    color: colors.textPrimary,
    fontSize: 11,
    fontWeight: '800',
  },
  menuChevron: {
    color: '#9BA299',
    fontSize: 22,
    lineHeight: 24,
    fontWeight: '600',
  },
  menuDivider: {
    height: 1,
    backgroundColor: colors.divider,
    marginLeft: 65,
  },
  signOutButton: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    backgroundColor: colors.surface,
    marginTop: 18,
  },
  signOutText: {
    color: colors.dangerText,
    fontSize: 13,
    fontWeight: '800',
  },
  sheetFieldLabel: {
    color: '#40564A',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 8,
  },
  sheetHint: {
    color: colors.textMuted,
    fontSize: 11,
    marginBottom: 6,
  },
  secBox: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: 15,
    padding: 14,
    gap: 5,
  },
  secLabel: {
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: '700',
    marginTop: 6,
  },
  secMono: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '600',
  },
});
