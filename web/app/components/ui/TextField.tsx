import { useId, type InputHTMLAttributes } from "react";

import { cn } from "./cn";
import { fieldBorder, fieldClass } from "./field";

export interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  /** バリデーションエラーの文言。あれば赤枠と文言を出す */
  error?: string;
  hint?: string;
}

export function TextField({
  label,
  error,
  hint,
  id,
  className,
  ...props
}: TextFieldProps) {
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
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={message ? messageId : undefined}
        className={cn(fieldClass, fieldBorder(Boolean(error)))}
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
