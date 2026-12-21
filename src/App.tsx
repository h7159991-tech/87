import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownUp,
  CalendarClock,
  Download,
  Info,
  Plus,
  Smartphone,
  WifiOff,
} from 'lucide-react';
import { BackupModal } from './components/BackupModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { InspectionGuideModal } from './components/InspectionGuideModal';
import { InstallAppModal } from './components/InstallAppModal';
import { Toast } from './components/Toast';
import { VehicleCard } from './components/VehicleCard';
import { VehicleFormModal } from './components/VehicleFormModal';
import { useOnlineStatus, usePWAInstall } from './hooks/usePWAInstall';
import {
  FilterKey,
  STORAGE_KEY,
  SortKey,
  TaxItem,
  VEHICLE_TYPE_SHORT,
  Vehicle,
  VehicleType,
} from './types/vehicle';
import {
  buildReminderSummaryText,
  exportAllVehiclesICS,
  exportVehicleICS,
  exportVehiclesJSON,
} from './utils/calendar';
import {
  calcInsuranceInfo,
  calcNextWindow,
  formatDate,
  getCombinedUrgencyScore,
  isInsuranceExpiringSoon,
  loadVehicles,
} from './utils/inspection';
import {
  calcVehicleTaxes,
  formatShortMD,
  getAnnualTaxSchedule,
} from './utils/tax';

interface ToastState {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

const FILTER_OPTIONS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'actionable', label: '可驗車' },
  { key: 'insurance', label: '保險提醒' },
  { key: 'tax', label: '稅費提醒' },
  { key: 'car', label: VEHICLE_TYPE_SHORT.car },
  { key: 'heavy', label: VEHICLE_TYPE_SHORT.heavy },
  { key: 'scooter', label: VEHICLE_TYPE_SHORT.scooter },
];

export default function App() {
  const [vehicles, setVehicles] = useState<Vehicle[]>(() =>
    loadVehicles(STORAGE_KEY),
  );
  const [filter, setFilter] = useState<FilterKey>('all');
  const [sortBy, setSortBy] = useState<SortKey>('urgency');

  const [formOpen, setFormOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);
  const [installOpen, setInstallOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Vehicle | null>(null);

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const isOnline = useOnlineStatus();

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(vehicles));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [vehicles]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = (next: ToastState, durationMs = 3600) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast(next);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, durationMs);
  };

  const annualTaxRef = useMemo(() => getAnnualTaxSchedule(), []);

  const enriched = useMemo(
    () =>
      vehicles.map((vehicle) => {
        const info = calcNextWindow(vehicle);
        const compulsoryIns = calcInsuranceInfo(vehicle.compulsoryInsExpiry);
        const voluntaryIns = calcInsuranceInfo(vehicle.voluntaryInsExpiry);
        const taxes = calcVehicleTaxes(vehicle);
        return {
          vehicle,
          info,
          compulsoryIns,
          voluntaryIns,
          taxes,
          hasInsuranceAlert: isInsuranceExpiringSoon(
            compulsoryIns,
            voluntaryIns,
          ),
        };
      }),
    [vehicles],
  );

  const summary = useMemo(() => {
    const openCount = enriched.filter((x) => x.info.inWindow).length;
    const insuranceAlertCount = enriched.filter(
      (x) => x.hasInsuranceAlert,
    ).length;
    const taxAlertCount = enriched.filter((x) => x.taxes.hasTaxAlert).length;
    const nonExempt = enriched
      .filter((x) => !x.info.exempt)
      .sort((a, b) => {
        const keyA = a.info.inWindow
          ? a.info.end.getTime()
          : a.info.start.getTime();
        const keyB = b.info.inWindow
          ? b.info.end.getTime()
          : b.info.start.getTime();
        return keyA - keyB;
      });
    const nearest = nonExempt[0] ?? null;

    return {
      total: vehicles.length,
      openCount,
      insuranceAlertCount,
      taxAlertCount,
      nearest,
    };
  }, [enriched, vehicles.length]);

  const visibleItems = useMemo(() => {
    const filtered = enriched.filter(
      ({ vehicle, info, hasInsuranceAlert, taxes }) => {
        if (filter === 'all') return true;
        if (filter === 'actionable') return info.inWindow;
        if (filter === 'insurance') return hasInsuranceAlert;
        if (filter === 'tax') return taxes.hasTaxAlert;
        return vehicle.type === filter;
      },
    );

    return [...filtered].sort((a, b) => {
      if (sortBy === 'name') {
        return a.vehicle.name.localeCompare(b.vehicle.name, 'zh-Hant');
      }
      if (sortBy === 'date') {
        return a.info.start.getTime() - b.info.start.getTime();
      }
      const scoreDiff =
        getCombinedUrgencyScore(a.info, a.compulsoryIns, a.voluntaryIns) -
        getCombinedUrgencyScore(b.info, b.compulsoryIns, b.voluntaryIns);
      if (scoreDiff !== 0) return scoreDiff;
      if (a.info.inWindow && b.info.inWindow) {
        return a.info.daysToEnd - b.info.daysToEnd;
      }
      return a.info.daysToStart - b.info.daysToStart;
    });
  }, [enriched, filter, sortBy]);

  const handleOpenAdd = () => {
    setEditingVehicle(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (vehicle: Vehicle) => {
    setEditingVehicle(vehicle);
    setFormOpen(true);
  };

  const handleSaveVehicle = (data: {
    id?: string;
    name: string;
    plate: string;
    type: VehicleType;
    mfgYear: string;
    regDate: string;
    note: string;
    compulsoryInsExpiry: string;
    voluntaryInsExpiry: string;
    isElectric: boolean;
  }) => {
    if (data.id) {
      setVehicles((prev) =>
        prev.map((v) =>
          v.id === data.id
            ? {
                ...v,
                name: data.name,
                plate: data.plate,
                type: data.type,
                mfgYear: data.mfgYear,
                regDate: data.regDate,
                note: data.note,
                compulsoryInsExpiry: data.compulsoryInsExpiry,
                voluntaryInsExpiry: data.voluntaryInsExpiry,
                isElectric: data.isElectric,
                updatedAt: Date.now(),
              }
            : v,
        ),
      );
      showToast({ message: `已更新「${data.name}」` });
    } else {
      const next: Vehicle = {
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        name: data.name,
        plate: data.plate,
        type: data.type,
        mfgYear: data.mfgYear,
        regDate: data.regDate,
        note: data.note,
        compulsoryInsExpiry: data.compulsoryInsExpiry,
        voluntaryInsExpiry: data.voluntaryInsExpiry,
        isElectric: data.isElectric,
        paidTaxes: [],
        completedCycles: [],
        updatedAt: Date.now(),
      };
      setVehicles((prev) => [next, ...prev]);
      showToast({ message: `已新增「${data.name}」` });
    }
    setFormOpen(false);
    setEditingVehicle(null);
  };

  const handleToggleTaxPaid = (vehicle: Vehicle, tax: TaxItem) => {
    const previous = vehicle.paidTaxes ?? [];
    const exists = previous.includes(tax.cycleKey);
    const updated = exists
      ? previous.filter((k) => k !== tax.cycleKey)
      : [...previous, tax.cycleKey];

    setVehicles((prev) =>
      prev.map((v) =>
        v.id === vehicle.id
          ? { ...v, paidTaxes: updated, updatedAt: Date.now() }
          : v,
      ),
    );
    showToast(
      {
        message: exists
          ? `已取消「${vehicle.name}」${tax.year} ${tax.shortLabel}已繳標記`
          : `已標記「${vehicle.name}」${tax.year} ${tax.shortLabel}已繳清`,
        actionLabel: '復原',
        onAction: () => {
          setVehicles((prev) =>
            prev.map((v) =>
              v.id === vehicle.id
                ? { ...v, paidTaxes: previous, updatedAt: Date.now() }
                : v,
            ),
          );
          setToast(null);
        },
      },
      4500,
    );
  };

  const handleMarkCompleted = (vehicle: Vehicle, cycleKey: string) => {
    const previousCycles = vehicle.completedCycles ?? [];
    setVehicles((prev) =>
      prev.map((v) =>
        v.id === vehicle.id
          ? {
              ...v,
              completedCycles: Array.from(new Set([...previousCycles, cycleKey])),
              updatedAt: Date.now(),
            }
          : v,
      ),
    );
    showToast(
      {
        message: `已標記「${vehicle.name}」本次驗車完成`,
        actionLabel: '復原',
        onAction: () => {
          setVehicles((prev) =>
            prev.map((v) =>
              v.id === vehicle.id
                ? { ...v, completedCycles: previousCycles, updatedAt: Date.now() }
                : v,
            ),
          );
          setToast(null);
        },
      },
      5000,
    );
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    const removed = deleteTarget;
    const previousList = vehicles;
    setVehicles((prev) => prev.filter((v) => v.id !== removed.id));
    setDeleteTarget(null);
    showToast(
      {
        message: `已刪除「${removed.name}」`,
        actionLabel: '復原',
        onAction: () => {
          setVehicles(previousList);
          setToast(null);
        },
      },
      5000,
    );
  };

  const handleExportICS = (vehicle: Vehicle) => {
    exportVehicleICS(vehicle);
    showToast({ message: `已匯出 ${vehicle.plate} 行事曆 (.ics)` });
  };

  const handleExportAllICS = () => {
    if (vehicles.length === 0) return;
    exportAllVehiclesICS(vehicles);
    showToast({ message: `已匯出全部 ${vehicles.length} 輛車行事曆 (.ics)` });
  };

  const handleExportJSON = () => {
    exportVehiclesJSON(vehicles);
    showToast({ message: '已下載 JSON 備份檔' });
  };

  const handleImportVehicles = (
    incoming: Vehicle[],
    mode: 'merge' | 'replace',
  ) => {
    if (mode === 'replace') {
      setVehicles(incoming);
      showToast({ message: `已還原 ${incoming.length} 輛車資料` });
      return;
    }

    setVehicles((prev) => {
      const byPlate = new Map<string, Vehicle>();
      for (const v of prev) byPlate.set(v.plate.toUpperCase(), v);
      for (const v of incoming) byPlate.set(v.plate.toUpperCase(), v);
      return Array.from(byPlate.values());
    });
    showToast({ message: `已合併匯入 ${incoming.length} 輛車資料` });
  };

  const handleCopySummary = async (
    vehicle: Vehicle,
    info: ReturnType<typeof calcNextWindow>,
  ) => {
    const text = buildReminderSummaryText(vehicle, info);
    try {
      await navigator.clipboard.writeText(text);
      showToast({ message: `已複製「${vehicle.name}」提醒文字` });
    } catch {
      showToast({ message: '無法存取剪貼簿，請手動記錄區間' });
    }
  };

  const handleTriggerInstall = async () => {
    const accepted = await install();
    if (accepted) {
      setInstallOpen(false);
      showToast({ message: '已將「驗車提醒」安裝至裝置' });
    }
  };

  const handleCopyCurrentUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast({ message: '已複製目前頁面網址' });
    } catch {
      showToast({ message: '無法存取剪貼簿，請手動複製瀏覽器網址' });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#0b0f19] text-slate-100">
      {/* Top Bar: clean single-row, 3-zone contract */}
      <header className="sticky top-0 z-30 h-14 bg-[#0b0f19]/90 backdrop-blur-md border-b border-[#1c263b]">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sm:gap-8">
          <button
            type="button"
            onClick={() => {
              setFilter('all');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded-md"
          >
            驗車提醒小幫手
          </button>

          <nav
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400"
            aria-label="輔助功能"
          >
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              驗車規則
            </button>
            <button
              type="button"
              onClick={() => setBackupOpen(true)}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              匯出與備份
            </button>
            {!isInstalled && (
              <button
                type="button"
                onClick={() => setInstallOpen(true)}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                安裝 App
              </button>
            )}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleOpenAdd}
              className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-sky-400 text-slate-950 text-xs sm:text-sm font-semibold hover:bg-sky-300 active:opacity-90 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
              <span>新增車輛</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-20">
        {/* Intro + quick mobile utility triggers */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight text-balance">
              定期驗車總覽
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              整合驗車區間、強制險／任意險到期日、牌照稅與燃料稅繳費及登記時程。
            </p>
          </div>

          <div className="flex md:hidden items-center gap-4 text-xs font-medium text-slate-400">
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="inline-flex items-center gap-1.5 min-h-[36px] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Info className="w-3.5 h-3.5" aria-hidden="true" />
              <span>驗車規則</span>
            </button>
            <button
              type="button"
              onClick={() => setBackupOpen(true)}
              className="inline-flex items-center gap-1.5 min-h-[36px] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>匯出與備份</span>
            </button>
            {!isInstalled && (
              <button
                type="button"
                onClick={() => setInstallOpen(true)}
                className="inline-flex items-center gap-1.5 min-h-[36px] text-sky-300 hover:text-sky-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
                <span>安裝 App</span>
              </button>
            )}
          </div>
        </div>

        {/* Compact annual tax & registration schedule reference */}
        <section
          aria-label="年度稅費與登記時程"
          className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3"
        >
          <div className="bg-[#121826] border border-[#1c263b] rounded-xl px-4 py-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-200">
                使用牌照稅
                <span className="ml-1.5 font-normal text-slate-500">
                  汽車／重機
                </span>
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                可登記扣款：建議{' '}
                <span className="font-mono text-sky-300">
                  {formatShortMD(annualTaxRef.license.enrollDeadline)}
                </span>{' '}
                前（全年可申請）
              </p>
            </div>
            <div className="text-right shrink-0">
              <p className="font-mono text-xs font-semibold text-white tabular-nums">
                04/01–04/30
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                {annualTaxRef.license.statusLabel}
              </p>
            </div>
          </div>

          <div className="bg-[#121826] border border-[#1c263b] rounded-xl px-4 py-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-200">
                燃料稅（汽燃費）
                <span className="ml-1.5 font-normal text-slate-500">
                  汽／重／機車
                </span>
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                可登記扣款：建議{' '}
                <span className="font-mono text-sky-300">
                  {formatShortMD(annualTaxRef.fuel.enrollDeadline)}
                </span>{' '}
                前（全年可申請）
              </p>
            </div>
            <div className="text-right shrink-0">
              <p className="font-mono text-xs font-semibold text-white tabular-nums">
                07/01–07/31
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                {annualTaxRef.fuel.statusLabel}
              </p>
            </div>
          </div>
        </section>

        {vehicles.length === 0 ? (
          <section className="mt-8 bg-[#121826] border border-[#232f46] rounded-2xl px-6 py-12 sm:py-16 text-center max-w-2xl mx-auto">
            <CalendarClock
              className="w-10 h-10 text-sky-400 mx-auto"
              strokeWidth={1.6}
              aria-hidden="true"
            />
            <h2 className="mt-4 text-lg font-semibold text-white">
              尚未新增任何車輛
            </h2>
            <p className="mt-2 text-sm text-slate-400 leading-relaxed max-w-md mx-auto">
              輸入車牌、出廠年份與行照日期後，即可自動計算每年或半年一次的驗車區間，並匯出含提醒的 .ics 行事曆。
            </p>
            <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleOpenAdd}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-sky-400 text-slate-950 text-sm font-semibold hover:bg-sky-300 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
                <span>新增第一輛車</span>
              </button>
              <button
                type="button"
                onClick={() => setBackupOpen(true)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#1a2438] text-slate-200 text-sm font-semibold hover:bg-[#24324d] transition-colors cursor-pointer"
              >
                <span>匯入先前備份</span>
              </button>
            </div>
          </section>
        ) : (
          <>
            {/* Compact unboxed summary row */}
            <section
              aria-label="驗車統計摘要"
              className="mt-6 py-4 border-y border-[#1c263b] grid grid-cols-2 lg:grid-cols-4 gap-y-4 gap-x-6"
            >
              <div>
                <p className="text-xs text-slate-400">登記車輛</p>
                <p className="mt-1 text-2xl font-bold text-white font-mono tabular-nums">
                  {summary.total}
                  <span className="ml-1 text-xs font-sans font-normal text-slate-400">
                    輛
                  </span>
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">目前可驗車</p>
                <p
                  className={`mt-1 text-2xl font-bold font-mono tabular-nums ${
                    summary.openCount > 0 ? 'text-amber-300' : 'text-white'
                  }`}
                >
                  {summary.openCount}
                  <span className="ml-1 text-xs font-sans font-normal text-slate-400">
                    輛
                  </span>
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">保險 30 天內到期</p>
                <p
                  className={`mt-1 text-2xl font-bold font-mono tabular-nums ${
                    summary.insuranceAlertCount > 0
                      ? 'text-rose-300'
                      : 'text-white'
                  }`}
                >
                  {summary.insuranceAlertCount}
                  <span className="ml-1 text-xs font-sans font-normal text-slate-400">
                    輛
                  </span>
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">
                  {summary.nearest?.info.inWindow ? '最近截止日' : '最近開放日'}
                </p>
                <p className="mt-1.5 text-base sm:text-lg font-semibold text-white font-mono tabular-nums truncate">
                  {summary.nearest
                    ? formatDate(
                        summary.nearest.info.inWindow
                          ? summary.nearest.info.end
                          : summary.nearest.info.start,
                      )
                    : '皆免檢'}
                </p>
                {summary.nearest && (
                  <p className="text-xs text-slate-400 truncate">
                    {summary.nearest.vehicle.name}
                  </p>
                )}
              </div>
            </section>

            {/* Filter & sort toolbar */}
            <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div
                className="flex items-center gap-1 p-1 bg-[#121826] border border-[#1c263b] rounded-xl overflow-x-auto"
                role="tablist"
                aria-label="車輛篩選"
              >
                {FILTER_OPTIONS.map((opt) => {
                  const active = filter === opt.key;
                  const count =
                    opt.key === 'all'
                      ? vehicles.length
                      : opt.key === 'actionable'
                        ? summary.openCount
                        : opt.key === 'insurance'
                          ? summary.insuranceAlertCount
                          : opt.key === 'tax'
                            ? summary.taxAlertCount
                            : vehicles.filter((v) => v.type === opt.key).length;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setFilter(opt.key)}
                      className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1e293d] text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <span>{opt.label}</span>
                      <span
                        className={`font-mono tabular-nums text-[11px] ${
                          active ? 'text-sky-300' : 'text-slate-500'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 self-end sm:self-auto">
                <ArrowDownUp
                  className="w-3.5 h-3.5 text-slate-400 shrink-0"
                  aria-hidden="true"
                />
                <label htmlFor="sort-select" className="sr-only">
                  排序方式
                </label>
                <select
                  id="sort-select"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortKey)}
                  className="min-h-[38px] bg-[#121826] text-slate-200 border border-[#1c263b] rounded-xl px-3 text-xs font-medium focus:outline-none focus:border-sky-400 cursor-pointer"
                >
                  <option value="urgency">依緊急度排序</option>
                  <option value="date">依開放日期排序</option>
                  <option value="name">依車名排序</option>
                </select>
              </div>
            </div>

            {/* Vehicle grid */}
            {visibleItems.length === 0 ? (
              <div className="mt-6 py-12 text-center border border-dashed border-[#232f46] rounded-2xl">
                <p className="text-sm text-slate-400">
                  此分類目前沒有符合條件的車輛。
                </p>
                <button
                  type="button"
                  onClick={() => setFilter('all')}
                  className="mt-3 text-xs font-semibold text-sky-300 hover:text-sky-200 cursor-pointer"
                >
                  顯示全部車輛
                </button>
              </div>
            ) : (
              <section
                aria-label="車輛清單"
                className="mt-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5"
              >
                {visibleItems.map(
                  ({ vehicle, info, compulsoryIns, voluntaryIns, taxes }) => (
                    <VehicleCard
                      key={vehicle.id}
                      vehicle={vehicle}
                      info={info}
                      compulsoryIns={compulsoryIns}
                      voluntaryIns={voluntaryIns}
                      taxes={taxes}
                      onExportICS={handleExportICS}
                      onMarkCompleted={handleMarkCompleted}
                      onToggleTaxPaid={handleToggleTaxPaid}
                      onCopySummary={handleCopySummary}
                      onEdit={handleOpenEdit}
                      onRequestDelete={setDeleteTarget}
                    />
                  ),
                )}
              </section>
            )}
          </>
        )}
      </main>

      <footer className="border-t border-[#1c263b] py-5">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <p>車輛資料僅儲存於您的瀏覽器本機，不會上傳至任何伺服器。</p>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="hover:text-slate-300 transition-colors cursor-pointer"
            >
              驗車規則
            </button>
            <button
              type="button"
              onClick={() => setBackupOpen(true)}
              className="hover:text-slate-300 transition-colors cursor-pointer"
            >
              匯出與備份
            </button>
          </div>
        </div>
      </footer>

      {/* Modals & dialogs */}
      <VehicleFormModal
        open={formOpen}
        editingVehicle={editingVehicle}
        onClose={() => {
          setFormOpen(false);
          setEditingVehicle(null);
        }}
        onSave={handleSaveVehicle}
      />

      <InspectionGuideModal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
      />

      <BackupModal
        open={backupOpen}
        vehicles={vehicles}
        onClose={() => setBackupOpen(false)}
        onExportAllICS={handleExportAllICS}
        onExportJSON={handleExportJSON}
        onImportVehicles={handleImportVehicles}
      />

      <InstallAppModal
        open={installOpen}
        isInstallable={isInstallable}
        isIOS={isIOS}
        onInstall={handleTriggerInstall}
        onCopyUrl={handleCopyCurrentUrl}
        onClose={() => setInstallOpen(false)}
      />

      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-4 z-40 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-500/18 border border-amber-400/35 text-amber-200 text-xs font-medium backdrop-blur-sm"
        >
          <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>離線模式，使用本機資料</span>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="確定要刪除這輛車嗎？"
        description={
          deleteTarget
            ? `將移除「${deleteTarget.name}（${deleteTarget.plate}）」的驗車提醒紀錄。刪除後仍可立即點擊復原。`
            : ''
        }
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      {toast && (
        <Toast
          message={toast.message}
          actionLabel={toast.actionLabel}
          onAction={toast.onAction}
        />
      )}
    </div>
  );
}
