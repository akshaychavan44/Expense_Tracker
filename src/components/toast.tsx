"use client";

import { Check } from "lucide-react";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

const ToastContext = createContext<(message: string) => void>(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ message: string; key: number } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext value={(message) => setToast({ message, key: Date.now() })}>
      {children}
      <div role="status" className="pointer-events-none fixed inset-x-0 top-4 z-50 flex justify-center px-4">
        {toast && (
          <p key={toast.key} className="flex items-center gap-2 rounded-full bg-ink px-5 py-3 font-semibold text-white shadow-lg">
            <Check aria-hidden className="text-lime" size={20} strokeWidth={2.5} />
            {toast.message}
          </p>
        )}
      </div>
    </ToastContext>
  );
}
