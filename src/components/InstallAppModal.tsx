import { useEffect } from 'react';
import { Copy, Smartphone, X } from 'lucide-react';

interface InstallAppModalProps {
  open: boolean;
  isInstallable: boolean;
  isIOS: boolean;
  onInstall: () => Promise<void>;
  onCopyUrl: () => void;
  onClose: () => void;
}

export function InstallAppModal({
  open,
  isInstallable,
  isIOS,
  onInstall,
  onCopyUrl,
  onClose,
}: InstallAppModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto bg-[#121826] border border-[#232f46] rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 pb-safe animate-sheet-up">
        <div
          className="w-10 h-1 bg-slate-600/70 rounded-full mx-auto mb-3 sm:hidden"
          aria-hidden="true"
        />

        <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#1e293d]">
          <h2 id="install-modal-title" className="text-lg font-semibold text-white">
            安裝到手機與打包 APK
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉安裝說明"
            className="inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-xl text-slate-400 hover:text-white hover:bg-[#1a2438] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 space-y-5 text-sm text-slate-300 leading-relaxed">
          {/* Option 1: Direct PWA install */}
          <section>
            <h3 className="text-sm font-semibold text-white">
              方式一：直接安裝為手機 App（推薦・可離線使用）
            </h3>
            <p className="mt-1.5 text-xs text-slate-400">
              本工具已完成 PWA 設定（圖示、全螢幕模式與離線快取），安裝到桌面後即可像原生 App 一樣獨立開啟，無需透過應用商店。
            </p>

            {isInstallable ? (
              <button
                type="button"
                onClick={onInstall}
                className="mt-3 w-full inline-flex items-center justify-center gap-2 min-h-[44px] rounded-xl bg-sky-400 text-slate-950 text-sm font-semibold hover:bg-sky-300 transition-colors cursor-pointer"
              >
                <Smartphone className="w-4 h-4" aria-hidden="true" />
                <span>立即安裝到裝置</span>
              </button>
            ) : isIOS ? (
              <ol className="mt-2.5 space-y-1.5 text-xs text-slate-300 list-decimal list-inside">
                <li>使用 Safari 開啟本頁面。</li>
                <li>點擊底部工具列的「分享」圖示。</li>
                <li>往下滑並選擇「加入主畫面」，再按「新增」。</li>
              </ol>
            ) : (
              <ol className="mt-2.5 space-y-1.5 text-xs text-slate-300 list-decimal list-inside">
                <li>用 Android 手機的 Chrome 開啟發布後的網址。</li>
                <li>點右上角「⋮」選單，選擇「安裝應用程式」或「加到主畫面」。</li>
                <li>確認後桌面即會出現「驗車提醒」圖示，離線也能正常使用。</li>
              </ol>
            )}
          </section>

          {/* Option 2: Package APK via PWABuilder */}
          <section className="pt-4 border-t border-[#1e293d]">
            <h3 className="text-sm font-semibold text-white">
              方式二：打包成可下載的 Android APK 檔案
            </h3>
            <p className="mt-1.5 text-xs text-slate-400">
              目前環境無法直接編譯簽署 APK。您可以先發布此應用取得公開 HTTPS 網址，再用免費的 PWABuilder 線上產生 APK 安裝檔：
            </p>
            <ol className="mt-2.5 space-y-1.5 text-xs text-slate-300 list-decimal list-inside">
              <li>將本專案發布取得公開 HTTPS 網址並複製。</li>
              <li>前往 PWABuilder（pwabuilder.com），貼上網址後點 Start。</li>
              <li>選擇 Android → Package For Stores，即可下載包含 APK 的壓縮包。</li>
            </ol>

            <button
              type="button"
              onClick={onCopyUrl}
              className="mt-3 w-full inline-flex items-center justify-center gap-2 min-h-[42px] rounded-xl bg-[#1a2438] text-slate-100 text-xs font-semibold hover:bg-[#24324d] transition-colors cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
              <span>複製目前頁面網址</span>
            </button>
          </section>
        </div>

        <div className="mt-5">
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[44px] rounded-xl bg-[#1a2438] text-slate-100 text-sm font-semibold hover:bg-[#24324d] transition-colors cursor-pointer"
          >
            關閉
          </button>
        </div>
      </div>
    </div>
  );
}
