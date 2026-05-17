import { create } from 'zustand';

export type ToastKind = 'error' | 'success' | 'warning' | 'info' | 'gold' | 'achievement';

export interface Toast {
  id: string;
  message: string;
  kind: ToastKind;
  icon?: string;
  expiresAt: number;
}

interface ToastStore {
  toasts: Toast[];
  push: (message: string, kind?: ToastKind, icon?: string, durationMs?: number) => void;
  dismiss: (id: string) => void;
  clear: () => void;
}

export const useToastStore = create<ToastStore>((set) => ({
  toasts: [],

  push: (message, kind = 'info', icon, durationMs = 2800) => {
    const id = `toast-${Date.now()}-${Math.random()}`;
    const expiresAt = Date.now() + durationMs;
    set(s => ({
      toasts: [...s.toasts.slice(-4), { id, message, kind, icon, expiresAt }],
    }));
    setTimeout(() => {
      set(s => ({ toasts: s.toasts.filter(t => t.id !== id) }));
    }, durationMs + 400); // +400 for exit animation
  },

  dismiss: (id) => set(s => ({ toasts: s.toasts.filter(t => t.id !== id) })),
  clear: () => set({ toasts: [] }),
}));

// Convenience helpers
export const toast = {
  error:       (msg: string, icon?: string) => useToastStore.getState().push(msg, 'error', icon),
  success:     (msg: string, icon?: string) => useToastStore.getState().push(msg, 'success', icon),
  warning:     (msg: string, icon?: string) => useToastStore.getState().push(msg, 'warning', icon),
  info:        (msg: string, icon?: string) => useToastStore.getState().push(msg, 'info', icon),
  gold:        (msg: string, icon?: string) => useToastStore.getState().push(msg, 'gold', icon),
  achievement: (msg: string, icon?: string) => useToastStore.getState().push(msg, 'achievement', icon, 4500),
};
