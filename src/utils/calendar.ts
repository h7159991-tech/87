import {
  InspectionWindow,
  InsuranceInfo,
  TaxItem,
  VEHICLE_TYPE_LABELS,
  Vehicle,
} from '../types/vehicle';
import {
  calcInsuranceInfo,
  calcNextWindow,
  formatDate,
  formatICSDate,
} from './inspection';
import { calcVehicleTaxes, formatShortMD } from './tax';

function escapeICSText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function buildInsuranceDescriptionLines(
  compulsory: InsuranceInfo | null,
  voluntary: InsuranceInfo | null,
): string[] {
  const out: string[] = [];
  if (compulsory) {
    const warn =
      compulsory.daysRemaining < 30
        ? '（提醒：驗車須具 30 日以上有效強制險）'
        : '';
    out.push(
      `強制險到期：${formatDate(compulsory.expiryDate)}（${compulsory.label}）${warn}`,
    );
  }
  if (voluntary) {
    out.push(
      `任意險到期：${formatDate(voluntary.expiryDate)}（${voluntary.label}）`,
    );
  }
  return out;
}

function buildTaxDescriptionLines(vehicle: Vehicle): string[] {
  const { license, fuel } = calcVehicleTaxes(vehicle);
  const lines: string[] = [];
  if (!license.exempt) {
    lines.push(
      `牌照稅：繳費 ${formatShortMD(license.payStart)}–${formatShortMD(license.payEnd)}｜可登記扣款：${license.enrollWindowText}`,
    );
  }
  if (!fuel.exempt) {
    lines.push(
      `燃料稅：繳費 ${formatShortMD(fuel.payStart)}–${formatShortMD(fuel.payEnd)}｜可登記扣款：${fuel.enrollWindowText}`,
    );
  }
  return lines;
}

function buildEventBlock(vehicle: Vehicle, info: InspectionWindow): string[] {
  const typeText = vehicle.type === 'scooter' ? '排氣定檢' : '定期驗車';
  const summary = `[${typeText}] ${vehicle.name} (${vehicle.plate})`;
  const compulsory = calcInsuranceInfo(vehicle.compulsoryInsExpiry);
  const voluntary = calcInsuranceInfo(vehicle.voluntaryInsExpiry);

  const lines = [
    `驗車區間：${formatDate(info.start)} ～ ${formatDate(info.end)}（${info.windowModeText}）`,
    `指定基準日：${formatDate(info.nextTarget)}（${info.isSemiAnnual ? '半年 1 次' : '每年 1 次'}）`,
    ...buildInsuranceDescriptionLines(compulsory, voluntary),
    ...buildTaxDescriptionLines(vehicle),
    `檢查備註：${vehicle.note?.trim() || '行照正本、有效強制險證（剩餘效期 30 日以上）、燈光／煞車／胎紋／車牌檢視'}`,
  ];

  const startStr = formatICSDate(info.start);
  const nextDay = new Date(info.start);
  nextDay.setDate(nextDay.getDate() + 1);
  const freq = info.isSemiAnnual
    ? 'RRULE:FREQ=MONTHLY;INTERVAL=6'
    : 'RRULE:FREQ=YEARLY';

  const deadlineAlert = new Date(info.end);
  deadlineAlert.setDate(deadlineAlert.getDate() - 7);
  const deadlineDaysOffset = Math.max(
    1,
    Math.round((deadlineAlert.getTime() - info.start.getTime()) / 86_400_000),
  );

  return [
    'BEGIN:VEVENT',
    `UID:${vehicle.id}-${info.cycleKey}@tw-vehicle-inspection`,
    `DTSTAMP:${formatICSDate(new Date())}T000000Z`,
    `DTSTART;VALUE=DATE:${startStr}`,
    `DTEND;VALUE=DATE:${formatICSDate(nextDay)}`,
    freq,
    `SUMMARY:${escapeICSText(summary)}`,
    `DESCRIPTION:${escapeICSText(lines.join('\n'))}`,
    'BEGIN:VALARM',
    'TRIGGER:PT9H',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeICSText(`${summary} 已開放驗車`)}`,
    'END:VALARM',
    'BEGIN:VALARM',
    `TRIGGER:P${deadlineDaysOffset}DT9H`,
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeICSText(`${summary} 再 7 天截止驗車`)}`,
    'END:VALARM',
    'END:VEVENT',
  ];
}

function buildInsuranceEventBlock(
  vehicle: Vehicle,
  kind: 'compulsory' | 'voluntary',
  ins: InsuranceInfo,
): string[] {
  const kindLabel = kind === 'compulsory' ? '強制險' : '任意險';
  const summary = `[${kindLabel}到期] ${vehicle.name} (${vehicle.plate})`;
  const startStr = formatICSDate(ins.expiryDate);
  const nextDay = new Date(ins.expiryDate);
  nextDay.setDate(nextDay.getDate() + 1);

  const lines = [
    `${kindLabel}到期日：${formatDate(ins.expiryDate)}`,
    kind === 'compulsory'
      ? '提醒：辦理定期驗車時，強制險需尚有 30 日以上有效期，建議提前續保。'
      : '提醒：建議提前檢視保單內容與續保條件，避免保障空窗。',
    vehicle.note?.trim()
      ? `檢查備註：${vehicle.note.trim()}`
      : '檢查備註：續保完成後可於「驗車提醒小幫手」更新到期日。',
  ];

  return [
    'BEGIN:VEVENT',
    `UID:${vehicle.id}-${kind}-${ins.expiryDateStr}@tw-vehicle-inspection`,
    `DTSTAMP:${formatICSDate(new Date())}T000000Z`,
    `DTSTART;VALUE=DATE:${startStr}`,
    `DTEND;VALUE=DATE:${formatICSDate(nextDay)}`,
    'RRULE:FREQ=YEARLY',
    `SUMMARY:${escapeICSText(summary)}`,
    `DESCRIPTION:${escapeICSText(lines.join('\n'))}`,
    'BEGIN:VALARM',
    'TRIGGER:-P30D',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeICSText(`${summary} 再 30 天到期，請留意續保`)}`,
    'END:VALARM',
    'BEGIN:VALARM',
    'TRIGGER:-P7D',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeICSText(`${summary} 再 7 天到期`)}`,
    'END:VALARM',
    'END:VEVENT',
  ];
}

function buildTaxEventBlocks(
  uidPrefix: string,
  tax: TaxItem,
  plateSummary: string,
): string[] {
  if (tax.exempt) return [];

  const payStartStr = formatICSDate(tax.payStart);
  const payNextDay = new Date(tax.payStart);
  payNextDay.setDate(payNextDay.getDate() + 1);
  const payDeadlineAlert = new Date(tax.payEnd);
  payDeadlineAlert.setDate(payDeadlineAlert.getDate() - 7);
  const deadlineOffsetDays = Math.max(
    1,
    Math.round(
      (payDeadlineAlert.getTime() - tax.payStart.getTime()) / 86_400_000,
    ),
  );

  const paySummary = `[${tax.shortLabel}開徵] ${plateSummary}`;
  const payDesc = [
    `${tax.label}繳費期間：${formatShortMD(tax.payStart)} ～ ${formatShortMD(tax.payEnd)}（遇假日順延）`,
    `可登記約定扣款／電子繳款單：${tax.enrollWindowText}`,
    `適用車輛：${plateSummary}`,
  ].join('\n');

  const enrollStartStr = formatICSDate(tax.enrollDeadline);
  const enrollNextDay = new Date(tax.enrollDeadline);
  enrollNextDay.setDate(enrollNextDay.getDate() + 1);
  const enrollSummary = `[${tax.shortLabel}登記扣款截止] ${plateSummary}`;
  const enrollDesc = [
    `提醒：若欲於今年 ${tax.payStart.getMonth() + 1} 月自動轉帳扣款或接收電子繳款單，建議於 ${formatShortMD(tax.enrollDeadline)} 前完成登記（開徵前 2 個月；全年仍可隨時申辦，逾期限則次年適用）。`,
    `適用車輛：${plateSummary}`,
  ].join('\n');

  return [
    'BEGIN:VEVENT',
    `UID:${uidPrefix}-tax-${tax.kind}-pay@tw-vehicle-inspection`,
    `DTSTAMP:${formatICSDate(new Date())}T000000Z`,
    `DTSTART;VALUE=DATE:${payStartStr}`,
    `DTEND;VALUE=DATE:${formatICSDate(payNextDay)}`,
    'RRULE:FREQ=YEARLY',
    `SUMMARY:${escapeICSText(paySummary)}`,
    `DESCRIPTION:${escapeICSText(payDesc)}`,
    'BEGIN:VALARM',
    'TRIGGER:PT9H',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeICSText(`${paySummary} 今日開放繳費`)}`,
    'END:VALARM',
    'BEGIN:VALARM',
    `TRIGGER:P${deadlineOffsetDays}DT9H`,
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeICSText(`${paySummary} 再 7 天截止繳費`)}`,
    'END:VALARM',
    'END:VEVENT',
    'BEGIN:VEVENT',
    `UID:${uidPrefix}-tax-${tax.kind}-enroll@tw-vehicle-inspection`,
    `DTSTAMP:${formatICSDate(new Date())}T000000Z`,
    `DTSTART;VALUE=DATE:${enrollStartStr}`,
    `DTEND;VALUE=DATE:${formatICSDate(enrollNextDay)}`,
    'RRULE:FREQ=YEARLY',
    `SUMMARY:${escapeICSText(enrollSummary)}`,
    `DESCRIPTION:${escapeICSText(enrollDesc)}`,
    'BEGIN:VALARM',
    'TRIGGER:-P14D',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeICSText(`${enrollSummary} 再 14 天截止（當期生效）`)}`,
    'END:VALARM',
    'END:VEVENT',
  ];
}

function buildVehicleCalendarEvents(
  vehicle: Vehicle,
  includeTaxes: boolean,
): string[] {
  const info = calcNextWindow(vehicle);
  const blocks: string[] = [...buildEventBlock(vehicle, info)];
  const compulsory = calcInsuranceInfo(vehicle.compulsoryInsExpiry);
  const voluntary = calcInsuranceInfo(vehicle.voluntaryInsExpiry);

  if (compulsory) {
    blocks.push(...buildInsuranceEventBlock(vehicle, 'compulsory', compulsory));
  }
  if (voluntary) {
    blocks.push(...buildInsuranceEventBlock(vehicle, 'voluntary', voluntary));
  }
  if (includeTaxes) {
    const { license, fuel } = calcVehicleTaxes(vehicle);
    const label = `${vehicle.name} (${vehicle.plate})`;
    blocks.push(...buildTaxEventBlocks(vehicle.id, license, label));
    blocks.push(...buildTaxEventBlocks(vehicle.id, fuel, label));
  }

  return blocks;
}

function downloadBlob(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportVehicleICS(vehicle: Vehicle): void {
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//TW Vehicle Inspection Reminder//ZH-HANT',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    ...buildVehicleCalendarEvents(vehicle, true),
    'END:VCALENDAR',
  ].join('\r\n');

  const safePlate = vehicle.plate.replace(/[^A-Z0-9-]/gi, '') || 'vehicle';
  downloadBlob(ics, `${safePlate}_驗車與稅費提醒.ics`, 'text/calendar;charset=utf-8');
}

export function exportAllVehiclesICS(vehicles: Vehicle[]): void {
  const events = vehicles.flatMap((v) => buildVehicleCalendarEvents(v, false));

  // 整批匯出時合併牌照稅／燃料稅事件，避免行事曆出現重複條目
  const licenseTargets: string[] = [];
  const fuelTargets: string[] = [];
  let sampleLicense: TaxItem | null = null;
  let sampleFuel: TaxItem | null = null;

  for (const v of vehicles) {
    const { license, fuel } = calcVehicleTaxes(v);
    if (!license.exempt) {
      licenseTargets.push(v.plate);
      if (!sampleLicense) sampleLicense = license;
    }
    if (!fuel.exempt) {
      fuelTargets.push(v.plate);
      if (!sampleFuel) sampleFuel = fuel;
    }
  }

  if (sampleLicense && licenseTargets.length > 0) {
    events.push(
      ...buildTaxEventBlocks(
        'all-vehicles',
        sampleLicense,
        licenseTargets.join('、'),
      ),
    );
  }
  if (sampleFuel && fuelTargets.length > 0) {
    events.push(
      ...buildTaxEventBlocks('all-vehicles', sampleFuel, fuelTargets.join('、')),
    );
  }

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//TW Vehicle Inspection Reminder//ZH-HANT',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    ...events,
    'END:VCALENDAR',
  ].join('\r\n');

  const today = formatICSDate(new Date());
  downloadBlob(ics, `全部車輛_驗車與稅費提醒_${today}.ics`, 'text/calendar;charset=utf-8');
}

export function buildReminderSummaryText(
  vehicle: Vehicle,
  info: InspectionWindow,
): string {
  const compulsory = calcInsuranceInfo(vehicle.compulsoryInsExpiry);
  const voluntary = calcInsuranceInfo(vehicle.voluntaryInsExpiry);
  const parts = [
    `${vehicle.name}（${vehicle.plate}）`,
    `${VEHICLE_TYPE_LABELS[vehicle.type]} · ${vehicle.mfgYear} 年出廠`,
    `下次驗車區間：${formatDate(info.start)} ～ ${formatDate(info.end)}`,
    `基準日：${formatDate(info.nextTarget)}（${info.isSemiAnnual ? '半年 1 次' : '每年 1 次'}）`,
  ];
  if (info.exempt) {
    parts.push(`目前車齡 ${info.age} 年，未滿 5 年免檢（預計 ${info.firstInspectionYear} 年開始首次定檢）`);
  } else if (info.inWindow) {
    parts.push(
      info.daysToEnd === 0 ? '狀態：今天截止' : `狀態：可驗車中（剩 ${info.daysToEnd} 天截止）`,
    );
  } else {
    parts.push(`狀態：還有 ${info.daysToStart} 天開放`);
  }
  parts.push(...buildInsuranceDescriptionLines(compulsory, voluntary));
  parts.push(...buildTaxDescriptionLines(vehicle));
  if (vehicle.note?.trim()) {
    parts.push(`檢查備註：${vehicle.note.trim()}`);
  }
  return parts.join('\n');
}

export function exportVehiclesJSON(vehicles: Vehicle[]): void {
  const payload = {
    app: 'tw_vehicle_inspection_v1',
    exportedAt: new Date().toISOString(),
    vehicles,
  };
  const dateStr = formatICSDate(new Date());
  downloadBlob(
    JSON.stringify(payload, null, 2),
    `驗車提醒備份_${dateStr}.json`,
    'application/json;charset=utf-8',
  );
}

export function parseVehiclesBackupJSON(rawText: string): Vehicle[] {
  const parsed = JSON.parse(rawText);
  const list: unknown[] | null = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.vehicles)
      ? parsed.vehicles
      : null;

  if (!list) {
    throw new Error('檔案格式不正確，請選擇由本工具匯出的備份 JSON 檔案。');
  }

  const valid = list.filter((item): item is Record<string, unknown> => {
    if (!item || typeof item !== 'object') return false;
    const record = item as Record<string, unknown>;
    return (
      typeof record.name === 'string' &&
      record.name.trim().length > 0 &&
      typeof record.plate === 'string' &&
      record.plate.trim().length > 0 &&
      (record.type === 'car' ||
        record.type === 'heavy' ||
        record.type === 'scooter') &&
      typeof record.regDate === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(record.regDate)
    );
  });

  if (valid.length === 0 && list.length > 0) {
    throw new Error('備份檔案中沒有可用的車輛資料。');
  }

  return valid.map((item, idx) => ({
    id:
      typeof item.id === 'string' && item.id.trim()
        ? item.id
        : `${Date.now().toString(36)}-${idx}`,
    name: String(item.name).trim(),
    plate: String(item.plate).trim().toUpperCase(),
    type: item.type as Vehicle['type'],
    mfgYear: String(item.mfgYear ?? new Date().getFullYear()),
    regDate: String(item.regDate),
    note: typeof item.note === 'string' ? item.note.trim() : '',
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
    updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : Date.now(),
  }));
}
