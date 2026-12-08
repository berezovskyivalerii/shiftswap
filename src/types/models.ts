export type Role = 'manager' | 'employee';
export type ApprovalMode = 'manual' | 'auto';
export type SwapUrgency = 'Normal' | 'Urgent';
export type ShiftStatus =
  | 'UNASSIGNED'
  | 'OPEN_MARKET'
  | 'CONFIRMED'
  | 'SWAP_REQUESTED'
  | 'PENDING_APPROVAL'
  | 'SWAPPED'
  | 'COMPLETED';

export interface FunctionalUser {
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

export interface BranchConfig {
  branchCode: string;
  branchName: string;
  branchAddress: string;
  branchHours: string;
  managerId: string;
  approvalMode: ApprovalMode;
  maxWeeklyHours: number;
  approvalTimeoutHours: number;
}

export interface ShiftSlot {
  id: string;
  branchCode: string;
  date: string;
  startTime: string;
  endTime: string;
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

export interface NotificationItem {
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
  clearedByUserIds: string[];
  createdAt: string;
}

export const SPECIALTIES = [
  'Бариста',
  'Официант',
  'Курьер',
  'Кассир',
  'Повар',
] as const;

export const SHIFT_STATUS_LABELS: Record<ShiftStatus, string> = {
  UNASSIGNED: 'Не назначена',
  OPEN_MARKET: 'Открыта на бирже',
  CONFIRMED: 'Подтверждена',
  SWAP_REQUESTED: 'Ищет подмену',
  PENDING_APPROVAL: 'Ждёт согласования',
  SWAPPED: 'Обменена',
  COMPLETED: 'Завершена',
};

export const NOTIFICATION_TYPE_LABELS: Record<NotificationItem['type'], string> =
  {
    SWAP_REQUESTED: 'Запрос на обмен',
    SHIFT_CLAIMED: 'Отклик на смену',
    CLAIM_WITHDRAWN: 'Отклик отозван',
    SWAP_APPROVED: 'Обмен подтверждён',
    SWAP_REJECTED: 'Отклик отклонён',
    SHIFT_CHECK_IN: 'Начало смены',
    SHIFT_CHECK_OUT: 'Завершение смены',
    SHIFT_CREATED: 'Новая смена',
  };
