interface ToastProps {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function Toast({ message, actionLabel, onAction }: ToastProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-2.5 rounded-xl bg-[#1a2438] border border-[#2d3d5c] text-slate-100 text-sm shadow-xl max-w-[calc(100vw-2rem)] animate-toast-in"
    >
      <span className="truncate">{message}</span>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="text-sky-300 font-semibold whitespace-nowrap shrink-0 hover:text-sky-200 cursor-pointer"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
