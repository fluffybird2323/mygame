import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useToastStore, Toast, ToastKind } from '../store/useToastStore';

const KIND_STYLES: Record<ToastKind, { bar: string; bg: string; border: string; text: string }> = {
  error:       { bar: 'bg-red-500',    bg: 'bg-[#2d1a1a]',  border: 'border-red-600/60',    text: 'text-red-200' },
  success:     { bar: 'bg-emerald-500',bg: 'bg-[#1a2d1e]',  border: 'border-emerald-600/60',text: 'text-emerald-200' },
  warning:     { bar: 'bg-amber-400',  bg: 'bg-[#2d2510]',  border: 'border-amber-500/60',  text: 'text-amber-200' },
  info:        { bar: 'bg-blue-500',   bg: 'bg-[#141e2d]',  border: 'border-blue-500/60',   text: 'text-blue-200' },
  gold:        { bar: 'bg-yellow-400', bg: 'bg-[#2a2010]',  border: 'border-yellow-500/60', text: 'text-yellow-200' },
  achievement: { bar: 'bg-purple-500', bg: 'bg-[#1e1030]',  border: 'border-purple-500/60', text: 'text-purple-100' },
};

const KIND_ICON: Record<ToastKind, string> = {
  error:       '✕',
  success:     '✓',
  warning:     '⚠',
  info:        'ℹ',
  gold:        '🪙',
  achievement: '🏆',
};

function ToastItem({ toast, onDismiss }: { toast: Toast; onDismiss: () => void }) {
  const [visible, setVisible] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    // Trigger enter animation
    const t = setTimeout(() => setVisible(true), 10);
    // Trigger leave animation just before expiry
    const remaining = toast.expiresAt - Date.now();
    const leaveT = setTimeout(() => setLeaving(true), Math.max(0, remaining - 380));
    return () => { clearTimeout(t); clearTimeout(leaveT); };
  }, []);

  const s = KIND_STYLES[toast.kind];

  return (
    <div
      className={`
        relative flex items-start gap-3 px-4 py-3 rounded-xl border shadow-2xl
        backdrop-blur-md min-w-[260px] max-w-[340px]
        transition-all duration-300 ease-out
        ${s.bg} ${s.border} ${s.text}
        ${visible && !leaving ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-8'}
      `}
    >
      {/* Colored left bar */}
      <div className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-xl ${s.bar}`} />

      {/* Icon */}
      <span className="text-base mt-0.5 shrink-0 pl-1">
        {toast.icon ?? KIND_ICON[toast.kind]}
      </span>

      {/* Message */}
      <p className="flex-1 text-sm font-medium leading-snug">{toast.message}</p>

      {/* Dismiss */}
      <button onClick={onDismiss} className="opacity-40 hover:opacity-80 mt-0.5 shrink-0 transition-opacity">
        <X size={13} />
      </button>

      {/* Progress bar (time remaining) */}
      <ProgressBar durationMs={toast.expiresAt - Date.now() + 380} barColor={s.bar} />
    </div>
  );
}

function ProgressBar({ durationMs, barColor }: { durationMs: number; barColor: string }) {
  const [width, setWidth] = useState(100);
  useEffect(() => {
    const start = Date.now();
    let raf: number;
    const tick = () => {
      const elapsed = Date.now() - start;
      setWidth(Math.max(0, 100 - (elapsed / durationMs) * 100));
      if (elapsed < durationMs) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="absolute bottom-0 left-1 right-0 h-0.5 bg-white/10 rounded-b-xl overflow-hidden">
      <div
        className={`h-full ${barColor} opacity-50 transition-none`}
        style={{ width: `${width}%` }}
      />
    </div>
  );
}

export function ToastLayer() {
  const { toasts, dismiss } = useToastStore();

  return (
    <div className="absolute top-20 right-3 z-[999] flex flex-col gap-2 items-end pointer-events-none">
      {toasts.map(t => (
        <div key={t.id} className="pointer-events-auto">
          <ToastItem toast={t} onDismiss={() => dismiss(t.id)} />
        </div>
      ))}
    </div>
  );
}
