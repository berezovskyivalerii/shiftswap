import React, { useState } from 'react';
import { Button, ScrollView, Text, TextInput, View } from 'react-native';

type Role = 'manager' | 'employee';
type ApprovalMode = 'manual' | 'auto';
type SwapUrgency = 'Normal' | 'Urgent';
type ShiftStatus =
  | 'UNASSIGNED'
  | 'OPEN_MARKET'
  | 'CONFIRMED'
  | 'SWAP_REQUESTED'
  | 'PENDING_APPROVAL'
  | 'SWAPPED'
  | 'COMPLETED';

interface RegisteredUser {
  id: string;
  fullName: string;
  email: string;
  role: Role;
  passwordSalt: string;
  passwordHash: string;
  specialty?: string;
  hourlyRate?: number;
  branchCode: string;
  branchName?: string;
  branchAddress?: string;
  branchHours?: string;
  verifiedByManager?: boolean;
  availableForSwaps?: boolean;
  desiredMaxWeeklyHours?: number;
  notifyOnlyMySpecialty?: boolean;
  unavailableDates?: string[];
  createdAt: string;
}

interface ShiftSlot {
  id: string;
  branchCode: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  hoursDuration: number;
  requiredSpecialty: string;
  status: ShiftStatus;
  assignedEmployeeId: string | null;
  assignedEmployeeName: string | null;
  claimCandidateId: string | null;
  claimCandidateName: string | null;
  swapReason?: string;
  swapUrgency?: SwapUrgency;
  shiftNote?: string;
  checkedIn: boolean;
  checkedInAt?: string;
  checkedOut: boolean;
  checkedOutAt?: string;
  createdAt: string;
}

interface BranchConfig {
  branchCode: string;
  branchName: string;
  branchAddress: string;
  branchHours: string;
  managerId: string;
  approvalMode: ApprovalMode;
  maxWeeklyHours: number;
  approvalTimeoutHours: number;
}

interface NotificationItem {
  id: string;
  branchCode: string;
  targetSpecialty?: string;
  type:
    | 'SWAP_REQUESTED'
    | 'SHIFT_CLAIMED'
    | 'CLAIM_WITHDRAWN'
    | 'SWAP_APPROVED'
    | 'SWAP_REJECTED'
    | 'SHIFT_CHECK_IN'
    | 'SHIFT_CHECK_OUT'
    | 'SHIFT_CREATED';
  message: string;
  readByUserIds: string[];
  createdAt: string;
}

// Pure SHA-256 implementation for salted password hashing
function sha256(ascii: string): string {
  const rightRotate = (value: number, amount: number) =>
    (value >>> amount) | (value << (32 - amount));

  const mathPow = Math.pow;
  const maxWord = mathPow(2, 32);
  let result = '';

  const words: number[] = [];
  const asciiBitLength = ascii.length * 8;

  let hash: number[] = [];
  const k: number[] = [];
  let primeCounter = 0;

  const isComposite: Record<number, number> = {};
  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) {
        isComposite[i] = candidate;
      }
      hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
    }
  }

  ascii += '\x80';
  while ((ascii.length % 64) - 56) ascii += '\x00';
  for (let i = 0; i < ascii.length; i++) {
    const j = ascii.charCodeAt(i);
    words[i >> 2] |= j << (((3 - i) % 4) * 8);
  }
  words[words.length] = (asciiBitLength / maxWord) | 0;
  words[words.length] = asciiBitLength;

  for (let j = 0; j < words.length; ) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash.slice(0);

    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15];
      const w2 = w[i - 2];

      const a = hash[0];
      const e = hash[4];
      const temp1 =
        hash[7] +
        (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
        ((e & hash[5]) ^ (~e & hash[6])) +
        k[i] +
        (w[i] =
          i < 16
            ? w[i]
            : (w[i - 16] +
                (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                w[i - 7] +
                (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
              0);

      const temp2 =
        (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
        ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));

      hash = [(temp1 + temp2) | 0].concat(hash);
      hash[4] = (hash[4] + temp1) | 0;
      hash.pop();
    }

    for (let i = 0; i < 8; i++) {
      hash[i] = (hash[i] + oldHash[i]) | 0;
    }
  }

  for (let i = 0; i < 8; i++) {
    for (let j = 3; j + 1; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? 0 : '') + b.toString(16);
    }
  }
  return result;
}

function generateSalt(): string {
  return Math.random().toString(36).substring(2, 10);
}

function generateBranchInviteCode(): string {
  const randomDigits = Math.floor(1000 + Math.random() * 9000);
  return `BR-${randomDigits}`;
}

function hashPasswordWithSalt(password: string, salt: string): string {
  const utf8Password = unescape(encodeURIComponent(`${salt}:${password}`));
  return `sha256$${salt}$${sha256(utf8Password)}`;
}

function formatDateYMD(year: number, monthIndex: number, day: number): string {
  const mm = String(monthIndex + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

function parseMinutes(str: string): number | null {
  const parts = str.trim().split(':');
  if (parts.length !== 2) return null;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return null;
  }
  return h * 60 + m;
}

function calculateHoursDuration(startTime: string, endTime: string): number {
  const startMin = parseMinutes(startTime);
  const endMin = parseMinutes(endTime);
  if (startMin === null || endMin === null) return 8;
  let diff = endMin - startMin;
  if (diff <= 0) diff += 24 * 60;
  return Math.round((diff / 60) * 10) / 10;
}

function isTimeRangeOverlapping(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  const sA = parseMinutes(startA);
  const eA = parseMinutes(endA);
  const sB = parseMinutes(startB);
  const eB = parseMinutes(endB);
  if (sA === null || eA === null || sB === null || eB === null) {
    return startA.trim() === startB.trim();
  }
  const normEA = eA <= sA ? eA + 1440 : eA;
  const normEB = eB <= sB ? eB + 1440 : eB;
  return sA < normEB && sB < normEA;
}

function buildCalendarWeeks(
  year: number,
  monthIndex: number
): Array<Array<number | null>> {
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const firstDayJs = new Date(year, monthIndex, 1).getDay();
  const firstDayMondayIndex = (firstDayJs + 6) % 7;

  const weeks: Array<Array<number | null>> = [];
  let currentWeek: Array<number | null> = [];

  for (let i = 0; i < firstDayMondayIndex; i++) {
    currentWeek.push(null);
  }

  for (let day = 1; day <= daysInMonth; day++) {
    currentWeek.push(day);
    if (currentWeek.length === 7) {
      weeks.push(currentWeek);
      currentWeek = [];
    }
  }

  if (currentWeek.length > 0) {
    while (currentWeek.length < 7) {
      currentWeek.push(null);
    }
    weeks.push(currentWeek);
  }

  return weeks;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const SPECIALTIES = ['Barista', 'Waiter', 'Courier', 'Cashier', 'Cook'];

export default function App() {
  const now = new Date();
  const initialDateStr = formatDateYMD(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  );

  // Session stores (strictly empty initially, no mocks)
  const [registeredUser, setRegisteredUser] = useState<RegisteredUser | null>(
    null
  );
  const [allUsers, setAllUsers] = useState<RegisteredUser[]>([]);
  const [branches, setBranches] = useState<Record<string, BranchConfig>>({});
  const [shiftSlots, setShiftSlots] = useState<ShiftSlot[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  // Registration form state
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState<Role>('employee');

  // Employee registration fields
  const [specialty, setSpecialty] = useState('');
  const [branchCodeInput, setBranchCodeInput] = useState('');

  // Manager registration fields
  const [branchName, setBranchName] = useState('');
  const [branchAddress, setBranchAddress] = useState('');
  const [branchHours, setBranchHours] = useState('');

  // Validation errors for registration
  const [errors, setErrors] = useState<string[]>([]);

  // ================= MANAGER DASHBOARD STATE =================
  const [editBranchName, setEditBranchName] = useState('');
  const [editBranchAddress, setEditBranchAddress] = useState('');
  const [editBranchHours, setEditBranchHours] = useState('');
  const [activeBranchCode, setActiveBranchCode] = useState('');
  const [branchStatusMsg, setBranchStatusMsg] = useState('');

  const [approvalMode, setApprovalMode] = useState<ApprovalMode>('manual');
  const [maxWeeklyHours, setMaxWeeklyHours] = useState('40');
  const [approvalTimeoutHours, setApprovalTimeoutHours] = useState('4');
  const [savedRulesSummary, setSavedRulesSummary] = useState(
    'Mode: Manual Approval | Max Weekly Hours: 40 | Timeout: 4h before shift'
  );
  const [rulesStatusMsg, setRulesStatusMsg] = useState('');

  // Shared Calendar state
  const [calendarYear, setCalendarYear] = useState<number>(now.getFullYear());
  const [calendarMonth, setCalendarMonth] = useState<number>(now.getMonth());
  const [selectedCalendarDate, setSelectedCalendarDate] =
    useState<string>(initialDateStr);

  // Manager Shift Slot creation form
  const [slotDate, setSlotDate] = useState<string>(initialDateStr);
  const [slotStartTime, setSlotStartTime] = useState('');
  const [slotEndTime, setSlotEndTime] = useState('');
  const [slotSpecialty, setSlotSpecialty] = useState('');
  const [slotError, setSlotError] = useState('');
  const [selectedEmployeeForAction, setSelectedEmployeeForAction] = useState<
    string | null
  >(null);
  const [selectedSwapSlotId, setSelectedSwapSlotId] = useState<string | null>(
    null
  );
  const [managerActionMsg, setManagerActionMsg] = useState('');

  // ================= EMPLOYEE DASHBOARD STATE =================
  // Block 1: Profile, Specialty, Hourly Rate & Branch Connection
  const [empFullNameEdit, setEmpFullNameEdit] = useState('');
  const [empSpecialtyEdit, setEmpSpecialtyEdit] = useState('');
  const [empBranchCodeEdit, setEmpBranchCodeEdit] = useState('');
  const [empHourlyRateEdit, setEmpHourlyRateEdit] = useState('');
  const [empProfileMsg, setEmpProfileMsg] = useState('');

  // Block 2: Availability, Unavailability Dates & Notification Preferences
  const [empAvailableForSwaps, setEmpAvailableForSwaps] =
    useState<boolean>(true);
  const [empDesiredMaxHours, setEmpDesiredMaxHours] = useState<string>('40');
  const [empNotifyOnlyMySpecialty, setEmpNotifyOnlyMySpecialty] =
    useState<boolean>(true);
  const [unavailabilityDateInput, setUnavailabilityDateInput] =
    useState<string>('');
  const [empPrefsMsg, setEmpPrefsMsg] = useState('');

  // Block 3: Active / Selected Shift & Swap Request Parameters
  const [selectedEmployeeShiftId, setSelectedEmployeeShiftId] = useState<
    string | null
  >(null);
  const [swapReasonInput, setSwapReasonInput] = useState<string>('');
  const [swapUrgencyInput, setSwapUrgencyInput] =
    useState<SwapUrgency>('Normal');
  const [empShiftActionMsg, setEmpShiftActionMsg] = useState('');

  // Block 4: Personal Calendar & Self-Schedule / Add Shift Form
  const [empNewShiftDate, setEmpNewShiftDate] =
    useState<string>(initialDateStr);
  const [empNewShiftStart, setEmpNewShiftStart] = useState<string>('');
  const [empNewShiftEnd, setEmpNewShiftEnd] = useState<string>('');
  const [empNewShiftNote, setEmpNewShiftNote] = useState<string>('');
  const [empNewShiftError, setEmpNewShiftError] = useState<string>('');

  // Block 5: Open Shift Market & Peer Swap Offers
  const [marketFilterOnlyMySpecialty, setMarketFilterOnlyMySpecialty] =
    useState<boolean>(true);
  const [peerOfferDate, setPeerOfferDate] = useState<string>(initialDateStr);
  const [peerOfferStart, setPeerOfferStart] = useState<string>('');
  const [peerOfferEnd, setPeerOfferEnd] = useState<string>('');
  const [peerOfferSpecialty, setPeerOfferSpecialty] = useState<string>('');
  const [peerOfferError, setPeerOfferError] = useState<string>('');

  // Block 7: Personal Timesheet Report output
  const [timesheetReportText, setTimesheetReportText] = useState<string>('');

  const pushNotification = (
    branchCode: string,
    type: NotificationItem['type'],
    message: string,
    targetSpecialty?: string
  ) => {
    const item: NotificationItem = {
      id: `NTF-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      branchCode,
      targetSpecialty,
      type,
      message,
      readByUserIds: [],
      createdAt: new Date().toISOString(),
    };
    setNotifications((prev) => [item, ...prev]);
  };

  const syncUserState = (updatedUser: RegisteredUser) => {
    setRegisteredUser(updatedUser);
    setAllUsers((prev) =>
      prev.map((u) => (u.id === updatedUser.id ? updatedUser : u))
    );
  };

  const enterUserSession = (user: RegisteredUser) => {
    setRegisteredUser(user);
    if (user.role === 'manager') {
      const b = branches[user.branchCode];
      setEditBranchName(b?.branchName ?? user.branchName ?? '');
      setEditBranchAddress(b?.branchAddress ?? user.branchAddress ?? '');
      setEditBranchHours(b?.branchHours ?? user.branchHours ?? '');
      setActiveBranchCode(user.branchCode);
      setApprovalMode(b?.approvalMode ?? 'manual');
      setMaxWeeklyHours(String(b?.maxWeeklyHours ?? 40));
      setApprovalTimeoutHours(String(b?.approvalTimeoutHours ?? 4));
      setBranchStatusMsg('');
      setRulesStatusMsg('');
      setManagerActionMsg('');
    } else {
      setEmpFullNameEdit(user.fullName);
      setEmpSpecialtyEdit(user.specialty ?? '');
      setEmpBranchCodeEdit(user.branchCode);
      setEmpHourlyRateEdit(
        user.hourlyRate !== undefined ? String(user.hourlyRate) : ''
      );
      setEmpAvailableForSwaps(user.availableForSwaps ?? true);
      setEmpDesiredMaxHours(String(user.desiredMaxWeeklyHours ?? 40));
      setEmpNotifyOnlyMySpecialty(user.notifyOnlyMySpecialty ?? true);
      setPeerOfferSpecialty(user.specialty ?? '');
      setEmpProfileMsg('');
      setEmpPrefsMsg('');
      setEmpShiftActionMsg('');
      setEmpNewShiftError('');
      setPeerOfferError('');
      setTimesheetReportText('');
    }
  };

  const validateAndSubmit = () => {
    const validationErrors: string[] = [];

    const nameParts = fullName.trim().split(/\s+/).filter(Boolean);
    if (nameParts.length < 2) {
      validationErrors.push(
        'Please enter your full name (at least first and last name).'
      );
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      validationErrors.push('Please enter a valid email address.');
    }

    if (password.length < 8) {
      validationErrors.push('Password must be at least 8 characters long.');
    }
    if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      validationErrors.push(
        'Password must contain at least one letter and one number.'
      );
    }
    if (password !== confirmPassword) {
      validationErrors.push('Passwords do not match.');
    }

    if (role === 'employee') {
      if (!specialty) {
        validationErrors.push('Please select an employee specialty.');
      }
      if (branchCodeInput.trim().length < 3) {
        validationErrors.push(
          'Please enter a branch code (at least 3 characters).'
        );
      }
    } else {
      if (branchName.trim().length < 3) {
        validationErrors.push('Please enter a branch name.');
      }
      if (branchAddress.trim().length < 5) {
        validationErrors.push('Please enter a branch address.');
      }
      if (branchHours.trim().length < 5) {
        validationErrors.push('Please enter branch working hours.');
      }
    }

    if (validationErrors.length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors([]);

    const salt = generateSalt();
    const passwordHash = hashPasswordWithSalt(password, salt);
    const userId = `USR-${Date.now()}`;

    if (role === 'employee') {
      const normalizedCode = branchCodeInput.trim().toUpperCase();
      const newUser: RegisteredUser = {
        id: userId,
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        role: 'employee',
        passwordSalt: salt,
        passwordHash,
        specialty,
        hourlyRate: 0,
        branchCode: normalizedCode,
        verifiedByManager: false,
        availableForSwaps: true,
        desiredMaxWeeklyHours: 40,
        notifyOnlyMySpecialty: true,
        unavailableDates: [],
        createdAt: new Date().toISOString(),
      };
      setAllUsers((prev) => [...prev, newUser]);
      enterUserSession(newUser);
    } else {
      const generatedCode = generateBranchInviteCode();
      const trimmedBranchName = branchName.trim();
      const trimmedBranchAddress = branchAddress.trim();
      const trimmedBranchHours = branchHours.trim();

      const newBranch: BranchConfig = {
        branchCode: generatedCode,
        branchName: trimmedBranchName,
        branchAddress: trimmedBranchAddress,
        branchHours: trimmedBranchHours,
        managerId: userId,
        approvalMode: 'manual',
        maxWeeklyHours: 40,
        approvalTimeoutHours: 4,
      };

      const newManager: RegisteredUser = {
        id: userId,
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        role: 'manager',
        passwordSalt: salt,
        passwordHash,
        branchCode: generatedCode,
        branchName: trimmedBranchName,
        branchAddress: trimmedBranchAddress,
        branchHours: trimmedBranchHours,
        createdAt: new Date().toISOString(),
      };

      setBranches((prev) => ({ ...prev, [generatedCode]: newBranch }));
      setAllUsers((prev) => [...prev, newManager]);
      enterUserSession(newManager);
    }
  };

  // Calendar navigation handlers
  const handlePrevMonth = () => {
    if (calendarMonth === 0) {
      setCalendarYear((y) => y - 1);
      setCalendarMonth(11);
    } else {
      setCalendarMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (calendarMonth === 11) {
      setCalendarYear((y) => y + 1);
      setCalendarMonth(0);
    } else {
      setCalendarMonth((m) => m + 1);
    }
  };

  const handleSelectDay = (day: number) => {
    const ymd = formatDateYMD(calendarYear, calendarMonth, day);
    setSelectedCalendarDate(ymd);
    setSlotDate(ymd);
    setEmpNewShiftDate(ymd);
    setPeerOfferDate(ymd);
    setUnavailabilityDateInput(ymd);
  };

  // ================= MANAGER HANDLERS =================
  const handleSaveBranchSettings = () => {
    if (
      editBranchName.trim().length < 3 ||
      editBranchAddress.trim().length < 5 ||
      editBranchHours.trim().length < 5
    ) {
      setBranchStatusMsg(
        'Error: Branch Name (min 3), Address (min 5), and Working Hours (min 5) are required.'
      );
      return;
    }
    if (!registeredUser) return;
    const updatedUser: RegisteredUser = {
      ...registeredUser,
      branchName: editBranchName.trim(),
      branchAddress: editBranchAddress.trim(),
      branchHours: editBranchHours.trim(),
    };
    syncUserState(updatedUser);
    setBranches((prev) => {
      const existing = prev[activeBranchCode];
      if (!existing) return prev;
      return {
        ...prev,
        [activeBranchCode]: {
          ...existing,
          branchName: editBranchName.trim(),
          branchAddress: editBranchAddress.trim(),
          branchHours: editBranchHours.trim(),
        },
      };
    });
    setBranchStatusMsg('Branch settings updated.');
  };

  const handleRegenerateBranchCode = () => {
    if (!registeredUser) return;
    const oldCode = activeBranchCode;
    const newCode = generateBranchInviteCode();
    setActiveBranchCode(newCode);
    const updatedUser: RegisteredUser = {
      ...registeredUser,
      branchCode: newCode,
    };
    syncUserState(updatedUser);
    setBranches((prev) => {
      const existing = prev[oldCode];
      if (!existing) return prev;
      const copy = { ...prev };
      delete copy[oldCode];
      copy[newCode] = { ...existing, branchCode: newCode };
      return copy;
    });
    setShiftSlots((prev) =>
      prev.map((s) =>
        s.branchCode === oldCode ? { ...s, branchCode: newCode } : s
      )
    );
    setBranchStatusMsg(`New branch invite code generated: ${newCode}`);
  };

  const handleSaveRules = () => {
    const hoursNum = Number(maxWeeklyHours);
    const timeoutNum = Number(approvalTimeoutHours);
    if (
      !Number.isFinite(hoursNum) ||
      hoursNum <= 0 ||
      hoursNum > 168 ||
      !Number.isFinite(timeoutNum) ||
      timeoutNum < 0
    ) {
      setRulesStatusMsg(
        'Error: Please enter valid numbers for Max Weekly Hours (1-168) and Approval Timeout (>= 0).'
      );
      return;
    }
    const modeLabel =
      approvalMode === 'manual' ? 'Manual Approval' : 'Auto-Approval';
    setSavedRulesSummary(
      `Mode: ${modeLabel} | Max Weekly Hours: ${hoursNum} | Timeout: ${timeoutNum}h before shift`
    );
    setBranches((prev) => {
      const existing = prev[activeBranchCode];
      if (!existing) return prev;
      return {
        ...prev,
        [activeBranchCode]: {
          ...existing,
          approvalMode,
          maxWeeklyHours: hoursNum,
          approvalTimeoutHours: timeoutNum,
        },
      };
    });
    setRulesStatusMsg('Swap rules and labor limits saved.');
  };

  const handleCreateShiftSlot = () => {
    if (!slotDate.trim()) {
      setSlotError('Please enter or select a shift date (YYYY-MM-DD).');
      return;
    }
    if (!slotStartTime.trim() || !slotEndTime.trim()) {
      setSlotError('Please enter both start time and end time.');
      return;
    }
    if (!slotSpecialty) {
      setSlotError('Please select a required specialty for the shift.');
      return;
    }

    setSlotError('');
    const newSlot: ShiftSlot = {
      id: `SLOT-${Date.now()}`,
      branchCode: activeBranchCode,
      date: slotDate.trim(),
      startTime: slotStartTime.trim(),
      endTime: slotEndTime.trim(),
      hoursDuration: calculateHoursDuration(slotStartTime, slotEndTime),
      requiredSpecialty: slotSpecialty,
      status: 'UNASSIGNED',
      assignedEmployeeId: null,
      assignedEmployeeName: null,
      claimCandidateId: null,
      claimCandidateName: null,
      checkedIn: false,
      checkedOut: false,
      createdAt: new Date().toISOString(),
    };

    setShiftSlots((prev) => [...prev, newSlot]);
    setSelectedCalendarDate(slotDate.trim());
    setSlotStartTime('');
    setSlotEndTime('');
  };

  const handleDeleteShiftSlot = (slotId: string) => {
    setShiftSlots((prev) => prev.filter((s) => s.id !== slotId));
    if (selectedEmployeeShiftId === slotId) {
      setSelectedEmployeeShiftId(null);
    }
  };

  const handleAssignEmployeeToSlot = (slotId: string) => {
    const branchEmployees = allUsers.filter(
      (u) => u.role === 'employee' && u.branchCode === activeBranchCode
    );
    if (branchEmployees.length === 0) return;
    const targetEmp =
      branchEmployees.find((e) => e.id === selectedEmployeeForAction) ??
      branchEmployees[0];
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
            }
          : s
      )
    );
    pushNotification(
      activeBranchCode,
      'SHIFT_CREATED',
      `Manager assigned shift ${slotId} to ${targetEmp.fullName}.`,
      targetEmp.specialty
    );
    setManagerActionMsg(`Shift ${slotId} assigned to ${targetEmp.fullName}.`);
  };

  const handlePublishSlotToMarket = (slotId: string) => {
    const target = shiftSlots.find((s) => s.id === slotId);
    setShiftSlots((prev) =>
      prev.map((s) => (s.id === slotId ? { ...s, status: 'OPEN_MARKET' } : s))
    );
    if (target) {
      pushNotification(
        activeBranchCode,
        'SWAP_REQUESTED',
        `Open shift published on ${target.date} (${target.startTime}-${target.endTime}) for ${target.requiredSpecialty}.`,
        target.requiredSpecialty
      );
    }
    setManagerActionMsg(
      `Shift ${slotId} published to Open Market for branch employees.`
    );
  };

  const handleManagerApproveSwap = () => {
    const pendingSlots = shiftSlots.filter(
      (s) =>
        s.branchCode === activeBranchCode && s.status === 'PENDING_APPROVAL'
    );
    if (pendingSlots.length === 0) return;
    const target =
      pendingSlots.find((s) => s.id === selectedSwapSlotId) ?? pendingSlots[0];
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
      activeBranchCode,
      'SWAP_APPROVED',
      `Manager approved shift swap for ${target.id} (${target.date} ${target.startTime}-${target.endTime}) -> assigned to ${target.claimCandidateName}.`,
      target.requiredSpecialty
    );
    setManagerActionMsg(`Swap approved for shift ${target.id}.`);
  };

  const handleManagerRejectSwap = () => {
    const pendingSlots = shiftSlots.filter(
      (s) =>
        s.branchCode === activeBranchCode && s.status === 'PENDING_APPROVAL'
    );
    if (pendingSlots.length === 0) return;
    const target =
      pendingSlots.find((s) => s.id === selectedSwapSlotId) ?? pendingSlots[0];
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
      activeBranchCode,
      'SWAP_REJECTED',
      `Manager rejected claim on shift ${target.id} (${target.date}). Returned to Open Market.`,
      target.requiredSpecialty
    );
    setManagerActionMsg(
      `Swap rejected for shift ${target.id}. Shift returned to open market.`
    );
  };

  const handleManagerForceReturnShift = () => {
    const pendingSlots = shiftSlots.filter(
      (s) =>
        s.branchCode === activeBranchCode && s.status === 'PENDING_APPROVAL'
    );
    if (pendingSlots.length === 0) return;
    const target =
      pendingSlots.find((s) => s.id === selectedSwapSlotId) ?? pendingSlots[0];
    setShiftSlots((prev) =>
      prev.map((s) =>
        s.id === target.id
          ? {
              ...s,
              status: s.assignedEmployeeId ? 'CONFIRMED' : 'UNASSIGNED',
              claimCandidateId: null,
              claimCandidateName: null,
            }
          : s
      )
    );
    setManagerActionMsg(
      `Shift ${target.id} returned to original state/owner.`
    );
  };

  const handleVerifyEmployee = () => {
    const branchEmployees = allUsers.filter(
      (u) => u.role === 'employee' && u.branchCode === activeBranchCode
    );
    if (branchEmployees.length === 0) return;
    const target =
      branchEmployees.find((e) => e.id === selectedEmployeeForAction) ??
      branchEmployees[0];
    setAllUsers((prev) =>
      prev.map((u) =>
        u.id === target.id ? { ...u, verifiedByManager: true } : u
      )
    );
    setManagerActionMsg(`Employee ${target.fullName} verified in branch.`);
  };

  const handleCycleEmployeeSpecialty = () => {
    const branchEmployees = allUsers.filter(
      (u) => u.role === 'employee' && u.branchCode === activeBranchCode
    );
    if (branchEmployees.length === 0) return;
    const target =
      branchEmployees.find((e) => e.id === selectedEmployeeForAction) ??
      branchEmployees[0];
    const currentIdx = SPECIALTIES.indexOf(target.specialty ?? SPECIALTIES[0]);
    const nextSpec = SPECIALTIES[(currentIdx + 1) % SPECIALTIES.length];
    setAllUsers((prev) =>
      prev.map((u) =>
        u.id === target.id ? { ...u, specialty: nextSpec } : u
      )
    );
    setManagerActionMsg(
      `Specialty for ${target.fullName} changed to ${nextSpec}.`
    );
  };

  const handleRemoveEmployeeFromBranch = () => {
    const branchEmployees = allUsers.filter(
      (u) => u.role === 'employee' && u.branchCode === activeBranchCode
    );
    if (branchEmployees.length === 0) return;
    const target =
      branchEmployees.find((e) => e.id === selectedEmployeeForAction) ??
      branchEmployees[0];
    setAllUsers((prev) =>
      prev.map((u) =>
        u.id === target.id
          ? { ...u, branchCode: 'UNASSIGNED', verifiedByManager: false }
          : u
      )
    );
    setManagerActionMsg(`Employee ${target.fullName} removed from branch.`);
  };

  const handleExportTimesheet = () => {
    const branchEmployees = allUsers.filter(
      (u) => u.role === 'employee' && u.branchCode === activeBranchCode
    );
    if (branchEmployees.length === 0) return;
    const summary = branchEmployees
      .map((emp) => {
        const hrs = shiftSlots
          .filter((s) => s.assignedEmployeeId === emp.id)
          .reduce((acc, s) => acc + s.hoursDuration, 0);
        return `${emp.fullName} (${emp.specialty}): ${hrs}h`;
      })
      .join(' | ');
    setManagerActionMsg(`Monthly Timesheet Export: ${summary}`);
  };

  // ================= EMPLOYEE HANDLERS =================
  // Block 1: Update Employee Profile, Specialty, Hourly Rate, Branch Code
  const handleEmployeeUpdateProfile = () => {
    if (!registeredUser) return;
    const nameParts = empFullNameEdit.trim().split(/\s+/).filter(Boolean);
    if (nameParts.length < 2) {
      setEmpProfileMsg(
        'Error: Please enter your full name (at least first and last name).'
      );
      return;
    }
    if (!empSpecialtyEdit) {
      setEmpProfileMsg('Error: Please select a specialty.');
      return;
    }
    if (empBranchCodeEdit.trim().length < 3) {
      setEmpProfileMsg(
        'Error: Please enter a valid branch code (min 3 characters).'
      );
      return;
    }
    const parsedRate =
      empHourlyRateEdit.trim() === '' ? 0 : Number(empHourlyRateEdit);
    if (!Number.isFinite(parsedRate) || parsedRate < 0) {
      setEmpProfileMsg('Error: Hourly rate must be a non-negative number.');
      return;
    }

    const newCode = empBranchCodeEdit.trim().toUpperCase();
    const codeChanged = newCode !== registeredUser.branchCode;
    const updatedUser: RegisteredUser = {
      ...registeredUser,
      fullName: empFullNameEdit.trim(),
      specialty: empSpecialtyEdit,
      hourlyRate: parsedRate,
      branchCode: newCode,
      verifiedByManager: codeChanged
        ? false
        : registeredUser.verifiedByManager,
    };
    syncUserState(updatedUser);
    setShiftSlots((prev) =>
      prev.map((s) =>
        s.assignedEmployeeId === updatedUser.id
          ? { ...s, assignedEmployeeName: updatedUser.fullName }
          : s
      )
    );
    setEmpProfileMsg(
      `Profile saved: Name = ${updatedUser.fullName}, Specialty = ${empSpecialtyEdit}, Branch = ${newCode}, Hourly Rate = ${parsedRate}.`
    );
  };

  // Block 2: Save Availability, Max Weekly Hours, Push Preferences & Unavailability Dates
  const handleEmployeeSavePreferences = () => {
    if (!registeredUser) return;
    const maxHrs = Number(empDesiredMaxHours);
    if (!Number.isFinite(maxHrs) || maxHrs <= 0 || maxHrs > 168) {
      setEmpPrefsMsg(
        'Error: Please enter a valid Desired Max Weekly Hours value (1-168).'
      );
      return;
    }
    const updatedUser: RegisteredUser = {
      ...registeredUser,
      availableForSwaps: empAvailableForSwaps,
      desiredMaxWeeklyHours: maxHrs,
      notifyOnlyMySpecialty: empNotifyOnlyMySpecialty,
    };
    syncUserState(updatedUser);
    setEmpPrefsMsg(
      `Preferences saved: Status = ${
        empAvailableForSwaps ? 'Available' : 'Do Not Disturb'
      }, Max Weekly Hours = ${maxHrs}h, Push Filter = ${
        empNotifyOnlyMySpecialty ? 'Only My Specialty' : 'All Shifts'
      }.`
    );
  };

  const handleAddUnavailabilityDate = () => {
    if (!registeredUser) return;
    const dateVal = unavailabilityDateInput.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateVal)) {
      setEmpPrefsMsg(
        'Error: Please enter unavailability date in YYYY-MM-DD format.'
      );
      return;
    }
    const currentDates = registeredUser.unavailableDates ?? [];
    if (currentDates.includes(dateVal)) {
      setEmpPrefsMsg(`Date ${dateVal} is already marked as unavailable.`);
      return;
    }
    const updatedUser: RegisteredUser = {
      ...registeredUser,
      unavailableDates: [...currentDates, dateVal].sort(),
    };
    syncUserState(updatedUser);
    setEmpPrefsMsg(`Added unavailable date (time-off): ${dateVal}`);
  };

  const handleRemoveUnavailabilityDate = (dateVal: string) => {
    if (!registeredUser) return;
    const currentDates = registeredUser.unavailableDates ?? [];
    const updatedUser: RegisteredUser = {
      ...registeredUser,
      unavailableDates: currentDates.filter((d) => d !== dateVal),
    };
    syncUserState(updatedUser);
    setEmpPrefsMsg(`Removed unavailable date: ${dateVal}`);
  };

  // Block 3 & 4: Employee Shift Self-Scheduling & Shift Actions
  const handleEmployeeAddOwnShift = () => {
    if (!registeredUser) return;
    const d = empNewShiftDate.trim();
    const st = empNewShiftStart.trim();
    const et = empNewShiftEnd.trim();

    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) {
      setEmpNewShiftError('Please enter a valid date (YYYY-MM-DD).');
      return;
    }
    if (parseMinutes(st) === null || parseMinutes(et) === null) {
      setEmpNewShiftError(
        'Please enter valid start and end times in HH:MM format (e.g. 09:00 and 17:00).'
      );
      return;
    }

    // Check overlap with existing employee shifts
    const myShifts = shiftSlots.filter(
      (s) => s.assignedEmployeeId === registeredUser.id
    );
    const overlapping = myShifts.find(
      (s) => s.date === d && isTimeRangeOverlapping(s.startTime, s.endTime, st, et)
    );
    if (overlapping) {
      setEmpNewShiftError(
        `Conflict: Overlaps with your existing shift [${overlapping.id}] on ${d} (${overlapping.startTime}-${overlapping.endTime}).`
      );
      return;
    }

    const duration = calculateHoursDuration(st, et);
    const currentHours = myShifts.reduce((acc, s) => acc + s.hoursDuration, 0);
    const branchMax =
      branches[registeredUser.branchCode]?.maxWeeklyHours ?? 40;
    const personalMax = registeredUser.desiredMaxWeeklyHours ?? 40;
    const effectiveMax = Math.min(branchMax, personalMax);

    if (currentHours + duration > effectiveMax) {
      setEmpNewShiftError(
        `Labor Limit Exceeded: Adding ${duration}h exceeds your weekly limit (${currentHours}h + ${duration}h > ${effectiveMax}h).`
      );
      return;
    }

    setEmpNewShiftError('');
    const newShift: ShiftSlot = {
      id: `SHF-${Date.now()}`,
      branchCode: registeredUser.branchCode,
      date: d,
      startTime: st,
      endTime: et,
      hoursDuration: duration,
      requiredSpecialty: registeredUser.specialty ?? 'Barista',
      status: 'CONFIRMED',
      assignedEmployeeId: registeredUser.id,
      assignedEmployeeName: registeredUser.fullName,
      claimCandidateId: null,
      claimCandidateName: null,
      shiftNote: empNewShiftNote.trim() || undefined,
      checkedIn: false,
      checkedOut: false,
      createdAt: new Date().toISOString(),
    };

    setShiftSlots((prev) => [...prev, newShift]);
    setSelectedEmployeeShiftId(newShift.id);
    setSelectedCalendarDate(d);
    setEmpNewShiftStart('');
    setEmpNewShiftEnd('');
    setEmpNewShiftNote('');
    pushNotification(
      registeredUser.branchCode,
      'SHIFT_CREATED',
      `${registeredUser.fullName} added shift [${newShift.id}] on ${d} (${st}-${et}, ${duration}h).`,
      registeredUser.specialty
    );
    setEmpShiftActionMsg(
      `Shift [${newShift.id}] on ${d} (${st}-${et}) added to your schedule.`
    );
  };

  const handleEmployeeRequestSwap = (slotId: string) => {
    if (!registeredUser) return;
    const target = shiftSlots.find((s) => s.id === slotId);
    if (!target) return;

    const reasonText =
      swapReasonInput.trim() || 'Personal schedule change';
    setShiftSlots((prev) =>
      prev.map((s) =>
        s.id === slotId &&
        s.assignedEmployeeId === registeredUser.id &&
        (s.status === 'CONFIRMED' || s.status === 'SWAPPED')
          ? {
              ...s,
              status: 'SWAP_REQUESTED',
              swapReason: reasonText,
              swapUrgency: swapUrgencyInput,
            }
          : s
      )
    );
    pushNotification(
      registeredUser.branchCode,
      'SWAP_REQUESTED',
      `[${swapUrgencyInput.toUpperCase()}] ${registeredUser.fullName} requested a swap for ${target.date} (${target.startTime}-${target.endTime}, ${target.requiredSpecialty}). Reason: ${reasonText}`,
      target.requiredSpecialty
    );
    setEmpShiftActionMsg(
      `SWAP_REQUESTED created for shift ${slotId} (Urgency: ${swapUrgencyInput}, Reason: "${reasonText}"). Published to Open Shift Market.`
    );
  };

  const handleEmployeeCancelSwapRequest = (slotId: string) => {
    if (!registeredUser) return;
    setShiftSlots((prev) =>
      prev.map((s) =>
        s.id === slotId &&
        s.assignedEmployeeId === registeredUser.id &&
        s.status === 'SWAP_REQUESTED'
          ? {
              ...s,
              status: 'CONFIRMED',
              swapReason: undefined,
              swapUrgency: undefined,
            }
          : s
      )
    );
    setEmpShiftActionMsg(
      `Swap request cancelled for shift ${slotId}. Status restored to CONFIRMED.`
    );
  };

  const handleEmployeeCheckIn = (slotId: string) => {
    if (!registeredUser) return;
    const timestamp = new Date().toISOString();
    setShiftSlots((prev) =>
      prev.map((s) =>
        s.id === slotId && s.assignedEmployeeId === registeredUser.id
          ? { ...s, checkedIn: true, checkedInAt: timestamp }
          : s
      )
    );
    pushNotification(
      registeredUser.branchCode,
      'SHIFT_CHECK_IN',
      `${registeredUser.fullName} checked in for shift ${slotId} at ${timestamp}.`,
      registeredUser.specialty
    );
    setEmpShiftActionMsg(`Checked in for shift ${slotId} at ${timestamp}.`);
  };

  const handleEmployeeCheckOut = (slotId: string) => {
    if (!registeredUser) return;
    const timestamp = new Date().toISOString();
    setShiftSlots((prev) =>
      prev.map((s) =>
        s.id === slotId &&
        s.assignedEmployeeId === registeredUser.id &&
        s.checkedIn
          ? {
              ...s,
              checkedOut: true,
              checkedOutAt: timestamp,
              status: 'COMPLETED',
            }
          : s
      )
    );
    pushNotification(
      registeredUser.branchCode,
      'SHIFT_CHECK_OUT',
      `${registeredUser.fullName} completed and checked out of shift ${slotId} at ${timestamp}.`,
      registeredUser.specialty
    );
    setEmpShiftActionMsg(
      `Checked out and completed shift ${slotId} at ${timestamp}.`
    );
  };

  // Block 5: Open Shift Market — Post Open Branch Slot & Claim / Withdraw / Finalize
  const handlePostOpenMarketSlotFromEmployeePanel = () => {
    if (!registeredUser) return;
    const d = peerOfferDate.trim();
    const st = peerOfferStart.trim();
    const et = peerOfferEnd.trim();
    const spec = peerOfferSpecialty || registeredUser.specialty || 'Barista';

    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) {
      setPeerOfferError('Please enter a valid date (YYYY-MM-DD).');
      return;
    }
    if (parseMinutes(st) === null || parseMinutes(et) === null) {
      setPeerOfferError(
        'Please enter valid start and end times in HH:MM format.'
      );
      return;
    }

    setPeerOfferError('');
    const duration = calculateHoursDuration(st, et);
    const openSlot: ShiftSlot = {
      id: `MKT-${Date.now()}`,
      branchCode: registeredUser.branchCode,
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
      checkedIn: false,
      checkedOut: false,
      createdAt: new Date().toISOString(),
    };

    setShiftSlots((prev) => [...prev, openSlot]);
    setPeerOfferStart('');
    setPeerOfferEnd('');
    pushNotification(
      registeredUser.branchCode,
      'SWAP_REQUESTED',
      `New open shift [${openSlot.id}] available on ${d} (${st}-${et}, ${duration}h) for ${spec}.`,
      spec
    );
    setEmpShiftActionMsg(
      `Open shift [${openSlot.id}] (${d} ${st}-${et}, ${spec}) added to branch Open Shift Market.`
    );
  };

  const handleEmployeeClaimMarketShift = (slot: ShiftSlot) => {
    if (!registeredUser) return;
    if (!empAvailableForSwaps) {
      setEmpShiftActionMsg(
        'Blocked: Your status is set to Do Not Disturb (Unavailable).'
      );
      return;
    }

    // 1. Unavailability / Blackout Date check
    const unavailableDates = registeredUser.unavailableDates ?? [];
    if (unavailableDates.includes(slot.date)) {
      setEmpShiftActionMsg(
        `Blocked: Date ${slot.date} is in your Personal Unavailability / Time-Off list.`
      );
      return;
    }

    // 2. Role/Specialty check
    if (slot.requiredSpecialty !== registeredUser.specialty) {
      setEmpShiftActionMsg(
        `Blocked: Shift requires ${slot.requiredSpecialty}, your specialty is ${registeredUser.specialty}.`
      );
      return;
    }

    // 3. Overlapping shift check
    const myAssignedShifts = shiftSlots.filter(
      (s) => s.assignedEmployeeId === registeredUser.id
    );
    const overlapping = myAssignedShifts.find(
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
    if (overlapping) {
      setEmpShiftActionMsg(
        `Blocked: You already have an overlapping shift [${overlapping.id}] on ${slot.date} (${overlapping.startTime}-${overlapping.endTime}).`
      );
      return;
    }

    // 4. Labor limit check
    const currentHours = myAssignedShifts.reduce(
      (acc, s) => acc + s.hoursDuration,
      0
    );
    const branchLimit =
      branches[registeredUser.branchCode]?.maxWeeklyHours ?? 40;
    const personalLimit = registeredUser.desiredMaxWeeklyHours ?? 40;
    const effectiveLimit = Math.min(branchLimit, personalLimit);

    if (currentHours + slot.hoursDuration > effectiveLimit) {
      setEmpShiftActionMsg(
        `Blocked by Labor Limit: Claiming this ${slot.hoursDuration}h shift exceeds your weekly limit (${currentHours}h + ${slot.hoursDuration}h > ${effectiveLimit}h).`
      );
      return;
    }

    const branchConfig = branches[registeredUser.branchCode];
    const isAutoApprove = branchConfig?.approvalMode === 'auto';

    if (isAutoApprove) {
      setShiftSlots((prev) =>
        prev.map((s) =>
          s.id === slot.id
            ? {
                ...s,
                status: 'SWAPPED',
                assignedEmployeeId: registeredUser.id,
                assignedEmployeeName: registeredUser.fullName,
                claimCandidateId: null,
                claimCandidateName: null,
              }
            : s
        )
      );
      setSelectedEmployeeShiftId(slot.id);
      pushNotification(
        registeredUser.branchCode,
        'SWAP_APPROVED',
        `Shift ${slot.id} claimed by ${registeredUser.fullName} and AUTO-APPROVED.`,
        slot.requiredSpecialty
      );
      setEmpShiftActionMsg(
        `Shift ${slot.id} claimed and AUTO-APPROVED! Added to your schedule.`
      );
    } else {
      setShiftSlots((prev) =>
        prev.map((s) =>
          s.id === slot.id
            ? {
                ...s,
                status: 'PENDING_APPROVAL',
                claimCandidateId: registeredUser.id,
                claimCandidateName: registeredUser.fullName,
              }
            : s
        )
      );
      pushNotification(
        registeredUser.branchCode,
        'SHIFT_CLAIMED',
        `${registeredUser.fullName} claimed shift ${slot.id} (${slot.date} ${slot.startTime}-${slot.endTime}). Status: PENDING_APPROVAL.`,
        slot.requiredSpecialty
      );
      setEmpShiftActionMsg(
        `Shift ${slot.id} claimed (Status: PENDING_APPROVAL).`
      );
    }
  };

  const handleEmployeeConfirmPendingClaim = (slotId: string) => {
    if (!registeredUser) return;
    setShiftSlots((prev) =>
      prev.map((s) =>
        s.id === slotId && s.claimCandidateId === registeredUser.id
          ? {
              ...s,
              status: 'SWAPPED',
              assignedEmployeeId: registeredUser.id,
              assignedEmployeeName: registeredUser.fullName,
              claimCandidateId: null,
              claimCandidateName: null,
            }
          : s
      )
    );
    setSelectedEmployeeShiftId(slotId);
    pushNotification(
      registeredUser.branchCode,
      'SWAP_APPROVED',
      `Claim on shift ${slotId} finalized and added to ${registeredUser.fullName}'s schedule.`,
      registeredUser.specialty
    );
    setEmpShiftActionMsg(
      `Claim on shift ${slotId} finalized! Shift is now assigned to you.`
    );
  };

  const handleEmployeeWithdrawClaim = (slotId: string) => {
    if (!registeredUser) return;
    setShiftSlots((prev) =>
      prev.map((s) =>
        s.id === slotId && s.claimCandidateId === registeredUser.id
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
      registeredUser.branchCode,
      'CLAIM_WITHDRAWN',
      `${registeredUser.fullName} withdrew claim on shift ${slotId}.`,
      registeredUser.specialty
    );
    setEmpShiftActionMsg(`Your claim on shift ${slotId} has been withdrawn.`);
  };

  // Block 6: Notification Inbox handlers
  const handleMarkAllNotificationsRead = () => {
    if (!registeredUser) return;
    setNotifications((prev) =>
      prev.map((n) =>
        n.readByUserIds.includes(registeredUser.id)
          ? n
          : { ...n, readByUserIds: [...n.readByUserIds, registeredUser.id] }
      )
    );
  };

  const handleClearBranchNotifications = () => {
    if (!registeredUser) return;
    setNotifications((prev) =>
      prev.filter((n) => n.branchCode !== registeredUser.branchCode)
    );
  };

  // Block 7: Generate Personal Timesheet & Earnings Report
  const handleGeneratePersonalTimesheet = () => {
    if (!registeredUser) return;
    const myShifts = shiftSlots.filter(
      (s) => s.assignedEmployeeId === registeredUser.id
    );
    const totalHours = myShifts.reduce((acc, s) => acc + s.hoursDuration, 0);
    const completedHours = myShifts
      .filter((s) => s.checkedOut || s.status === 'COMPLETED')
      .reduce((acc, s) => acc + s.hoursDuration, 0);
    const rate = registeredUser.hourlyRate ?? 0;
    const projectedPay = Math.round(totalHours * rate * 100) / 100;
    const completedPay = Math.round(completedHours * rate * 100) / 100;

    const lines = [
      `TIMESHEET REPORT FOR ${registeredUser.fullName} (${registeredUser.specialty})`,
      `Branch: ${registeredUser.branchCode} | Generated: ${new Date().toISOString()}`,
      `Total Scheduled Shifts: ${myShifts.length} | Total Scheduled Hours: ${totalHours}h`,
      `Completed (Checked-Out) Hours: ${completedHours}h`,
      `Hourly Rate: ${rate} | Projected Earnings: ${projectedPay} | Earned (Completed): ${completedPay}`,
      ...myShifts.map(
        (s) =>
          `* [${s.id}] ${s.date} ${s.startTime}-${s.endTime} (${s.hoursDuration}h) | Status: ${s.status} | In: ${
            s.checkedIn ? 'Yes' : 'No'
          } | Out: ${s.checkedOut ? 'Yes' : 'No'}`
      ),
    ];
    setTimesheetReportText(lines.join('\n'));
  };

  const handleLogout = () => {
    setRegisteredUser(null);
    setPassword('');
    setConfirmPassword('');
    setErrors([]);
  };

  // ================= POST-REGISTRATION VIEWS =================
  if (registeredUser) {
    const calendarWeeks = buildCalendarWeeks(calendarYear, calendarMonth);

    // ================= FULL EMPLOYEE FUNCTIONALITY (NO STYLES, NO MOCKS) =================
    if (registeredUser.role === 'employee') {
      const connectedBranch = branches[registeredUser.branchCode];
      const myShifts = shiftSlots.filter(
        (s) => s.assignedEmployeeId === registeredUser.id
      );
      const myShiftsOnSelectedDate = myShifts.filter(
        (s) => s.date === selectedCalendarDate
      );
      const activeSelectedShift =
        myShifts.find((s) => s.id === selectedEmployeeShiftId) ??
        myShifts[0] ??
        null;

      const myAssignedHours = myShifts.reduce(
        (acc, s) => acc + s.hoursDuration,
        0
      );
      const myCompletedHours = myShifts
        .filter((s) => s.checkedOut || s.status === 'COMPLETED')
        .reduce((acc, s) => acc + s.hoursDuration, 0);
      const branchMaxHours = connectedBranch?.maxWeeklyHours ?? 40;
      const effectiveMaxHours = Math.min(
        branchMaxHours,
        registeredUser.desiredMaxWeeklyHours ?? 40
      );
      const remainingWeeklyHours = Math.max(
        0,
        Math.round((effectiveMaxHours - myAssignedHours) * 10) / 10
      );
      const hourlyRate = registeredUser.hourlyRate ?? 0;
      const projectedEarnings =
        Math.round(myAssignedHours * hourlyRate * 100) / 100;
      const completedEarnings =
        Math.round(myCompletedHours * hourlyRate * 100) / 100;

      // Open market shifts in the employee's branch (either unassigned open slots or colleague swap requests)
      const allBranchMarketShifts = shiftSlots.filter(
        (s) =>
          s.branchCode === registeredUser.branchCode &&
          s.assignedEmployeeId !== registeredUser.id &&
          (s.status === 'OPEN_MARKET' || s.status === 'SWAP_REQUESTED')
      );

      const visibleMarketShifts = marketFilterOnlyMySpecialty
        ? allBranchMarketShifts.filter(
            (s) => s.requiredSpecialty === registeredUser.specialty
          )
        : allBranchMarketShifts;

      // Claims made by this employee awaiting approval
      const myPendingClaims = shiftSlots.filter(
        (s) =>
          s.branchCode === registeredUser.branchCode &&
          s.claimCandidateId === registeredUser.id &&
          s.status === 'PENDING_APPROVAL'
      );

      // Own shifts currently requested for swap
      const myOwnSwapRequests = myShifts.filter(
        (s) =>
          s.status === 'SWAP_REQUESTED' || s.status === 'PENDING_APPROVAL'
      );

      // Employee notifications filtered by branch and push preference
      const myNotifications = notifications.filter((n) => {
        if (n.branchCode !== registeredUser.branchCode) return false;
        if (
          registeredUser.notifyOnlyMySpecialty &&
          n.targetSpecialty &&
          n.targetSpecialty !== registeredUser.specialty
        ) {
          return false;
        }
        return true;
      });
      const unreadNotificationsCount = myNotifications.filter(
        (n) => !n.readByUserIds.includes(registeredUser.id)
      ).length;

      return (
        <ScrollView style={{ padding: 16, marginTop: 24 }}>
          <Text>EMPLOYEE CONTROL PANEL</Text>
          <Text>You are registered with the following data:</Text>
          <Text>Full Name: {registeredUser.fullName}</Text>
          <Text>Email: {registeredUser.email}</Text>
          <Text>Role: Employee</Text>
          <Text>Specialty: {registeredUser.specialty}</Text>
          <Text>Branch Code: {registeredUser.branchCode}</Text>
          <Text>Hourly Rate: {hourlyRate}</Text>
          <Text>Password Salt: {registeredUser.passwordSalt}</Text>
          <Text>Password Hash: {registeredUser.passwordHash}</Text>
          <Text>Registered At: {registeredUser.createdAt}</Text>

          <Text> </Text>
          <Text>--------------------------------------------------</Text>
          <Text>1. EMPLOYEE PROFILE, SPECIALTY & BRANCH CONNECTION</Text>
          <Text>
            Branch Status:{' '}
            {connectedBranch
              ? `Connected to "${connectedBranch.branchName}" (${connectedBranch.branchAddress}, Hours: ${connectedBranch.branchHours})`
              : `Standalone Branch Code "${registeredUser.branchCode}" (No manager account linked yet)`}
          </Text>
          <Text>
            Verification Status:{' '}
            {registeredUser.verifiedByManager
              ? 'Verified by Branch Manager'
              : 'Active Employee (Unverified by Manager)'}
          </Text>

          <Text>Edit Full Name:</Text>
          <TextInput
            style={{ borderWidth: 1, padding: 4 }}
            value={empFullNameEdit}
            onChangeText={setEmpFullNameEdit}
          />

          <Text>Change Specialty (Selected: {empSpecialtyEdit}):</Text>
          {SPECIALTIES.map((spec) => (
            <Button
              key={spec}
              title={`Select Specialty: ${spec}`}
              onPress={() => setEmpSpecialtyEdit(spec)}
            />
          ))}

          <Text>Branch Invite Code:</Text>
          <TextInput
            style={{ borderWidth: 1, padding: 4 }}
            value={empBranchCodeEdit}
            onChangeText={setEmpBranchCodeEdit}
          />

          <Text>Hourly Pay Rate (for earnings calculation):</Text>
          <TextInput
            style={{ borderWidth: 1, padding: 4 }}
            keyboardType="numeric"
            value={empHourlyRateEdit}
            onChangeText={setEmpHourlyRateEdit}
          />

          <Button
            title="Save Employee Profile & Branch Connection"
            onPress={handleEmployeeUpdateProfile}
          />
          {empProfileMsg !== '' && <Text>{empProfileMsg}</Text>}

          <Text> </Text>
          <Text>--------------------------------------------------</Text>
          <Text>
            2. AVAILABILITY, TIME-OFF DATES & PUSH NOTIFICATION PREFERENCES
          </Text>
          <Text>
            Swap Availability Status:{' '}
            {empAvailableForSwaps
              ? 'Available for Swaps (Receiving Shift Offers)'
              : 'Do Not Disturb (Unavailable)'}
          </Text>
          <Button
            title="Set Status: Available for Swaps"
            onPress={() => setEmpAvailableForSwaps(true)}
          />
          <Button
            title="Set Status: Do Not Disturb (Unavailable)"
            onPress={() => setEmpAvailableForSwaps(false)}
          />

          <Text>Desired Max Weekly Hours:</Text>
          <TextInput
            style={{ borderWidth: 1, padding: 4 }}
            keyboardType="numeric"
            value={empDesiredMaxHours}
            onChangeText={setEmpDesiredMaxHours}
          />

          <Text>
            Push Notification Filter:{' '}
            {empNotifyOnlyMySpecialty
              ? `Only My Specialty (${registeredUser.specialty})`
              : 'All Branch Open Shifts'}
          </Text>
          <Button
            title="Push Filter: Only My Specialty"
            onPress={() => setEmpNotifyOnlyMySpecialty(true)}
          />
          <Button
            title="Push Filter: All Branch Open Shifts"
            onPress={() => setEmpNotifyOnlyMySpecialty(false)}
          />

          <Button
            title="Save Availability & Notification Preferences"
            onPress={handleEmployeeSavePreferences}
          />

          <Text> </Text>
          <Text>
            Personal Unavailable / Time-Off Dates (
            {(registeredUser.unavailableDates ?? []).length}):
          </Text>
          <Text>Date (YYYY-MM-DD):</Text>
          <TextInput
            style={{ borderWidth: 1, padding: 4 }}
            value={unavailabilityDateInput}
            onChangeText={setUnavailabilityDateInput}
          />
          <Button
            title="Add Unavailability Date (Block Swaps on Date)"
            onPress={handleAddUnavailabilityDate}
          />
          {(registeredUser.unavailableDates ?? []).map((d) => (
            <View key={d}>
              <Text>- Unavailable on: {d}</Text>
              <Button
                title={`Remove Unavailability: ${d}`}
                onPress={() => handleRemoveUnavailabilityDate(d)}
              />
            </View>
          ))}
          {empPrefsMsg !== '' && <Text>{empPrefsMsg}</Text>}

          <Text> </Text>
          <Text>--------------------------------------------------</Text>
          <Text>
            3. ACTIVE / SELECTED SHIFT CONTROL, CHECK-IN/OUT & SWAP REQUEST
          </Text>
          {myShifts.length > 1 && (
            <View>
              <Text>Select One of Your Shifts to Manage:</Text>
              {myShifts.map((s) => (
                <Button
                  key={s.id}
                  title={`Select Shift [${s.id}] ${s.date} (${s.startTime}-${s.endTime}) [${s.status}]`}
                  onPress={() => setSelectedEmployeeShiftId(s.id)}
                />
              ))}
            </View>
          )}

          {activeSelectedShift ? (
            <View>
              <Text>
                Selected Shift [{activeSelectedShift.id}]: Date{' '}
                {activeSelectedShift.date} | Time{' '}
                {activeSelectedShift.startTime} - {activeSelectedShift.endTime}{' '}
                ({activeSelectedShift.hoursDuration}h)
              </Text>
              <Text>
                Specialty: {activeSelectedShift.requiredSpecialty} | Status:{' '}
                {activeSelectedShift.status}
              </Text>
              {activeSelectedShift.shiftNote && (
                <Text>Shift Note: {activeSelectedShift.shiftNote}</Text>
              )}
              {activeSelectedShift.swapReason && (
                <Text>
                  Swap Request Reason: {activeSelectedShift.swapReason} (Urgency:{' '}
                  {activeSelectedShift.swapUrgency})
                </Text>
              )}
              <Text>
                Check-In:{' '}
                {activeSelectedShift.checkedIn
                  ? `Yes (${activeSelectedShift.checkedInAt})`
                  : 'No'}{' '}
                | Check-Out:{' '}
                {activeSelectedShift.checkedOut
                  ? `Yes (${activeSelectedShift.checkedOutAt})`
                  : 'No'}
              </Text>
              {activeSelectedShift.claimCandidateName && (
                <Text>
                  Claimed by Colleague: {activeSelectedShift.claimCandidateName}{' '}
                  (Awaiting Approval)
                </Text>
              )}
            </View>
          ) : (
            <Text>
              No active shift in your schedule yet. Add your shift in Block 4 or
              claim an open shift in Block 5.
            </Text>
          )}

          <Text> </Text>
          <Text>Swap Request Options (Reason & Urgency):</Text>
          <Text>Swap Reason / Comment for Colleagues & Manager:</Text>
          <TextInput
            style={{ borderWidth: 1, padding: 4 }}
            value={swapReasonInput}
            onChangeText={setSwapReasonInput}
          />
          <Text>Selected Swap Urgency: {swapUrgencyInput}</Text>
          <Button
            title="Set Urgency: Normal"
            onPress={() => setSwapUrgencyInput('Normal')}
          />
          <Button
            title="Set Urgency: Urgent"
            onPress={() => setSwapUrgencyInput('Urgent')}
          />

          <Button
            title="Request Shift Swap / Publish to Market"
            onPress={() =>
              activeSelectedShift &&
              handleEmployeeRequestSwap(activeSelectedShift.id)
            }
            disabled={
              !activeSelectedShift ||
              (activeSelectedShift.status !== 'CONFIRMED' &&
                activeSelectedShift.status !== 'SWAPPED')
            }
          />
          <Button
            title="Cancel Swap Request"
            onPress={() =>
              activeSelectedShift &&
              handleEmployeeCancelSwapRequest(activeSelectedShift.id)
            }
            disabled={
              !activeSelectedShift ||
              activeSelectedShift.status !== 'SWAP_REQUESTED'
            }
          />
          <Button
            title="Confirm Check-In (Start Shift)"
            onPress={() =>
              activeSelectedShift &&
              handleEmployeeCheckIn(activeSelectedShift.id)
            }
            disabled={!activeSelectedShift || activeSelectedShift.checkedIn}
          />
          <Button
            title="Confirm Check-Out (Complete Shift)"
            onPress={() =>
              activeSelectedShift &&
              handleEmployeeCheckOut(activeSelectedShift.id)
            }
            disabled={
              !activeSelectedShift ||
              !activeSelectedShift.checkedIn ||
              activeSelectedShift.checkedOut
            }
          />
          {empShiftActionMsg !== '' && <Text>{empShiftActionMsg}</Text>}

          <Text> </Text>
          <Text>--------------------------------------------------</Text>
          <Text>4. PERSONAL SHIFT CALENDAR & SELF-SCHEDULING</Text>
          <Text>
            Calendar Month: {MONTH_NAMES[calendarMonth]} {calendarYear}
          </Text>
          <View style={{ flexDirection: 'row' }}>
            <Button title="Prev Month" onPress={handlePrevMonth} />
            <Button title="Next Month" onPress={handleNextMonth} />
          </View>

          <Text>
            Click a day to view or add your shifts (number in brackets = your
            shifts on that date, ! = unavailable day):
          </Text>

          <View style={{ flexDirection: 'row' }}>
            {WEEK_DAYS.map((dayName) => (
              <View
                key={dayName}
                style={{ flex: 1, borderWidth: 1, padding: 4 }}
              >
                <Text>{dayName}</Text>
              </View>
            ))}
          </View>

          {calendarWeeks.map((week, weekIdx) => (
            <View key={weekIdx} style={{ flexDirection: 'row' }}>
              {week.map((dayNum, dayIdx) => {
                if (dayNum === null) {
                  return (
                    <View
                      key={`emp-empty-${dayIdx}`}
                      style={{ flex: 1, borderWidth: 1, padding: 4 }}
                    >
                      <Text>-</Text>
                    </View>
                  );
                }

                const dateStr = formatDateYMD(
                  calendarYear,
                  calendarMonth,
                  dayNum
                );
                const myCountForDay = myShifts.filter(
                  (s) => s.date === dateStr
                ).length;
                const isUnavailable = (
                  registeredUser.unavailableDates ?? []
                ).includes(dateStr);
                const isSelected = selectedCalendarDate === dateStr;
                const flag = isUnavailable ? '!' : '';
                const label = isSelected
                  ? `*${dayNum}${flag}* [${myCountForDay}]`
                  : `${dayNum}${flag} [${myCountForDay}]`;

                return (
                  <View
                    key={dateStr}
                    style={{ flex: 1, borderWidth: 1, padding: 2 }}
                  >
                    <Button
                      title={label}
                      onPress={() => handleSelectDay(dayNum)}
                    />
                  </View>
                );
              })}
            </View>
          ))}

          <Text> </Text>
          <Text>Selected Calendar Date: {selectedCalendarDate}</Text>
          <Text>
            My Assigned Shifts on {selectedCalendarDate} (
            {myShiftsOnSelectedDate.length}):
          </Text>
          {myShiftsOnSelectedDate.length === 0 ? (
            <Text>No shifts in your schedule on {selectedCalendarDate}.</Text>
          ) : (
            myShiftsOnSelectedDate.map((slot) => (
              <View key={slot.id}>
                <Text>
                  [{slot.id}] {slot.date} | {slot.startTime} - {slot.endTime} (
                  {slot.hoursDuration}h) | Specialty: {slot.requiredSpecialty} |
                  Status: {slot.status}
                </Text>
                <Button
                  title="Select This Shift for Active Controls"
                  onPress={() => setSelectedEmployeeShiftId(slot.id)}
                />
                <Button
                  title="Request Swap for This Shift"
                  onPress={() => handleEmployeeRequestSwap(slot.id)}
                  disabled={
                    slot.status !== 'CONFIRMED' && slot.status !== 'SWAPPED'
                  }
                />
                <Button
                  title="Cancel Swap Request for This Shift"
                  onPress={() => handleEmployeeCancelSwapRequest(slot.id)}
                  disabled={slot.status !== 'SWAP_REQUESTED'}
                />
                <Button
                  title="Remove Shift from My Schedule"
                  onPress={() => handleDeleteShiftSlot(slot.id)}
                />
                <Text> </Text>
              </View>
            ))
          )}

          <Text> </Text>
          <Text>Add Shift to My Schedule:</Text>
          <Text>Shift Date (YYYY-MM-DD):</Text>
          <TextInput
            style={{ borderWidth: 1, padding: 4 }}
            value={empNewShiftDate}
            onChangeText={setEmpNewShiftDate}
          />
          <Text>Start Time (HH:MM):</Text>
          <TextInput
            style={{ borderWidth: 1, padding: 4 }}
            value={empNewShiftStart}
            onChangeText={setEmpNewShiftStart}
          />
          <Text>End Time (HH:MM):</Text>
          <TextInput
            style={{ borderWidth: 1, padding: 4 }}
            value={empNewShiftEnd}
            onChangeText={setEmpNewShiftEnd}
          />
          <Text>Shift Note (optional):</Text>
          <TextInput
            style={{ borderWidth: 1, padding: 4 }}
            value={empNewShiftNote}
            onChangeText={setEmpNewShiftNote}
          />
          {empNewShiftError !== '' && <Text>Error: {empNewShiftError}</Text>}
          <Button
            title="Add Shift to My Schedule"
            onPress={handleEmployeeAddOwnShift}
          />

          <Text> </Text>
          <Text>--------------------------------------------------</Text>
          <Text>5. OPEN SHIFT MARKET (CLAIM & EXCHANGE SHIFTS)</Text>
          <Text>
            Market View Filter:{' '}
            {marketFilterOnlyMySpecialty
              ? `Matching My Specialty (${registeredUser.specialty})`
              : 'All Open Shifts in Branch'}
          </Text>
          <Button
            title="Filter: Matching My Specialty"
            onPress={() => setMarketFilterOnlyMySpecialty(true)}
          />
          <Button
            title="Filter: All Open Shifts in Branch"
            onPress={() => setMarketFilterOnlyMySpecialty(false)}
          />

          <Text> </Text>
          <Text>
            Available Open Shifts in Branch {registeredUser.branchCode} (
            {visibleMarketShifts.length}):
          </Text>
          {visibleMarketShifts.length === 0 ? (
            <Text>
              No open shifts matching current filter in branch{' '}
              {registeredUser.branchCode}. You can post an open branch shift
              offer below.
            </Text>
          ) : (
            visibleMarketShifts.map((slot) => (
              <View key={slot.id}>
                <Text>
                  [{slot.id}] Date: {slot.date} | Time: {slot.startTime} -{' '}
                  {slot.endTime} ({slot.hoursDuration}h) | Specialty:{' '}
                  {slot.requiredSpecialty} | Source:{' '}
                  {slot.assignedEmployeeName
                    ? `Swap from ${slot.assignedEmployeeName} (${
                        slot.swapUrgency ?? 'Normal'
                      }: ${slot.swapReason ?? 'No reason'})`
                    : 'Open Branch Slot'}
                </Text>
                <Button
                  title="Claim Open Shift (Take Shift)"
                  onPress={() => handleEmployeeClaimMarketShift(slot)}
                />
                <Text> </Text>
              </View>
            ))
          )}

          <Text> </Text>
          <Text>Post Open Branch Shift Offer to Market:</Text>
          <Text>Offer Date (YYYY-MM-DD):</Text>
          <TextInput
            style={{ borderWidth: 1, padding: 4 }}
            value={peerOfferDate}
            onChangeText={setPeerOfferDate}
          />
          <Text>Start Time (HH:MM):</Text>
          <TextInput
            style={{ borderWidth: 1, padding: 4 }}
            value={peerOfferStart}
            onChangeText={setPeerOfferStart}
          />
          <Text>End Time (HH:MM):</Text>
          <TextInput
            style={{ borderWidth: 1, padding: 4 }}
            value={peerOfferEnd}
            onChangeText={setPeerOfferEnd}
          />
          <Text>
            Required Specialty for Open Shift:{' '}
            {peerOfferSpecialty || registeredUser.specialty}
          </Text>
          {SPECIALTIES.map((spec) => (
            <Button
              key={spec}
              title={`Offer Specialty: ${spec}`}
              onPress={() => setPeerOfferSpecialty(spec)}
            />
          ))}
          {peerOfferError !== '' && <Text>Error: {peerOfferError}</Text>}
          <Button
            title="Post Open Shift to Branch Market"
            onPress={handlePostOpenMarketSlotFromEmployeePanel}
          />

          <Text> </Text>
          <Text>--------------------------------------------------</Text>
          <Text>6. PUSH NOTIFICATION INBOX & REAL-TIME ACTIVITY FEED</Text>
          <Text>
            Notifications for Branch {registeredUser.branchCode}:{' '}
            {myNotifications.length} total ({unreadNotificationsCount} unread)
          </Text>
          <Button
            title="Mark All Notifications as Read"
            onPress={handleMarkAllNotificationsRead}
            disabled={unreadNotificationsCount === 0}
          />
          <Button
            title="Clear Notification Inbox"
            onPress={handleClearBranchNotifications}
            disabled={myNotifications.length === 0}
          />
          {myNotifications.length === 0 ? (
            <Text>No notifications yet.</Text>
          ) : (
            myNotifications.map((n) => {
              const isRead = n.readByUserIds.includes(registeredUser.id);
              return (
                <Text key={n.id}>
                  [{isRead ? 'READ' : 'UNREAD'}] [{n.type}] {n.message} (
                  {n.createdAt})
                </Text>
              );
            })
          )}

          <Text> </Text>
          <Text>--------------------------------------------------</Text>
          <Text>
            7. MY SWAP REQUESTS, WORKED HOURS & EARNINGS CALCULATOR
          </Text>
          <Text>Total Scheduled Shifts: {myShifts.length}</Text>
          <Text>
            Scheduled Hours This Week: {myAssignedHours}h / {effectiveMaxHours}h
            limit (Remaining before limit: {remainingWeeklyHours}h)
          </Text>
          <Text>Completed (Checked-Out) Worked Hours: {myCompletedHours}h</Text>
          <Text>
            Estimated Earnings (Rate {hourlyRate}/h): Projected ={' '}
            {projectedEarnings} | Completed = {completedEarnings}
          </Text>
          <Text>
            My Active Outgoing Swap Requests: {myOwnSwapRequests.length}
          </Text>
          <Text>
            My Pending Claims on Market Shifts: {myPendingClaims.length}
          </Text>

          {myPendingClaims.map((claim) => (
            <View key={claim.id}>
              <Text>
                Pending Claim [{claim.id}]: {claim.date} ({claim.startTime} -{' '}
                {claim.endTime}, {claim.hoursDuration}h) — Status:{' '}
                {claim.status}
              </Text>
              <Button
                title={`Confirm & Add Claimed Shift ${claim.id} to My Schedule`}
                onPress={() => handleEmployeeConfirmPendingClaim(claim.id)}
              />
              <Button
                title={`Withdraw My Claim for ${claim.id}`}
                onPress={() => handleEmployeeWithdrawClaim(claim.id)}
              />
            </View>
          ))}

          <Button
            title="Generate & View Personal Timesheet Report"
            onPress={handleGeneratePersonalTimesheet}
          />
          {timesheetReportText !== '' && <Text>{timesheetReportText}</Text>}

          <Text> </Text>
          <Text>--------------------------------------------------</Text>
          <Text>8. ACCOUNT & SESSION</Text>
          <Button
            title="Logout / Back to Registration"
            onPress={handleLogout}
          />
          <Text> </Text>
        </ScrollView>
      );
    }

    // ================= FULL MANAGER FUNCTIONALITY (NO STYLES, NO MOCKS) =================
    const branchShiftSlots = shiftSlots.filter(
      (s) => s.branchCode === activeBranchCode
    );
    const slotsForSelectedDate = branchShiftSlots.filter(
      (s) => s.date === selectedCalendarDate
    );
    const branchEmployees = allUsers.filter(
      (u) => u.role === 'employee' && u.branchCode === activeBranchCode
    );
    const incomingSwapRequests = branchShiftSlots.filter(
      (s) => s.status === 'PENDING_APPROVAL'
    );

    const registeredEmployeesCount = branchEmployees.length;
    const incomingSwapRequestsCount = incomingSwapRequests.length;

    return (
      <ScrollView style={{ padding: 16, marginTop: 24 }}>
        <Text>MANAGER CONTROL PANEL</Text>
        <Text>You are registered with the following data:</Text>
        <Text>Full Name: {registeredUser.fullName}</Text>
        <Text>Email: {registeredUser.email}</Text>
        <Text>Role: Manager</Text>
        <Text>Password Salt: {registeredUser.passwordSalt}</Text>
        <Text>Password Hash: {registeredUser.passwordHash}</Text>
        <Text>Registered At: {registeredUser.createdAt}</Text>

        <Text> </Text>
        <Text>--------------------------------------------------</Text>
        <Text>1. BRANCH & INVITE MANAGEMENT</Text>
        <Text>Current Branch Invite Code for Staff: {activeBranchCode}</Text>
        <Button
          title="Regenerate Branch Code"
          onPress={handleRegenerateBranchCode}
        />

        <Text>Branch Name:</Text>
        <TextInput
          style={{ borderWidth: 1, padding: 4 }}
          value={editBranchName}
          onChangeText={setEditBranchName}
        />

        <Text>Branch Address:</Text>
        <TextInput
          style={{ borderWidth: 1, padding: 4 }}
          value={editBranchAddress}
          onChangeText={setEditBranchAddress}
        />

        <Text>Branch Working Hours:</Text>
        <TextInput
          style={{ borderWidth: 1, padding: 4 }}
          value={editBranchHours}
          onChangeText={setEditBranchHours}
        />

        <Button
          title="Save Branch Settings"
          onPress={handleSaveBranchSettings}
        />
        {branchStatusMsg !== '' && <Text>{branchStatusMsg}</Text>}

        <Text> </Text>
        <Text>--------------------------------------------------</Text>
        <Text>2. SWAP RULES & LABOR LIMITS</Text>
        <Text>Active Rules: {savedRulesSummary}</Text>
        <Text>
          Selected Approval Mode:{' '}
          {approvalMode === 'manual' ? 'Manual Approval' : 'Auto-Approval'}
        </Text>
        <Button
          title="Set Mode: Manual Approval"
          onPress={() => setApprovalMode('manual')}
        />
        <Button
          title="Set Mode: Auto-Approval"
          onPress={() => setApprovalMode('auto')}
        />

        <Text>Max Weekly Hours per Employee:</Text>
        <TextInput
          style={{ borderWidth: 1, padding: 4 }}
          keyboardType="numeric"
          value={maxWeeklyHours}
          onChangeText={setMaxWeeklyHours}
        />

        <Text>Approval Timeout (hours before shift start):</Text>
        <TextInput
          style={{ borderWidth: 1, padding: 4 }}
          keyboardType="numeric"
          value={approvalTimeoutHours}
          onChangeText={setApprovalTimeoutHours}
        />

        <Button title="Save Rules" onPress={handleSaveRules} />
        {rulesStatusMsg !== '' && <Text>{rulesStatusMsg}</Text>}

        <Text> </Text>
        <Text>--------------------------------------------------</Text>
        <Text>3. BRANCH SHIFT CALENDAR & SLOTS</Text>
        <Text>
          Calendar Month: {MONTH_NAMES[calendarMonth]} {calendarYear}
        </Text>
        <View style={{ flexDirection: 'row' }}>
          <Button title="Prev Month" onPress={handlePrevMonth} />
          <Button title="Next Month" onPress={handleNextMonth} />
        </View>

        <Text> </Text>
        <Text>
          Click a day to view or add shift slots (number in brackets = shift
          slots count):
        </Text>

        <View style={{ flexDirection: 'row' }}>
          {WEEK_DAYS.map((dayName) => (
            <View
              key={dayName}
              style={{ flex: 1, borderWidth: 1, padding: 4 }}
            >
              <Text>{dayName}</Text>
            </View>
          ))}
        </View>

        {calendarWeeks.map((week, weekIdx) => (
          <View key={weekIdx} style={{ flexDirection: 'row' }}>
            {week.map((dayNum, dayIdx) => {
              if (dayNum === null) {
                return (
                  <View
                    key={`empty-${dayIdx}`}
                    style={{ flex: 1, borderWidth: 1, padding: 4 }}
                  >
                    <Text>-</Text>
                  </View>
                );
              }

              const dateStr = formatDateYMD(calendarYear, calendarMonth, dayNum);
              const countForDay = branchShiftSlots.filter(
                (s) => s.date === dateStr
              ).length;
              const isSelected = selectedCalendarDate === dateStr;
              const label = isSelected
                ? `*${dayNum}* [${countForDay}]`
                : `${dayNum} [${countForDay}]`;

              return (
                <View
                  key={dateStr}
                  style={{ flex: 1, borderWidth: 1, padding: 2 }}
                >
                  <Button
                    title={label}
                    onPress={() => handleSelectDay(dayNum)}
                  />
                </View>
              );
            })}
          </View>
        ))}

        <Text> </Text>
        <Text>Selected Calendar Date: {selectedCalendarDate}</Text>
        <Text>
          Shift Slots on {selectedCalendarDate} ({slotsForSelectedDate.length}):
        </Text>
        {slotsForSelectedDate.length === 0 ? (
          <Text>No shift slots scheduled for {selectedCalendarDate}.</Text>
        ) : (
          slotsForSelectedDate.map((slot) => (
            <View key={slot.id}>
              <Text>
                [{slot.id}] {slot.date} | {slot.startTime} - {slot.endTime} (
                {slot.hoursDuration}h) | Specialty: {slot.requiredSpecialty} |
                Status: {slot.status} | Assigned:{' '}
                {slot.assignedEmployeeName ?? 'None'}
              </Text>
              <Button
                title={
                  registeredEmployeesCount === 0
                    ? 'Assign Employee (Requires registered employees)'
                    : 'Assign Selected/First Employee to Shift'
                }
                onPress={() => handleAssignEmployeeToSlot(slot.id)}
                disabled={registeredEmployeesCount === 0}
              />
              <Button
                title={
                  registeredEmployeesCount === 0
                    ? 'Publish to Open Market / Push to Staff (Requires registered employees)'
                    : 'Publish to Open Market / Push to Staff'
                }
                onPress={() => handlePublishSlotToMarket(slot.id)}
                disabled={registeredEmployeesCount === 0}
              />
              <Button
                title="Delete Shift Slot"
                onPress={() => handleDeleteShiftSlot(slot.id)}
              />
              <Text> </Text>
            </View>
          ))
        )}

        <Text> </Text>
        <Text>Create New Shift Slot:</Text>
        <Text>Date (YYYY-MM-DD):</Text>
        <TextInput
          style={{ borderWidth: 1, padding: 4 }}
          value={slotDate}
          onChangeText={setSlotDate}
        />

        <Text>Start Time (HH:MM):</Text>
        <TextInput
          style={{ borderWidth: 1, padding: 4 }}
          value={slotStartTime}
          onChangeText={setSlotStartTime}
        />

        <Text>End Time (HH:MM):</Text>
        <TextInput
          style={{ borderWidth: 1, padding: 4 }}
          value={slotEndTime}
          onChangeText={setSlotEndTime}
        />

        <Text>Required Specialty: {slotSpecialty || 'None'}</Text>
        {SPECIALTIES.map((spec) => (
          <Button
            key={spec}
            title={`Select Specialty: ${spec}`}
            onPress={() => setSlotSpecialty(spec)}
          />
        ))}

        {slotError !== '' && <Text>Error: {slotError}</Text>}
        <Button title="Create Shift Slot" onPress={handleCreateShiftSlot} />

        <Text> </Text>
        <Text>
          All Created Shift Slots in Branch ({branchShiftSlots.length}):
        </Text>
        {branchShiftSlots.length === 0 ? (
          <Text>No shift slots created yet.</Text>
        ) : (
          branchShiftSlots.map((slot) => (
            <Text key={slot.id}>
              - {slot.date} ({slot.startTime} - {slot.endTime}) |{' '}
              {slot.requiredSpecialty} | {slot.status} | Assigned:{' '}
              {slot.assignedEmployeeName ?? 'None'}
            </Text>
          ))
        )}

        <Text> </Text>
        <Text>--------------------------------------------------</Text>
        <Text>4. INCOMING SWAP REQUESTS</Text>
        <Text>
          Active Swap Requests: {incomingSwapRequestsCount}{' '}
          {registeredEmployeesCount === 0
            ? '(No employees registered in branch)'
            : ''}
        </Text>
        {incomingSwapRequests.map((req) => (
          <View key={req.id}>
            <Text>
              Request [{req.id}]: {req.date} ({req.startTime}-{req.endTime}) |
              From: {req.assignedEmployeeName ?? 'Open Slot'} -&gt; To
              Candidate: {req.claimCandidateName}
            </Text>
            <Button
              title={`Select Request ${req.id}`}
              onPress={() => setSelectedSwapSlotId(req.id)}
            />
          </View>
        ))}
        <Button
          title="Approve Selected Swap"
          onPress={handleManagerApproveSwap}
          disabled={incomingSwapRequestsCount === 0}
        />
        <Button
          title="Reject Selected Swap"
          onPress={handleManagerRejectSwap}
          disabled={incomingSwapRequestsCount === 0}
        />
        <Button
          title="Force Cancel / Return Shift to Original Owner"
          onPress={handleManagerForceReturnShift}
          disabled={incomingSwapRequestsCount === 0}
        />

        <Text> </Text>
        <Text>--------------------------------------------------</Text>
        <Text>5. BRANCH STAFF & ROSTER</Text>
        <Text>
          Connected Employees: {registeredEmployeesCount} (joined with code{' '}
          {activeBranchCode})
        </Text>
        {branchEmployees.map((emp) => (
          <View key={emp.id}>
            <Text>
              - {emp.fullName} ({emp.specialty}) | Verified:{' '}
              {emp.verifiedByManager ? 'Yes' : 'No'} | Available:{' '}
              {emp.availableForSwaps ? 'Yes' : 'No'}
            </Text>
            <Button
              title={`Select Employee: ${emp.fullName}`}
              onPress={() => setSelectedEmployeeForAction(emp.id)}
            />
          </View>
        ))}
        <Button
          title="Verify / Approve New Employee"
          onPress={handleVerifyEmployee}
          disabled={registeredEmployeesCount === 0}
        />
        <Button
          title="Change Employee Specialty"
          onPress={handleCycleEmployeeSpecialty}
          disabled={registeredEmployeesCount === 0}
        />
        <Button
          title="Remove Employee from Branch"
          onPress={handleRemoveEmployeeFromBranch}
          disabled={registeredEmployeesCount === 0}
        />
        <Button
          title="Export Monthly Timesheet"
          onPress={handleExportTimesheet}
          disabled={registeredEmployeesCount === 0}
        />
        {managerActionMsg !== '' && <Text>{managerActionMsg}</Text>}

        <Text> </Text>
        <Text>--------------------------------------------------</Text>
        <Text>6. ACCOUNT & SESSION</Text>
        <Button title="Logout / Back to Registration" onPress={handleLogout} />
        <Text> </Text>
      </ScrollView>
    );
  }

  // ================= REGISTRATION SCREEN =================
  return (
    <ScrollView style={{ padding: 16, marginTop: 24 }}>
      <Text>ShiftSwap Registration</Text>
      <Text> </Text>

      {allUsers.length > 0 && (
        <View>
          <Text>
            Registered Accounts in Current Session (Click to switch account):
          </Text>
          {allUsers.map((u) => (
            <Button
              key={u.id}
              title={`Login as ${u.fullName} (${
                u.role === 'manager'
                  ? `Manager - ${u.branchCode}`
                  : `Employee - ${u.specialty} - ${u.branchCode}`
              })`}
              onPress={() => enterUserSession(u)}
            />
          ))}
          <Text> </Text>
        </View>
      )}

      <Text>Select Role:</Text>
      <Text>Current Role: {role === 'manager' ? 'Manager' : 'Employee'}</Text>
      <Button
        title="Select: Employee"
        onPress={() => {
          setRole('employee');
          setErrors([]);
        }}
      />
      <Button
        title="Select: Manager"
        onPress={() => {
          setRole('manager');
          setErrors([]);
        }}
      />

      <Text> </Text>
      <Text>Full Name:</Text>
      <TextInput
        style={{ borderWidth: 1, padding: 4 }}
        value={fullName}
        onChangeText={setFullName}
      />

      <Text>Email:</Text>
      <TextInput
        style={{ borderWidth: 1, padding: 4 }}
        keyboardType="email-address"
        autoCapitalize="none"
        value={email}
        onChangeText={setEmail}
      />

      <Text>Password (min 8 chars, letters and numbers):</Text>
      <TextInput
        style={{ borderWidth: 1, padding: 4 }}
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />

      <Text>Confirm Password:</Text>
      <TextInput
        style={{ borderWidth: 1, padding: 4 }}
        secureTextEntry
        value={confirmPassword}
        onChangeText={setConfirmPassword}
      />

      <Text> </Text>
      {role === 'employee' ? (
        <View>
          <Text>Employee Settings — Select Specialty:</Text>
          <Text>Selected Specialty: {specialty || 'None'}</Text>
          {SPECIALTIES.map((spec) => (
            <Button
              key={spec}
              title={`Specialty: ${spec}`}
              onPress={() => setSpecialty(spec)}
            />
          ))}

          <Text>Branch Code:</Text>
          <TextInput
            style={{ borderWidth: 1, padding: 4 }}
            value={branchCodeInput}
            onChangeText={setBranchCodeInput}
          />
        </View>
      ) : (
        <View>
          <Text>Manager Settings — Branch Setup:</Text>
          <Text>Branch Name:</Text>
          <TextInput
            style={{ borderWidth: 1, padding: 4 }}
            value={branchName}
            onChangeText={setBranchName}
          />

          <Text>Branch Address:</Text>
          <TextInput
            style={{ borderWidth: 1, padding: 4 }}
            value={branchAddress}
            onChangeText={setBranchAddress}
          />

          <Text>Branch Working Hours:</Text>
          <TextInput
            style={{ borderWidth: 1, padding: 4 }}
            value={branchHours}
            onChangeText={setBranchHours}
          />
        </View>
      )}

      <Text> </Text>
      {errors.length > 0 && (
        <View>
          <Text>Validation Errors:</Text>
          {errors.map((err, index) => (
            <Text key={index}>- {err}</Text>
          ))}
          <Text> </Text>
        </View>
      )}

      <Button title="Register" onPress={validateAndSubmit} />
    </ScrollView>
  );
}
