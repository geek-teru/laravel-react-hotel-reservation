<?php

use App\Enums\ReservationStatus;
use App\Models\Hotel;
use App\Models\Plan;
use App\Models\Reservation;
use App\Models\ReservationNight;
use App\Models\RoomType;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

it('予約から会員・宿・プラン・客室タイプ・宿泊日の内訳をたどれる', function () {
    $user = User::factory()->create();
    $hotel = Hotel::factory()->create(['name' => '湯宿 しずか']);
    $room = RoomType::factory()->for($hotel)->create(['name' => '露天風呂付き和室']);
    $plan = Plan::factory()->for($hotel)->create(['name' => '1泊2食付きプラン']);

    $reservation = Reservation::factory()->for($user)->create([
        'plan_id' => $plan->id,
        'room_type_id' => $room->id,
        'checkin_date' => '2027-01-10',
        'checkout_date' => '2027-01-12',
        'rooms' => 2,
        'total_price' => 128000,
    ]);
    ReservationNight::factory()->for($reservation)->create(['stay_date' => '2027-01-11', 'price_per_room' => 34000]);
    ReservationNight::factory()->for($reservation)->create(['stay_date' => '2027-01-10', 'price_per_room' => 30000]);

    $reservation->refresh();

    expect($reservation->status)->toBe(ReservationStatus::Confirmed)
        ->and($reservation->user->is($user))->toBeTrue()
        ->and($reservation->hotel->is($hotel))->toBeTrue()
        ->and($reservation->plan->is($plan))->toBeTrue()
        ->and($reservation->roomType->is($room))->toBeTrue()
        ->and([$reservation->hotel_name, $reservation->plan_name, $reservation->room_type_name])
        ->toBe(['湯宿 しずか', '1泊2食付きプラン', '露天風呂付き和室'])
        ->and($reservation->checkin_date->toDateString())->toBe('2027-01-10')
        ->and($reservation->nights->map(fn (ReservationNight $n) => [$n->stay_date->toDateString(), $n->price_per_room])->all())
        ->toBe([['2027-01-10', 30000], ['2027-01-11', 34000]]);
});

it('予約番号は作成時に 12 桁の英数字で振られ、URL のキーになる', function () {
    $reservation = Reservation::factory()->create();

    expect($reservation->code)->toMatch('/^[2-9A-HJKMNP-Z]{12}$/')
        ->and($reservation->getRouteKey())->toBe($reservation->code);
});

it('予約番号は重複できない', function () {
    $reservation = Reservation::factory()->create();

    expect(fn () => Reservation::factory()->create(['code' => $reservation->code]))
        ->toThrow(QueryException::class);
});

it('予約のある宿・プラン・客室タイプ・会員は削除できない', function (string $relation) {
    $reservation = Reservation::factory()->create();

    expect(fn () => $reservation->{$relation}->delete())->toThrow(QueryException::class);
})->with(['hotel', 'plan', 'roomType', 'user']);

it('予約を消すと宿泊日の内訳も消える', function () {
    $night = ReservationNight::factory()->create();

    $night->reservation->delete();

    expect(ReservationNight::query()->count())->toBe(0);
});

it('同じ予約・宿泊日の内訳は重複できない', function () {
    $night = ReservationNight::factory()->create();

    expect(fn () => ReservationNight::factory()->for($night->reservation)->create([
        'stay_date' => $night->stay_date->toDateString(),
    ]))->toThrow(QueryException::class);
});

it('キャンセル済みの予約はキャンセル日時を持つ', function () {
    $reservation = Reservation::factory()->cancelled()->create()->refresh();

    expect($reservation->status)->toBe(ReservationStatus::Cancelled)
        ->and($reservation->status->label())->toBe('キャンセル済み')
        ->and($reservation->cancelled_at)->not->toBeNull();
});
