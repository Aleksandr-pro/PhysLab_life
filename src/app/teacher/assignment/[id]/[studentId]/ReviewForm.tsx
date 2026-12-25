"use client";

import { useState, useTransition } from "react";
import { reviewSubmission } from "@/app/actions/teacher";

export function ReviewForm(props: {
  submissionId: number;
  status: string;
  grade: number | null;
  comment: string;
  sent: string | null;
  late: boolean;
}) {
  const [grade, setGrade] = useState(props.grade);
  const [comment, setComment] = useState(props.comment);
  const [message, setMessage] = useState<{ error?: string; ok?: string }>({});
  const [pending, start] = useTransition();
  const open = props.status === "submitted" || props.status === "graded";

  const send = (action: "grade" | "return") =>
    start(async () => {
      const res = await reviewSubmission({ submissionId: props.submissionId, action, grade, comment });
      setMessage(res.error ? { error: res.error } : { ok: action === "grade" ? "Оценка сохранена" : "Работа возвращена ученику" });
    });

  if (!open) {
    return (
      <div className="text-sm">
        <p className="text-muted">
          {props.status === "returned" ? "Работа возвращена на доработку. Оценить можно после повторной отправки." : "Ученик ещё работает над заданием. Оценить можно после отправки."}
        </p>
        {message.ok && <p className="mt-3 text-ok">{message.ok}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-[13px] text-muted">
        Отправлено: {props.sent ?? "—"}
        {props.late && <span className="text-danger"> · с опозданием</span>}
      </p>
      <div>
        <span className="label">Оценка по 10-балльной шкале</span>
        <div className="grid grid-cols-5 gap-1">
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
            <button key={n} type="button" aria-pressed={grade === n} onClick={() => setGrade(n)} className={`btn tabular-nums ${grade === n ? "btn-primary" : ""}`}>
              {n}
            </button>
          ))}
        </div>
      </div>
      <label className="block">
        <span className="label">Комментарий</span>
        <textarea className="input" rows={4} maxLength={2000} value={comment} onChange={(e) => setComment(e.target.value)} />
      </label>
      {message.error && <p className="text-sm text-danger">{message.error}</p>}
      {message.ok && <p className="text-sm text-ok">{message.ok}</p>}
      <div className="flex flex-col gap-2">
        <button type="button" className="btn btn-primary" disabled={pending || !grade} onClick={() => send("grade")}>
          {props.status === "graded" ? "Изменить оценку" : "Выставить оценку"}
        </button>
        <button type="button" className="btn" disabled={pending} onClick={() => send("return")}>
          Вернуть на доработку
        </button>
      </div>
    </div>
  );
}
