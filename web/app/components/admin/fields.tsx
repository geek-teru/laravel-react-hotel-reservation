import { useId, type ReactNode, type TextareaHTMLAttributes } from "react";

import { cn } from "~/components/ui/cn";
import { fieldBorder } from "~/components/ui/field";

export interface TextAreaFieldProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  error?: string;
  hint?: string;
}

/** 複数行の入力欄（TextField と同じ見た目） */
export function TextAreaField({
  label,
  error,
  hint,
  id,
  className,
  rows = 4,
  ...props
}: TextAreaFieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const messageId = `${inputId}-message`;
  const message = error ?? hint;

  return (
    <div className={className}>
      <label
        htmlFor={inputId}
        className="mb-1 block text-xs font-medium tracking-wider text-muted"
      >
        {label}
      </label>
      <textarea
        id={inputId}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={message ? messageId : undefined}
        className={cn(
          "block w-full rounded-sm border bg-white px-3 py-2 text-sm text-body",
          "focus:border-gold-500 focus:ring-2 focus:ring-gold-400/60 focus:outline-none",
          fieldBorder(Boolean(error)),
        )}
        {...props}
      />
      {message && (
        <p
          id={messageId}
          className={cn("mt-1 text-xs", error ? "text-red-700" : "text-muted")}
        >
          {message}
        </p>
      )}
    </div>
  );
}

/** 画面の上に出す結果のお知らせ（成功・失敗） */
export function Notice({
  tone,
  children,
}: {
  tone: "success" | "error";
  children: ReactNode;
}) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "rounded border px-4 py-3 text-sm",
        tone === "error"
          ? "border-red-200 bg-red-50 text-red-800"
          : "border-emerald-200 bg-emerald-50 text-emerald-800",
      )}
    >
      {children}
    </div>
  );
}

/** 管理画面の見出しと右側の操作 */
export function PageHeader({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-xl font-medium">{title}</h1>
      {children && <div className="flex items-center gap-2">{children}</div>}
    </div>
  );
}
