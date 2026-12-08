import type { ShiftSlot } from '../types/models';

export const MONTH_NAMES = [
  'Январь',
  'Февраль',
  'Март',
  'Апрель',
  'Май',
  'Июнь',
  'Июль',
  'Август',
  'Сентябрь',
  'Октябрь',
  'Ноябрь',
  'Декабрь',
];

export const WEEK_DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

export const SHIFT_TIME_PRESETS = [
  { label: 'Утро 08–16', start: '08:00', end: '16:00' },
  { label: 'День 09–17', start: '09:00', end: '17:00' },
  { label: 'Смена 10–22', start: '10:00', end: '22:00' },
  { label: 'Вечер 14–22', start: '14:00', end: '22:00' },
  { label: 'Подработка 18–23', start: '18:00', end: '23:00' },
];

export const SWAP_REASON_PRESETS = [
  'Учёба / экзамен',
  'По самочувствию',
  'Семейные обстоятельства',
  'Личные планы',
];

export function formatDateYMD(
  year: number,
  monthIndex: number,
  day: number
): string {
  const mm = String(monthIndex + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

export function todayYMD(): string {
  const now = new Date();
  return formatDateYMD(now.getFullYear(), now.getMonth(), now.getDate());
}

export function dateKey(date: Date): string {
  return formatDateYMD(date.getFullYear(), date.getMonth(), date.getDate());
}

export function parseDateYMD(dateText: string): Date {
  const [year, month, day] = dateText.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function isValidDateYMD(dateText: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateText);
  if (!match) return false;
  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

export function dayLabel(
  date: Date,
  options: Intl.DateTimeFormatOptions
): string {
  return new Intl.DateTimeFormat('ru-RU', options).format(date);
}

export function formatHumanDate(ymd: string): string {
  if (!isValidDateYMD(ymd)) return ymd;
  return dayLabel(parseDateYMD(ymd), {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
  });
}

export function formatTimeTimestamp(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}

export function parseMinutes(str: string): number | null {
  const value = str.trim();
  if (!/^\d{2}:\d{2}$/.test(value)) return null;
  const parts = value.split(':');
  if (parts.length !== 2) return null;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (
    !Number.isFinite(h) ||
    !Number.isFinite(m) ||
    h < 0 ||
    h > 23 ||
    m < 0 ||
    m > 59
  ) {
    return null;
  }
  return h * 60 + m;
}

export function calculateHoursDuration(
  startTime: string,
  endTime: string
): number {
  const startMin = parseMinutes(startTime);
  const endMin = parseMinutes(endTime);
  if (startMin === null || endMin === null) return 8;
  let diff = endMin - startMin;
  if (diff <= 0) diff += 24 * 60;
  return Math.round((diff / 60) * 10) / 10;
}

export function isValidShiftTimeRange(
  startTime: string,
  endTime: string
): boolean {
  const start = parseMinutes(startTime);
  const end = parseMinutes(endTime);
  return start !== null && end !== null && start !== end;
}

export function isTimeRangeOverlapping(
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

export function getWeekStartYMD(dateText: string): string {
  const date = parseDateYMD(dateText);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return formatDateYMD(date.getFullYear(), date.getMonth(), date.getDate());
}

export function getHoursForWeek(
  shifts: ShiftSlot[],
  employeeId: string,
  dateText: string
): number {
  const weekStart = getWeekStartYMD(dateText);
  return shifts
    .filter(
      (shift) =>
        shift.assignedEmployeeId === employeeId &&
        getWeekStartYMD(shift.date) === weekStart
    )
    .reduce((total, shift) => total + shift.hoursDuration, 0);
}

export function buildCalendarWeeks(
  year: number,
  monthIndex: number
): (number | null)[][] {
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const firstDayJs = new Date(year, monthIndex, 1).getDay();
  const firstDayMondayIndex = (firstDayJs + 6) % 7;

  const weeks: (number | null)[][] = [];
  let currentWeek: (number | null)[] = [];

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

export function shiftNoun(count: number): string {
  const lastTwoDigits = count % 100;
  const lastDigit = count % 10;
  if (lastTwoDigits >= 11 && lastTwoDigits <= 14) return 'смен';
  if (lastDigit === 1) return 'смена';
  if (lastDigit >= 2 && lastDigit <= 4) return 'смены';
  return 'смен';
}

export function employeeNoun(count: number): string {
  const lastTwoDigits = count % 100;
  const lastDigit = count % 10;
  if (lastTwoDigits >= 11 && lastTwoDigits <= 14) return 'сотрудников';
  if (lastDigit === 1) return 'сотрудник';
  if (lastDigit >= 2 && lastDigit <= 4) return 'сотрудника';
  return 'сотрудников';
}

export function requestNoun(count: number): string {
  const lastTwoDigits = count % 100;
  const lastDigit = count % 10;
  if (lastTwoDigits >= 11 && lastTwoDigits <= 14) return 'заявок';
  if (lastDigit === 1) return 'заявка';
  if (lastDigit >= 2 && lastDigit <= 4) return 'заявки';
  return 'заявок';
}
