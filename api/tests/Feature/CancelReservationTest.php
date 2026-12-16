<?php

use App\Models\Hotel;
use App\Models\Plan;
use App\Models\Rate;
use App\Models\Reservation;
use App\Models\RoomInventory;
use App\Models\RoomType;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;

uses(RefreshDatabase::class);

/**
 * 今日から $checkinOffset 日後に 2 泊・2 室の空きがある客室を作り、予約 API で予約する。
 *
 * @return array{user: User, room: RoomType, code: string}
 */
function bookedReservation(int $checkinOffset = 10): array
{
    $hotel = Hotel::factory()->create(['is_published' => true]);
    $plan = Plan::factory()->for($hotel)->create(['is_published' => true, 'cancellation_policy' => '3 日前から 30%']);
    $room = RoomType::factory()->for($hotel)->create(['capacity_min' => 1, 'capacity_max' => 2]);
    $plan->roomTypes()->attach($room);

    $checkin = CarbonImmutable::today('Asia/Tokyo')->addDays($checkinOffset);
    foreach ([0, 1] as $i) {
        $date = $checkin->addDays($i)->toDateString();
        RoomInventory::factory()->for($room)->create(['stay_date' => $date, 'total_rooms' => 5, 'reserved_rooms' => 1]);
        Rate::factory()->for($plan)->for($room)->create(['stay_date' => $date, 'price' => 30000]);
    }

    $user = User::factory()->create();
    $code = test()->withToken($user->createMemberToken())
        ->postJson('/api/reservations', [
            'plan_id' => $plan->id,
            'room_type_id' => $room->id,
            'checkin' => $checkin->toDateString(),
            'checkout' => $checkin->addDays(2)->toDateString(),
            'rooms' => 2,
            'adults' => 2,
            'guest_name' => '山田 太郎',
            'guest_phone' => '090-1234-5678',
        ])
        ->assertCreated()
        ->json('data.code');
    test()->withoutToken();
    Auth::forgetGuards();

    return ['user' => $user, 'room' => $room, 'code' => $code];
}

function reservedRoomsOf(RoomType $room): array
{
    return RoomInventory::query()->where('room_type_id', $room->id)->orderBy('stay_date')->pluck('reserved_rooms')->all();
}

it('キャンセルすると在庫が戻り、キャンセル済みの予約を返す', function () {
    ['user' => $user, 'room' => $room, 'code' => $code] = bookedReservation();
    expect(reservedRoomsOf($room))->toBe([3, 3]);

    $this->withToken($user->createMemberToken())
        ->postJson("/api/reservations/{$code}/cancel")
        ->assertOk()
        ->assertJsonPath('data.code', $code)
        ->assertJsonPath('data.status', 'cancelled')
        ->assertJsonPath('data.status_label', 'キャンセル済み')
        ->assertJsonPath('data.cancellable', false)
        ->assertJsonPath('data.cancellation_policy', '3 日前から 30%')
        ->assertJsonPath('data.total_price', 120000);

    $reservation = Reservation::query()->where('code', $code)->sole();
    expect($reservation->status->value)->toBe('cancelled')
        ->and($reservation->cancelled_at)->not->toBeNull()
        ->and(reservedRoomsOf($room))->toBe([1, 1]);
});

it('チェックイン日の前日まではキャンセルできる', function () {
    ['user' => $user, 'room' => $room, 'code' => $code] = bookedReservation(checkinOffset: 1);

    $this->withToken($user->createMemberToken())
        ->postJson("/api/reservations/{$code}/cancel")
        ->assertOk();

    expect(reservedRoomsOf($room))->toBe([1, 1]);
});

it('チェックイン当日以降は 409 を返し、在庫を戻さない', function () {
    ['user' => $user, 'room' => $room, 'code' => $code] = bookedReservation(checkinOffset: 1);
    $this->travelTo(CarbonImmutable::today('Asia/Tokyo')->addDay()->setTime(9, 0));

    $this->withToken($user->createMemberToken())
        ->postJson("/api/reservations/{$code}/cancel")
        ->assertStatus(409)
        ->assertJsonPath('message', 'チェックイン当日以降はキャンセルできません。宿へ直接ご連絡ください。');

    expect(Reservation::query()->where('code', $code)->sole()->status->value)->toBe('confirmed')
        ->and(reservedRoomsOf($room))->toBe([3, 3]);
});

it('キャンセル済みの予約をもう一度キャンセルすると 409 を返し、在庫を二重に戻さない', function () {
    ['user' => $user, 'room' => $room, 'code' => $code] = bookedReservation();
    $token = $user->createMemberToken();

    $this->withToken($token)->postJson("/api/reservations/{$code}/cancel")->assertOk();
    $this->withToken($token)->postJson("/api/reservations/{$code}/cancel")
        ->assertStatus(409)
        ->assertJsonPath('message', 'この予約はすでにキャンセルされています。');

    expect(reservedRoomsOf($room))->toBe([1, 1]);
});

it('キャンセルで戻った在庫は、ほかの会員が予約できる', function () {
    ['user' => $user, 'room' => $room, 'code' => $code] = bookedReservation();
    // 残りを売り切る
    RoomInventory::query()->where('room_type_id', $room->id)->update(['reserved_rooms' => 5]);

    $this->withToken($user->createMemberToken())->postJson("/api/reservations/{$code}/cancel")->assertOk();

    expect(reservedRoomsOf($room))->toBe([3, 3]);
});

it('他人の予約はキャンセルできず 404 を返す', function () {
    ['room' => $room, 'code' => $code] = bookedReservation();
    $other = User::factory()->create();

    $this->withToken($other->createMemberToken())
        ->postJson("/api/reservations/{$code}/cancel")
        ->assertNotFound();

    expect(Reservation::query()->where('code', $code)->sole()->status->value)->toBe('confirmed')
        ->and(reservedRoomsOf($room))->toBe([3, 3]);
});

it('未認証は 401、会員の ability が無いトークンは 403 を返す', function () {
    ['user' => $user, 'room' => $room, 'code' => $code] = bookedReservation();

    $this->postJson("/api/reservations/{$code}/cancel")->assertUnauthorized();
    $this->withToken($user->createToken('staff', ['staff'])->plainTextToken)
        ->postJson("/api/reservations/{$code}/cancel")
        ->assertForbidden();

    expect(reservedRoomsOf($room))->toBe([3, 3]);
});
