import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import {
  VEHICLE_TYPE_LABELS,
  Vehicle,
  VehicleType,
} from '../types/vehicle';
import {
  calcInsuranceInfo,
  calcNextWindow,
  formatDate,
  getStatusLabel,
} from '../utils/inspection';

interface VehicleFormModalProps {
  open: boolean;
  editingVehicle: Vehicle | null;
  onClose: () => void;
  onSave: (data: {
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
  }) => void;
}

const DEFAULT_YEAR = String(new Date().getFullYear() - 6);

export function VehicleFormModal({
  open,
  editingVehicle,
  onClose,
  onSave,
}: VehicleFormModalProps) {
  const [name, setName] = useState('');
  const [plate, setPlate] = useState('');
  const [type, setType] = useState<VehicleType>('car');
  const [mfgYear, setMfgYear] = useState(DEFAULT_YEAR);
  const [regDate, setRegDate] = useState('');
  const [note, setNote] = useState('');
  const [compulsoryInsExpiry, setCompulsoryInsExpiry] = useState('');
  const [voluntaryInsExpiry, setVoluntaryInsExpiry] = useState('');
  const [isElectric, setIsElectric] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingVehicle) {
      setName(editingVehicle.name);
      setPlate(editingVehicle.plate);
      setType(editingVehicle.type);
      setMfgYear(String(editingVehicle.mfgYear));
      setRegDate(editingVehicle.regDate);
      setNote(editingVehicle.note ?? '');
      setCompulsoryInsExpiry(editingVehicle.compulsoryInsExpiry ?? '');
      setVoluntaryInsExpiry(editingVehicle.voluntaryInsExpiry ?? '');
      setIsElectric(Boolean(editingVehicle.isElectric));
    } else {
      setName('');
      setPlate('');
      setType('car');
      setMfgYear(DEFAULT_YEAR);
      setRegDate('');
      setNote('');
      setCompulsoryInsExpiry('');
      setVoluntaryInsExpiry('');
      setIsElectric(false);
    }
  }, [open, editingVehicle]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const previewWindow = useMemo(() => {
    const yearNum = Number(mfgYear);
    if (!regDate || !Number.isFinite(yearNum) || yearNum < 1950) return null;
    return calcNextWindow({
      id: editingVehicle?.id ?? 'preview',
      name: name || '預覽',
      plate: plate || 'PREVIEW',
      type,
      mfgYear: String(yearNum),
      regDate,
      completedCycles: editingVehicle?.completedCycles ?? [],
    });
  }, [editingVehicle, mfgYear, name, plate, regDate, type]);

  const previewCompulsory = useMemo(
    () => calcInsuranceInfo(compulsoryInsExpiry),
    [compulsoryInsExpiry],
  );
  const previewVoluntary = useMemo(
    () => calcInsuranceInfo(voluntaryInsExpiry),
    [voluntaryInsExpiry],
  );

  if (!open) return null;

  const maxYear = new Date().getFullYear() + 1;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanPlate = plate.trim().toUpperCase();
    const yearNum = Number(mfgYear);

    if (!cleanName) {
      setError('請輸入車輛暱稱或車款。');
      return;
    }
    if (!cleanPlate) {
      setError('請輸入車牌號碼。');
      return;
    }
    if (!Number.isInteger(yearNum) || yearNum < 1950 || yearNum > maxYear) {
      setError(`請輸入 1950 到 ${maxYear} 之間的西元出廠年份。`);
      return;
    }
    if (!regDate) {
      setError('請選擇行照指定驗車日或發照日。');
      return;
    }

    onSave({
      id: editingVehicle?.id,
      name: cleanName,
      plate: cleanPlate,
      type,
      mfgYear: String(yearNum),
      regDate,
      note: note.trim(),
      compulsoryInsExpiry,
      voluntaryInsExpiry,
      isElectric,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="vehicle-form-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto bg-[#121826] border border-[#232f46] rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 pb-safe animate-sheet-up">
        <div
          className="w-10 h-1 bg-slate-600/70 rounded-full mx-auto mb-3 sm:hidden"
          aria-hidden="true"
        />

        <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#1e293d]">
          <h2
            id="vehicle-form-title"
            className="text-lg font-semibold text-white"
          >
            {editingVehicle ? '編輯車輛' : '新增車輛'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉表單"
            className="inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-xl text-slate-400 hover:text-white hover:bg-[#1a2438] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="v-name"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                車輛暱稱 / 車款
              </label>
              <input
                id="v-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="例：Mondeo / GSX-S1000"
                className="w-full min-h-[44px] bg-[#0b0f19] text-slate-100 placeholder:text-slate-500 border border-[#232f46] rounded-xl px-3.5 text-sm focus:outline-none focus:border-sky-400 transition-colors"
                required
              />
            </div>

            <div>
              <label
                htmlFor="v-plate"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                車牌號碼
              </label>
              <input
                id="v-plate"
                type="text"
                value={plate}
                onChange={(e) => setPlate(e.target.value.toUpperCase())}
                placeholder="例：ABC-1234"
                className="w-full min-h-[44px] bg-[#0b0f19] text-slate-100 placeholder:text-slate-500 border border-[#232f46] rounded-xl px-3.5 text-sm font-mono tracking-wide focus:outline-none focus:border-sky-400 transition-colors"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="v-type"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                驗車類型
              </label>
              <select
                id="v-type"
                value={type}
                onChange={(e) => setType(e.target.value as VehicleType)}
                className="w-full min-h-[44px] bg-[#0b0f19] text-slate-100 border border-[#232f46] rounded-xl px-3 text-sm focus:outline-none focus:border-sky-400 transition-colors"
              >
                <option value="car">{VEHICLE_TYPE_LABELS.car}（10年+半年1次）</option>
                <option value="heavy">
                  {VEHICLE_TYPE_LABELS.heavy}（10年+半年1次）
                </option>
                <option value="scooter">
                  {VEHICLE_TYPE_LABELS.scooter}（滿5年每年1次）
                </option>
              </select>
            </div>

            <div>
              <label
                htmlFor="v-mfg-year"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                出廠年份（西元）
              </label>
              <input
                id="v-mfg-year"
                type="number"
                min={1950}
                max={maxYear}
                value={mfgYear}
                onChange={(e) => setMfgYear(e.target.value)}
                placeholder="例：2018"
                className="w-full min-h-[44px] bg-[#0b0f19] text-slate-100 placeholder:text-slate-500 border border-[#232f46] rounded-xl px-3.5 text-sm font-mono tabular-nums focus:outline-none focus:border-sky-400 transition-colors"
                required
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="v-reg-date"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              {type === 'scooter'
                ? '行照發照日（依發照月份前後 1 個月計算）'
                : '行照指定驗車日 / 發照日（只需月日準確）'}
            </label>
            <input
              id="v-reg-date"
              type="date"
              value={regDate}
              onChange={(e) => setRegDate(e.target.value)}
              className="w-full min-h-[44px] bg-[#0b0f19] text-slate-100 border border-[#232f46] rounded-xl px-3.5 text-sm font-mono tabular-nums focus:outline-none focus:border-sky-400 transition-colors"
              required
            />
            <p className="mt-1.5 text-[11px] text-slate-400">
              {isElectric
                ? '稅費試算：電動車現行免徵牌照稅（至 2030/12/31）與汽燃費。'
                : type === 'scooter'
                  ? '稅費試算：150cc 以下免徵牌照稅；燃料稅每年 07/01–07/31（04/30 前登記扣款）。'
                  : '稅費試算：牌照稅 04/01–04/30（01/31 前登記扣款）；燃料稅 07/01–07/31（04/30 前登記扣款）。'}
            </p>
            <label className="mt-2.5 inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none min-h-[32px]">
              <input
                type="checkbox"
                checked={isElectric}
                onChange={(e) => setIsElectric(e.target.checked)}
                className="w-4 h-4 rounded accent-sky-400 cursor-pointer"
              />
              <span>電動車（免徵牌照稅與燃料稅）</span>
            </label>
          </div>

          <div className="pt-3 border-t border-[#1e293d]">
            <p className="text-xs font-medium text-slate-300 mb-2.5">
              保險到期日（選填，匯出 .ics 時一併加入提醒）
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="v-compulsory-ins"
                  className="block text-xs text-slate-400 mb-1.5"
                >
                  強制險到期日
                </label>
                <input
                  id="v-compulsory-ins"
                  type="date"
                  value={compulsoryInsExpiry}
                  onChange={(e) => setCompulsoryInsExpiry(e.target.value)}
                  className="w-full min-h-[44px] bg-[#0b0f19] text-slate-100 border border-[#232f46] rounded-xl px-3.5 text-sm font-mono tabular-nums focus:outline-none focus:border-sky-400 transition-colors"
                />
                {previewCompulsory && (
                  <p
                    className={`mt-1 text-[11px] tabular-nums ${
                      previewCompulsory.status === 'expired' ||
                      previewCompulsory.status === 'urgent'
                        ? 'text-rose-300'
                        : previewCompulsory.status === 'soon'
                          ? 'text-amber-300'
                          : 'text-emerald-300'
                    }`}
                  >
                    {previewCompulsory.label}
                    {previewCompulsory.daysRemaining < 30
                      ? '（驗車需 30 日以上效期）'
                      : ''}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="v-voluntary-ins"
                  className="block text-xs text-slate-400 mb-1.5"
                >
                  任意險到期日
                </label>
                <input
                  id="v-voluntary-ins"
                  type="date"
                  value={voluntaryInsExpiry}
                  onChange={(e) => setVoluntaryInsExpiry(e.target.value)}
                  className="w-full min-h-[44px] bg-[#0b0f19] text-slate-100 border border-[#232f46] rounded-xl px-3.5 text-sm font-mono tabular-nums focus:outline-none focus:border-sky-400 transition-colors"
                />
                {previewVoluntary && (
                  <p
                    className={`mt-1 text-[11px] tabular-nums ${
                      previewVoluntary.status === 'expired' ||
                      previewVoluntary.status === 'urgent'
                        ? 'text-rose-300'
                        : previewVoluntary.status === 'soon'
                          ? 'text-amber-300'
                          : 'text-emerald-300'
                    }`}
                  >
                    {previewVoluntary.label}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="v-note"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              檢查備註（選填）
            </label>
            <input
              id="v-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="例：小港代檢廠、記得帶行照與強制險證"
              className="w-full min-h-[44px] bg-[#0b0f19] text-slate-100 placeholder:text-slate-500 border border-[#232f46] rounded-xl px-3.5 text-sm focus:outline-none focus:border-sky-400 transition-colors"
            />
          </div>

          {previewWindow && (
            <div className="pt-3 border-t border-[#1e293d]">
              <p className="text-xs text-slate-400">試算下次區間</p>
              <p className="mt-1 font-mono text-sm font-semibold text-white tabular-nums">
                {formatDate(previewWindow.start)} – {formatDate(previewWindow.end)}
              </p>
              <p className="mt-0.5 text-xs text-sky-300 tabular-nums">
                {getStatusLabel(previewWindow)} ·{' '}
                {previewWindow.isSemiAnnual ? '半年 1 次' : '每年 1 次'}
              </p>
            </div>
          )}

          {error && (
            <p className="text-xs font-medium text-rose-300" role="alert">
              {error}
            </p>
          )}

          <div className="pt-2 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl bg-[#1a2438] text-slate-200 text-sm font-semibold hover:bg-[#24324d] transition-colors cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-sky-400 text-slate-950 text-sm font-semibold hover:bg-sky-300 active:opacity-90 transition-colors cursor-pointer"
            >
              {editingVehicle ? '儲存變更' : '儲存車輛'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
