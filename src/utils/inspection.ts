import {
  InspectionStatus,
  InspectionWindow,
  InsuranceInfo,
  InsuranceStatus,
  Vehicle,
} from '../types/vehicle';

const MS_PER_DAY = 86_400_000;

export function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function diffCalendarDays(from: Date, to: Date): number {
  const a = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const b = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((b - a) / MS_PER_DAY);
}

export function addMonthsClamped(date: Date, months: number): Date {
  const targetYear = date.getFullYear();
  const targetMonthIndex = date.getMonth() + months;
  const firstOfTarget = new Date(targetYear, targetMonthIndex, 1);
  const daysInTargetMonth = new Date(
    firstOfTarget.getFullYear(),
    firstOfTarget.getMonth() + 1,
    0,
  ).getDate();
  const day = Math.min(date.getDate(), daysInTargetMonth);
  return new Date(firstOfTarget.getFullYear(), firstOfTarget.getMonth(), day);
}

export function formatDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}/${m}/${d}`;
}

export function formatCycleKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatICSDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

export function parseLocalDate(dateStr: string): Date {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    return startOfLocalDay(new Date());
  }
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

function getWindowBounds(
  target: Date,
  type: Vehicle['type'],
): { start: Date; end: Date } {
  if (type === 'scooter') {
    // 台灣機車排氣定檢：發照月份前後各一個月（整月計算）
    const prevMonth = new Date(target.getFullYear(), target.getMonth() - 1, 1);
    const nextMonthEnd = new Date(target.getFullYear(), target.getMonth() + 2, 0);
    return { start: prevMonth, end: nextMonthEnd };
  }
  // 汽車與大型重機：指定檢驗日期前後各一個月（保留月底校正）
  return {
    start: addMonthsClamped(target, -1),
    end: addMonthsClamped(target, 1),
  };
}

export function calcNextWindow(
  vehicle: Vehicle,
  referenceDate: Date = new Date(),
): InspectionWindow {
  const today = startOfLocalDay(referenceDate);
  const mfgYearNum = Number(vehicle.mfgYear) || today.getFullYear();
  const age = Math.max(0, today.getFullYear() - mfgYearNum);
  const firstInspectionYear = mfgYearNum + 5;
  const exempt = age < 5;
  const isSemiAnnual =
    (vehicle.type === 'car' || vehicle.type === 'heavy') && age >= 10;

  const base = parseLocalDate(vehicle.regDate);
  const completedSet = new Set(vehicle.completedCycles ?? []);

  const candidates: Date[] = [];
  if (exempt) {
    for (let y = firstInspectionYear; y <= firstInspectionYear + 1; y++) {
      const daysInMonth = new Date(y, base.getMonth() + 1, 0).getDate();
      candidates.push(
        new Date(y, base.getMonth(), Math.min(base.getDate(), daysInMonth)),
      );
    }
  } else {
    for (let y = today.getFullYear() - 1; y <= today.getFullYear() + 2; y++) {
      const ageAtYear = y - mfgYearNum;
      if (ageAtYear < 5) continue;
      const daysInMonth = new Date(y, base.getMonth() + 1, 0).getDate();
      const primary = new Date(
        y,
        base.getMonth(),
        Math.min(base.getDate(), daysInMonth),
      );
      candidates.push(primary);

      const semiAtYear =
        (vehicle.type === 'car' || vehicle.type === 'heavy') && ageAtYear >= 10;
      if (semiAtYear) {
        candidates.push(addMonthsClamped(primary, 6));
      }
    }
  }

  candidates.sort((a, b) => a.getTime() - b.getTime());

  let nextTarget = candidates[candidates.length - 1];
  let lastCompletedCycle: string | null = null;

  for (const candidate of candidates) {
    const key = formatCycleKey(candidate);
    const { end } = getWindowBounds(candidate, vehicle.type);

    if (completedSet.has(key)) {
      lastCompletedCycle = key;
      continue;
    }

    if (end.getTime() >= today.getTime()) {
      nextTarget = candidate;
      break;
    }
  }

  const { start, end } = getWindowBounds(nextTarget, vehicle.type);
  const daysToStart = diffCalendarDays(today, start);
  const daysToEnd = diffCalendarDays(today, end);
  const inWindow = !exempt && daysToStart <= 0 && daysToEnd >= 0;

  let status: InspectionStatus = 'normal';
  if (exempt) {
    status = 'exempt';
  } else if (inWindow) {
    status = daysToEnd <= 10 ? 'urgent' : 'open';
  } else if (daysToStart > 0 && daysToStart <= 30) {
    status = 'soon';
  }

  const totalSpan = Math.max(1, diffCalendarDays(start, end));
  const elapsed = diffCalendarDays(start, today);
  const windowProgress = inWindow
    ? Math.min(1, Math.max(0, elapsed / totalSpan))
    : 0;

  const targetAge = nextTarget.getFullYear() - mfgYearNum;
  const effectiveSemiAnnual =
    (vehicle.type === 'car' || vehicle.type === 'heavy') && targetAge >= 10;

  return {
    age,
    exempt,
    isSemiAnnual: exempt ? false : effectiveSemiAnnual,
    firstInspectionYear,
    cycleKey: formatCycleKey(nextTarget),
    start,
    end,
    nextTarget,
    daysToStart,
    daysToEnd,
    inWindow,
    status,
    windowProgress,
    lastCompletedCycle,
    windowModeText:
      vehicle.type === 'scooter' ? '發照月前後 1 個月' : '指定日前後 1 個月',
  };
}

export function getStatusLabel(info: InspectionWindow): string {
  if (info.exempt) {
    return `車齡 ${info.age} 年 · 未滿 5 年免檢`;
  }
  if (info.inWindow) {
    if (info.daysToEnd === 0) return '今天截止驗車';
    return `可驗車中 · 剩 ${info.daysToEnd} 天截止`;
  }
  if (info.daysToStart > 0) {
    return `還有 ${info.daysToStart} 天開放`;
  }
  return `下次區間已更新`;
}

export function getUrgencyRank(info: InspectionWindow): number {
  switch (info.status) {
    case 'urgent':
      return 0;
    case 'open':
      return 1;
    case 'soon':
      return 2;
    case 'normal':
      return 3;
    case 'exempt':
      return 4;
  }
}

export function calcInsuranceInfo(
  expiryDateStr?: string,
  referenceDate: Date = new Date(),
): InsuranceInfo | null {
  if (!expiryDateStr || !/^\d{4}-\d{2}-\d{2}$/.test(expiryDateStr)) {
    return null;
  }
  const today = startOfLocalDay(referenceDate);
  const expiryDate = parseLocalDate(expiryDateStr);
  const daysRemaining = diffCalendarDays(today, expiryDate);

  let status: InsuranceStatus = 'normal';
  let label = `剩 ${daysRemaining} 天`;

  if (daysRemaining < 0) {
    status = 'expired';
    label = `已逾期 ${Math.abs(daysRemaining)} 天`;
  } else if (daysRemaining === 0) {
    status = 'urgent';
    label = '今天到期';
  } else if (daysRemaining <= 14) {
    status = 'urgent';
    label = `剩 ${daysRemaining} 天到期`;
  } else if (daysRemaining <= 30) {
    status = 'soon';
    label = `剩 ${daysRemaining} 天到期`;
  }

  return {
    expiryDate,
    expiryDateStr,
    daysRemaining,
    status,
    label,
  };
}

export function isInsuranceExpiringSoon(
  compulsory: InsuranceInfo | null,
  voluntary: InsuranceInfo | null,
): boolean {
  return Boolean(
    (compulsory && compulsory.daysRemaining <= 30) ||
      (voluntary && voluntary.daysRemaining <= 30),
  );
}

export function getCombinedUrgencyScore(
  info: InspectionWindow,
  compulsory: InsuranceInfo | null,
  voluntary: InsuranceInfo | null,
): number {
  const insList = [compulsory, voluntary].filter(
    (item): item is InsuranceInfo => item !== null,
  );
  const hasExpiredIns = insList.some((x) => x.status === 'expired');
  const hasUrgentIns = insList.some((x) => x.status === 'urgent');
  const hasSoonIns = insList.some((x) => x.status === 'soon');

  if (hasExpiredIns) return 0;
  if (info.status === 'urgent') return 1;
  if (hasUrgentIns) return 2;
  if (info.status === 'open') return 3;
  if (hasSoonIns) return 4;
  if (info.status === 'soon') return 5;
  if (info.status === 'normal') return 6;
  return 7;
}

export function loadVehicles(storageKey: string): Vehicle[] {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is Vehicle =>
          Boolean(item) &&
          typeof item.id === 'string' &&
          typeof item.name === 'string' &&
          typeof item.plate === 'string' &&
          ['car', 'heavy', 'scooter'].includes(item.type) &&
          typeof item.regDate === 'string',
      )
      .map((item) => ({
        ...item,
        mfgYear: String(item.mfgYear ?? ''),
        note: typeof item.note === 'string' ? item.note : '',
        compulsoryInsExpiry:
          typeof item.compulsoryInsExpiry === 'string' &&
          /^\d{4}-\d{2}-\d{2}$/.test(item.compulsoryInsExpiry)
            ? item.compulsoryInsExpiry
            : '',
        voluntaryInsExpiry:
          typeof item.voluntaryInsExpiry === 'string' &&
          /^\d{4}-\d{2}-\d{2}$/.test(item.voluntaryInsExpiry)
            ? item.voluntaryInsExpiry
            : '',
        isElectric: Boolean(item.isElectric),
        paidTaxes: Array.isArray(item.paidTaxes)
          ? item.paidTaxes.filter((k): k is string => typeof k === 'string')
          : [],
        completedCycles: Array.isArray(item.completedCycles)
          ? item.completedCycles.filter((k): k is string => typeof k === 'string')
          : [],
      }));
  } catch {
    return [];
  }
}
