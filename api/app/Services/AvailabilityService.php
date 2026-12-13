<?php

namespace App\Services;

use App\Models\Hotel;
use App\Models\Plan;
use App\Models\RoomType;
use App\Services\Availability\PlanAvailability;
use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * 空室・料金の計算。宿検索・プランの空室照会・予約で同じ判定を使う。
 *
 * 予約できる（プラン, 客室タイプ）は次をすべて満たすもの。
 * - プランが公開中で、plan_room_type でその客室タイプに紐づく
 * - 1室あたりの人数 ceil(adults / rooms) が客室タイプの定員内
 * - 宿泊日すべてに料金（rates）があり、在庫の残り（total_rooms − reserved_rooms）が rooms 室以上
 */
class AvailabilityService
{
    /**
     * 予約できる（プラン, 客室タイプ）ごとに1行の集計。
     * 列: hotel_id / plan_id / room_type_id / total_price（宿泊日の料金の和 × rooms）/ remaining_rooms（宿泊日の残り室数の最小）。
     */
    public function sellableCombinations(
        CarbonImmutable $checkin,
        CarbonImmutable $checkout,
        int $adults,
        int $rooms,
        ?int $hotelId = null,
    ): QueryBuilder {
        $nights = (int) $checkin->diffInDays($checkout);
        $guestsPerRoom = (int) ceil($adults / $rooms);

        return DB::table('rates')
            ->join('plans', 'plans.id', '=', 'rates.plan_id')
            ->join('plan_room_type', function ($join) {
                $join->on('plan_room_type.plan_id', '=', 'rates.plan_id')
                    ->on('plan_room_type.room_type_id', '=', 'rates.room_type_id');
            })
            ->join('room_types', 'room_types.id', '=', 'rates.room_type_id')
            ->join('room_inventories', function ($join) {
                $join->on('room_inventories.room_type_id', '=', 'rates.room_type_id')
                    ->on('room_inventories.stay_date', '=', 'rates.stay_date');
            })
            ->where('plans.is_published', true)
            ->when($hotelId !== null, fn (QueryBuilder $q) => $q->where('plans.hotel_id', $hotelId))
            ->where('room_types.capacity_min', '<=', $guestsPerRoom)
            ->where('room_types.capacity_max', '>=', $guestsPerRoom)
            ->whereRaw('room_inventories.total_rooms - room_inventories.reserved_rooms >= ?', [$rooms])
            ->where('rates.stay_date', '>=', $checkin->toDateString())
            ->where('rates.stay_date', '<', $checkout->toDateString())
            ->groupBy('plans.hotel_id', 'rates.plan_id', 'rates.room_type_id')
            ->havingRaw('count(*) = ?', [$nights])
            ->selectRaw(
                'plans.hotel_id, rates.plan_id, rates.room_type_id, sum(rates.price) * ? as total_price, '
                .'min(room_inventories.total_rooms - room_inventories.reserved_rooms) as remaining_rooms',
                [$rooms],
            );
    }

    /**
     * 宿の予約できる（プラン, 客室タイプ）を、宿泊日ごとの内訳付きで合計料金の安い順に返す。
     *
     * @return Collection<int, PlanAvailability>
     */
    public function forHotel(Hotel $hotel, CarbonImmutable $checkin, CarbonImmutable $checkout, int $adults, int $rooms): Collection
    {
        $combinations = $this->sellableCombinations($checkin, $checkout, $adults, $rooms, $hotel->id)
            ->orderBy('total_price')
            ->orderBy('rates.plan_id')
            ->orderBy('rates.room_type_id')
            ->get();

        if ($combinations->isEmpty()) {
            return collect();
        }

        $plans = Plan::query()->whereKey($combinations->pluck('plan_id')->unique()->all())->get()->keyBy('id');
        $roomTypes = RoomType::query()->whereKey($combinations->pluck('room_type_id')->unique()->all())->get()->keyBy('id');

        // 内訳は対象の組み合わせの料金を1回で取り、PHP で振り分ける
        $nightly = DB::table('rates')
            ->whereIn('plan_id', $plans->keys()->all())
            ->whereIn('room_type_id', $roomTypes->keys()->all())
            ->where('stay_date', '>=', $checkin->toDateString())
            ->where('stay_date', '<', $checkout->toDateString())
            ->orderBy('stay_date')
            ->get(['plan_id', 'room_type_id', 'stay_date', 'price'])
            ->groupBy(fn (object $rate) => $rate->plan_id.':'.$rate->room_type_id);

        return $combinations->map(fn (object $row) => new PlanAvailability(
            plan: $plans[$row->plan_id],
            roomType: $roomTypes[$row->room_type_id],
            totalPrice: (int) $row->total_price,
            remainingRooms: (int) $row->remaining_rooms,
            nightlyPrices: $nightly->get($row->plan_id.':'.$row->room_type_id, collect())
                ->map(fn (object $rate) => [
                    'stay_date' => CarbonImmutable::parse($rate->stay_date)->toDateString(),
                    'price_per_room' => (int) $rate->price,
                ])
                ->values()
                ->all(),
        ))->values();
    }
}
