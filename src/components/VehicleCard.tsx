import {
  AlertTriangle,
  Bike,
  CalendarClock,
  CalendarPlus,
  Car,
  Check,
  Clock,
  Copy,
  Pencil,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  InspectionWindow,
  InsuranceInfo,
  TaxItem,
  VEHICLE_TYPE_LABELS,
  Vehicle,
} from '../types/vehicle';
import { formatDate, getStatusLabel } from '../utils/inspection';
import { VehicleTaxSummary, formatShortMD } from '../utils/tax';

interface VehicleCardProps {
  vehicle: Vehicle;
  info: InspectionWindow;
  compulsoryIns: InsuranceInfo | null;
  voluntaryIns: InsuranceInfo | null;
  taxes: VehicleTaxSummary;
  onExportICS: (vehicle: Vehicle) => void;
  onMarkCompleted: (vehicle: Vehicle, cycleKey: string) => void;
  onToggleTaxPaid: (vehicle: Vehicle, tax: TaxItem) => void;
  onCopySummary: (vehicle: Vehicle, info: InspectionWindow) => void;
  onEdit: (vehicle: Vehicle) => void;
  onRequestDelete: (vehicle: Vehicle) => void;
}

function getInsuranceColor(status: InsuranceInfo['status']): string {
  switch (status) {
    case 'expired':
    case 'urgent':
      return 'text-rose-300';
    case 'soon':
      return 'text-amber-300';
    case 'normal':
      return 'text-emerald-300';
  }
}

function getTaxColor(status: TaxItem['status']): string {
  switch (status) {
    case 'urgent':
      return 'text-rose-300';
    case 'paying':
      return 'text-amber-300';
    case 'enroll':
    case 'soon':
      return 'text-sky-300';
    case 'paid':
    case 'exempt':
      return 'text-emerald-300';
    case 'normal':
      return 'text-slate-300';
  }
}

export function VehicleCard({
  vehicle,
  info,
  compulsoryIns,
  voluntaryIns,
  taxes,
  onExportICS,
  onMarkCompleted,
  onToggleTaxPaid,
  onCopySummary,
  onEdit,
  onRequestDelete,
}: VehicleCardProps) {
  const statusConfig = {
    urgent: {
      icon: AlertTriangle,
      textClass: 'text-rose-300',
      barClass: 'bg-rose-400',
    },
    open: {
      icon: CalendarClock,
      textClass: 'text-amber-300',
      barClass: 'bg-amber-400',
    },
    soon: {
      icon: Clock,
      textClass: 'text-sky-300',
      barClass: 'bg-sky-400',
    },
    normal: {
      icon: Clock,
      textClass: 'text-emerald-300',
      barClass: 'bg-emerald-400',
    },
    exempt: {
      icon: ShieldCheck,
      textClass: 'text-emerald-300',
      barClass: 'bg-emerald-400',
    },
  }[info.status];

  const StatusIcon = statusConfig.icon;
  const TypeIcon = vehicle.type === 'car' ? Car : Bike;
  const canMarkCompleted =
    !info.exempt && (info.inWindow || info.daysToStart <= 45);

  return (
    <article className="flex flex-col bg-[#121826] border border-[#232f46] rounded-2xl p-5 transition-colors hover:border-[#314260]">
      {/* Header: Name + unboxed metadata + status */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <TypeIcon
              className="w-4 h-4 text-slate-400 shrink-0"
              aria-hidden="true"
            />
            <h2 className="text-[1.05rem] font-semibold text-slate-100 truncate">
              {vehicle.name}
            </h2>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
            <span className="font-mono font-semibold text-slate-200 tracking-wide tabular-nums">
              {vehicle.plate}
            </span>
            <span aria-hidden="true">·</span>
            <span>{VEHICLE_TYPE_LABELS[vehicle.type]}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{vehicle.mfgYear} 年出廠</span>
          </div>
        </div>
      </div>

      {/* Status text (unboxed, icon + clear text label) */}
      <div
        className={`mt-4 flex items-center gap-1.5 text-xs font-semibold tabular-nums ${statusConfig.textClass}`}
      >
        <StatusIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{getStatusLabel(info)}</span>
      </div>

      {/* Inspection window */}
      <div className="mt-2 pb-4">
        <p className="text-xs text-slate-400">
          {info.exempt
            ? `首次應檢區間（預計 ${info.firstInspectionYear} 年開始）`
            : '下次驗車區間'}
        </p>
        <p className="mt-1 font-mono text-[1.05rem] sm:text-[1.1rem] font-semibold text-white tabular-nums tracking-tight">
          {formatDate(info.start)} – {formatDate(info.end)}
        </p>

        {/* Window progress track when currently open */}
        {info.inWindow && (
          <div className="mt-3" aria-label="驗車區間進度">
            <div className="relative h-1.5 w-full rounded-full bg-[#1e293d] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${statusConfig.barClass}`}
                style={{
                  width: `${Math.max(4, Math.round(info.windowProgress * 100))}%`,
                }}
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400 font-mono tabular-nums">
              <span>{formatDate(info.start).slice(5)} 開放</span>
              <span>基準 {formatDate(info.nextTarget).slice(5)}</span>
              <span>{formatDate(info.end).slice(5)} 截止</span>
            </div>
          </div>
        )}

        <p className="mt-2.5 text-xs text-slate-400 tabular-nums">
          指定基準日 {formatDate(info.nextTarget)} ·{' '}
          {info.isSemiAnnual ? '半年 1 次' : '每年 1 次'} · {info.windowModeText}
        </p>

        {vehicle.note?.trim() && (
          <p className="mt-2.5 text-sm text-slate-300 leading-relaxed break-words">
            {vehicle.note.trim()}
          </p>
        )}

        {info.lastCompletedCycle && (
          <p className="mt-2 text-xs text-emerald-300/90 tabular-nums">
            已記錄完成 {info.lastCompletedCycle.replace(/-/g, '/')} 週期
          </p>
        )}

        {(compulsoryIns || voluntaryIns) && (
          <div className="mt-3.5 pt-3 border-t border-[#1c263b] space-y-1.5 text-xs">
            {compulsoryIns && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400 shrink-0">強制險到期</span>
                <div className="flex items-center gap-2 font-mono tabular-nums min-w-0">
                  <span className="text-slate-200">
                    {formatDate(compulsoryIns.expiryDate)}
                  </span>
                  <span className="text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span
                    className={`font-sans font-semibold whitespace-nowrap ${getInsuranceColor(
                      compulsoryIns.status,
                    )}`}
                  >
                    {compulsoryIns.label}
                  </span>
                </div>
              </div>
            )}

            {voluntaryIns && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400 shrink-0">任意險到期</span>
                <div className="flex items-center gap-2 font-mono tabular-nums min-w-0">
                  <span className="text-slate-200">
                    {formatDate(voluntaryIns.expiryDate)}
                  </span>
                  <span className="text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span
                    className={`font-sans font-semibold whitespace-nowrap ${getInsuranceColor(
                      voluntaryIns.status,
                    )}`}
                  >
                    {voluntaryIns.label}
                  </span>
                </div>
              </div>
            )}

            {compulsoryIns && compulsoryIns.daysRemaining < 30 && !info.exempt && (
              <p className="pt-0.5 text-[11px] font-medium text-amber-300/95">
                {compulsoryIns.daysRemaining < 0
                  ? '強制險已逾期，請先續保後再辦理驗車。'
                  : '驗車須具備 30 日以上有效強制險，建議提前續保。'}
              </p>
            )}
          </div>
        )}

        {/* License Tax & Fuel Fee schedule */}
        <div className="mt-3.5 pt-3 border-t border-[#1c263b] space-y-2 text-xs">
          {[taxes.license, taxes.fuel].map((tax) => (
            <div key={tax.kind}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400 shrink-0">{tax.shortLabel}</span>
                <div className="flex items-center gap-2 min-w-0">
                  {tax.exempt ? (
                    <span className="text-emerald-300 font-medium truncate">
                      免徵
                    </span>
                  ) : (
                    <>
                      <span className="font-mono tabular-nums text-slate-200 whitespace-nowrap">
                        {formatShortMD(tax.payStart)}–{formatShortMD(tax.payEnd)}
                      </span>
                      <span className="text-slate-600" aria-hidden="true">
                        ·
                      </span>
                      <span
                        className={`font-semibold whitespace-nowrap tabular-nums ${getTaxColor(
                          tax.status,
                        )}`}
                      >
                        {tax.statusLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => onToggleTaxPaid(vehicle, tax)}
                        title={
                          tax.paid ? '取消已繳標記' : `標記 ${tax.year} 已繳`
                        }
                        aria-label={
                          tax.paid
                            ? `取消 ${vehicle.name} ${tax.shortLabel} 已繳標記`
                            : `標記 ${vehicle.name} ${tax.year} ${tax.shortLabel} 已繳`
                        }
                        className={`inline-flex items-center justify-center min-w-[24px] min-h-[24px] rounded-md transition-colors cursor-pointer ${
                          tax.paid
                            ? 'text-emerald-300 bg-emerald-500/15 hover:bg-emerald-500/25'
                            : 'text-slate-500 hover:text-emerald-300 hover:bg-[#1a2438]'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </>
                  )}
                </div>
              </div>
              <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                {tax.exempt
                  ? tax.exemptReason
                  : `可登記扣款：建議 ${formatShortMD(tax.enrollDeadline)} 前（全年可申請）`}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Action bar */}
      <div className="mt-auto pt-3.5 border-t border-[#1e293d] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          <button
            type="button"
            onClick={() => onExportICS(vehicle)}
            className="inline-flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-[38px] px-3.5 rounded-xl bg-[#1a2438] text-slate-100 text-xs font-semibold hover:bg-[#24324d] active:opacity-85 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <CalendarPlus className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
            <span>加入行事曆</span>
          </button>

          {canMarkCompleted && (
            <button
              type="button"
              onClick={() => onMarkCompleted(vehicle, info.cycleKey)}
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-[38px] px-3 rounded-xl bg-emerald-500/12 text-emerald-300 text-xs font-semibold hover:bg-emerald-500/20 active:opacity-85 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              <span>已驗車</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => onCopySummary(vehicle, info)}
            title="複製提醒文字"
            aria-label={`複製 ${vehicle.name} 提醒文字`}
            className="inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-xl text-slate-400 hover:text-slate-100 hover:bg-[#1a2438] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <Copy className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onEdit(vehicle)}
            title="編輯車輛"
            aria-label={`編輯 ${vehicle.name}`}
            className="inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-xl text-slate-400 hover:text-slate-100 hover:bg-[#1a2438] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <Pencil className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onRequestDelete(vehicle)}
            title="刪除車輛"
            aria-label={`刪除 ${vehicle.name}`}
            className="inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-xl text-slate-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}
