export type VehicleType = 'car' | 'heavy' | 'scooter';

export interface Vehicle {
  id: string;
  name: string;
  plate: string;
  type: VehicleType;
  mfgYear: string | number;
  regDate: string; // YYYY-MM-DD
  note?: string;
  compulsoryInsExpiry?: string; // 強制險到期日 YYYY-MM-DD
  voluntaryInsExpiry?: string; // 任意險到期日 YYYY-MM-DD
  isElectric?: boolean; // 電動車（現行免徵牌照稅與汽燃費）
  paidTaxes?: string[]; // e.g. ['2026-license', '2026-fuel']
  completedCycles?: string[]; // target date keys YYYY-MM-DD already completed
  updatedAt?: number;
}

export type InspectionStatus = 'urgent' | 'open' | 'soon' | 'normal' | 'exempt';
export type InsuranceStatus = 'expired' | 'urgent' | 'soon' | 'normal';
export type TaxKind = 'license' | 'fuel';
export type TaxStatus =
  | 'paid'
  | 'urgent'
  | 'paying'
  | 'enroll'
  | 'soon'
  | 'normal'
  | 'exempt';

export interface TaxItem {
  kind: TaxKind;
  label: string;
  shortLabel: string;
  year: number;
  cycleKey: string;
  exempt: boolean;
  exemptReason?: string;
  payStart: Date;
  payEnd: Date;
  enrollDeadline: Date; // 當期約定轉帳／扣款登記建議截止日（開徵前 2 個月）
  enrollWindowText: string;
  payWindowText: string;
  daysToPayStart: number;
  daysToPayEnd: number;
  daysToEnrollDeadline: number;
  inPayWindow: boolean;
  paid: boolean;
  status: TaxStatus;
  statusLabel: string;
}

export interface InsuranceInfo {
  expiryDate: Date;
  expiryDateStr: string;
  daysRemaining: number;
  status: InsuranceStatus;
  label: string;
}

export interface InspectionWindow {
  age: number;
  exempt: boolean;
  isSemiAnnual: boolean;
  firstInspectionYear: number;
  cycleKey: string; // YYYY-MM-DD of target
  start: Date;
  end: Date;
  nextTarget: Date;
  daysToStart: number;
  daysToEnd: number;
  inWindow: boolean;
  status: InspectionStatus;
  windowProgress: number; // 0..1 when inWindow
  lastCompletedCycle: string | null;
  windowModeText: string;
}

export type FilterKey =
  | 'all'
  | 'actionable'
  | 'insurance'
  | 'tax'
  | VehicleType;
export type SortKey = 'urgency' | 'date' | 'name';

export const VEHICLE_TYPE_LABELS: Record<VehicleType, string> = {
  car: '汽車定檢',
  heavy: '大型重機定檢',
  scooter: '機車排氣定檢',
};

export const VEHICLE_TYPE_SHORT: Record<VehicleType, string> = {
  car: '汽車',
  heavy: '重機',
  scooter: '機車',
};

export const STORAGE_KEY = 'tw_vehicle_inspection_v1';
