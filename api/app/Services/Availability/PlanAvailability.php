<?php

namespace App\Services\Availability;

use App\Models\Plan;
use App\Models\RoomType;

/**
 * 予約できる（プラン, 客室タイプ）1件と、その日程・室数での料金。
 */
final class PlanAvailability
{
    /**
     * @param  list<array{stay_date: string, price_per_room: int}>  $nightlyPrices  宿泊日ごとの1室1泊の料金
     */
    public function __construct(
        public readonly Plan $plan,
        public readonly RoomType $roomType,
        public readonly int $totalPrice,
        public readonly int $remainingRooms,
        public readonly array $nightlyPrices,
    ) {}
}
