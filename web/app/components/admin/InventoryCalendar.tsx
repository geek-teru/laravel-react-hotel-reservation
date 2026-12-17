import { cn } from "~/components/ui/cn";
import { monthWeeks, WEEKDAY_LABELS } from "~/lib/admin-calendar";
import type { InventoryDay, RateDay } from "~/lib/api/admin/inventory";
import { formatYen } from "~/lib/format";

/**
 * 客室タイプの1か月分の在庫と、選んだプランの料金を日ごとに出すカレンダー（日曜始まり）。
 * 在庫・料金の行が無い日は販売しない日として薄く出す。highlight の日（422 の対象日）は赤枠にする。
 */
export function InventoryCalendar({
  month,
  inventories,
  rates,
  highlight = [],
  today,
}: {
  month: string;
  inventories: InventoryDay[];
  /** プランを選んでいなければ null（料金の行を出さない） */
  rates: RateDay[] | null;
  highlight?: string[];
  today: string;
}) {
  const inventoryByDate = new Map(inventories.map((d) => [d.date, d]));
  const rateByDate = new Map((rates ?? []).map((d) => [d.date, d]));
  const highlighted = new Set(highlight);

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] table-fixed border-collapse bg-white text-sm">
        <thead>
          <tr>
            {WEEKDAY_LABELS.map((label, i) => (
              <th
                key={label}
                scope="col"
                className={cn(
                  "border border-slate-200 bg-slate-50 py-2 text-xs font-medium",
                  i === 0 && "text-red-700",
                  i === 6 && "text-blue-700",
                )}
              >
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {monthWeeks(month).map((week, w) => (
            <tr key={w}>
              {week.map((date, i) => {
                if (!date) {
                  return (
                    <td
                      key={`empty-${i}`}
                      className="border border-slate-200 bg-slate-50"
                    />
                  );
                }
                const inventory = inventoryByDate.get(date);
                const rate = rateByDate.get(date);
                const onSale =
                  inventory?.total_rooms != null &&
                  (rates === null || rate?.price != null);
                const remaining =
                  inventory?.total_rooms != null
                    ? inventory.total_rooms - (inventory.reserved_rooms ?? 0)
                    : null;
                return (
                  <td
                    key={date}
                    data-date={date}
                    className={cn(
                      "h-24 border border-slate-200 p-1.5 align-top",
                      !onSale && "bg-slate-50 text-slate-500",
                      date < today && "opacity-60",
                      highlighted.has(date) &&
                        "outline-2 -outline-offset-2 outline-red-500",
                    )}
                  >
                    <div
                      className={cn(
                        "text-xs font-medium",
                        date === today &&
                          "inline-block rounded bg-slate-800 px-1 text-white",
                      )}
                    >
                      {Number(date.slice(8))}
                    </div>
                    <dl className="mt-1 space-y-0.5 text-xs">
                      <div className="flex justify-between gap-1">
                        <dt className="text-slate-500">在庫</dt>
                        <dd className="tabular-nums">
                          {inventory?.total_rooms != null ? (
                            <>
                              {inventory.total_rooms}
                              <span className="text-slate-400"> / </span>
                              <span title="予約数">
                                {inventory.reserved_rooms ?? 0}
                              </span>
                            </>
                          ) : (
                            "—"
                          )}
                        </dd>
                      </div>
                      {remaining === 0 && (
                        <p className="text-right font-medium text-red-700">
                          満室
                        </p>
                      )}
                      {rates !== null && (
                        <div className="flex justify-between gap-1">
                          <dt className="text-slate-500">料金</dt>
                          <dd className="tabular-nums">
                            {rate?.price != null
                              ? `¥${formatYen(rate.price)}`
                              : "停止"}
                          </dd>
                        </div>
                      )}
                    </dl>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-slate-500">
        在庫は「在庫数 /
        予約数」（室）。料金は1室1泊の税込。「—」「停止」の日は販売しません。
      </p>
    </div>
  );
}
