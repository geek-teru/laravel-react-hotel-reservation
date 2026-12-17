import { cn } from "~/components/ui/cn";
import type { ReservationStatus } from "~/lib/api/reservations";

/** 予約台帳の状態の札（予約確定は緑、キャンセル済みは灰） */
export function ReservationStatusBadge({
  status,
  label,
}: {
  status: ReservationStatus;
  label: string;
}) {
  return (
    <span
      className={cn(
        "inline-block rounded px-2 py-0.5 text-xs whitespace-nowrap",
        status === "confirmed"
          ? "bg-emerald-100 text-emerald-800"
          : "bg-slate-200 text-slate-700",
      )}
    >
      {label}
    </span>
  );
}
