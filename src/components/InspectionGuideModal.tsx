import { useEffect } from 'react';
import { X } from 'lucide-react';

interface InspectionGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export function InspectionGuideModal({
  open,
  onClose,
}: InspectionGuideModalProps) {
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
      aria-labelledby="guide-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-lg max-h-[88vh] overflow-y-auto bg-[#121826] border border-[#232f46] rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 pb-safe animate-sheet-up">
        <div
          className="w-10 h-1 bg-slate-600/70 rounded-full mx-auto mb-3 sm:hidden"
          aria-hidden="true"
        />

        <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#1e293d]">
          <h2 id="guide-modal-title" className="text-lg font-semibold text-white">
            驗車與稅費規則須知
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉驗車須知"
            className="inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-xl text-slate-400 hover:text-white hover:bg-[#1a2438] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 space-y-5 text-sm text-slate-300 leading-relaxed">
          <section>
            <h3 className="text-sm font-semibold text-white">週期計算規則</h3>
            <dl className="mt-2.5 space-y-3 divide-y divide-[#1e293d]">
              <div className="pt-0">
                <dt className="font-medium text-slate-100">自用小客車 / 大型重機</dt>
                <dd className="mt-0.5 text-xs text-slate-400">
                  出廠未滿 5 年免定檢；滿 5 年未滿 10 年每年 1 次；滿 10 年以上每半年 1 次。驗車期限為行照指定檢驗日期前後各 1 個月。
                </dd>
              </div>
              <div className="pt-3">
                <dt className="font-medium text-slate-100">普通機車排氣定檢</dt>
                <dd className="mt-0.5 text-xs text-slate-400">
                  出廠滿 5 年起每年實施 1 次，檢驗期間為行照發照月份的前後各 1 個月（整月計算）。
                </dd>
              </div>
            </dl>
          </section>

          <section className="pt-4 border-t border-[#1e293d]">
            <h3 className="text-sm font-semibold text-white">現場攜帶清單</h3>
            <ul className="mt-2.5 space-y-1.5 text-xs text-slate-300 list-disc list-inside">
              <li>行車執照正本</li>
              <li>有效期限 30 日以上的強制汽車責任保險證</li>
              <li>檢驗費用（自用小客車 450 元、大型重機 200 元；機車排氣定檢免費）</li>
              <li>事前檢查大燈、方向燈、煞車燈、喇叭、胎紋深度與車牌污損</li>
            </ul>
          </section>

          <section className="pt-4 border-t border-[#1e293d]">
            <h3 className="text-sm font-semibold text-white">
              牌照稅・燃料稅與可登記繳費時間
            </h3>
            <dl className="mt-2.5 space-y-3 divide-y divide-[#1e293d]">
              <div className="pt-0">
                <dt className="font-medium text-slate-100">
                  使用牌照稅（汽車／151cc 以上重機）
                </dt>
                <dd className="mt-0.5 text-xs text-slate-400">
                  開徵繳費：<span className="font-mono text-slate-200">04/01 – 04/30</span>（遇假日順延）。<br />
                  可登記約定扣款／電子繳款單：全年開放，當期生效建議於{' '}
                  <span className="font-mono text-slate-200">01/31</span> 前完成申請（開徵前 2 個月）。<br />
                  免徵對象：150cc 以下普通機車、電動車（現行免徵至 2030/12/31）。
                </dd>
              </div>
              <div className="pt-3">
                <dt className="font-medium text-slate-100">
                  汽燃費／燃料稅（汽車／大型重機／普通機車）
                </dt>
                <dd className="mt-0.5 text-xs text-slate-400">
                  開徵繳費：<span className="font-mono text-slate-200">07/01 – 07/31</span>（遇假日順延）。<br />
                  可登記約定扣款／電子繳款單：全年開放，當期生效建議於{' '}
                  <span className="font-mono text-slate-200">04/30</span> 前完成申請（開徵前 2 個月）。<br />
                  免徵對象：電動車免徵汽車燃料使用費。
                </dd>
              </div>
            </dl>
          </section>

          <section className="pt-4 border-t border-[#1e293d]">
            <h3 className="text-sm font-semibold text-white">行事曆匯出說明</h3>
            <p className="mt-1.5 text-xs text-slate-400">
              匯出的 .ics 檔案支援 iPhone 行事曆、Google 日曆與 Outlook。內含驗車開放／截止提醒、檢查備註、保險年度到期提醒（30 天前與 7 天前），以及牌照稅／燃料稅的開徵日與登記扣款截止提醒（整批匯出會自動合併避免重複）。
            </p>
          </section>

          <p className="pt-2 text-[11px] text-slate-500">
            本工具計算結果僅供提醒參考，實際應檢日期與免檢資格請以公路局監理服務網或環境部公告為準。
          </p>
        </div>

        <div className="mt-5">
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[44px] rounded-xl bg-[#1a2438] text-slate-100 text-sm font-semibold hover:bg-[#24324d] transition-colors cursor-pointer"
          >
            我知道了
          </button>
        </div>
      </div>
    </div>
  );
}
