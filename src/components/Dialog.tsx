"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

export function Dialog({
  title,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el && !el.open) el.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className={`m-auto max-h-[88dvh] w-[calc(100%-1.5rem)] rounded border border-line-strong bg-surface p-0 text-ink backdrop:bg-black/50 ${wide ? "max-w-2xl" : "max-w-md"}`}
    >
      <div className="sticky top-0 flex items-center justify-between border-b border-line bg-surface px-4 py-3">
        <h2 className="font-semibold">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Закрыть" className="p-1 text-muted hover:text-ink">
          <X size={18} />
        </button>
      </div>
      <div className="p-4">{children}</div>
    </dialog>
  );
}
