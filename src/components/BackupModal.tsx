import { useEffect, useRef, useState } from 'react';
import { CalendarPlus, Download, Upload, X } from 'lucide-react';
import { Vehicle } from '../types/vehicle';
import { parseVehiclesBackupJSON } from '../utils/calendar';

interface BackupModalProps {
  open: boolean;
  vehicles: Vehicle[];
  onClose: () => void;
  onExportAllICS: () => void;
  onExportJSON: () => void;
  onImportVehicles: (incoming: Vehicle[], mode: 'merge' | 'replace') => void;
}

export function BackupModal({
  open,
  vehicles,
  onClose,
  onExportAllICS,
  onExportJSON,
  onImportVehicles,
}: BackupModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    try {
      const text = await file.text();
      const parsed = parseVehiclesBackupJSON(text);
      onImportVehicles(parsed, importMode);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : '無法讀取備份檔案，請確認為有效的 JSON 格式。',
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="backup-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-md bg-[#121826] border border-[#232f46] rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 pb-safe animate-sheet-up">
        <div
          className="w-10 h-1 bg-slate-600/70 rounded-full mx-auto mb-3 sm:hidden"
          aria-hidden="true"
        />

        <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#1e293d]">
          <h2 id="backup-modal-title" className="text-lg font-semibold text-white">
            匯出與備份
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉匯出與備份"
            className="inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-xl text-slate-400 hover:text-white hover:bg-[#1a2438] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          <div>
            <h3 className="text-sm font-semibold text-white">整批匯出行事曆</h3>
            <p className="mt-1 text-xs text-slate-400">
              將目前所有車輛的驗車提醒打包為單一 .ics 檔案，一次匯入手機或電腦日曆。
            </p>
            <button
              type="button"
              disabled={vehicles.length === 0}
              onClick={() => {
                onExportAllICS();
                onClose();
              }}
              className="mt-3 w-full inline-flex items-center justify-center gap-2 min-h-[44px] rounded-xl bg-sky-400 text-slate-950 text-sm font-semibold hover:bg-sky-300 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <CalendarPlus className="w-4 h-4" aria-hidden="true" />
              <span>全部匯出 .ics（{vehicles.length} 輛）</span>
            </button>
          </div>

          <div className="pt-4 border-t border-[#1e293d]">
            <h3 className="text-sm font-semibold text-white">資料備份（JSON）</h3>
            <p className="mt-1 text-xs text-slate-400">
              車輛資料僅儲存在此瀏覽器中，換手機或清除瀏覽紀錄前可先下載備份檔。
            </p>

            <div className="mt-3 flex items-center gap-1 p-1 bg-[#0b0f19] rounded-xl">
              <button
                type="button"
                onClick={() => setImportMode('merge')}
                className={`flex-1 min-h-[36px] rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  importMode === 'merge'
                    ? 'bg-[#1a2438] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                還原時合併現有
              </button>
              <button
                type="button"
                onClick={() => setImportMode('replace')}
                className={`flex-1 min-h-[36px] rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  importMode === 'replace'
                    ? 'bg-[#1a2438] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                還原時覆蓋現有
              </button>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={vehicles.length === 0}
                onClick={onExportJSON}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] rounded-xl bg-[#1a2438] text-slate-100 text-xs font-semibold hover:bg-[#24324d] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>下載備份</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] rounded-xl bg-[#1a2438] text-slate-100 text-xs font-semibold hover:bg-[#24324d] transition-colors cursor-pointer"
              >
                <Upload className="w-4 h-4" aria-hidden="true" />
                <span>匯入還原</span>
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />

            {error && (
              <p className="mt-2.5 text-xs font-medium text-rose-300" role="alert">
                {error}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
