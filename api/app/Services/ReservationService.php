<?php

namespace App\Services;

use App\Enums\ReservationStatus;
use App\Exceptions\SoldOutException;
use App\Models\Plan;
use App\Models\Rate;
use App\Models\Reservation;
use App\Models\RoomInventory;
use App\Models\RoomType;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/**
 * 予約の作成。在庫の引当てと料金の確定を1つのトランザクションで行い、在庫を超えて売らない。
 */
class ReservationService
{
    /**
     * @param  array{guest_name: string, guest_phone: string, requests: string|null}  $guest
     *
     * @throws SoldOutException 宿泊日のどこかで在庫か料金が足りないとき
     */
    public function create(
        User $user,
        Plan $plan,
        RoomType $roomType,
        CarbonImmutable $checkin,
        CarbonImmutable $checkout,
        int $rooms,
        int $adults,
        array $guest,
    ): Reservation {
        $nights = (int) $checkin->diffInDays($checkout);

        return DB::transaction(function () use ($user, $plan, $roomType, $checkin, $checkout, $rooms, $adults, $guest, $nights) {
            // 1. 宿泊日の在庫行を stay_date 順にロックする（順番を揃えて、同時予約のデッドロックを避ける）
            $inventories = RoomInventory::query()
                ->where('room_type_id', $roomType->id)
                ->where('stay_date', '>=', $checkin->toDateString())
                ->where('stay_date', '<', $checkout->toDateString())
                ->orderBy('stay_date')
                ->lockForUpdate()
                ->get();

            // 2. 全泊に在庫行があり、各日 rooms 室以上残っていること
            if ($inventories->count() !== $nights
                || $inventories->contains(fn (RoomInventory $inventory) => $inventory->availableRooms() < $rooms)) {
                throw new SoldOutException;
            }

            // 3. 全泊に料金があること。予約時点の料金で合計を確定する
            $rates = Rate::query()
                ->where('plan_id', $plan->id)
                ->where('room_type_id', $roomType->id)
                ->where('stay_date', '>=', $checkin->toDateString())
                ->where('stay_date', '<', $checkout->toDateString())
                ->orderBy('stay_date')
                ->get();
            if ($rates->count() !== $nights) {
                throw new SoldOutException;
            }

            // 4. 在庫を引き当て、予約と宿泊日ごとの内訳を作る
            RoomInventory::query()->whereKey($inventories->modelKeys())->increment('reserved_rooms', $rooms);

            $reservation = Reservation::query()->create([
                'user_id' => $user->id,
                'hotel_id' => $plan->hotel_id,
                'plan_id' => $plan->id,
                'room_type_id' => $roomType->id,
                'hotel_name' => $plan->hotel->name,
                'plan_name' => $plan->name,
                'room_type_name' => $roomType->name,
                'checkin_date' => $checkin->toDateString(),
                'checkout_date' => $checkout->toDateString(),
                'rooms' => $rooms,
                'adults' => $adults,
                'total_price' => $rates->sum('price') * $rooms,
                'status' => ReservationStatus::Confirmed,
                'guest_name' => $guest['guest_name'],
                'guest_phone' => $guest['guest_phone'],
                'requests' => $guest['requests'],
            ]);

            $reservation->nights()->createMany($rates->map(fn (Rate $rate) => [
                'stay_date' => $rate->stay_date->toDateString(),
                'price_per_room' => $rate->price,
            ])->all());

            return $reservation->load('nights');
        });
    }
}
