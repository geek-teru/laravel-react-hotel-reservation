<?php

use App\Models\Hotel;
use App\Models\Plan;
use App\Models\Rate;
use App\Models\Reservation;
use App\Models\RoomType;
use App\Models\StaffUser;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->hotel = Hotel::factory()->create();
    $this->staff = StaffUser::factory()->for($this->hotel)->create();
    $this->token = $this->staff->createStaffToken();
    $this->roomType = RoomType::factory()->for($this->hotel)->create();
    $this->unlinkedRoomType = RoomType::factory()->for($this->hotel)->create();
    $this->plan = Plan::factory()->for($this->hotel)->create();
    $this->plan->roomTypes()->attach($this->roomType);

    $otherHotel = Hotel::factory()->create();
    $this->otherRoomType = RoomType::factory()->for($otherHotel)->create();
    $this->otherPlan = Plan::factory()->for($otherHotel)->create();
    $this->otherPlan->roomTypes()->attach($this->otherRoomType);
});

function rateOn(Plan $plan, RoomType $roomType, string $date, int $price): Rate
{
    return Rate::factory()->create([
        'plan_id' => $plan->id,
        'room_type_id' => $roomType->id,
        'stay_date' => $date,
        'price' => $price,
    ]);
}

function ratePayload(object $t, array $overrides = []): array
{
    return [
        'plan_id' => $t->plan->id,
        'room_type_id' => $t->roomType->id,
        'from' => '2027-02-01',
        'to' => '2027-02-07',
        'price' => 45000,
        ...$overrides,
    ];
}

it('lists the rates of every day in the range, with null for days without a row', function () {
    rateOn($this->plan, $this->roomType, '2027-02-01', 30000);
    rateOn($this->plan, $this->roomType, '2027-02-03', 42000);
    rateOn($this->plan, $this->roomType, '2027-02-04', 99000); // 期間外

    $this->withToken($this->token)
        ->getJson('/api/admin/rates?plan_id='.$this->plan->id.'&room_type_id='.$this->roomType->id.'&from=2027-02-01&to=2027-02-03')
        ->assertOk()
        ->assertExactJson(['data' => [
            ['date' => '2027-02-01', 'price' => 30000],
            ['date' => '2027-02-02', 'price' => null],
            ['date' => '2027-02-03', 'price' => 42000],
        ]]);
});

it('validates the rate query', function (Closure $query, array $errors) {
    $this->withToken($this->token)
        ->getJson('/api/admin/rates?'.http_build_query($query($this)))
        ->assertUnprocessable()
        ->assertJsonValidationErrors($errors);
})->with([
    'missing' => [fn () => [], ['plan_id', 'room_type_id', 'from', 'to']],
    'other hotel plan and room type' => [fn ($t) => ['plan_id' => $t->otherPlan->id, 'room_type_id' => $t->otherRoomType->id, 'from' => '2027-02-01', 'to' => '2027-02-01'], ['plan_id', 'room_type_id']],
    'over 93 days' => [fn ($t) => ['plan_id' => $t->plan->id, 'room_type_id' => $t->roomType->id, 'from' => '2027-02-01', 'to' => '2027-05-05'], ['to']],
]);

it('upserts the price of the selected weekdays', function () {
    rateOn($this->plan, $this->roomType, '2027-02-06', 30000); // 土曜
    rateOn($this->plan, $this->roomType, '2027-02-02', 30000); // 火曜。対象外

    $this->withToken($this->token)
        ->putJson('/api/admin/rates', ratePayload($this, ['weekdays' => [5, 6], 'price' => 58000]))
        ->assertOk()
        ->assertJsonPath('data.*.price', [null, 30000, null, null, 58000, 58000, null]);

    expect(Rate::query()->count())->toBe(3);
});

it('stops selling by deleting the rate rows when price is null', function () {
    rateOn($this->plan, $this->roomType, '2027-02-01', 30000);
    rateOn($this->plan, $this->roomType, '2027-02-02', 30000);
    rateOn($this->plan, $this->roomType, '2027-02-08', 30000); // 期間外

    $this->withToken($this->token)
        ->putJson('/api/admin/rates', ratePayload($this, ['price' => null]))
        ->assertOk()
        ->assertJsonPath('data.*.price', array_fill(0, 7, null));

    expect(Rate::query()->pluck('stay_date')->map->toDateString()->all())->toBe(['2027-02-08']);
});

it('keeps the price of existing reservations', function () {
    rateOn($this->plan, $this->roomType, '2027-02-01', 30000);
    $reservation = Reservation::factory()->create([
        'user_id' => User::factory(),
        'hotel_id' => $this->hotel->id,
        'plan_id' => $this->plan->id,
        'room_type_id' => $this->roomType->id,
        'checkin_date' => '2027-02-01',
        'checkout_date' => '2027-02-02',
        'total_price' => 30000,
    ]);
    $reservation->nights()->create(['stay_date' => '2027-02-01', 'price_per_room' => 30000]);

    $this->withToken($this->token)
        ->putJson('/api/admin/rates', ratePayload($this, ['price' => 50000]))
        ->assertOk();

    expect($reservation->refresh()->total_price)->toBe(30000)
        ->and($reservation->nights()->sole()->price_per_room)->toBe(30000);
});

it('validates the rate update', function (Closure $payload, array $errors) {
    $this->withToken($this->token)
        ->putJson('/api/admin/rates', $payload($this))
        ->assertUnprocessable()
        ->assertJsonValidationErrors($errors);
})->with([
    'missing' => [fn () => [], ['plan_id', 'room_type_id', 'from', 'to', 'price']],
    'other hotel plan' => [fn ($t) => ratePayload($t, ['plan_id' => $t->otherPlan->id]), ['plan_id']],
    'other hotel room type' => [fn ($t) => ratePayload($t, ['room_type_id' => $t->otherRoomType->id]), ['room_type_id']],
    'room type not in the plan' => [fn ($t) => ratePayload($t, ['room_type_id' => $t->unlinkedRoomType->id]), ['room_type_id']],
    'zero price' => [fn ($t) => ratePayload($t, ['price' => 0]), ['price']],
    'too high price' => [fn ($t) => ratePayload($t, ['price' => 10_000_000]), ['price']],
    'no day matches weekdays' => [fn ($t) => ratePayload($t, ['to' => '2027-02-03', 'weekdays' => [0]]), ['weekdays']],
]);

it('does not touch rates of other hotels', function () {
    rateOn($this->otherPlan, $this->otherRoomType, '2027-02-01', 30000);

    $this->withToken($this->token)
        ->putJson('/api/admin/rates', ratePayload($this, ['plan_id' => $this->otherPlan->id, 'room_type_id' => $this->otherRoomType->id, 'price' => null]))
        ->assertUnprocessable();

    expect(Rate::query()->sole()->price)->toBe(30000);
});

it('requires a staff token', function () {
    $this->getJson('/api/admin/rates')->assertUnauthorized();

    $memberToken = User::factory()->create()->createMemberToken();
    $this->withToken($memberToken)->putJson('/api/admin/rates', [])->assertForbidden();
});
