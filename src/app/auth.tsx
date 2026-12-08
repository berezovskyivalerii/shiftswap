import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type TextInputProps,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AppText as Text,
  AppTextInput as TextInput,
} from '../components/ui/Typography';
import { useSession } from '../context/SessionContext';
import { colors } from '../theme/colors';
import { SPECIALTIES, type FunctionalUser, type Role } from '../types/models';

const STEP_TITLES = ['Профиль', 'Работа', 'Пароль'];

type FieldProps = {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  secureTextEntry?: boolean;
  keyboardType?: TextInputProps['keyboardType'];
  autoCapitalize?: TextInputProps['autoCapitalize'];
};

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  secureTextEntry = false,
  keyboardType = 'default',
  autoCapitalize = 'sentences',
}: FieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#9AA49E"
        secureTextEntry={secureTextEntry}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
      />
    </View>
  );
}

export default function AuthScreen() {
  const {
    allUsers,
    branches,
    loginWithEmail,
    registerEmployeeAccount,
    registerManagerAccount,
    quickSwitchUser,
  } = useSession();

  const [authMode, setAuthMode] = useState<'login' | 'register'>('register');
  const [authStatus, setAuthStatus] = useState<'idle' | 'loading'>('idle');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [step, setStep] = useState(0);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState<Role>('employee');
  const [specialty, setSpecialty] = useState('');
  const [branchCode, setBranchCode] = useState('');
  const [branchName, setBranchName] = useState('');
  const [branchAddress, setBranchAddress] = useState('');
  const [branchHours, setBranchHours] = useState('');
  const [error, setError] = useState('');

  const availableBranchCodes = Object.keys(branches);

  const validateStep = (): string => {
    if (step === 0) {
      if (fullName.trim().split(/\s+/).filter(Boolean).length < 2) {
        return 'Введите имя и фамилию.';
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        return 'Проверьте адрес электронной почты.';
      }
      if (
        allUsers.some((user) => user.email === email.trim().toLowerCase())
      ) {
        return 'Аккаунт с таким адресом электронной почты уже существует.';
      }
    }

    if (step === 1 && role === 'employee') {
      if (!specialty) return 'Выберите вашу специальность.';
      if (branchCode.trim().length < 3) {
        return 'Введите код филиала (от 3 символов).';
      }
    }

    if (step === 1 && role === 'manager') {
      if (branchName.trim().length < 3) return 'Введите название филиала.';
      if (branchAddress.trim().length < 5) return 'Введите адрес филиала.';
      if (branchHours.trim().length < 5) return 'Укажите часы работы.';
    }

    if (step === 2) {
      if (password.length < 8) {
        return 'Пароль должен содержать не менее 8 символов.';
      }
      if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
        return 'Добавьте в пароль хотя бы одну букву и одну цифру.';
      }
      if (password !== confirmPassword) return 'Пароли не совпадают.';
    }

    return '';
  };

  const handleContinue = () => {
    const validationError = validateStep();
    if (validationError) {
      setError(validationError);
      return;
    }

    setError('');
    if (step < 2) {
      setStep(step + 1);
      return;
    }

    setAuthStatus('loading');
    setTimeout(() => {
      const res =
        role === 'employee'
          ? registerEmployeeAccount({
              fullName,
              email,
              password,
              specialty,
              branchCode,
            })
          : registerManagerAccount({
              fullName,
              email,
              password,
              branchName,
              branchAddress,
              branchHours,
            });

      setAuthStatus('idle');
      if (!res.ok) {
        setError(res.message);
        return;
      }
      router.replace('/(tabs)');
    }, 350);
  };

  const handleLogin = () => {
    setError('');
    const res = loginWithEmail(loginEmail, loginPassword);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    router.replace('/(tabs)');
  };

  const handleQuickSwitch = (user: FunctionalUser) => {
    quickSwitchUser(user);
    router.replace('/(tabs)');
  };

  if (authStatus === 'loading') {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.authStatusContainer}>
          <View style={styles.brandRow}>
            <View style={styles.brandMark}>
              <Text style={styles.brandMarkText}>S</Text>
            </View>
            <Text style={styles.brandName}>shiftswap</Text>
          </View>
          <View style={styles.card}>
            <View style={styles.statusIcon}>
              <ActivityIndicator size="large" color="#83B82F" />
            </View>
            <Text style={styles.title}>Создаём аккаунт</Text>
            <Text style={styles.subtitle}>Настраиваем рабочее пространство…</Text>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.container}>
          <View style={styles.brandRow}>
            <View style={styles.brandMark}>
              <Text style={styles.brandMarkText}>S</Text>
            </View>
            <Text style={styles.brandName}>shiftswap</Text>
          </View>

          <View style={styles.card}>
            <View style={styles.authModeRow}>
              {(['login', 'register'] as const).map((mode) => (
                <Pressable
                  key={mode}
                  accessibilityRole="button"
                  accessibilityState={{ selected: authMode === mode }}
                  style={[
                    styles.authModeButton,
                    authMode === mode && styles.authModeButtonActive,
                  ]}
                  onPress={() => {
                    setAuthMode(mode);
                    setStep(0);
                    setError('');
                    if (mode === 'login') {
                      setLoginEmail(allUsers[0]?.email ?? email);
                    }
                  }}
                >
                  <Text
                    style={[
                      styles.authModeText,
                      authMode === mode && styles.authModeTextActive,
                    ]}
                  >
                    {mode === 'login' ? 'Вход' : 'Регистрация'}
                  </Text>
                </Pressable>
              ))}
            </View>

            {authMode === 'login' ? (
              <>
                <Text style={styles.title}>С возвращением</Text>
                <Text style={styles.subtitle}>
                  Войдите в свой аккаунт ShiftSwap.
                </Text>
                <Field
                  label="Электронная почта"
                  placeholder="name@example.com"
                  value={loginEmail}
                  onChangeText={setLoginEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
                <Field
                  label="Пароль"
                  placeholder="Введите пароль"
                  value={loginPassword}
                  onChangeText={setLoginPassword}
                  secureTextEntry
                  autoCapitalize="none"
                />
                {error ? (
                  <View style={styles.errorBox}>
                    <Text style={styles.errorText}>{error}</Text>
                  </View>
                ) : null}
                <View style={styles.actions}>
                  <Pressable
                    accessibilityRole="button"
                    style={styles.primaryButton}
                    onPress={handleLogin}
                  >
                    <Text style={styles.primaryButtonText}>Войти</Text>
                    <Text style={styles.buttonArrow}>→</Text>
                  </Pressable>
                </View>
                {allUsers.length > 0 && (
                  <View style={styles.quickAccounts}>
                    <Text style={styles.quickAccountsTitle}>
                      СОХРАНЁННЫЕ АККАУНТЫ ({allUsers.length})
                    </Text>
                    {allUsers.map((user) => (
                      <Pressable
                        key={user.id}
                        accessibilityRole="button"
                        style={styles.quickAccount}
                        onPress={() => handleQuickSwitch(user)}
                      >
                        <View style={styles.quickAccountCopy}>
                          <Text style={styles.quickAccountName}>
                            {user.fullName}
                          </Text>
                          <Text style={styles.quickAccountRole}>
                            {user.role === 'manager'
                              ? 'Руководитель'
                              : `Сотрудник · ${user.specialty ?? 'Без специальности'}`}
                          </Text>
                        </View>
                        <Text style={styles.quickAccountCode}>
                          {user.branchCode}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                )}
              </>
            ) : (
              <>
                <View style={styles.progressHeader}>
                  <Text style={styles.eyebrow}>СОЗДАНИЕ АККАУНТА</Text>
                  <Text style={styles.stepCount}>0{step + 1} / 03</Text>
                </View>

                <View style={styles.progressTrack}>
                  {STEP_TITLES.map((title, index) => (
                    <View
                      key={title}
                      style={[
                        styles.progressSegment,
                        index <= step && styles.progressSegmentActive,
                      ]}
                    />
                  ))}
                </View>

                <Text style={styles.title}>
                  {step === 0
                    ? 'Начнём знакомство'
                    : step === 1
                      ? 'Расскажите о работе'
                      : 'Создайте пароль'}
                </Text>
                <Text style={styles.subtitle}>
                  {step === 0
                    ? 'Заполните профиль — это займёт всего пару минут.'
                    : step === 1
                      ? 'Укажем вашу роль и место работы в ShiftSwap.'
                      : 'Придумайте надёжный пароль для своего аккаунта.'}
                </Text>

                <View style={styles.stepLabelRow}>
                  {STEP_TITLES.map((title, index) => (
                    <Text
                      key={title}
                      style={[
                        styles.stepLabel,
                        index === step && styles.stepLabelActive,
                      ]}
                    >
                      {title}
                    </Text>
                  ))}
                </View>

                {step === 0 && (
                  <>
                    <Text style={styles.fieldLabel}>Я присоединяюсь как</Text>
                    <View style={styles.roleRow}>
                      {([
                        ['employee', 'Сотрудник'],
                        ['manager', 'Руководитель'],
                      ] as const).map(([value, label]) => (
                        <Pressable
                          key={value}
                          accessibilityRole="button"
                          accessibilityState={{ selected: role === value }}
                          style={[
                            styles.roleOption,
                            role === value && styles.roleOptionSelected,
                          ]}
                          onPress={() => {
                            setRole(value);
                            setError('');
                          }}
                        >
                          <Text
                            style={[
                              styles.roleOptionText,
                              role === value && styles.roleOptionTextSelected,
                            ]}
                          >
                            {label}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                    <Field
                      label="Полное имя"
                      placeholder="Иван Петров"
                      value={fullName}
                      onChangeText={setFullName}
                    />
                    <Field
                      label="Электронная почта"
                      placeholder="name@example.com"
                      value={email}
                      onChangeText={setEmail}
                      keyboardType="email-address"
                      autoCapitalize="none"
                    />
                  </>
                )}

                {step === 1 &&
                  (role === 'employee' ? (
                    <>
                      <Text style={styles.fieldLabel}>Ваша специальность</Text>
                      <View style={styles.specialtyGrid}>
                        {SPECIALTIES.map((item) => (
                          <Pressable
                            key={item}
                            accessibilityRole="button"
                            accessibilityState={{
                              selected: specialty === item,
                            }}
                            style={[
                              styles.specialtyOption,
                              specialty === item &&
                                styles.specialtyOptionSelected,
                            ]}
                            onPress={() => {
                              setSpecialty(item);
                              setError('');
                            }}
                          >
                            <Text
                              style={[
                                styles.specialtyText,
                                specialty === item &&
                                  styles.specialtyTextSelected,
                              ]}
                            >
                              {item}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                      <Field
                        label="Код филиала"
                        placeholder="Получите код у руководителя"
                        value={branchCode}
                        onChangeText={setBranchCode}
                        autoCapitalize="characters"
                      />
                      {availableBranchCodes.length > 0 && (
                        <View style={styles.branchChipsBox}>
                          <Text style={styles.branchChipsTitle}>
                            Доступные филиалы (нажмите, чтобы выбрать):
                          </Text>
                          <View style={styles.specialtyGrid}>
                            {availableBranchCodes.map((code) => (
                              <Pressable
                                key={code}
                                accessibilityRole="button"
                                style={[
                                  styles.specialtyOption,
                                  branchCode.trim().toUpperCase() === code &&
                                    styles.specialtyOptionSelected,
                                ]}
                                onPress={() => {
                                  setBranchCode(code);
                                  setError('');
                                }}
                              >
                                <Text
                                  style={[
                                    styles.specialtyText,
                                    branchCode.trim().toUpperCase() === code &&
                                      styles.specialtyTextSelected,
                                  ]}
                                >
                                  {code} · {branches[code].branchName}
                                </Text>
                              </Pressable>
                            ))}
                          </View>
                        </View>
                      )}
                    </>
                  ) : (
                    <>
                      <Field
                        label="Название филиала"
                        placeholder="Введите название филиала"
                        value={branchName}
                        onChangeText={setBranchName}
                      />
                      <Field
                        label="Адрес филиала"
                        placeholder="Город, улица, дом"
                        value={branchAddress}
                        onChangeText={setBranchAddress}
                      />
                      <Field
                        label="Часы работы"
                        placeholder="Например, 09:00–21:00"
                        value={branchHours}
                        onChangeText={setBranchHours}
                      />
                    </>
                  ))}

                {step === 2 && (
                  <>
                    <Field
                      label="Пароль"
                      placeholder="Не менее 8 символов"
                      value={password}
                      onChangeText={setPassword}
                      secureTextEntry
                      autoCapitalize="none"
                    />
                    <Field
                      label="Повторите пароль"
                      placeholder="Введите пароль ещё раз"
                      value={confirmPassword}
                      onChangeText={setConfirmPassword}
                      secureTextEntry
                      autoCapitalize="none"
                    />
                    <View style={styles.passwordHint}>
                      <Text style={styles.hintIcon}>i</Text>
                      <Text style={styles.hintText}>
                        Используйте не менее 8 символов, включая буквы и цифры.
                      </Text>
                    </View>
                  </>
                )}

                {error ? (
                  <View style={styles.errorBox}>
                    <Text style={styles.errorText}>{error}</Text>
                  </View>
                ) : null}

                <View style={styles.actions}>
                  {step > 0 && (
                    <Pressable
                      accessibilityRole="button"
                      style={styles.backButton}
                      onPress={() => {
                        setStep(step - 1);
                        setError('');
                      }}
                    >
                      <Text style={styles.backButtonText}>Назад</Text>
                    </Pressable>
                  )}
                  <Pressable
                    accessibilityRole="button"
                    style={styles.primaryButton}
                    onPress={handleContinue}
                  >
                    <Text style={styles.primaryButtonText}>
                      {step === 2 ? 'Создать аккаунт' : 'Продолжить'}
                    </Text>
                    <Text style={styles.buttonArrow}>
                      {step === 2 ? '✓' : '→'}
                    </Text>
                  </Pressable>
                </View>
              </>
            )}
          </View>

          <Text style={styles.bottomNote}>
            ПЛАНИРУЙТЕ СМЕНЫ. РАБОТАЙТЕ ВМЕСТЕ.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  authStatusContainer: {
    flex: 1,
    justifyContent: 'center',
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingVertical: 36,
  },
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 36,
  },
  container: {
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  brandMark: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 9,
  },
  brandMarkText: {
    color: colors.textPrimary,
    fontSize: 20,
    fontWeight: '700',
  },
  brandName: {
    color: colors.textPrimary,
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 23,
    padding: 26,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    shadowColor: '#272D22',
    shadowOpacity: 0.06,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
    elevation: 3,
  },
  authModeRow: {
    flexDirection: 'row',
    backgroundColor: colors.bg,
    borderRadius: 13,
    padding: 4,
    marginBottom: 23,
  },
  authModeButton: {
    flex: 1,
    minHeight: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  authModeButtonActive: {
    backgroundColor: colors.surface,
    shadowColor: '#20251D',
    shadowOpacity: 0.06,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  authModeText: {
    color: '#899087',
    fontSize: 13,
    fontWeight: '600',
  },
  authModeTextActive: {
    color: '#30392A',
    fontWeight: '800',
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  eyebrow: {
    color: '#77877D',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  stepCount: {
    color: '#76867B',
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1,
  },
  progressTrack: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 14,
    marginBottom: 26,
  },
  progressSegment: {
    flex: 1,
    height: 4,
    borderRadius: 4,
    backgroundColor: '#E9EDE9',
  },
  progressSegmentActive: {
    backgroundColor: colors.lime,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 27,
    lineHeight: 34,
    fontWeight: '700',
    letterSpacing: -0.8,
  },
  subtitle: {
    color: '#7B8981',
    fontSize: 14,
    lineHeight: 21,
    marginTop: 7,
    marginBottom: 22,
  },
  stepLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#EDF0ED',
    marginBottom: 22,
  },
  stepLabel: {
    color: '#A0AAA3',
    fontSize: 12,
    fontWeight: '600',
    paddingBottom: 11,
  },
  stepLabelActive: {
    color: colors.limeAccentText,
    borderBottomWidth: 2,
    borderBottomColor: colors.lime,
  },
  field: {
    marginTop: 17,
  },
  fieldLabel: {
    color: '#40564A',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
  },
  input: {
    height: 50,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    color: '#20392E',
    backgroundColor: colors.surfaceSubtle,
    fontSize: 14,
  },
  roleRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 9,
    marginBottom: 2,
  },
  roleOption: {
    flex: 1,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.surfaceSubtle,
  },
  roleOptionSelected: {
    borderColor: colors.limeBorder,
    backgroundColor: '#F0F7E5',
  },
  roleOptionText: {
    color: '#77847B',
    fontSize: 13,
    fontWeight: '600',
  },
  roleOptionTextSelected: {
    color: '#4E6F24',
  },
  specialtyGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 3,
  },
  specialtyOption: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: colors.surfaceSubtle,
  },
  specialtyOptionSelected: {
    borderColor: colors.limeBorder,
    backgroundColor: '#F0F7E5',
  },
  specialtyText: {
    color: '#77847B',
    fontSize: 12,
    fontWeight: '600',
  },
  specialtyTextSelected: {
    color: '#4E6F24',
  },
  branchChipsBox: {
    marginTop: 14,
  },
  branchChipsTitle: {
    color: '#77847B',
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 6,
  },
  passwordHint: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
    gap: 8,
  },
  hintIcon: {
    width: 17,
    height: 17,
    overflow: 'hidden',
    textAlign: 'center',
    textAlignVertical: 'center',
    color: '#557461',
    borderColor: '#B9C9BD',
    borderWidth: 1,
    borderRadius: 9,
    fontSize: 11,
    fontWeight: '600',
  },
  hintText: {
    flex: 1,
    color: '#849087',
    fontSize: 11,
    lineHeight: 17,
  },
  errorBox: {
    backgroundColor: colors.dangerBg,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 16,
  },
  errorText: {
    color: colors.dangerText,
    fontSize: 12,
    lineHeight: 18,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 24,
    gap: 10,
  },
  primaryButton: {
    minHeight: 52,
    flex: 1,
    borderRadius: 13,
    backgroundColor: colors.lime,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  primaryButtonText: {
    color: colors.limeDarkText,
    fontSize: 14,
    fontWeight: '600',
  },
  buttonArrow: {
    color: colors.limeDarkText,
    fontSize: 18,
    marginLeft: 9,
  },
  backButton: {
    minHeight: 52,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 13,
    backgroundColor: colors.surface,
  },
  backButtonText: {
    color: '#617067',
    fontSize: 13,
    fontWeight: '600',
  },
  quickAccounts: {
    borderTopWidth: 1,
    borderTopColor: '#EDF0ED',
    marginTop: 22,
    paddingTop: 18,
  },
  quickAccountsTitle: {
    color: '#89958C',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 10,
  },
  quickAccount: {
    minHeight: 54,
    borderWidth: 1,
    borderColor: '#E7EBE6',
    borderRadius: 13,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  quickAccountCopy: {
    flex: 1,
  },
  quickAccountName: {
    color: '#294236',
    fontSize: 13,
    fontWeight: '700',
  },
  quickAccountRole: {
    color: '#89958C',
    fontSize: 11,
    marginTop: 2,
  },
  quickAccountCode: {
    color: '#617067',
    fontSize: 10,
    fontWeight: '700',
  },
  statusIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EEF7DE',
    marginBottom: 20,
  },
  bottomNote: {
    color: '#A5AEA7',
    fontSize: 9,
    fontWeight: '600',
    letterSpacing: 1.8,
    textAlign: 'center',
    marginTop: 18,
  },
});
