import { Link } from "react-router";

import { Card } from "~/components/ui/Card";
import { Price } from "~/components/ui/Price";
import { HOTEL_TYPE_LABELS, type HotelSummary } from "~/lib/api/hotels";
import {
  nightsBetween,
  toSearchParams,
  type SearchQuery,
} from "~/lib/search-params";

export interface HotelCardProps {
  hotel: HotelSummary;
  /** 宿詳細へ引き継ぐ日程・人数・室数 */
  stay: SearchQuery;
}

/** 料金に添える補足（「2泊・大人2名・1室 合計」など） */
function priceLabel(stay: SearchQuery): string {
  const nights =
    stay.checkin && stay.checkout
      ? nightsBetween(stay.checkin, stay.checkout)
      : null;
  if (nights === null) return "1室1泊";
  return `${nights}泊・大人${stay.adults ?? 2}名・${stay.rooms ?? 1}室 合計`;
}

export function HotelCard({ hotel, stay }: HotelCardProps) {
  const qs = toSearchParams(stay).toString();
  const href = `/hotels/${hotel.id}${qs ? `?${qs}` : ""}`;
  const amount = hotel.min_total_price ?? hotel.min_price_per_night;

  return (
    <Card className="group transition-shadow hover:shadow-[0_8px_24px_rgba(17,24,39,0.12)]">
      <Link to={href} className="grid sm:grid-cols-[2fr_3fr]">
        <div className="aspect-[3/2] overflow-hidden bg-ink-100 sm:aspect-auto sm:h-full sm:min-h-52">
          {hotel.main_image_url ? (
            <img
              src={hotel.main_image_url}
              alt={`${hotel.name}の外観`}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-muted">
              画像なし
            </div>
          )}
        </div>
        <div className="flex flex-col p-5 sm:p-6">
          <p className="text-xs tracking-wider text-gold-700">
            {HOTEL_TYPE_LABELS[hotel.hotel_type] ?? hotel.hotel_type}
            <span className="mx-2 text-ivory-300">|</span>
            {hotel.prefecture}・{hotel.area}
          </p>
          <h2 className="mt-2 text-xl leading-snug tracking-wider text-ink-900 group-hover:text-ink-700">
            {hotel.name}
          </h2>
          <div className="mt-auto pt-6 text-right">
            {amount !== null ? (
              <Price amount={amount} label={priceLabel(stay)} from size="lg" />
            ) : (
              <p className="text-sm text-muted">
                料金は宿の詳細でご確認ください
              </p>
            )}
            <span className="mt-3 inline-block text-sm tracking-wider text-gold-700 group-hover:underline">
              プランを見る →
            </span>
          </div>
        </div>
      </Link>
    </Card>
  );
}
