import { CircleAlert, CircleCheck, X } from 'lucide-react';
import { createContext, use, useCallback, useMemo, useState } from 'react';
import { cn } from '../utils/cn.js';

/**
 * Small confirmation messages ("Client added") in the corner of the screen.
 *   const toast = useToast();  toast.success('Saved');  toast.error('Could not save');
 */
const ToastContext = createContext(null);
const DISMISS_AFTER_MS = 4000;
let nextId = 1;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => setToasts((current) => current.filter((toast) => toast.id !== id)), []);

  const show = useCallback(
    (message, tone) => {
      const id = nextId++;
      setToasts((current) => [...current.slice(-2), { id, message, tone }]); // at most 3 on screen
      setTimeout(() => dismiss(id), DISMISS_AFTER_MS);
    },
    [dismiss],
  );

  const api = useMemo(
    () => ({ success: (message) => show(message, 'success'), error: (message) => show(message, 'error') }),
    [show],
  );

  return (
    <ToastContext value={api}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex flex-col items-center gap-2 p-4 sm:items-end"
      >
        {toasts.map((toast) => {
          const Icon = toast.tone === 'error' ? CircleAlert : CircleCheck;
          return (
            <div
              key={toast.id}
              role="status"
              className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-lg bg-white p-4 text-sm shadow-lg ring-1 ring-slate-900/10"
            >
              <Icon
                aria-hidden="true"
                className={cn('size-5 shrink-0', toast.tone === 'error' ? 'text-rose-500' : 'text-emerald-500')}
              />
              <p className="flex-1 font-medium text-slate-900">{toast.message}</p>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                className="rounded text-slate-400 hover:text-slate-600"
                aria-label="Dismiss notification"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext>
  );
}

export function useToast() {
  const context = use(ToastContext);
  if (!context) throw new Error('useToast must be used inside <ToastProvider>');
  return context;
}
