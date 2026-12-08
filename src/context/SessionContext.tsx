import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type PropsWithChildren,
  type SetStateAction,
} from 'react';
import { AppState, Platform } from 'react-native';
import {
  type ApprovalMode,
  type BranchConfig,
  type FunctionalUser,
  type NotificationItem,
  type ShiftSlot,
  type SwapUrgency,
} from '../types/models';
import {
  createSessionId,
  generateBranchInviteCode,
  generateSalt,
  hashPasswordWithSalt,
} from '../utils/crypto';
import {
  calculateHoursDuration,
  getHoursForWeek,
  isTimeRangeOverlapping,
  isValidDateYMD,
  isValidShiftTimeRange,
} from '../utils/dates';

export type ActionResult<T = undefined> = {
  ok: boolean;
  message: string;
  data?: T;
};

type SqliteStatePayload = {
  dbPath?: string;
  branches: Record<string, BranchConfig>;
  allUsers: FunctionalUser[];
  shiftSlots: ShiftSlot[];
  notifications: NotificationItem[];
};

type SessionContextValue = {
  allUsers: FunctionalUser[];
  setAllUsers: Dispatch<SetStateAction<FunctionalUser[]>>;
  branches: Record<string, BranchConfig>;
  setBranches: Dispatch<SetStateAction<Record<string, BranchConfig>>>;
  shiftSlots: ShiftSlot[];
  setShiftSlots: Dispatch<SetStateAction<ShiftSlot[]>>;
  notifications: NotificationItem[];
  setNotifications: Dispatch<SetStateAction<NotificationItem[]>>;

  activeUser: FunctionalUser | null;
  loginWithEmail: (
    email: string,
    password: string
  ) => ActionResult<FunctionalUser>;
  registerEmployeeAccount: (params: {
    fullName: string;
    email: string;
    password: string;
    specialty: string;
    branchCode: string;
  }) => ActionResult<FunctionalUser>;
  registerManagerAccount: (params: {
    fullName: string;
    email: string;
    password: string;
    branchName: string;
    branchAddress: string;
    branchHours: string;
  }) => ActionResult<FunctionalUser>;
  quickSwitchUser: (user: FunctionalUser) => void;
  signOut: () => void;

  // Manager domain actions
  updateBranchSettings: (params: {
    branchName: string;
    branchAddress: string;
    branchHours: string;
  }) => ActionResult;
  regenerateBranchCode: () => ActionResult<string>;
  updateBranchRules: (params: {
    approvalMode: ApprovalMode;
    maxWeeklyHours: number;
    approvalTimeoutHours: number;
  }) => ActionResult;
  createManagerShiftSlot: (params: {
    date: string;
    startTime: string;
    endTime: string;
    requiredSpecialty: string;
    shiftNote?: string;
    publishImmediately?: boolean;
    assignToEmployeeId?: string | null;
  }) => ActionResult<ShiftSlot>;
  deleteShiftSlot: (slotId: string) => ActionResult;
  assignEmployeeToSlot: (slotId: string, employeeId: string) => ActionResult;
  unassignShiftSlot: (slotId: string) => ActionResult;
  publishSlotToMarket: (slotId: string) => ActionResult;
  approveSwapRequest: (slotId: string) => ActionResult;
  rejectSwapRequest: (slotId: string) => ActionResult;
  forceReturnShift: (slotId: string) => ActionResult;
  verifyEmployee: (employeeId: string) => ActionResult;
  changeEmployeeSpecialty: (
    employeeId: string,
    newSpecialty: string
  ) => ActionResult;
  removeEmployeeFromBranch: (employeeId: string) => ActionResult;

  // Employee domain actions
  updateEmployeeProfile: (params: {
    fullName: string;
    specialty: string;
    branchCode: string;
    hourlyRate: number;
  }) => ActionResult;
  updateEmployeePreferences: (params: {
    availableForSwaps: boolean;
    desiredMaxWeeklyHours: number;
    notifyOnlyMySpecialty: boolean;
  }) => ActionResult;
  toggleUnavailableDate: (dateYmd: string) => ActionResult;
  addEmployeeOwnShift: (params: {
    date: string;
    startTime: string;
    endTime: string;
    shiftNote?: string;
  }) => ActionResult<ShiftSlot>;
  requestShiftSwap: (
    slotId: string,
    params: { reason: string; urgency: SwapUrgency }
  ) => ActionResult;
  cancelSwapRequest: (slotId: string) => ActionResult;
  checkInShift: (slotId: string) => ActionResult;
  checkOutShift: (slotId: string) => ActionResult;
  postOpenMarketOffer: (params: {
    date: string;
    startTime: string;
    endTime: string;
    requiredSpecialty: string;
    shiftNote?: string;
  }) => ActionResult<ShiftSlot>;
  claimMarketShift: (slotId: string) => ActionResult;
  confirmPendingClaimStandalone: (slotId: string) => ActionResult;
  withdrawClaim: (slotId: string) => ActionResult;

  // Notifications
  visibleNotifications: NotificationItem[];
  unreadNotificationsCount: number;
  markAllNotificationsRead: () => void;
  clearVisibleNotifications: () => void;
};

const SQLITE_ENDPOINTS =
  Platform.OS === 'web'
    ? ['/api/sqlite', 'http://localhost:4000/api/sqlite']
    : ['http://localhost:4000/api/sqlite', 'http://localhost:8081/api/sqlite'];

type SqliteOp = { op: string } & Record<string, unknown>;

/** Returns rows that were added/changed (by reference) and ids that were removed. */
function diffRows<T extends { id: string }>(prev: T[], next: T[]) {
  const prevById = new Map(prev.map((r) => [r.id, r]));
  const nextIds = new Set(next.map((r) => r.id));
  const upserts = next.filter((r) => prevById.get(r.id) !== r);
  const deletedIds = prev.filter((r) => !nextIds.has(r.id)).map((r) => r.id);
  return { upserts, deletedIds };
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: PropsWithChildren) {
  const [allUsers, setAllUsersState] = useState<FunctionalUser[]>([]);
  const [branches, setBranchesState] = useState<Record<string, BranchConfig>>(
    {}
  );
  const [shiftSlots, setShiftSlotsState] = useState<ShiftSlot[]>([]);
  const [notifications, setNotificationsState] = useState<NotificationItem[]>(
    []
  );

  const [activeUserId, setActiveUserId] = useState<string | null>(null);
  const [fallbackUser, setFallbackUser] = useState<FunctionalUser | null>(null);

  const stateRef = useRef<SqliteStatePayload>({
    branches: {},
    allUsers: [],
    shiftSlots: [],
    notifications: [],
  });
  const writeScheduledRef = useRef(false);
  const pendingWritesRef = useRef(0);
  const localVersionRef = useRef(0);
  const pendingOpsRef = useRef<SqliteOp[]>([]);
  const flushChainRef = useRef<Promise<void>>(Promise.resolve());

  /** Applies a full snapshot coming from the SQLite server to local state. */
  const applyServerState = useCallback((data: SqliteStatePayload) => {
    const nextBranches = data.branches || {};
    const nextUsers = data.allUsers || [];
    const nextSlots = data.shiftSlots || [];
    const nextNotifs = (data.notifications || []).map((n) => ({
      ...n,
      readByUserIds: n.readByUserIds ?? [],
      clearedByUserIds: n.clearedByUserIds ?? [],
    }));
    stateRef.current = {
      branches: nextBranches,
      allUsers: nextUsers,
      shiftSlots: nextSlots,
      notifications: nextNotifs,
    };
    setBranchesState(nextBranches);
    setAllUsersState(nextUsers);
    setShiftSlotsState(nextSlots);
    setNotificationsState(nextNotifs);
  }, []);

  /** Updates local state only (no persistence). */
  const applyLocal = useCallback((patch: Partial<SqliteStatePayload>) => {
    stateRef.current = { ...stateRef.current, ...patch };
    if (patch.branches) setBranchesState(patch.branches);
    if (patch.allUsers) setAllUsersState(patch.allUsers);
    if (patch.shiftSlots) setShiftSlotsState(patch.shiftSlots);
    if (patch.notifications) setNotificationsState(patch.notifications);
  }, []);

  const sendOps = useCallback(
    async (batch: SqliteOp[], versionAtSend: number) => {
      for (const url of SQLITE_ENDPOINTS) {
        try {
          const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ops: batch }),
          });
          if (!res.ok) continue;
          const saved: SqliteStatePayload = await res.json();
          if (saved && Array.isArray(saved.allUsers)) {
            // Server returns merged state (incl. other devices' changes).
            const isLastWrite =
              pendingWritesRef.current === 1 &&
              pendingOpsRef.current.length === 0 &&
              !writeScheduledRef.current &&
              localVersionRef.current === versionAtSend;
            if (isLastWrite) applyServerState(saved);
            return;
          }
        } catch {
          // try next endpoint
        }
      }
    },
    [applyServerState]
  );

  /** Queues row-level operations; all ops of one tick go in one transaction. */
  const enqueueOps = useCallback(
    (ops: SqliteOp[]) => {
      if (ops.length === 0) return;
      localVersionRef.current += 1;
      pendingOpsRef.current.push(...ops);
      if (writeScheduledRef.current) return;
      writeScheduledRef.current = true;
      queueMicrotask(() => {
        writeScheduledRef.current = false;
        const batch = pendingOpsRef.current.splice(0);
        if (batch.length === 0) return;
        const versionAtSend = localVersionRef.current;
        pendingWritesRef.current += 1;
        flushChainRef.current = flushChainRef.current
          .then(() => sendOps(batch, versionAtSend))
          .finally(() => {
            pendingWritesRef.current = Math.max(
              0,
              pendingWritesRef.current - 1
            );
          });
      });
    },
    [sendOps]
  );

  const setAllUsers: Dispatch<SetStateAction<FunctionalUser[]>> = useCallback(
    (updater) => {
      const prev = stateRef.current.allUsers;
      const next = typeof updater === 'function' ? updater(prev) : updater;
      applyLocal({ allUsers: next });
      const { upserts } = diffRows(prev, next);
      enqueueOps(upserts.map((user) => ({ op: 'upsert_user', user })));
    },
    [applyLocal, enqueueOps]
  );

  const setBranches: Dispatch<
    SetStateAction<Record<string, BranchConfig>>
  > = useCallback(
    (updater) => {
      const prev = stateRef.current.branches;
      const next = typeof updater === 'function' ? updater(prev) : updater;
      applyLocal({ branches: next });
      const ops: SqliteOp[] = Object.keys(next)
        .filter((code) => prev[code] !== next[code])
        .map((code) => ({ op: 'upsert_branch', branch: next[code] }));
      enqueueOps(ops);
    },
    [applyLocal, enqueueOps]
  );

  const setShiftSlots: Dispatch<SetStateAction<ShiftSlot[]>> = useCallback(
    (updater) => {
      const prev = stateRef.current.shiftSlots;
      const next = typeof updater === 'function' ? updater(prev) : updater;
      applyLocal({ shiftSlots: next });
      const { upserts, deletedIds } = diffRows(prev, next);
      enqueueOps([
        ...upserts.map((slot) => ({ op: 'upsert_shift', slot })),
        ...deletedIds.map((slotId) => ({ op: 'delete_shift', slotId })),
      ]);
    },
    [applyLocal, enqueueOps]
  );

  const setNotifications: Dispatch<SetStateAction<NotificationItem[]>> =
    useCallback(
      (updater) => {
        const prev = stateRef.current.notifications;
        const next = typeof updater === 'function' ? updater(prev) : updater;
        applyLocal({ notifications: next });
        const { upserts } = diffRows(prev, next);
        enqueueOps(
          upserts.map((notification) => ({
            op: 'insert_notification',
            notification,
          }))
        );
      },
      [applyLocal, enqueueOps]
    );

  const loadFromSqlite = useCallback(async () => {
    if (writeScheduledRef.current || pendingWritesRef.current > 0) {
      return false;
    }
    const versionAtStart = localVersionRef.current;

    for (const url of SQLITE_ENDPOINTS) {
      try {
        const res = await fetch(url, {
          method: 'GET',
          cache: 'no-store',
          headers: { 'Cache-Control': 'no-cache' },
        });
        if (!res.ok) continue;
        const data: SqliteStatePayload = await res.json();
        if (data && typeof data === 'object' && Array.isArray(data.allUsers)) {
          if (
            localVersionRef.current !== versionAtStart ||
            writeScheduledRef.current ||
            pendingWritesRef.current > 0
          ) {
            return false;
          }
          applyServerState(data);
          return true;
        }
      } catch {
        // try next endpoint
      }
    }
    return false;
  }, [applyServerState]);

  useEffect(() => {
    const refresh = () => {
      void loadFromSqlite();
    };
    const initTimer = setTimeout(refresh, 0);
    const timer = setInterval(refresh, 2000);

    // Instantly re-sync when the app / browser tab becomes active again.
    const appStateSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    const onVisibility = () => {
      if (typeof document !== 'undefined' && !document.hidden) refresh();
    };
    const hasWindow =
      Platform.OS === 'web' &&
      typeof window !== 'undefined' &&
      typeof window.addEventListener === 'function';
    if (hasWindow) {
      window.addEventListener('focus', refresh);
      document.addEventListener('visibilitychange', onVisibility);
    }

    return () => {
      clearTimeout(initTimer);
      clearInterval(timer);
      appStateSub.remove();
      if (hasWindow) {
        window.removeEventListener('focus', refresh);
        document.removeEventListener('visibilitychange', onVisibility);
      }
    };
  }, [loadFromSqlite]);

  const activeUser = useMemo(() => {
    if (!activeUserId) return null;
    return allUsers.find((u) => u.id === activeUserId) ?? fallbackUser;
  }, [activeUserId, allUsers, fallbackUser]);

  const pushNotification = useCallback(
    (
      branchCode: string,
      type: NotificationItem['type'],
      message: string,
      targetSpecialty?: string
    ) => {
      const item: NotificationItem = {
        id: createSessionId('NTF'),
        branchCode,
        targetSpecialty,
        type,
        message,
        readByUserIds: [],
        clearedByUserIds: [],
        createdAt: new Date().toISOString(),
      };
      setNotifications((prev) => [item, ...prev]);
    },
    [setNotifications]
  );

  // ================= AUTH ACTIONS =================
  const loginWithEmail = useCallback(
    (emailInput: string, passwordInput: string): ActionResult<FunctionalUser> => {
      const cleanEmail = emailInput.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return { ok: false, message: 'Проверьте адрес электронной почты.' };
      }
      const user = stateRef.current.allUsers.find(
        (u) => u.email.toLowerCase() === cleanEmail
      );
      if (!user) {
        return {
          ok: false,
          message: 'Аккаунт с такой почтой не найден. Сначала зарегистрируйтесь.',
        };
      }
      const computedHash = hashPasswordWithSalt(
        passwordInput,
        user.passwordSalt
      );
      if (user.passwordHash !== computedHash) {
        return { ok: false, message: 'Неверная почта или пароль.' };
      }
      setActiveUserId(user.id);
      setFallbackUser(user);
      return { ok: true, message: 'Вы успешно вошли в аккаунт.', data: user };
    },
    []
  );

  const registerEmployeeAccount = useCallback(
    (params: {
      fullName: string;
      email: string;
      password: string;
      specialty: string;
      branchCode: string;
    }): ActionResult<FunctionalUser> => {
      const cleanEmail = params.email.trim().toLowerCase();
      if (
        stateRef.current.allUsers.some(
          (u) => u.email.toLowerCase() === cleanEmail
        )
      ) {
        return {
          ok: false,
          message: 'Аккаунт с такой электронной почтой уже существует.',
        };
      }
      const salt = generateSalt();
      const passwordHash = hashPasswordWithSalt(params.password, salt);
      const newUser: FunctionalUser = {
        id: createSessionId('USR'),
        fullName: params.fullName.trim(),
        email: cleanEmail,
        role: 'employee',
        passwordSalt: salt,
        passwordHash,
        specialty: params.specialty,
        branchCode: params.branchCode.trim().toUpperCase(),
        hourlyRate: 0,
        verifiedByManager: false,
        availableForSwaps: true,
        desiredMaxWeeklyHours: 40,
        notifyOnlyMySpecialty: true,
        unavailableDates: [],
        createdAt: new Date().toISOString(),
      };
      setAllUsers((prev) => [...prev, newUser]);
      setActiveUserId(newUser.id);
      setFallbackUser(newUser);
      return {
        ok: true,
        message: 'Аккаунт сотрудника создан.',
        data: newUser,
      };
    },
    [setAllUsers]
  );

  const registerManagerAccount = useCallback(
    (params: {
      fullName: string;
      email: string;
      password: string;
      branchName: string;
      branchAddress: string;
      branchHours: string;
    }): ActionResult<FunctionalUser> => {
      const cleanEmail = params.email.trim().toLowerCase();
      if (
        stateRef.current.allUsers.some(
          (u) => u.email.toLowerCase() === cleanEmail
        )
      ) {
        return {
          ok: false,
          message: 'Аккаунт с такой электронной почтой уже существует.',
        };
      }
      const salt = generateSalt();
      const passwordHash = hashPasswordWithSalt(params.password, salt);
      const userId = createSessionId('USR');
      const generatedCode = generateBranchInviteCode(
        Object.keys(stateRef.current.branches)
      );
      const newBranch: BranchConfig = {
        branchCode: generatedCode,
        branchName: params.branchName.trim(),
        branchAddress: params.branchAddress.trim(),
        branchHours: params.branchHours.trim(),
        managerId: userId,
        approvalMode: 'manual',
        maxWeeklyHours: 40,
        approvalTimeoutHours: 4,
      };
      const newUser: FunctionalUser = {
        id: userId,
        fullName: params.fullName.trim(),
        email: cleanEmail,
        role: 'manager',
        passwordSalt: salt,
        passwordHash,
        branchCode: generatedCode,
        branchName: params.branchName.trim(),
        branchAddress: params.branchAddress.trim(),
        branchHours: params.branchHours.trim(),
        createdAt: new Date().toISOString(),
      };
      setBranches((prev) => ({ ...prev, [generatedCode]: newBranch }));
      setAllUsers((prev) => [...prev, newUser]);
      setActiveUserId(newUser.id);
      setFallbackUser(newUser);
      return {
        ok: true,
        message: `Филиал создан! Код приглашения: ${generatedCode}`,
        data: newUser,
      };
    },
    [setAllUsers, setBranches]
  );

  const quickSwitchUser = useCallback((user: FunctionalUser) => {
    setActiveUserId(user.id);
    setFallbackUser(user);
  }, []);

  const signOut = useCallback(() => {
    setActiveUserId(null);
    setFallbackUser(null);
  }, []);

  // ================= MANAGER ACTIONS =================
  const updateBranchSettings = useCallback(
    (params: {
      branchName: string;
      branchAddress: string;
      branchHours: string;
    }): ActionResult => {
      if (!activeUser || activeUser.role !== 'manager') {
        return { ok: false, message: 'Доступно только руководителю.' };
      }
      if (
        params.branchName.trim().length < 3 ||
        params.branchAddress.trim().length < 5 ||
        params.branchHours.trim().length < 5
      ) {
        return {
          ok: false,
          message:
            'Укажите название (от 3 симв.), адрес и часы работы (от 5 симв.).',
        };
      }
      const code = activeUser.branchCode;
      const updatedUser: FunctionalUser = {
        ...activeUser,
        branchName: params.branchName.trim(),
        branchAddress: params.branchAddress.trim(),
        branchHours: params.branchHours.trim(),
      };
      setFallbackUser(updatedUser);
      setAllUsers((prev) =>
        prev.map((u) => (u.id === updatedUser.id ? updatedUser : u))
      );
      setBranches((prev) => {
        const existing = prev[code];
        if (!existing) return prev;
        return {
          ...prev,
          [code]: {
            ...existing,
            branchName: params.branchName.trim(),
            branchAddress: params.branchAddress.trim(),
            branchHours: params.branchHours.trim(),
          },
        };
      });
      return { ok: true, message: 'Настройки филиала сохранены.' };
    },
    [activeUser, setAllUsers, setBranches]
  );

  const regenerateBranchCode = useCallback((): ActionResult<string> => {
    if (!activeUser || activeUser.role !== 'manager') {
      return { ok: false, message: 'Доступно только руководителю.' };
    }
    const oldCode = activeUser.branchCode;
    const newCode = generateBranchInviteCode(
      Object.keys(stateRef.current.branches)
    );
    const updatedUser: FunctionalUser = { ...activeUser, branchCode: newCode };
    setFallbackUser(updatedUser);

    const cur = stateRef.current;
    const nextBranches = { ...cur.branches };
    const existing = nextBranches[oldCode];
    if (existing) {
      delete nextBranches[oldCode];
      nextBranches[newCode] = { ...existing, branchCode: newCode };
    }
    applyLocal({
      branches: nextBranches,
      shiftSlots: cur.shiftSlots.map((s) =>
        s.branchCode === oldCode ? { ...s, branchCode: newCode } : s
      ),
      allUsers: cur.allUsers.map((u) => {
        if (u.id === updatedUser.id) return updatedUser;
        if (u.branchCode === oldCode) return { ...u, branchCode: newCode };
        return u;
      }),
      notifications: cur.notifications.map((n) =>
        n.branchCode === oldCode ? { ...n, branchCode: newCode } : n
      ),
    });
    // Single atomic server-side rename across all tables.
    enqueueOps([
      {
        op: 'regenerate_branch_code',
        oldCode,
        newCode,
        managerId: updatedUser.id,
      },
    ]);
    return {
      ok: true,
      message: `Новый код филиала: ${newCode}`,
      data: newCode,
    };
  }, [activeUser, applyLocal, enqueueOps]);

  const updateBranchRules = useCallback(
    (params: {
      approvalMode: ApprovalMode;
      maxWeeklyHours: number;
      approvalTimeoutHours: number;
    }): ActionResult => {
      if (!activeUser || activeUser.role !== 'manager') {
        return { ok: false, message: 'Доступно только руководителю.' };
      }
      if (
        !Number.isFinite(params.maxWeeklyHours) ||
        params.maxWeeklyHours <= 0 ||
        params.maxWeeklyHours > 168 ||
        !Number.isFinite(params.approvalTimeoutHours) ||
        params.approvalTimeoutHours < 0
      ) {
        return {
          ok: false,
          message:
            'Укажите лимит часов от 1 до 168 и таймаут подтверждения ≥ 0.',
        };
      }
      const code = activeUser.branchCode;
      setBranches((prev) => {
        const existing = prev[code];
        if (!existing) return prev;
        return {
          ...prev,
          [code]: {
            ...existing,
            approvalMode: params.approvalMode,
            maxWeeklyHours: params.maxWeeklyHours,
            approvalTimeoutHours: params.approvalTimeoutHours,
          },
        };
      });
      return { ok: true, message: 'Правила обмена и лимиты сохранены.' };
    },
    [activeUser, setBranches]
  );

  const createManagerShiftSlot = useCallback(
    (params: {
      date: string;
      startTime: string;
      endTime: string;
      requiredSpecialty: string;
      shiftNote?: string;
      publishImmediately?: boolean;
      assignToEmployeeId?: string | null;
    }): ActionResult<ShiftSlot> => {
      if (!activeUser || activeUser.role !== 'manager') {
        return { ok: false, message: 'Доступно только руководителю.' };
      }
      const date = params.date.trim();
      const start = params.startTime.trim();
      const end = params.endTime.trim();
      if (!isValidDateYMD(date)) {
        return { ok: false, message: 'Введите дату в формате ГГГГ-ММ-ДД.' };
      }
      if (!params.requiredSpecialty) {
        return { ok: false, message: 'Выберите специальность для смены.' };
      }
      if (!isValidShiftTimeRange(start, end)) {
        return {
          ok: false,
          message: 'Укажите корректные время начала и окончания (ЧЧ:ММ).',
        };
      }

      const duration = calculateHoursDuration(start, end);
      let assignedEmployee: FunctionalUser | null = null;

      if (params.assignToEmployeeId) {
        const emp = stateRef.current.allUsers.find(
          (u) =>
            u.id === params.assignToEmployeeId &&
            u.role === 'employee' &&
            u.branchCode === activeUser.branchCode
        );
        if (!emp) {
          return { ok: false, message: 'Выбранный сотрудник не найден.' };
        }
        if (emp.specialty !== params.requiredSpecialty) {
          return {
            ok: false,
            message: `Специальность сотрудника (${emp.specialty}) не совпадает со сменой (${params.requiredSpecialty}).`,
          };
        }
        const empShifts = stateRef.current.shiftSlots.filter(
          (s) => s.assignedEmployeeId === emp.id
        );
        const overlap = empShifts.find(
          (s) =>
            s.date === date &&
            isTimeRangeOverlapping(s.startTime, s.endTime, start, end)
        );
        if (overlap) {
          return {
            ok: false,
            message: `У сотрудника ${emp.fullName} уже есть пересекающаяся смена.`,
          };
        }
        const weeklyHours = getHoursForWeek(empShifts, emp.id, date);
        const weeklyLimit = Math.min(
          stateRef.current.branches[activeUser.branchCode]?.maxWeeklyHours ?? 40,
          emp.desiredMaxWeeklyHours ?? 40
        );
        if (weeklyHours + duration > weeklyLimit) {
          return {
            ok: false,
            message: `Превышен недельный лимит часов сотрудника ${emp.fullName} (${weeklyHours + duration}/${weeklyLimit} ч.).`,
          };
        }
        assignedEmployee = emp;
      }

      const newSlot: ShiftSlot = {
        id: createSessionId('SLOT'),
        branchCode: activeUser.branchCode,
        date,
        startTime: start,
        endTime: end,
        hoursDuration: duration,
        requiredSpecialty: params.requiredSpecialty,
        status: assignedEmployee
          ? 'CONFIRMED'
          : params.publishImmediately
            ? 'OPEN_MARKET'
            : 'UNASSIGNED',
        assignedEmployeeId: assignedEmployee?.id ?? null,
        assignedEmployeeName: assignedEmployee?.fullName ?? null,
        claimCandidateId: null,
        claimCandidateName: null,
        shiftNote: params.shiftNote?.trim() || undefined,
        checkedIn: false,
        checkedOut: false,
        createdAt: new Date().toISOString(),
      };

      setShiftSlots((prev) => [...prev, newSlot]);

      if (assignedEmployee) {
        pushNotification(
          activeUser.branchCode,
          'SHIFT_CREATED',
          `Руководитель назначил смену ${date} (${start}–${end}) сотруднику ${assignedEmployee.fullName}.`,
          assignedEmployee.specialty
        );
      } else if (params.publishImmediately) {
        pushNotification(
          activeUser.branchCode,
          'SWAP_REQUESTED',
          `Открыта свободная смена ${date} (${start}–${end}) для специальности «${params.requiredSpecialty}».`,
          params.requiredSpecialty
        );
      }

      return {
        ok: true,
        message: assignedEmployee
          ? `Смена создана и назначена: ${assignedEmployee.fullName}`
          : params.publishImmediately
            ? 'Смена создана и опубликована на бирже.'
            : 'Слот смены добавлен в график.',
        data: newSlot,
      };
    },
    [activeUser, pushNotification, setShiftSlots]
  );

  const deleteShiftSlot = useCallback(
    (slotId: string): ActionResult => {
      const target = stateRef.current.shiftSlots.find((s) => s.id === slotId);
      if (!target) {
        return { ok: false, message: 'Смена не найдена.' };
      }
      setShiftSlots((prev) => prev.filter((s) => s.id !== slotId));
      return { ok: true, message: 'Смена удалена из расписания.' };
    },
    [setShiftSlots]
  );

  const assignEmployeeToSlot = useCallback(
    (slotId: string, employeeId: string): ActionResult => {
      if (!activeUser || activeUser.role !== 'manager') {
        return { ok: false, message: 'Доступно только руководителю.' };
      }
      const targetSlot = stateRef.current.shiftSlots.find(
        (s) => s.id === slotId && s.branchCode === activeUser.branchCode
      );
      if (!targetSlot) {
        return { ok: false, message: 'Смена не найдена.' };
      }
      const isReassign =
        (targetSlot.status === 'CONFIRMED' ||
          targetSlot.status === 'SWAPPED') &&
        !targetSlot.checkedIn &&
        !targetSlot.checkedOut;
      if (
        targetSlot.status !== 'UNASSIGNED' &&
        targetSlot.status !== 'OPEN_MARKET' &&
        !isReassign
      ) {
        return {
          ok: false,
          message:
            'Назначить можно свободную смену или ещё не начатую подтверждённую.',
        };
      }
      if (targetSlot.assignedEmployeeId === employeeId) {
        return { ok: false, message: 'Этот сотрудник уже назначен на смену.' };
      }
      const targetEmp = stateRef.current.allUsers.find(
        (u) =>
          u.id === employeeId &&
          u.role === 'employee' &&
          u.branchCode === activeUser.branchCode
      );
      if (!targetEmp) {
        return { ok: false, message: 'Сотрудник не найден в филиале.' };
      }
      if (targetEmp.specialty !== targetSlot.requiredSpecialty) {
        return {
          ok: false,
          message: `Нужна специальность «${targetSlot.requiredSpecialty}», у сотрудника — «${targetEmp.specialty}».`,
        };
      }
      const empShifts = stateRef.current.shiftSlots.filter(
        (s) => s.assignedEmployeeId === targetEmp.id && s.id !== targetSlot.id
      );
      const overlap = empShifts.find(
        (s) =>
          s.date === targetSlot.date &&
          isTimeRangeOverlapping(
            s.startTime,
            s.endTime,
            targetSlot.startTime,
            targetSlot.endTime
          )
      );
      if (overlap) {
        return {
          ok: false,
          message: `У ${targetEmp.fullName} уже есть пересекающаяся смена в этот день.`,
        };
      }
      const weeklyHours = getHoursForWeek(
        empShifts,
        targetEmp.id,
        targetSlot.date
      );
      const weeklyLimit = Math.min(
        stateRef.current.branches[activeUser.branchCode]?.maxWeeklyHours ?? 40,
        targetEmp.desiredMaxWeeklyHours ?? 40
      );
      if (weeklyHours + targetSlot.hoursDuration > weeklyLimit) {
        return {
          ok: false,
          message: `Назначение превысит недельный лимит часов (${weeklyHours + targetSlot.hoursDuration}/${weeklyLimit} ч.).`,
        };
      }

      setShiftSlots((prev) =>
        prev.map((s) =>
          s.id === slotId
            ? {
                ...s,
                status: 'CONFIRMED',
                assignedEmployeeId: targetEmp.id,
                assignedEmployeeName: targetEmp.fullName,
                claimCandidateId: null,
                claimCandidateName: null,
                swapReason: undefined,
                swapUrgency: undefined,
              }
            : s
        )
      );
      const prevName = isReassign ? targetSlot.assignedEmployeeName : null;
      pushNotification(
        activeUser.branchCode,
        'SHIFT_CREATED',
        prevName
          ? `Руководитель переназначил смену ${targetSlot.date} (${targetSlot.startTime}–${targetSlot.endTime}): ${prevName} → ${targetEmp.fullName}.`
          : `Руководитель назначил смену ${targetSlot.date} (${targetSlot.startTime}–${targetSlot.endTime}) сотруднику ${targetEmp.fullName}.`,
        targetEmp.specialty
      );
      return {
        ok: true,
        message: prevName
          ? `Смена переназначена: ${targetEmp.fullName}`
          : `Смена назначена: ${targetEmp.fullName}`,
      };
    },
    [activeUser, pushNotification, setShiftSlots]
  );

  const unassignShiftSlot = useCallback(
    (slotId: string): ActionResult => {
      if (!activeUser || activeUser.role !== 'manager') {
        return { ok: false, message: 'Доступно только руководителю.' };
      }
      const target = stateRef.current.shiftSlots.find(
        (s) => s.id === slotId && s.branchCode === activeUser.branchCode
      );
      if (!target || !target.assignedEmployeeId) {
        return { ok: false, message: 'На этой смене нет сотрудника.' };
      }
      if (target.checkedIn || target.checkedOut) {
        return {
          ok: false,
          message: 'Сотрудник уже отметился на смене — снять его нельзя.',
        };
      }
      setShiftSlots((prev) =>
        prev.map((s) =>
          s.id === slotId
            ? {
                ...s,
                status: 'UNASSIGNED',
                assignedEmployeeId: null,
                assignedEmployeeName: null,
                claimCandidateId: null,
                claimCandidateName: null,
                swapReason: undefined,
                swapUrgency: undefined,
              }
            : s
        )
      );
      pushNotification(
        activeUser.branchCode,
        'SHIFT_CREATED',
        `Руководитель снял ${target.assignedEmployeeName} со смены ${target.date} (${target.startTime}–${target.endTime}).`,
        target.requiredSpecialty
      );
      return { ok: true, message: 'Сотрудник снят, слот остался в графике.' };
    },
    [activeUser, pushNotification, setShiftSlots]
  );

  const publishSlotToMarket = useCallback(
    (slotId: string): ActionResult => {
      if (!activeUser || activeUser.role !== 'manager') {
        return { ok: false, message: 'Доступно только руководителю.' };
      }
      const target = stateRef.current.shiftSlots.find(
        (s) => s.id === slotId && s.branchCode === activeUser.branchCode
      );
      if (!target) {
        return { ok: false, message: 'Смена не найдена.' };
      }
      setShiftSlots((prev) =>
        prev.map((s) =>
          s.id === slotId
            ? {
                ...s,
                status: 'OPEN_MARKET',
                assignedEmployeeId: null,
                assignedEmployeeName: null,
              }
            : s
        )
      );
      pushNotification(
        activeUser.branchCode,
        'SWAP_REQUESTED',
        `Открыта смена ${target.date} (${target.startTime}–${target.endTime}) для специальности «${target.requiredSpecialty}».`,
        target.requiredSpecialty
      );
      return { ok: true, message: 'Смена опубликована на бирже филиала.' };
    },
    [activeUser, pushNotification, setShiftSlots]
  );

  const approveSwapRequest = useCallback(
    (slotId: string): ActionResult => {
      if (!activeUser || activeUser.role !== 'manager') {
        return { ok: false, message: 'Доступно только руководителю.' };
      }
      const target = stateRef.current.shiftSlots.find(
        (s) =>
          s.id === slotId &&
          s.branchCode === activeUser.branchCode &&
          s.status === 'PENDING_APPROVAL'
      );
      if (!target) {
        return { ok: false, message: 'Заявка больше не активна.' };
      }
      const candidate = stateRef.current.allUsers.find(
        (u) =>
          u.id === target.claimCandidateId &&
          u.role === 'employee' &&
          u.branchCode === activeUser.branchCode
      );
      if (!candidate) {
        return { ok: false, message: 'Кандидат не найден в филиале.' };
      }
      if (!candidate.verifiedByManager) {
        return {
          ok: false,
          message: `Сначала подтвердите аккаунт сотрудника ${candidate.fullName} в разделе «Команда».`,
        };
      }
      const candidateShifts = stateRef.current.shiftSlots.filter(
        (s) => s.assignedEmployeeId === candidate.id
      );
      const overlap = candidateShifts.find(
        (s) =>
          s.date === target.date &&
          isTimeRangeOverlapping(
            s.startTime,
            s.endTime,
            target.startTime,
            target.endTime
          )
      );
      if (overlap) {
        return {
          ok: false,
          message: `У ${candidate.fullName} появилась пересекающаяся смена.`,
        };
      }
      const weeklyHours = getHoursForWeek(
        candidateShifts,
        candidate.id,
        target.date
      );
      const weeklyLimit = Math.min(
        stateRef.current.branches[activeUser.branchCode]?.maxWeeklyHours ?? 40,
        candidate.desiredMaxWeeklyHours ?? 40
      );
      if (weeklyHours + target.hoursDuration > weeklyLimit) {
        return {
          ok: false,
          message: `Одобрение превысит недельный лимит часов ${candidate.fullName}.`,
        };
      }

      setShiftSlots((prev) =>
        prev.map((s) =>
          s.id === target.id
            ? {
                ...s,
                status: 'SWAPPED',
                assignedEmployeeId: s.claimCandidateId,
                assignedEmployeeName: s.claimCandidateName,
                claimCandidateId: null,
                claimCandidateName: null,
              }
            : s
        )
      );
      pushNotification(
        activeUser.branchCode,
        'SWAP_APPROVED',
        `Руководитель одобрил замену на ${target.date} (${target.startTime}–${target.endTime}) → ${target.claimCandidateName}.`,
        target.requiredSpecialty
      );
      return {
        ok: true,
        message: `Замена одобрена! Назначен(а) ${target.claimCandidateName}.`,
      };
    },
    [activeUser, pushNotification, setShiftSlots]
  );

  const rejectSwapRequest = useCallback(
    (slotId: string): ActionResult => {
      if (!activeUser || activeUser.role !== 'manager') {
        return { ok: false, message: 'Доступно только руководителю.' };
      }
      const target = stateRef.current.shiftSlots.find(
        (s) =>
          s.id === slotId &&
          s.branchCode === activeUser.branchCode &&
          s.status === 'PENDING_APPROVAL'
      );
      if (!target) {
        return { ok: false, message: 'Заявка не найдена.' };
      }
      setShiftSlots((prev) =>
        prev.map((s) =>
          s.id === target.id
            ? {
                ...s,
                status: s.assignedEmployeeId ? 'SWAP_REQUESTED' : 'OPEN_MARKET',
                claimCandidateId: null,
                claimCandidateName: null,
              }
            : s
        )
      );
      pushNotification(
        activeUser.branchCode,
        'SWAP_REJECTED',
        `Отклик на смену ${target.date} (${target.startTime}–${target.endTime}) отклонён. Смена снова на бирже.`,
        target.requiredSpecialty
      );
      return {
        ok: true,
        message: 'Отклик отклонён, смена возвращена на биржу.',
      };
    },
    [activeUser, pushNotification, setShiftSlots]
  );

  const forceReturnShift = useCallback(
    (slotId: string): ActionResult => {
      if (!activeUser || activeUser.role !== 'manager') {
        return { ok: false, message: 'Доступно только руководителю.' };
      }
      const target = stateRef.current.shiftSlots.find(
        (s) => s.id === slotId && s.branchCode === activeUser.branchCode
      );
      if (!target) {
        return { ok: false, message: 'Смена не найдена.' };
      }
      setShiftSlots((prev) =>
        prev.map((s) =>
          s.id === target.id
            ? {
                ...s,
                status: s.assignedEmployeeId ? 'CONFIRMED' : 'UNASSIGNED',
                claimCandidateId: null,
                claimCandidateName: null,
                swapReason: undefined,
                swapUrgency: undefined,
              }
            : s
        )
      );
      return {
        ok: true,
        message: 'Запрос отменён, смена возвращена первоначальному владельцу.',
      };
    },
    [activeUser, setShiftSlots]
  );

  const verifyEmployee = useCallback(
    (employeeId: string): ActionResult => {
      if (!activeUser || activeUser.role !== 'manager') {
        return { ok: false, message: 'Доступно только руководителю.' };
      }
      const target = stateRef.current.allUsers.find((u) => u.id === employeeId);
      if (!target) return { ok: false, message: 'Сотрудник не найден.' };
      setAllUsers((prev) =>
        prev.map((u) =>
          u.id === employeeId ? { ...u, verifiedByManager: true } : u
        )
      );
      return {
        ok: true,
        message: `${target.fullName} подтверждён(а) в филиале.`,
      };
    },
    [activeUser, setAllUsers]
  );

  const changeEmployeeSpecialty = useCallback(
    (employeeId: string, newSpecialty: string): ActionResult => {
      if (!activeUser || activeUser.role !== 'manager') {
        return { ok: false, message: 'Доступно только руководителю.' };
      }
      const target = stateRef.current.allUsers.find((u) => u.id === employeeId);
      if (!target) return { ok: false, message: 'Сотрудник не найден.' };
      setAllUsers((prev) =>
        prev.map((u) =>
          u.id === employeeId ? { ...u, specialty: newSpecialty } : u
        )
      );
      return {
        ok: true,
        message: `Специальность ${target.fullName}: ${newSpecialty}`,
      };
    },
    [activeUser, setAllUsers]
  );

  const removeEmployeeFromBranch = useCallback(
    (employeeId: string): ActionResult => {
      if (!activeUser || activeUser.role !== 'manager') {
        return { ok: false, message: 'Доступно только руководителю.' };
      }
      const target = stateRef.current.allUsers.find((u) => u.id === employeeId);
      if (!target) return { ok: false, message: 'Сотрудник не найден.' };
      setAllUsers((prev) =>
        prev.map((u) =>
          u.id === employeeId
            ? { ...u, branchCode: 'UNASSIGNED', verifiedByManager: false }
            : u
        )
      );
      return {
        ok: true,
        message: `${target.fullName} отвязан(а) от филиала.`,
      };
    },
    [activeUser, setAllUsers]
  );

  // ================= EMPLOYEE ACTIONS =================
  const updateEmployeeProfile = useCallback(
    (params: {
      fullName: string;
      specialty: string;
      branchCode: string;
      hourlyRate: number;
    }): ActionResult => {
      if (!activeUser || activeUser.role !== 'employee') {
        return { ok: false, message: 'Доступно только сотруднику.' };
      }
      if (params.fullName.trim().split(/\s+/).filter(Boolean).length < 2) {
        return { ok: false, message: 'Введите имя и фамилию.' };
      }
      if (!params.specialty) {
        return { ok: false, message: 'Выберите специальность.' };
      }
      if (params.branchCode.trim().length < 3) {
        return {
          ok: false,
          message: 'Введите корректный код филиала (от 3 символов).',
        };
      }
      if (!Number.isFinite(params.hourlyRate) || params.hourlyRate < 0) {
        return {
          ok: false,
          message: 'Почасовая ставка не может быть отрицательной.',
        };
      }

      const newCode = params.branchCode.trim().toUpperCase();
      const codeChanged = newCode !== activeUser.branchCode;
      const updatedUser: FunctionalUser = {
        ...activeUser,
        fullName: params.fullName.trim(),
        specialty: params.specialty,
        hourlyRate: params.hourlyRate,
        branchCode: newCode,
        verifiedByManager: codeChanged
          ? false
          : activeUser.verifiedByManager,
      };
      setFallbackUser(updatedUser);
      setAllUsers((prev) =>
        prev.map((u) => (u.id === updatedUser.id ? updatedUser : u))
      );
      setShiftSlots((prev) =>
        prev.map((s) =>
          s.assignedEmployeeId === updatedUser.id
            ? { ...s, assignedEmployeeName: updatedUser.fullName }
            : s
        )
      );
      return { ok: true, message: 'Профиль сотрудника обновлён.' };
    },
    [activeUser, setAllUsers, setShiftSlots]
  );

  const updateEmployeePreferences = useCallback(
    (params: {
      availableForSwaps: boolean;
      desiredMaxWeeklyHours: number;
      notifyOnlyMySpecialty: boolean;
    }): ActionResult => {
      if (!activeUser || activeUser.role !== 'employee') {
        return { ok: false, message: 'Доступно только сотруднику.' };
      }
      if (
        !Number.isFinite(params.desiredMaxWeeklyHours) ||
        params.desiredMaxWeeklyHours <= 0 ||
        params.desiredMaxWeeklyHours > 168
      ) {
        return {
          ok: false,
          message: 'Укажите желаемый лимит часов от 1 до 168.',
        };
      }
      const updatedUser: FunctionalUser = {
        ...activeUser,
        availableForSwaps: params.availableForSwaps,
        desiredMaxWeeklyHours: params.desiredMaxWeeklyHours,
        notifyOnlyMySpecialty: params.notifyOnlyMySpecialty,
      };
      setFallbackUser(updatedUser);
      setAllUsers((prev) =>
        prev.map((u) => (u.id === updatedUser.id ? updatedUser : u))
      );
      return { ok: true, message: 'Настройки доступности сохранены.' };
    },
    [activeUser, setAllUsers]
  );

  const toggleUnavailableDate = useCallback(
    (dateYmd: string): ActionResult => {
      if (!activeUser || activeUser.role !== 'employee') {
        return { ok: false, message: 'Доступно только сотруднику.' };
      }
      const cleanDate = dateYmd.trim();
      if (!isValidDateYMD(cleanDate)) {
        return { ok: false, message: 'Введите дату в формате ГГГГ-ММ-ДД.' };
      }
      const current = activeUser.unavailableDates ?? [];
      const exists = current.includes(cleanDate);
      const nextDates = exists
        ? current.filter((d) => d !== cleanDate)
        : [...current, cleanDate].sort();

      const updatedUser: FunctionalUser = {
        ...activeUser,
        unavailableDates: nextDates,
      };
      setFallbackUser(updatedUser);
      setAllUsers((prev) =>
        prev.map((u) => (u.id === updatedUser.id ? updatedUser : u))
      );
      return {
        ok: true,
        message: exists
          ? `Выходной ${cleanDate} снят.`
          : `День ${cleanDate} отмечен как выходной / недоступный.`,
      };
    },
    [activeUser, setAllUsers]
  );

  const addEmployeeOwnShift = useCallback(
    (params: {
      date: string;
      startTime: string;
      endTime: string;
      shiftNote?: string;
    }): ActionResult<ShiftSlot> => {
      if (!activeUser || activeUser.role !== 'employee') {
        return { ok: false, message: 'Доступно только сотруднику.' };
      }
      const d = params.date.trim();
      const st = params.startTime.trim();
      const et = params.endTime.trim();
      if (!isValidDateYMD(d)) {
        return { ok: false, message: 'Введите дату в формате ГГГГ-ММ-ДД.' };
      }
      if (!isValidShiftTimeRange(st, et)) {
        return {
          ok: false,
          message: 'Укажите корректные время начала и окончания (ЧЧ:ММ).',
        };
      }

      const myShifts = stateRef.current.shiftSlots.filter(
        (s) => s.assignedEmployeeId === activeUser.id
      );
      const overlap = myShifts.find(
        (s) =>
          s.date === d && isTimeRangeOverlapping(s.startTime, s.endTime, st, et)
      );
      if (overlap) {
        return {
          ok: false,
          message: `Смена пересекается с вашей сменой ${overlap.startTime}–${overlap.endTime}.`,
        };
      }

      const duration = calculateHoursDuration(st, et);
      const currentHours = getHoursForWeek(myShifts, activeUser.id, d);
      const branchMax =
        stateRef.current.branches[activeUser.branchCode]?.maxWeeklyHours ?? 40;
      const personalMax = activeUser.desiredMaxWeeklyHours ?? 40;
      const effectiveMax = Math.min(branchMax, personalMax);

      if (currentHours + duration > effectiveMax) {
        return {
          ok: false,
          message: `Превышен недельный лимит часов (${currentHours + duration} > ${effectiveMax} ч.).`,
        };
      }

      const newShift: ShiftSlot = {
        id: createSessionId('SHF'),
        branchCode: activeUser.branchCode,
        date: d,
        startTime: st,
        endTime: et,
        hoursDuration: duration,
        requiredSpecialty: activeUser.specialty ?? 'Бариста',
        status: 'CONFIRMED',
        assignedEmployeeId: activeUser.id,
        assignedEmployeeName: activeUser.fullName,
        claimCandidateId: null,
        claimCandidateName: null,
        shiftNote: params.shiftNote?.trim() || undefined,
        checkedIn: false,
        checkedOut: false,
        createdAt: new Date().toISOString(),
      };

      setShiftSlots((prev) => [...prev, newShift]);
      pushNotification(
        activeUser.branchCode,
        'SHIFT_CREATED',
        `${activeUser.fullName} добавил(а) смену на ${d} (${st}–${et}, ${duration} ч.).`,
        activeUser.specialty
      );
      return {
        ok: true,
        message: 'Смена добавлена в ваше расписание.',
        data: newShift,
      };
    },
    [activeUser, pushNotification, setShiftSlots]
  );

  const requestShiftSwap = useCallback(
    (
      slotId: string,
      params: { reason: string; urgency: SwapUrgency }
    ): ActionResult => {
      if (!activeUser || activeUser.role !== 'employee') {
        return { ok: false, message: 'Доступно только сотруднику.' };
      }
      const target = stateRef.current.shiftSlots.find((s) => s.id === slotId);
      if (
        !target ||
        target.assignedEmployeeId !== activeUser.id ||
        (target.status !== 'CONFIRMED' && target.status !== 'SWAPPED')
      ) {
        return {
          ok: false,
          message: 'Для этой смены сейчас нельзя запросить обмен.',
        };
      }
      const reasonText = params.reason.trim() || 'Изменение личных планов';
      setShiftSlots((prev) =>
        prev.map((s) =>
          s.id === slotId
            ? {
                ...s,
                status: 'SWAP_REQUESTED',
                swapReason: reasonText,
                swapUrgency: params.urgency,
              }
            : s
        )
      );
      pushNotification(
        activeUser.branchCode,
        'SWAP_REQUESTED',
        `[${params.urgency === 'Urgent' ? 'СРОЧНО' : 'ОБМЕН'}] ${activeUser.fullName} ищет замену на ${target.date} (${target.startTime}–${target.endTime}, ${target.requiredSpecialty}). Причина: ${reasonText}`,
        target.requiredSpecialty
      );
      return {
        ok: true,
        message: 'Запрос отправлен! Смена опубликована на бирже.',
      };
    },
    [activeUser, pushNotification, setShiftSlots]
  );

  const cancelSwapRequest = useCallback(
    (slotId: string): ActionResult => {
      if (!activeUser || activeUser.role !== 'employee') {
        return { ok: false, message: 'Доступно только сотруднику.' };
      }
      const target = stateRef.current.shiftSlots.find(
        (s) =>
          s.id === slotId &&
          s.assignedEmployeeId === activeUser.id &&
          s.status === 'SWAP_REQUESTED'
      );
      if (!target) {
        return { ok: false, message: 'Активный запрос на обмен не найден.' };
      }
      setShiftSlots((prev) =>
        prev.map((s) =>
          s.id === slotId
            ? {
                ...s,
                status: 'CONFIRMED',
                swapReason: undefined,
                swapUrgency: undefined,
              }
            : s
        )
      );
      return {
        ok: true,
        message: 'Запрос на подмену отменён. Смена снова за вами.',
      };
    },
    [activeUser, setShiftSlots]
  );

  const checkInShift = useCallback(
    (slotId: string): ActionResult => {
      if (!activeUser || activeUser.role !== 'employee') {
        return { ok: false, message: 'Доступно только сотруднику.' };
      }
      const target = stateRef.current.shiftSlots.find(
        (s) => s.id === slotId && s.assignedEmployeeId === activeUser.id
      );
      if (
        !target ||
        target.checkedIn ||
        target.checkedOut ||
        (target.status !== 'CONFIRMED' && target.status !== 'SWAPPED')
      ) {
        return {
          ok: false,
          message: 'Для этой смены нельзя отметить начало работы.',
        };
      }
      const ts = new Date().toISOString();
      setShiftSlots((prev) =>
        prev.map((s) =>
          s.id === slotId ? { ...s, checkedIn: true, checkedInAt: ts } : s
        )
      );
      pushNotification(
        activeUser.branchCode,
        'SHIFT_CHECK_IN',
        `${activeUser.fullName} вышел(ла) на смену ${target.date} (${target.startTime}–${target.endTime}).`,
        activeUser.specialty
      );
      return { ok: true, message: 'Отлично! Начало смены зафиксировано.' };
    },
    [activeUser, pushNotification, setShiftSlots]
  );

  const checkOutShift = useCallback(
    (slotId: string): ActionResult => {
      if (!activeUser || activeUser.role !== 'employee') {
        return { ok: false, message: 'Доступно только сотруднику.' };
      }
      const target = stateRef.current.shiftSlots.find(
        (s) => s.id === slotId && s.assignedEmployeeId === activeUser.id
      );
      if (!target || !target.checkedIn || target.checkedOut) {
        return {
          ok: false,
          message: 'Сначала отметьте выход на смену (Check-In).',
        };
      }
      const ts = new Date().toISOString();
      setShiftSlots((prev) =>
        prev.map((s) =>
          s.id === slotId
            ? {
                ...s,
                checkedOut: true,
                checkedOutAt: ts,
                status: 'COMPLETED',
              }
            : s
        )
      );
      pushNotification(
        activeUser.branchCode,
        'SHIFT_CHECK_OUT',
        `${activeUser.fullName} завершил(а) смену ${target.date} (${target.hoursDuration} ч.).`,
        activeUser.specialty
      );
      return {
        ok: true,
        message: `Смена завершена! Зачтено ${target.hoursDuration} ч.`,
      };
    },
    [activeUser, pushNotification, setShiftSlots]
  );

  const postOpenMarketOffer = useCallback(
    (params: {
      date: string;
      startTime: string;
      endTime: string;
      requiredSpecialty: string;
      shiftNote?: string;
    }): ActionResult<ShiftSlot> => {
      if (!activeUser) {
        return { ok: false, message: 'Необходима авторизация.' };
      }
      const d = params.date.trim();
      const st = params.startTime.trim();
      const et = params.endTime.trim();
      const spec =
        params.requiredSpecialty || activeUser.specialty || 'Бариста';

      if (!isValidDateYMD(d)) {
        return { ok: false, message: 'Введите дату в формате ГГГГ-ММ-ДД.' };
      }
      if (!isValidShiftTimeRange(st, et)) {
        return {
          ok: false,
          message: 'Укажите корректные время начала и окончания (ЧЧ:ММ).',
        };
      }

      const duration = calculateHoursDuration(st, et);
      const openSlot: ShiftSlot = {
        id: createSessionId('MKT'),
        branchCode: activeUser.branchCode,
        date: d,
        startTime: st,
        endTime: et,
        hoursDuration: duration,
        requiredSpecialty: spec,
        status: 'OPEN_MARKET',
        assignedEmployeeId: null,
        assignedEmployeeName: null,
        claimCandidateId: null,
        claimCandidateName: null,
        shiftNote: params.shiftNote?.trim() || undefined,
        checkedIn: false,
        checkedOut: false,
        createdAt: new Date().toISOString(),
      };
      setShiftSlots((prev) => [...prev, openSlot]);
      pushNotification(
        activeUser.branchCode,
        'SWAP_REQUESTED',
        `Свободная смена на бирже: ${d} (${st}–${et}, ${duration} ч.) · ${spec}.`,
        spec
      );
      return {
        ok: true,
        message: 'Открытая смена опубликована на бирже филиала.',
        data: openSlot,
      };
    },
    [activeUser, pushNotification, setShiftSlots]
  );

  const claimMarketShift = useCallback(
    (slotId: string): ActionResult => {
      if (!activeUser || activeUser.role !== 'employee') {
        return { ok: false, message: 'Доступно только сотруднику.' };
      }
      const slot = stateRef.current.shiftSlots.find((s) => s.id === slotId);
      if (!slot) {
        return { ok: false, message: 'Смена не найдена.' };
      }
      const branchConfig = stateRef.current.branches[activeUser.branchCode];
      if (branchConfig && !activeUser.verifiedByManager) {
        return {
          ok: false,
          message:
            'Руководитель филиала ещё не подтвердил ваш аккаунт для отклика на смены.',
        };
      }
      if (
        slot.branchCode !== activeUser.branchCode ||
        slot.assignedEmployeeId === activeUser.id ||
        (slot.status !== 'OPEN_MARKET' && slot.status !== 'SWAP_REQUESTED')
      ) {
        return { ok: false, message: 'Эта смена уже занята или недоступна.' };
      }
      if (activeUser.availableForSwaps === false) {
        return {
          ok: false,
          message: 'Отключите режим «Не беспокоить» в настройках доступности.',
        };
      }
      if ((activeUser.unavailableDates ?? []).includes(slot.date)) {
        return {
          ok: false,
          message: `Дата ${slot.date} отмечена у вас как выходной день.`,
        };
      }
      if (slot.requiredSpecialty !== activeUser.specialty) {
        return {
          ok: false,
          message: `Требуется специальность «${slot.requiredSpecialty}» (у вас — «${activeUser.specialty}»).`,
        };
      }

      const myAssignedShifts = stateRef.current.shiftSlots.filter(
        (s) => s.assignedEmployeeId === activeUser.id
      );
      const overlap = myAssignedShifts.find(
        (s) =>
          s.date === slot.date &&
          s.id !== slot.id &&
          isTimeRangeOverlapping(
            s.startTime,
            s.endTime,
            slot.startTime,
            slot.endTime
          )
      );
      if (overlap) {
        return {
          ok: false,
          message: `Пересечение с вашей сменой ${overlap.startTime}–${overlap.endTime}.`,
        };
      }

      const currentHours = getHoursForWeek(
        myAssignedShifts,
        activeUser.id,
        slot.date
      );
      const branchLimit = branchConfig?.maxWeeklyHours ?? 40;
      const personalLimit = activeUser.desiredMaxWeeklyHours ?? 40;
      const effectiveLimit = Math.min(branchLimit, personalLimit);

      if (currentHours + slot.hoursDuration > effectiveLimit) {
        return {
          ok: false,
          message: `Превышен лимит часов за неделю (${currentHours + slot.hoursDuration}/${effectiveLimit} ч.).`,
        };
      }

      const isAutoApprove = branchConfig?.approvalMode === 'auto';
      if (isAutoApprove) {
        setShiftSlots((prev) =>
          prev.map((s) =>
            s.id === slot.id
              ? {
                  ...s,
                  status: 'SWAPPED',
                  assignedEmployeeId: activeUser.id,
                  assignedEmployeeName: activeUser.fullName,
                  claimCandidateId: null,
                  claimCandidateName: null,
                }
              : s
          )
        );
        pushNotification(
          activeUser.branchCode,
          'SWAP_APPROVED',
          `${activeUser.fullName} забрал(а) смену ${slot.date} (${slot.startTime}–${slot.endTime}) — подтверждено автоматически.`,
          slot.requiredSpecialty
        );
        return {
          ok: true,
          message: 'Смена автоматически одобрена и добавлена в ваш график!',
        };
      }

      setShiftSlots((prev) =>
        prev.map((s) =>
          s.id === slot.id
            ? {
                ...s,
                status: 'PENDING_APPROVAL',
                claimCandidateId: activeUser.id,
                claimCandidateName: activeUser.fullName,
              }
            : s
        )
      );
      pushNotification(
        activeUser.branchCode,
        'SHIFT_CLAIMED',
        `${activeUser.fullName} откликнулся(ась) на смену ${slot.date} (${slot.startTime}–${slot.endTime}). Ожидает решения руководителя.`,
        slot.requiredSpecialty
      );
      return {
        ok: true,
        message: 'Заявка отправлена руководителю на согласование!',
      };
    },
    [activeUser, pushNotification, setShiftSlots]
  );

  const confirmPendingClaimStandalone = useCallback(
    (slotId: string): ActionResult => {
      if (!activeUser || activeUser.role !== 'employee') {
        return { ok: false, message: 'Доступно только сотруднику.' };
      }
      setShiftSlots((prev) =>
        prev.map((s) =>
          s.id === slotId && s.claimCandidateId === activeUser.id
            ? {
                ...s,
                status: 'SWAPPED',
                assignedEmployeeId: activeUser.id,
                assignedEmployeeName: activeUser.fullName,
                claimCandidateId: null,
                claimCandidateName: null,
              }
            : s
        )
      );
      return { ok: true, message: 'Смена добавлена в ваше расписание!' };
    },
    [activeUser, setShiftSlots]
  );

  const withdrawClaim = useCallback(
    (slotId: string): ActionResult => {
      if (!activeUser || activeUser.role !== 'employee') {
        return { ok: false, message: 'Доступно только сотруднику.' };
      }
      setShiftSlots((prev) =>
        prev.map((s) =>
          s.id === slotId && s.claimCandidateId === activeUser.id
            ? {
                ...s,
                status: s.assignedEmployeeId ? 'SWAP_REQUESTED' : 'OPEN_MARKET',
                claimCandidateId: null,
                claimCandidateName: null,
              }
            : s
        )
      );
      pushNotification(
        activeUser.branchCode,
        'CLAIM_WITHDRAWN',
        `${activeUser.fullName} отозвал(а) свой отклик на смену.`,
        activeUser.specialty
      );
      return { ok: true, message: 'Отклик отозван.' };
    },
    [activeUser, pushNotification, setShiftSlots]
  );

  // ================= NOTIFICATIONS =================
  const visibleNotifications = useMemo(() => {
    if (!activeUser) return [];
    return notifications.filter((n) => {
      if (n.branchCode !== activeUser.branchCode) return false;
      if (n.clearedByUserIds.includes(activeUser.id)) return false;
      if (
        activeUser.role === 'employee' &&
        activeUser.notifyOnlyMySpecialty &&
        n.targetSpecialty &&
        n.targetSpecialty !== activeUser.specialty
      ) {
        return false;
      }
      return true;
    });
  }, [activeUser, notifications]);

  const unreadNotificationsCount = useMemo(() => {
    if (!activeUser) return 0;
    return visibleNotifications.filter(
      (n) => !n.readByUserIds.includes(activeUser.id)
    ).length;
  }, [activeUser, visibleNotifications]);

  const markAllNotificationsRead = useCallback(() => {
    if (!activeUser) return;
    const visibleIds = new Set(visibleNotifications.map((n) => n.id));
    applyLocal({
      notifications: stateRef.current.notifications.map((n) =>
        visibleIds.has(n.id) && !n.readByUserIds.includes(activeUser.id)
          ? { ...n, readByUserIds: [...n.readByUserIds, activeUser.id] }
          : n
      ),
    });
    // Server merges the user id into existing read lists (never overwrites rows).
    enqueueOps([
      {
        op: 'mark_notifications_read',
        userId: activeUser.id,
        notificationIds: [...visibleIds],
      },
    ]);
  }, [activeUser, applyLocal, enqueueOps, visibleNotifications]);

  const clearVisibleNotifications = useCallback(() => {
    if (!activeUser) return;
    applyLocal({
      notifications: stateRef.current.notifications.map((n) =>
        n.branchCode === activeUser.branchCode &&
        !n.clearedByUserIds.includes(activeUser.id)
          ? { ...n, clearedByUserIds: [...n.clearedByUserIds, activeUser.id] }
          : n
      ),
    });
    enqueueOps([
      {
        op: 'clear_notifications',
        userId: activeUser.id,
        branchCode: activeUser.branchCode,
      },
    ]);
  }, [activeUser, applyLocal, enqueueOps]);

  const value = useMemo<SessionContextValue>(
    () => ({
      allUsers,
      setAllUsers,
      branches,
      setBranches,
      shiftSlots,
      setShiftSlots,
      notifications,
      setNotifications,
      activeUser,
      loginWithEmail,
      registerEmployeeAccount,
      registerManagerAccount,
      quickSwitchUser,
      signOut,
      updateBranchSettings,
      regenerateBranchCode,
      updateBranchRules,
      createManagerShiftSlot,
      deleteShiftSlot,
      assignEmployeeToSlot,
      unassignShiftSlot,
      publishSlotToMarket,
      approveSwapRequest,
      rejectSwapRequest,
      forceReturnShift,
      verifyEmployee,
      changeEmployeeSpecialty,
      removeEmployeeFromBranch,
      updateEmployeeProfile,
      updateEmployeePreferences,
      toggleUnavailableDate,
      addEmployeeOwnShift,
      requestShiftSwap,
      cancelSwapRequest,
      checkInShift,
      checkOutShift,
      postOpenMarketOffer,
      claimMarketShift,
      confirmPendingClaimStandalone,
      withdrawClaim,
      visibleNotifications,
      unreadNotificationsCount,
      markAllNotificationsRead,
      clearVisibleNotifications,
    }),
    [
      allUsers,
      setAllUsers,
      branches,
      setBranches,
      shiftSlots,
      setShiftSlots,
      notifications,
      setNotifications,
      activeUser,
      loginWithEmail,
      registerEmployeeAccount,
      registerManagerAccount,
      quickSwitchUser,
      signOut,
      updateBranchSettings,
      regenerateBranchCode,
      updateBranchRules,
      createManagerShiftSlot,
      deleteShiftSlot,
      assignEmployeeToSlot,
      unassignShiftSlot,
      publishSlotToMarket,
      approveSwapRequest,
      rejectSwapRequest,
      forceReturnShift,
      verifyEmployee,
      changeEmployeeSpecialty,
      removeEmployeeFromBranch,
      updateEmployeeProfile,
      updateEmployeePreferences,
      toggleUnavailableDate,
      addEmployeeOwnShift,
      requestShiftSwap,
      cancelSwapRequest,
      checkInShift,
      checkOutShift,
      postOpenMarketOffer,
      claimMarketShift,
      confirmPendingClaimStandalone,
      withdrawClaim,
      visibleNotifications,
      unreadNotificationsCount,
      markAllNotificationsRead,
      clearVisibleNotifications,
    ]
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) {
    throw new Error('useSession must be used within a SessionProvider.');
  }
  return session;
}
