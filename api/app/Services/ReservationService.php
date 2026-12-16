<?php

namespace App\Services;

use App\Enums\ReservationStatus;
use App\Exceptions\ReservationNotCancellableException;
use App\Exceptions\SoldOutException;
use App\Models\Plan;
use App\Models\Rate;
use App\Models\Reservation;
use App\Models\RoomInventory;
use App\Models\RoomType;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;

/**
 * 予約の作成・一覧・キャンセル。在庫の増減は room_inventories の行をロックしたトランザクションで行い、在庫を超えて売らない。
 */
class ReservationService
{
    public const PER_PAGE = 20;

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

    /**
     * 会員の予約一覧。
     * - upcoming: 確定済みで、まだチェックアウト日を迎えていないもの（滞在中を含む）。checkin_date の昇順
     * - past: 確定済みで、チェックアウト日を迎えたもの。checkin_date の降順
     * - cancelled: キャンセル済み。checkin_date の降順
     *
     * @return LengthAwarePaginator<int, Reservation>
     */
    public function listFor(User $user, string $status): LengthAwarePaginator
    {
        $today = CarbonImmutable::today('Asia/Tokyo')->toDateString();

        $query = Reservation::query()->where('user_id', $user->id);

        match ($status) {
            'past' => $query->where('status', ReservationStatus::Confirmed)
                ->where('checkout_date', '<=', $today)
                ->orderByDesc('checkin_date'),
            'cancelled' => $query->where('status', ReservationStatus::Cancelled)
                ->orderByDesc('checkin_date'),
            default => $query->where('status', ReservationStatus::Confirmed)
                ->where('checkout_date', '>', $today)
                ->orderBy('checkin_date'),
        };

        return $query->orderByDesc('id')->paginate(self::PER_PAGE)->withQueryString();
    }

    /**
     * 予約をキャンセルし、引き当てていた在庫を戻す。チェックイン日の前日まで受け付ける。
     * キャンセル料は計算・記録しない（現地払いのため、プランのキャンセル規定を表示するだけ）。
     *
     * @throws ReservationNotCancellableException キャンセル済み、またはチェックイン当日以降のとき
     */
    public function cancel(Reservation $reservation): Reservation
    {
        return DB::transaction(function () use ($reservation) {
            // 同じ予約への同時キャンセルで在庫を二重に戻さないよう、予約の行を先にロックして読み直す
            $locked = Reservation::query()->whereKey($reservation->id)->lockForUpdate()->firstOrFail();

            if ($locked->status === ReservationStatus::Cancelled) {
                throw new ReservationNotCancellableException('この予約はすでにキャンセルされています。');
            }
            if (! $locked->isCancellable()) {
                throw new ReservationNotCancellableException('チェックイン当日以降はキャンセルできません。宿へ直接ご連絡ください。');
            }

            // 予約作成と同じく stay_date 順にロックしてから在庫を戻す
            $inventories = RoomInventory::query()
                ->where('room_type_id', $locked->room_type_id)
                ->where('stay_date', '>=', $locked->checkin_date->toDateString())
                ->where('stay_date', '<', $locked->checkout_date->toDateString())
                ->orderBy('stay_date')
                ->lockForUpdate()
                ->get();
            RoomInventory::query()->whereKey($inventories->modelKeys())->decrement('reserved_rooms', $locked->rooms);

            $locked->update([
                'status' => ReservationStatus::Cancelled,
                'cancelled_at' => now(),
            ]);

            return $locked->load('nights');
        });
    }
}
