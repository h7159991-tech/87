import { TaxItem, TaxKind, TaxStatus, Vehicle } from '../types/vehicle';
import { diffCalendarDays, startOfLocalDay } from './inspection';

function buildTaxItem(
  vehicle: Vehicle,
  kind: TaxKind,
  referenceDate: Date,
): TaxItem {
  const today = startOfLocalDay(referenceDate);
  const currentYear = today.getFullYear();
  const paidSet = new Set(vehicle.paidTaxes ?? []);

  const isLicense = kind === 'license';
  const label = isLicense ? '使用牌照稅' : '汽燃費（燃料稅）';
  const shortLabel = isLicense ? '牌照稅' : '燃料稅';

  // 台灣免徵規則
  const isElectric = Boolean(vehicle.isElectric);
  const exempt =
    isElectric || (isLicense && vehicle.type === 'scooter');
  const exemptReason = isElectric
    ? isLicense
      ? '電動車免徵（至 2030/12/31）'
      : '電動車免徵汽燃費'
    : '150cc 以下普通機車免徵';

  // 開徵月與當期約定扣款登記截止月（開徵前 2 個月）
  const payMonth = isLicense ? 3 : 6; // 0-indexed: 3 = 4月, 6 = 7月
  const payEndDay = isLicense ? 30 : 31;
  const enrollMonth = isLicense ? 0 : 3; // 0-indexed: 0 = 1月, 3 = 4月
  const enrollDay = isLicense ? 31 : 30;

  let targetYear = currentYear;
  let payStart = new Date(targetYear, payMonth, 1);
  let payEnd = new Date(targetYear, payMonth, payEndDay);
  let enrollDeadline = new Date(targetYear, enrollMonth, enrollDay);
  let cycleKey = `${targetYear}-${kind}`;

  // 若當年度開徵期已過，自動計算下一年度
  if (!exempt && diffCalendarDays(today, payEnd) < 0) {
    targetYear = currentYear + 1;
    payStart = new Date(targetYear, payMonth, 1);
    payEnd = new Date(targetYear, payMonth, payEndDay);
    enrollDeadline = new Date(targetYear, enrollMonth, enrollDay);
    cycleKey = `${targetYear}-${kind}`;
  }

  const paid = !exempt && paidSet.has(cycleKey);
  const daysToPayStart = diffCalendarDays(today, payStart);
  const daysToPayEnd = diffCalendarDays(today, payEnd);
  const daysToEnrollDeadline = diffCalendarDays(today, enrollDeadline);
  const inPayWindow = !exempt && !paid && daysToPayStart <= 0 && daysToPayEnd >= 0;

  let status: TaxStatus = 'normal';
  let statusLabel = '';

  if (exempt) {
    status = 'exempt';
    statusLabel = '免徵';
  } else if (paid) {
    status = 'paid';
    statusLabel = `${targetYear} 已繳`;
  } else if (inPayWindow) {
    if (daysToPayEnd === 0) {
      status = 'urgent';
      statusLabel = '今天截止繳費';
    } else if (daysToPayEnd <= 7) {
      status = 'urgent';
      statusLabel = `繳費中 · 剩 ${daysToPayEnd} 天`;
    } else {
      status = 'paying';
      statusLabel = `繳費中 · 剩 ${daysToPayEnd} 天`;
    }
  } else if (daysToPayStart > 0 && daysToPayStart <= 30) {
    status = 'soon';
    statusLabel = `剩 ${daysToPayStart} 天開徵`;
  } else if (daysToEnrollDeadline >= 0 && daysToEnrollDeadline <= 30) {
    status = 'enroll';
    statusLabel =
      daysToEnrollDeadline === 0
        ? '登記扣款今天截止'
        : `登記扣款剩 ${daysToEnrollDeadline} 天`;
  } else {
    status = 'normal';
    statusLabel = `剩 ${daysToPayStart} 天開徵`;
  }

  const payWindowText = isLicense
    ? '04/01 – 04/30（遇假日順延）'
    : '07/01 – 07/31（遇假日順延）';
  const enrollWindowText = isLicense
    ? '全年可登記（當期 01/31 前申請生效）'
    : '全年可登記（當期 04/30 前申請生效）';

  return {
    kind,
    label,
    shortLabel,
    year: targetYear,
    cycleKey,
    exempt,
    exemptReason: exempt ? exemptReason : undefined,
    payStart,
    payEnd,
    enrollDeadline,
    enrollWindowText,
    payWindowText,
    daysToPayStart,
    daysToPayEnd,
    daysToEnrollDeadline,
    inPayWindow,
    paid,
    status,
    statusLabel,
  };
}

export interface VehicleTaxSummary {
  license: TaxItem;
  fuel: TaxItem;
  hasTaxAlert: boolean;
}

export function calcVehicleTaxes(
  vehicle: Vehicle,
  referenceDate: Date = new Date(),
): VehicleTaxSummary {
  const license = buildTaxItem(vehicle, 'license', referenceDate);
  const fuel = buildTaxItem(vehicle, 'fuel', referenceDate);

  const hasAlert = (item: TaxItem) =>
    !item.exempt &&
    !item.paid &&
    (item.status === 'urgent' ||
      item.status === 'paying' ||
      item.status === 'soon' ||
      item.status === 'enroll');

  return {
    license,
    fuel,
    hasTaxAlert: hasAlert(license) || hasAlert(fuel),
  };
}

export function getAnnualTaxSchedule(referenceDate: Date = new Date()) {
  const sampleCar: Vehicle = {
    id: 'ref',
    name: 'ref',
    plate: 'REF',
    type: 'car',
    mfgYear: referenceDate.getFullYear(),
    regDate: `${referenceDate.getFullYear()}-01-01`,
  };
  return calcVehicleTaxes(sampleCar, referenceDate);
}

export function formatShortMD(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${m}/${d}`;
}
