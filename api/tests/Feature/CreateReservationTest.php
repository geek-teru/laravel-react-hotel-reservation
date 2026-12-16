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
 * 予約のテスト用に、公開中の宿・プラン・客室タイプと、10 日後からの料金・在庫を作る。
 *
 * @param  list<int>  $prices  宿泊日ごとの1室1泊の料金
 * @param  list<int>|int  $remaining  宿泊日ごとの残り室数（int なら全日同じ）
 * @return array{hotel: Hotel, plan: Plan, room: RoomType}
 */
function reservableRoom(array $prices = [30000, 40000], array|int $remaining = 3): array
{
    $hotel = Hotel::factory()->create(['name' => '湯河原 翠の宿', 'is_published' => true]);
    $plan = Plan::factory()->for($hotel)->create(['name' => '素泊まりプラン', 'is_published' => true]);
    $room = RoomType::factory()->for($hotel)->create(['name' => '和室 10畳', 'capacity_min' => 1, 'capacity_max' => 2]);
    $plan->roomTypes()->attach($room);

    $checkin = CarbonImmutable::today('Asia/Tokyo')->addDays(10);
    foreach ($prices as $i => $price) {
        $date = $checkin->addDays($i)->toDateString();
        RoomInventory::factory()->for($room)->create([
            'stay_date' => $date,
            'total_rooms' => 5,
            'reserved_rooms' => 5 - (is_array($remaining) ? $remaining[$i] : $remaining),
        ]);
        Rate::factory()->for($plan)->for($room)->create(['stay_date' => $date, 'price' => $price]);
    }

    return ['hotel' => $hotel, 'plan' => $plan, 'room' => $room];
}

/**
 * @param  array<string, mixed>  $overrides
 * @return array<string, mixed>
 */
function reservationInput(Plan $plan, RoomType $room, array $overrides = []): array
{
    $checkin = CarbonImmutable::today('Asia/Tokyo')->addDays(10);

    return [
        'plan_id' => $plan->id,
        'room_type_id' => $room->id,
        'checkin' => $checkin->toDateString(),
        'checkout' => $checkin->addDays(2)->toDateString(),
        'rooms' => 1,
        'adults' => 2,
        'guest_name' => '山田 太郎',
        'guest_phone' => '090-1234-5678',
        'requests' => '到着は 19 時ごろです',
        ...$overrides,
    ];
}

function reservedRooms(RoomType $room): array
{
    return RoomInventory::query()->where('room_type_id', $room->id)->orderBy('stay_date')->pluck('reserved_rooms')->all();
}

it('在庫を引き当てて予約を確定し、宿泊日ごとの内訳付きで 201 を返す', function () {
    ['hotel' => $hotel, 'plan' => $plan, 'room' => $room] = reservableRoom([30000, 40000], remaining: 3);
    $user = User::factory()->create();
    $day1 = CarbonImmutable::today('Asia/Tokyo')->addDays(10)->toDateString();
    $day2 = CarbonImmutable::today('Asia/Tokyo')->addDays(11)->toDateString();
    $day3 = CarbonImmutable::today('Asia/Tokyo')->addDays(12)->toDateString();

    $response = $this->withToken($user->createMemberToken())
        ->postJson('/api/reservations', reservationInput($plan, $room, ['rooms' => 2, 'adults' => 3]))
        ->assertCreated()
        ->assertJsonPath('data.status', 'confirmed')
        ->assertJsonPath('data.status_label', '予約確定')
        ->assertJsonPath('data.hotel', ['id' => $hotel->id, 'name' => '湯河原 翠の宿'])
        ->assertJsonPath('data.plan', ['id' => $plan->id, 'name' => '素泊まりプラン'])
        ->assertJsonPath('data.room_type', ['id' => $room->id, 'name' => '和室 10畳'])
        ->assertJsonPath('data.checkin', $day1)
        ->assertJsonPath('data.checkout', $day3)
        ->assertJsonPath('data.nights', 2)
        ->assertJsonPath('data.rooms', 2)
        ->assertJsonPath('data.adults', 3)
        ->assertJsonPath('data.total_price', 140000)
        ->assertJsonPath('data.nightly_prices', [
            ['stay_date' => $day1, 'price_per_room' => 30000],
            ['stay_date' => $day2, 'price_per_room' => 40000],
        ])
        ->assertJsonPath('data.guest_name', '山田 太郎')
        ->assertJsonPath('data.guest_phone', '090-1234-5678')
        ->assertJsonPath('data.requests', '到着は 19 時ごろです')
        ->assertJsonPath('data.cancelled_at', null);

    $code = $response->json('data.code');
    expect($code)->toMatch('/^[23456789A-HJKMNP-Z]{12}$/');

    $reservation = Reservation::query()->where('code', $code)->sole();
    expect($reservation)
        ->user_id->toBe($user->id)
        ->hotel_id->toBe($hotel->id)
        ->total_price->toBe(140000)
        ->and($reservation->nights()->pluck('price_per_room')->all())->toBe([30000, 40000])
        ->and(reservedRooms($room))->toBe([4, 4]);
});

it('予約後に料金が変わっても、予約の内訳と合計は予約時点のまま', function () {
    ['plan' => $plan, 'room' => $room] = reservableRoom([30000, 40000]);
    $user = User::factory()->create();

    $code = $this->withToken($user->createMemberToken())
        ->postJson('/api/reservations', reservationInput($plan, $room))
        ->assertCreated()
        ->json('data.code');

    Rate::query()->where('plan_id', $plan->id)->update(['price' => 99999]);

    $reservation = Reservation::query()->where('code', $code)->sole();
    expect($reservation->total_price)->toBe(70000)
        ->and($reservation->nights()->pluck('price_per_room')->all())->toBe([30000, 40000]);
});

it('残り 1 室に 2 件目の予約が来たら 409 を返し、在庫を超えて売らない', function () {
    ['plan' => $plan, 'room' => $room] = reservableRoom(remaining: 1);
    $first = User::factory()->create();
    $second = User::factory()->create();

    $this->withToken($first->createMemberToken())
        ->postJson('/api/reservations', reservationInput($plan, $room))
        ->assertCreated();

    Auth::forgetGuards();
    $this->withToken($second->createMemberToken())
        ->postJson('/api/reservations', reservationInput($plan, $room))
        ->assertStatus(409)
        ->assertJsonPath('message', '指定の日程は満室か、販売を終了しています。');

    expect(Reservation::query()->count())->toBe(1)
        ->and(reservedRooms($room))->toBe([5, 5]);
});

it('宿泊日の一部が満室なら 409 を返し、ほかの日の在庫も引き当てない', function () {
    ['plan' => $plan, 'room' => $room] = reservableRoom([30000, 40000], remaining: [3, 0]);
    $user = User::factory()->create();

    $this->withToken($user->createMemberToken())
        ->postJson('/api/reservations', reservationInput($plan, $room))
        ->assertStatus(409);

    expect(Reservation::query()->count())->toBe(0)
        ->and(reservedRooms($room))->toBe([2, 5]);
});

it('室数が残りより多いと 409 を返す', function () {
    ['plan' => $plan, 'room' => $room] = reservableRoom(remaining: 1);
    $user = User::factory()->create();

    $this->withToken($user->createMemberToken())
        ->postJson('/api/reservations', reservationInput($plan, $room, ['rooms' => 2, 'adults' => 2]))
        ->assertStatus(409);

    expect(reservedRooms($room))->toBe([4, 4]);
});

it('宿泊日の一部に料金か在庫が無ければ 409 を返す', function (string $missing) {
    ['plan' => $plan, 'room' => $room] = reservableRoom([30000, 40000]);
    $day2 = CarbonImmutable::today('Asia/Tokyo')->addDays(11)->toDateString();
    $model = $missing === 'rate' ? Rate::class : RoomInventory::class;
    $model::query()->where('room_type_id', $room->id)->whereDate('stay_date', $day2)->delete();
    $user = User::factory()->create();

    $this->withToken($user->createMemberToken())
        ->postJson('/api/reservations', reservationInput($plan, $room))
        ->assertStatus(409);

    expect(Reservation::query()->count())->toBe(0)
        ->and(RoomInventory::query()->where('room_type_id', $room->id)->sum('reserved_rooms'))->toBe($missing === 'rate' ? 4 : 2);
})->with(['rate', 'inventory']);

it('非公開のプラン・非公開の宿のプランは予約できない', function (string $target) {
    ['hotel' => $hotel, 'plan' => $plan, 'room' => $room] = reservableRoom();
    ($target === 'plan' ? $plan : $hotel)->update(['is_published' => false]);
    $user = User::factory()->create();

    $this->withToken($user->createMemberToken())
        ->postJson('/api/reservations', reservationInput($plan, $room))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('plan_id');

    expect(reservedRooms($room))->toBe([2, 2]);
})->with(['plan', 'hotel']);

it('プランに紐づかない客室タイプは予約できない', function () {
    ['hotel' => $hotel, 'plan' => $plan] = reservableRoom();
    $other = RoomType::factory()->for($hotel)->create();
    $user = User::factory()->create();

    $this->withToken($user->createMemberToken())
        ->postJson('/api/reservations', reservationInput($plan, $other))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('room_type_id');
});

it('1室あたりの人数が定員外なら予約できない', function () {
    ['plan' => $plan, 'room' => $room] = reservableRoom();
    $user = User::factory()->create();

    $this->withToken($user->createMemberToken())
        ->postJson('/api/reservations', reservationInput($plan, $room, ['rooms' => 1, 'adults' => 3]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('adults');
});

it('入力を検証する', function (array $overrides, string $field) {
    ['plan' => $plan, 'room' => $room] = reservableRoom();
    $user = User::factory()->create();
    $today = CarbonImmutable::today('Asia/Tokyo');

    $this->withToken($user->createMemberToken())
        ->postJson('/api/reservations', reservationInput($plan, $room, $overrides))
        ->assertUnprocessable()
        ->assertJsonValidationErrors($field);
})->with([
    'plan_id なし' => [['plan_id' => null], 'plan_id'],
    'room_type_id なし' => [['room_type_id' => null], 'room_type_id'],
    '存在しないプラン' => [['plan_id' => 999999], 'plan_id'],
    'checkin なし' => [['checkin' => null], 'checkin'],
    '過去の checkin' => [['checkin' => CarbonImmutable::today('Asia/Tokyo')->subDay()->toDateString()], 'checkin'],
    'checkout が checkin 以前' => [['checkout' => CarbonImmutable::today('Asia/Tokyo')->addDays(10)->toDateString()], 'checkout'],
    '15 泊' => [['checkout' => CarbonImmutable::today('Asia/Tokyo')->addDays(25)->toDateString()], 'checkout'],
    'adults なし' => [['adults' => null], 'adults'],
    'rooms なし' => [['rooms' => null], 'rooms'],
    '室数が人数より多い' => [['rooms' => 3, 'adults' => 2], 'rooms'],
    'guest_name なし' => [['guest_name' => '  '], 'guest_name'],
    'guest_name が長い' => [['guest_name' => str_repeat('あ', 101)], 'guest_name'],
    'guest_phone なし' => [['guest_phone' => null], 'guest_phone'],
    'guest_phone が不正' => [['guest_phone' => 'abc'], 'guest_phone'],
    'requests が長い' => [['requests' => str_repeat('a', 1001)], 'requests'],
]);

it('未認証は 401 を返す', function () {
    $this->postJson('/api/reservations', [])
        ->assertUnauthorized()
        ->assertExactJson(['message' => 'Unauthenticated.']);
});

it('会員の ability が無いトークン（宿スタッフ）は 403 を返す', function () {
    ['plan' => $plan, 'room' => $room] = reservableRoom();
    $user = User::factory()->create();
    $token = $user->createToken('staff', ['staff'])->plainTextToken;

    $this->withToken($token)
        ->postJson('/api/reservations', reservationInput($plan, $room))
        ->assertForbidden();

    expect(reservedRooms($room))->toBe([2, 2]);
});
