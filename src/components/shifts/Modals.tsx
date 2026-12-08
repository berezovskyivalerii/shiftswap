import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSession } from '../../context/SessionContext';
import { useToast } from '../../context/ToastContext';
import { colors } from '../../theme/colors';
import {
  SPECIALTIES,
  type ShiftSlot,
  type SwapUrgency,
} from '../../types/models';
import {
  formatHumanDate,
  getHoursForWeek,
  SHIFT_TIME_PRESETS,
  SWAP_REASON_PRESETS,
  todayYMD,
} from '../../utils/dates';
import { BottomSheet } from '../ui/BottomSheet';
import {
  ChipSelector,
  FormField,
  PrimaryButton,
  SecondaryButton,
} from '../ui/FormField';
import { PillBadge } from '../ui/StatusBadge';
import { AppText } from '../ui/Typography';

// ================= 1. CREATE / ADD SHIFT BOTTOM SHEET =================
export function CreateShiftSheet({
  visible,
  onClose,
  initialDate,
}: {
  visible: boolean;
  onClose: () => void;
  initialDate?: string | null;
}) {
  const { activeUser } = useSession();
  const isManager = activeUser?.role === 'manager';

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={isManager ? 'Новая смена филиала' : 'Добавить смену в график'}
      subtitle={formatHumanDate(initialDate || todayYMD())}
    >
      {visible ? (
        <CreateShiftForm initialDate={initialDate} onClose={onClose} />
      ) : null}
    </BottomSheet>
  );
}

function CreateShiftForm({
  initialDate,
  onClose,
}: {
  initialDate?: string | null;
  onClose: () => void;
}) {
  const {
    activeUser,
    allUsers,
    createManagerShiftSlot,
    addEmployeeOwnShift,
  } = useSession();
  const { showToast } = useToast();

  const isManager = activeUser?.role === 'manager';
  const [date, setDate] = useState(initialDate || todayYMD());
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('17:00');
  const [specialty, setSpecialty] = useState<string>(
    activeUser?.specialty || SPECIALTIES[0]
  );
  const [note, setNote] = useState('');
  const [managerMode, setManagerMode] = useState<
    'schedule' | 'market' | 'assign'
  >('schedule');
  const [selectedEmpId, setSelectedEmpId] = useState<string | null>(null);

  const matchingBranchEmployees = allUsers.filter(
    (u) =>
      u.role === 'employee' &&
      u.branchCode === activeUser?.branchCode &&
      u.specialty === specialty
  );

  const handleSave = () => {
    if (isManager) {
      const res = createManagerShiftSlot({
        date,
        startTime,
        endTime,
        requiredSpecialty: specialty,
        shiftNote: note,
        publishImmediately: managerMode === 'market',
        assignToEmployeeId:
          managerMode === 'assign'
            ? selectedEmpId ?? matchingBranchEmployees[0]?.id ?? null
            : null,
      });
      if (!res.ok) {
        showToast(res.message, 'error');
        return;
      }
      showToast(res.message, 'success');
      setNote('');
      onClose();
    } else {
      const res = addEmployeeOwnShift({
        date,
        startTime,
        endTime,
        shiftNote: note,
      });
      if (!res.ok) {
        showToast(res.message, 'error');
        return;
      }
      showToast(res.message, 'success');
      setNote('');
      onClose();
    }
  };

  return (
    <>
      <FormField
        label="Дата смены (ГГГГ-ММ-ДД)"
        value={date}
        onChangeText={setDate}
        placeholder="2026-12-09"
      />

      <AppText style={styles.sectionLabel}>Быстрый выбор времени</AppText>
      <View style={styles.presetsRow}>
        {SHIFT_TIME_PRESETS.map((preset) => {
          const active =
            startTime === preset.start && endTime === preset.end;
          return (
            <Pressable
              key={preset.label}
              accessibilityRole="button"
              onPress={() => {
                setStartTime(preset.start);
                setEndTime(preset.end);
              }}
              style={[styles.presetChip, active && styles.presetChipActive]}
            >
              <AppText
                style={[
                  styles.presetChipText,
                  active && styles.presetChipTextActive,
                ]}
              >
                {preset.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.twoCols}>
        <View style={styles.col}>
          <FormField
            label="Начало (ЧЧ:ММ)"
            value={startTime}
            onChangeText={setStartTime}
            placeholder="09:00"
          />
        </View>
        <View style={styles.col}>
          <FormField
            label="Конец (ЧЧ:ММ)"
            value={endTime}
            onChangeText={setEndTime}
            placeholder="17:00"
          />
        </View>
      </View>

      {isManager ? (
        <>
          <AppText style={styles.sectionLabel}>Специальность</AppText>
          <ChipSelector
            options={SPECIALTIES}
            selected={specialty}
            onSelect={(val) => {
              setSpecialty(val);
              setSelectedEmpId(null);
            }}
          />

          <AppText style={styles.sectionLabel}>Куда разместить слот</AppText>
          <View style={styles.modeRow}>
            {(
              [
                ['schedule', 'Пустой слот'],
                ['market', 'На биржу'],
                ['assign', 'Сотруднику'],
              ] as const
            ).map(([id, label]) => (
              <Pressable
                key={id}
                accessibilityRole="button"
                onPress={() => setManagerMode(id)}
                style={[
                  styles.modeBtn,
                  managerMode === id && styles.modeBtnActive,
                ]}
              >
                <AppText
                  style={[
                    styles.modeBtnText,
                    managerMode === id && styles.modeBtnTextActive,
                  ]}
                >
                  {label}
                </AppText>
              </Pressable>
            ))}
          </View>

          {managerMode === 'assign' ? (
            matchingBranchEmployees.length > 0 ? (
              <View style={styles.empList}>
                {matchingBranchEmployees.map((emp) => {
                  const chosen =
                    (selectedEmpId ?? matchingBranchEmployees[0]?.id) ===
                    emp.id;
                  return (
                    <Pressable
                      key={emp.id}
                      accessibilityRole="button"
                      onPress={() => setSelectedEmpId(emp.id)}
                      style={[
                        styles.empOption,
                        chosen && styles.empOptionChosen,
                      ]}
                    >
                      <AppText style={styles.empName}>{emp.fullName}</AppText>
                      <PillBadge
                        label={emp.verifiedByManager ? 'Подтверждён' : 'Новый'}
                        tone={emp.verifiedByManager ? 'lime' : 'warning'}
                      />
                    </Pressable>
                  );
                })}
              </View>
            ) : (
              <AppText style={styles.emptyHint}>
                В филиале пока нет сотрудников со специальностью «{specialty}».
              </AppText>
            )
          ) : null}
        </>
      ) : null}

      <FormField
        label="Комментарий / зал (необязательно)"
        value={note}
        onChangeText={setNote}
        placeholder="Например, Утренний поток / Бар"
      />

      <PrimaryButton
        title={isManager ? 'Создать смену' : 'Добавить в расписание'}
        icon="+"
        onPress={handleSave}
        disabled={
          isManager &&
          managerMode === 'assign' &&
          matchingBranchEmployees.length === 0
        }
      />
    </>
  );
}

// ================= 2. REQUEST SWAP BOTTOM SHEET (EMPLOYEE) =================
export function RequestSwapSheet({
  visible,
  onClose,
  slot,
}: {
  visible: boolean;
  onClose: () => void;
  slot: ShiftSlot | null;
}) {
  const { requestShiftSwap } = useSession();
  const { showToast } = useToast();
  const [urgency, setUrgency] = useState<SwapUrgency>('Normal');
  const [reason, setReason] = useState('');

  if (!slot) return null;

  const handleSubmit = () => {
    const res = requestShiftSwap(slot.id, { reason, urgency });
    if (!res.ok) {
      showToast(res.message, 'error');
      return;
    }
    showToast(res.message, 'success');
    setReason('');
    setUrgency('Normal');
    onClose();
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Запросить подмену"
      subtitle={`${formatHumanDate(slot.date)} · ${slot.startTime}–${slot.endTime} (${slot.hoursDuration} ч.)`}
    >
      <AppText style={styles.sectionLabel}>Срочность замены</AppText>
      <View style={styles.modeRow}>
        {(
          [
            ['Normal', 'Обычный запрос'],
            ['Urgent', 'Срочно 🔥'],
          ] as const
        ).map(([val, label]) => (
          <Pressable
            key={val}
            accessibilityRole="button"
            onPress={() => setUrgency(val)}
            style={[
              styles.modeBtn,
              urgency === val && styles.modeBtnActive,
            ]}
          >
            <AppText
              style={[
                styles.modeBtnText,
                urgency === val && styles.modeBtnTextActive,
              ]}
            >
              {label}
            </AppText>
          </Pressable>
        ))}
      </View>

      <AppText style={styles.sectionLabel}>Частые причины</AppText>
      <View style={styles.presetsRow}>
        {SWAP_REASON_PRESETS.map((preset) => (
          <Pressable
            key={preset}
            accessibilityRole="button"
            onPress={() => setReason(preset)}
            style={[
              styles.presetChip,
              reason === preset && styles.presetChipActive,
            ]}
          >
            <AppText
              style={[
                styles.presetChipText,
                reason === preset && styles.presetChipTextActive,
              ]}
            >
              {preset}
            </AppText>
          </Pressable>
        ))}
      </View>

      <FormField
        label="Комментарий для коллег и руководителя"
        value={reason}
        onChangeText={setReason}
        placeholder="Напишите причину или детали смены"
      />

      <PrimaryButton
        title="Выставить смену на биржу"
        icon="⇄"
        onPress={handleSubmit}
      />
    </BottomSheet>
  );
}

// ================= 3. POST OPEN SHIFT TO MARKET SHEET =================
export function PostMarketOfferSheet({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { activeUser, postOpenMarketOffer } = useSession();
  const { showToast } = useToast();
  const [date, setDate] = useState(todayYMD());
  const [startTime, setStartTime] = useState('14:00');
  const [endTime, setEndTime] = useState('22:00');
  const [specialty, setSpecialty] = useState<string>(
    activeUser?.specialty || SPECIALTIES[0]
  );
  const [note, setNote] = useState('');

  const handlePublish = () => {
    const res = postOpenMarketOffer({
      date,
      startTime,
      endTime,
      requiredSpecialty: specialty,
      shiftNote: note,
    });
    if (!res.ok) {
      showToast(res.message, 'error');
      return;
    }
    showToast(res.message, 'success');
    setNote('');
    onClose();
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Опубликовать свободную смену"
      subtitle="Свободные сотрудники филиала увидят её на бирже"
    >
      <FormField
        label="Дата смены (ГГГГ-ММ-ДД)"
        value={date}
        onChangeText={setDate}
        placeholder="2026-12-10"
      />

      <AppText style={styles.sectionLabel}>Шаблоны времени</AppText>
      <View style={styles.presetsRow}>
        {SHIFT_TIME_PRESETS.map((preset) => {
          const active =
            startTime === preset.start && endTime === preset.end;
          return (
            <Pressable
              key={preset.label}
              accessibilityRole="button"
              onPress={() => {
                setStartTime(preset.start);
                setEndTime(preset.end);
              }}
              style={[styles.presetChip, active && styles.presetChipActive]}
            >
              <AppText
                style={[
                  styles.presetChipText,
                  active && styles.presetChipTextActive,
                ]}
              >
                {preset.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.twoCols}>
        <View style={styles.col}>
          <FormField
            label="Начало (ЧЧ:ММ)"
            value={startTime}
            onChangeText={setStartTime}
          />
        </View>
        <View style={styles.col}>
          <FormField
            label="Конец (ЧЧ:ММ)"
            value={endTime}
            onChangeText={setEndTime}
          />
        </View>
      </View>

      <AppText style={styles.sectionLabel}>Требуемая специальность</AppText>
      <ChipSelector
        options={SPECIALTIES}
        selected={specialty}
        onSelect={setSpecialty}
      />

      <FormField
        label="Примечание (необязательно)"
        value={note}
        onChangeText={setNote}
        placeholder="Например, Вечернее усиление"
      />

      <PrimaryButton
        title="Опубликовать на бирже"
        icon="→"
        onPress={handlePublish}
      />
    </BottomSheet>
  );
}

// ================= 4. ASSIGN EMPLOYEE TO SLOT SHEET (MANAGER) =================
export function AssignEmployeeSheet({
  visible,
  onClose,
  slot,
}: {
  visible: boolean;
  onClose: () => void;
  slot: ShiftSlot | null;
}) {
  const {
    activeUser,
    allUsers,
    shiftSlots,
    branches,
    assignEmployeeToSlot,
    publishSlotToMarket,
  } = useSession();
  const { showToast } = useToast();

  if (!slot || !activeUser) return null;

  const branchMax = branches[activeUser.branchCode]?.maxWeeklyHours ?? 40;
  const candidates = allUsers.filter(
    (u) =>
      u.role === 'employee' &&
      u.branchCode === activeUser.branchCode &&
      u.specialty === slot.requiredSpecialty &&
      u.id !== slot.assignedEmployeeId
  );

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={slot.assignedEmployeeId ? 'Сменить сотрудника' : 'Назначить на смену'}
      subtitle={`${formatHumanDate(slot.date)} · ${slot.startTime}–${slot.endTime} · ${slot.requiredSpecialty}`}
    >
      {candidates.length > 0 ? (
        <View style={styles.empList}>
          {candidates.map((emp) => {
            const hrs = getHoursForWeek(shiftSlots, emp.id, slot.date);
            const limit = Math.min(branchMax, emp.desiredMaxWeeklyHours ?? 40);
            return (
              <Pressable
                key={emp.id}
                accessibilityRole="button"
                onPress={() => {
                  const res = assignEmployeeToSlot(slot.id, emp.id);
                  if (!res.ok) {
                    showToast(res.message, 'error');
                    return;
                  }
                  showToast(res.message, 'success');
                  onClose();
                }}
                style={styles.assignRow}
              >
                <View style={styles.assignAvatar}>
                  <AppText style={styles.assignAvatarText}>
                    {emp.fullName.charAt(0).toUpperCase()}
                  </AppText>
                </View>
                <View style={styles.assignInfo}>
                  <AppText style={styles.empName}>{emp.fullName}</AppText>
                  <AppText style={styles.assignMeta}>
                    Часы на неделе: {hrs} / {limit} ч. ·{' '}
                    {emp.verifiedByManager ? 'Подтверждён' : 'Не подтверждён'}
                  </AppText>
                </View>
                <AppText style={styles.assignAction}>Назначить →</AppText>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <AppText style={styles.emptyHint}>
          В филиале пока нет сотрудников со специальностью «
          {slot.requiredSpecialty}». Поделитесь кодом приглашения{' '}
          {activeUser.branchCode}.
        </AppText>
      )}

      {slot.status === 'UNASSIGNED' ? (
        <View style={{ marginTop: 10 }}>
          <SecondaryButton
            title="Отправить слот на открытую биржу"
            onPress={() => {
              const res = publishSlotToMarket(slot.id);
              showToast(res.message, res.ok ? 'success' : 'error');
              if (res.ok) onClose();
            }}
          />
        </View>
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sectionLabel: {
    color: '#40564A',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 8,
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginBottom: 14,
  },
  presetChip: {
    borderRadius: 11,
    paddingHorizontal: 11,
    paddingVertical: 7,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
  },
  presetChipActive: {
    backgroundColor: '#EAF6D7',
    borderColor: colors.limeBorder,
  },
  presetChipText: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '700',
  },
  presetChipTextActive: {
    color: '#3D5B1A',
  },
  twoCols: {
    flexDirection: 'row',
    gap: 10,
  },
  col: {
    flex: 1,
  },
  modeRow: {
    flexDirection: 'row',
    backgroundColor: colors.bg,
    borderRadius: 13,
    padding: 4,
    marginBottom: 14,
    gap: 4,
  },
  modeBtn: {
    flex: 1,
    minHeight: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  modeBtnActive: {
    backgroundColor: colors.surface,
  },
  modeBtnText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  modeBtnTextActive: {
    color: colors.textPrimary,
    fontWeight: '800',
  },
  empList: {
    gap: 8,
    marginBottom: 14,
  },
  empOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSubtle,
  },
  empOptionChosen: {
    borderColor: colors.limeBorder,
    backgroundColor: '#F0F7E5',
  },
  empName: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '800',
  },
  emptyHint: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
    backgroundColor: colors.surfaceMuted,
    borderRadius: 13,
    padding: 13,
    marginBottom: 14,
  },
  assignRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceMuted,
    borderRadius: 15,
    padding: 12,
    gap: 10,
  },
  assignAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#DCEFB6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  assignAvatarText: {
    color: '#3B521F',
    fontSize: 14,
    fontWeight: '800',
  },
  assignInfo: {
    flex: 1,
  },
  assignMeta: {
    color: colors.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  assignAction: {
    color: colors.limeAccentText,
    fontSize: 12,
    fontWeight: '800',
  },
});
