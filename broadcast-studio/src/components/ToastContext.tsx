import React, { createContext, useCallback, useContext, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, RotateCcw, X } from 'lucide-react';

export interface ToastItem {
  id: number;
  type: 'success' | 'info' | 'warn' | 'error';
  message: string;
  undoLabel?: string;
  onUndo?: () => void;
}

interface ToastContextValue {
  pushToast: (item: Omit<ToastItem, 'id'>) => void;
}

const ToastContext = createContext<ToastContextValue>({ pushToast: () => {} });

export const useToast = () => useContext(ToastContext);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setItems((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (item: Omit<ToastItem, 'id'>) => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setItems((prev) => [...prev.slice(-3), { ...item, id }]);
      setTimeout(() => dismiss(id), item.onUndo ? 5500 : 3400);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      <div className="fixed bottom-4 right-4 z-[90] flex flex-col gap-2 w-80 max-w-[92vw] pointer-events-none">
        {items.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-2.5 px-3.5 py-3 shadow-2xl border backdrop-blur-md anim-slide-up ${
              t.type === 'error'
                ? 'bg-[#260e0e]/95 border-[#e53935]/70 text-[#FAF5EB]'
                : t.type === 'warn'
                  ? 'bg-[#261b0c]/95 border-[#f3d29a]/60 text-[#FAF5EB]'
                  : t.type === 'success'
                    ? 'bg-[#111f15]/95 border-[#60bc67]/60 text-[#FAF5EB]'
                    : 'bg-[#171411]/95 border-[#cfaf78]/45 text-[#FAF5EB]'
            }`}
          >
            {t.type === 'error' || t.type === 'warn' ? (
              <AlertCircle
                className={`w-4 h-4 shrink-0 mt-0.5 ${
                  t.type === 'error' ? 'text-[#e53935]' : 'text-[#f3d29a]'
                }`}
              />
            ) : t.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#60bc67]" />
            ) : (
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#cfaf78]" />
            )}
            <div className="flex-1 min-w-0 text-xs leading-snug">
              <div>{t.message}</div>
              {t.onUndo && (
                <button
                  onClick={() => {
                    t.onUndo?.();
                    dismiss(t.id);
                  }}
                  className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#f3d29a] hover:text-white cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" /> {t.undoLabel || 'Undo'}
                </button>
              )}
            </div>
            <button
              onClick={() => dismiss(t.id)}
              className="text-[#938775] hover:text-white cursor-pointer"
              aria-label="Dismiss"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};
