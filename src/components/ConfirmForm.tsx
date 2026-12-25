"use client";

import { Trash2 } from "lucide-react";

export function ConfirmForm({
  action,
  id,
  message,
  label,
  small = false,
}: {
  action: (form: FormData) => Promise<void>;
  id: number;
  message: string;
  label: string;
  small?: boolean;
}) {
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <button className={`btn btn-danger ${small ? "btn-sm btn-icon !w-8" : ""}`} aria-label={label} title={label}>
        <Trash2 size={15} />
        {!small && label}
      </button>
    </form>
  );
}
