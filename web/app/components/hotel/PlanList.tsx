import { Link } from "react-router";

import { buttonClass } from "~/components/ui/button-class";
import { Card } from "~/components/ui/Card";
import { Price } from "~/components/ui/Price";
import {
  groupAvailabilityByPlan,
  type HotelDetail,
  type PlanAvailability,
  type PlanAvailabilityMeta,
} from "~/lib/api/hotels";

import { FEW_ROOMS_LEFT, reservationHref, roomSpec } from "~/lib/hotel-detail";

function PlanHeader({
  name,
  mealLabel,
  description,
  cancellationPolicy,
}: {
  name: string;
  mealLabel: string;
  description: string | null;
  cancellationPolicy: string | null;
}) {
  return (
    <div>
      <span className="inline-block rounded-sm border border-gold-500 px-2 py-0.5 text-xs tracking-wider text-gold-700">
        {mealLabel}
      </span>
      <h3 className="mt-2 text-lg leading-snug tracking-wider text-ink-900">
        {name}
      </h3>
      {description && (
        <p className="mt-2 text-sm leading-relaxed text-body">{description}</p>
      )}
      {cancellationPolicy && (
        <p className="mt-2 text-xs leading-relaxed text-muted">
          キャンセル規定: {cancellationPolicy}
        </p>
      )}
    </div>
  );
}

/** 日程ありのとき: 空室のあるプランごとに、客室タイプ・合計料金・残り室数と「予約へ進む」 */
export function AvailablePlanList({
  hotelId,
  items,
  meta,
}: {
  hotelId: number;
  items: PlanAvailability[];
  meta: PlanAvailabilityMeta;
}) {
  const groups = groupAvailabilityByPlan(items);
  const priceLabel = `${meta.nights}泊・大人${meta.adults}名・${meta.rooms}室 合計`;

  return (
    <ul className="space-y-6">
      {groups.map(({ plan, rooms }) => (
        <li key={plan.id}>
          <Card className="p-5 sm:p-6">
            <PlanHeader
              name={plan.name}
              mealLabel={plan.meal_type_label}
              description={plan.description}
              cancellationPolicy={plan.cancellation_policy}
            />
            <ul className="mt-5 divide-y divide-ivory-200 border-t border-ivory-200">
              {rooms.map((item) => (
                <li
                  key={item.room_type.id}
                  className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-sm font-medium text-ink-900">
                      {item.room_type.name}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {roomSpec(item.room_type)}
                    </p>
                    {item.remaining_rooms <= FEW_ROOMS_LEFT && (
                      <p className="mt-1 text-xs font-medium text-red-700">
                        残りわずか（残り{item.remaining_rooms}室）
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-2 sm:flex-row sm:items-center sm:gap-5">
                    <Price amount={item.total_price} label={priceLabel} />
                    <Link
                      to={reservationHref(hotelId, item, meta)}
                      className={buttonClass({ className: "w-full sm:w-auto" })}
                    >
                      予約へ進む
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </li>
      ))}
    </ul>
  );
}

/** 日程なしのとき: プランの概要と対象の客室タイプだけ */
export function PlanOverviewList({ hotel }: { hotel: HotelDetail }) {
  if (hotel.plans.length === 0) {
    return <p className="text-sm text-muted">公開中のプランはありません。</p>;
  }
  const roomNames = new Map(hotel.room_types.map((r) => [r.id, r.name]));

  return (
    <ul className="space-y-6">
      {hotel.plans.map((plan) => (
        <li key={plan.id}>
          <Card className="p-5 sm:p-6">
            <PlanHeader
              name={plan.name}
              mealLabel={plan.meal_type_label}
              description={plan.description}
              cancellationPolicy={plan.cancellation_policy}
            />
            {plan.room_type_ids.length > 0 && (
              <p className="mt-4 border-t border-ivory-200 pt-4 text-xs text-muted">
                対象の客室:{" "}
                {plan.room_type_ids
                  .map((id) => roomNames.get(id))
                  .filter(Boolean)
                  .join("、")}
              </p>
            )}
          </Card>
        </li>
      ))}
    </ul>
  );
}
