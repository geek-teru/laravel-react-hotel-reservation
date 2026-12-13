<?php

namespace App\Http\Resources;

use App\Services\Availability\PlanAvailability;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * 予約できる（プラン, 客室タイプ）1件。total_price は宿泊日の1室1泊の料金の和 × 室数、
 * remaining_rooms は宿泊日の残り室数の最小。
 *
 * @property PlanAvailability $resource
 */
class PlanAvailabilityResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $item = $this->resource;

        return [
            'plan' => PlanResource::make($item->plan)->resolve($request),
            'room_type' => RoomTypeResource::make($item->roomType)->resolve($request),
            'total_price' => $item->totalPrice,
            'remaining_rooms' => $item->remainingRooms,
            'nightly_prices' => $item->nightlyPrices,
        ];
    }
}
