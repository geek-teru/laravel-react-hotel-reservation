<?php

namespace App\Http\Resources;

use App\Models\Reservation;
use App\Models\ReservationNight;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * 予約1件。宿・プラン・客室タイプの名前は予約時点の写し、料金は予約時点で確定した内訳。
 * 内訳（nightly_prices）とキャンセル規定（cancellation_policy）は、nights / plan を読み込んだときだけ含める（一覧では省く）。
 *
 * @property Reservation $resource
 */
class ReservationResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $reservation = $this->resource;

        return [
            'code' => $reservation->code,
            'status' => $reservation->status,
            'status_label' => $reservation->status->label(),
            'hotel' => ['id' => $reservation->hotel_id, 'name' => $reservation->hotel_name],
            'plan' => ['id' => $reservation->plan_id, 'name' => $reservation->plan_name],
            'room_type' => ['id' => $reservation->room_type_id, 'name' => $reservation->room_type_name],
            'checkin' => $reservation->checkin_date->toDateString(),
            'checkout' => $reservation->checkout_date->toDateString(),
            'nights' => (int) $reservation->checkin_date->diffInDays($reservation->checkout_date),
            'rooms' => $reservation->rooms,
            'adults' => $reservation->adults,
            'total_price' => $reservation->total_price,
            'nightly_prices' => $this->whenLoaded('nights', fn () => $reservation->nights
                ->map(fn (ReservationNight $night) => [
                    'stay_date' => $night->stay_date->toDateString(),
                    'price_per_room' => $night->price_per_room,
                ])
                ->values()
                ->all()),
            'cancellable' => $reservation->isCancellable(),
            // キャンセル料は計算せず、プランのキャンセル規定を表示するだけ（詳細とキャンセルの応答に含める）
            'cancellation_policy' => $this->whenLoaded('plan', fn () => $reservation->plan->cancellation_policy),
            'guest_name' => $reservation->guest_name,
            'guest_phone' => $reservation->guest_phone,
            'requests' => $reservation->requests,
            'cancelled_at' => $reservation->cancelled_at?->toIso8601String(),
            'created_at' => $reservation->created_at?->toIso8601String(),
        ];
    }
}
