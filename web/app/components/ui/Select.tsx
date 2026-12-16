import { useId, type SelectHTMLAttributes } from "react";

import { cn } from "./cn";
import { fieldBorder, fieldClass } from "./field";

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  options: SelectOption[];
  /** 先頭に出す未選択の選択肢の文言 */
  placeholder?: string;
  error?: string;
}

export function Select({
  label,
  options,
  placeholder,
  error,
  id,
  className,
  ...props
}: SelectProps) {
  const autoId = useId();
  const selectId = id ?? autoId;
  const messageId = `${selectId}-message`;

  return (
    <div className={className}>
      <label
        htmlFor={selectId}
        className="mb-1 block text-xs font-medium tracking-wider text-muted"
      >
        {label}
      </label>
      <select
        id={selectId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? messageId : undefined}
        className={cn(fieldClass, fieldBorder(Boolean(error)), "pr-8")}
        {...props}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {error && (
        <p id={messageId} className="mt-1 text-xs text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
