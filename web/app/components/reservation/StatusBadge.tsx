import { cn } from "~/components/ui/cn";

/** 予約の状態（確定 / キャンセル済み）のバッジ */
export function StatusBadge({
  cancelled,
  label,
}: {
  cancelled: boolean;
  label: string;
}) {
  return (
    <span
      className={cn(
        "rounded-sm px-2 py-0.5 tracking-wider",
        cancelled ? "bg-ivory-200 text-muted" : "bg-ink-800 text-ivory-50",
      )}
    >
      {label}
    </span>
  );
}
