<?php

use App\Models\Hotel;
use App\Models\Plan;
use App\Models\Rate;
use App\Models\RoomInventory;
use App\Models\RoomType;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

it('客室タイプ・プランから在庫と料金をたどれる', function () {
    $hotel = Hotel::factory()->create();
    $room = RoomType::factory()->for($hotel)->create();
    $plan = Plan::factory()->for($hotel)->create();
    RoomInventory::factory()->for($room)->create(['stay_date' => '2027-01-10', 'total_rooms' => 4, 'reserved_rooms' => 1]);
    Rate::factory()->for($plan)->for($room)->create(['stay_date' => '2027-01-10', 'price' => 32000]);

    $inventory = $room->inventories()->sole();
    $rate = $plan->rates()->sole();

    expect($inventory->stay_date->toDateString())->toBe('2027-01-10')
        ->and($inventory->availableRooms())->toBe(3)
        ->and($rate->price)->toBe(32000)
        ->and($rate->roomType->is($room))->toBeTrue()
        ->and($room->rates()->count())->toBe(1);
});

it('料金のファクトリーはプランと同じ宿の客室タイプを作る', function () {
    $rate = Rate::factory()->create();

    expect($rate->roomType->hotel_id)->toBe($rate->plan->hotel_id);
});

it('同じ客室タイプ・宿泊日の在庫は重複できない', function () {
    $room = RoomType::factory()->create();
    RoomInventory::factory()->for($room)->create(['stay_date' => '2027-01-10']);

    expect(fn () => RoomInventory::factory()->for($room)->create(['stay_date' => '2027-01-10']))
        ->toThrow(QueryException::class);
});

it('予約済みの室数は 0 以上・総室数以下に制約される', function (int $reserved) {
    $inventory = RoomInventory::factory()->create(['total_rooms' => 3]);

    expect(fn () => $inventory->update(['reserved_rooms' => $reserved]))
        ->toThrow(QueryException::class, 'room_inventories_reserved_rooms_check');
})->with([4, -1]);

it('満室まで予約済みにできる', function () {
    $inventory = RoomInventory::factory()->state(['total_rooms' => 3])->soldOut()->create();

    expect($inventory->fresh()->availableRooms())->toBe(0);
});

it('同じプラン・客室タイプ・宿泊日の料金は重複できない', function () {
    $rate = Rate::factory()->create(['stay_date' => '2027-01-10']);

    expect(fn () => Rate::factory()->create([
        'plan_id' => $rate->plan_id,
        'room_type_id' => $rate->room_type_id,
        'stay_date' => '2027-01-10',
    ]))->toThrow(QueryException::class);
});

it('宿を消すと在庫と料金も消える', function () {
    $rate = Rate::factory()->create();
    RoomInventory::factory()->create(['room_type_id' => $rate->room_type_id]);

    $rate->plan->hotel->delete();

    expect(RoomInventory::count())->toBe(0)
        ->and(Rate::count())->toBe(0);
});
