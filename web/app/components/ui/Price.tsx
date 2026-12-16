import { formatYen } from "~/lib/format";

import { cn } from "./cn";

export interface PriceProps {
  amount: number;
  /** 金額の前に出す補足（例: 「2泊・大人2名」） */
  label?: string;
  /** 「〜」を付けて最安値として出す */
  from?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const sizes = {
  sm: "text-base",
  md: "text-xl",
  lg: "text-3xl",
} as const;

/** 円表記の価格。税込みの表記を添える */
export function Price({
  amount,
  label,
  from = false,
  size = "md",
  className,
}: PriceProps) {
  return (
    <p className={cn("text-body", className)}>
      {label && <span className="mr-2 text-xs text-muted">{label}</span>}
      <span
        className={cn("font-serif font-semibold text-ink-900", sizes[size])}
      >
        {formatYen(amount)}
      </span>
      <span className="ml-0.5 text-sm text-ink-900">円</span>
      {from && <span className="ml-0.5 text-sm text-muted">〜</span>}
      <span className="ml-1 text-xs text-muted">（税込）</span>
    </p>
  );
}
