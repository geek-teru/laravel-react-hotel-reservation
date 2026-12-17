<?php

use App\Models\Hotel;
use App\Models\RoomInventory;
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
    $this->otherRoomType = RoomType::factory()->for(Hotel::factory())->create();
});

function inventoryOn(RoomType $roomType, string $date, int $total, int $reserved = 0): RoomInventory
{
    return RoomInventory::factory()->for($roomType)->create([
        'stay_date' => $date,
        'total_rooms' => $total,
        'reserved_rooms' => $reserved,
    ]);
}

it('lists the inventories of every day in the range, with null for days without a row', function () {
    inventoryOn($this->roomType, '2027-02-01', 5, 2);
    inventoryOn($this->roomType, '2027-02-03', 4);
    inventoryOn($this->roomType, '2027-02-04', 9); // 期間外

    $this->withToken($this->token)
        ->getJson('/api/admin/inventories?room_type_id='.$this->roomType->id.'&from=2027-02-01&to=2027-02-03')
        ->assertOk()
        ->assertExactJson(['data' => [
            ['date' => '2027-02-01', 'total_rooms' => 5, 'reserved_rooms' => 2],
            ['date' => '2027-02-02', 'total_rooms' => null, 'reserved_rooms' => null],
            ['date' => '2027-02-03', 'total_rooms' => 4, 'reserved_rooms' => 0],
        ]]);
});

it('validates the inventory query', function (Closure $query, array $errors) {
    $this->withToken($this->token)
        ->getJson('/api/admin/inventories?'.http_build_query($query($this)))
        ->assertUnprocessable()
        ->assertJsonValidationErrors($errors);
})->with([
    'missing' => [fn () => [], ['room_type_id', 'from', 'to']],
    'other hotel room type' => [fn ($t) => ['room_type_id' => $t->otherRoomType->id, 'from' => '2027-02-01', 'to' => '2027-02-01'], ['room_type_id']],
    'to before from' => [fn ($t) => ['room_type_id' => $t->roomType->id, 'from' => '2027-02-02', 'to' => '2027-02-01'], ['to']],
    'bad format' => [fn ($t) => ['room_type_id' => $t->roomType->id, 'from' => '2027/02/01', 'to' => '2027-02-01'], ['from']],
    'over 93 days' => [fn ($t) => ['room_type_id' => $t->roomType->id, 'from' => '2027-02-01', 'to' => '2027-05-05'], ['to']],
]);

it('accepts a range of exactly 93 days', function () {
    $this->withToken($this->token)
        ->getJson('/api/admin/inventories?room_type_id='.$this->roomType->id.'&from=2027-02-01&to=2027-05-04')
        ->assertOk()
        ->assertJsonCount(93, 'data');
});

it('upserts the total rooms of the selected weekdays and keeps reserved rooms', function () {
    inventoryOn($this->roomType, '2027-02-06', 5, 3); // 土曜。予約 3 室
    inventoryOn($this->roomType, '2027-02-02', 5, 1); // 火曜。対象外

    // 2027-02-01（月）〜 2027-02-07（日）の土日だけ 8 室にする
    $this->withToken($this->token)
        ->putJson('/api/admin/inventories', [
            'room_type_id' => $this->roomType->id,
            'from' => '2027-02-01',
            'to' => '2027-02-07',
            'weekdays' => [0, 6],
            'total_rooms' => 8,
        ])
        ->assertOk()
        ->assertJsonCount(7, 'data')
        ->assertJsonPath('data.1', ['date' => '2027-02-02', 'total_rooms' => 5, 'reserved_rooms' => 1])
        ->assertJsonPath('data.5', ['date' => '2027-02-06', 'total_rooms' => 8, 'reserved_rooms' => 3])
        ->assertJsonPath('data.6', ['date' => '2027-02-07', 'total_rooms' => 8, 'reserved_rooms' => 0])
        ->assertJsonPath('data.0.total_rooms', null);

    expect(RoomInventory::query()->where('room_type_id', $this->roomType->id)->count())->toBe(3);
});

it('upserts every day when weekdays are omitted', function () {
    $this->withToken($this->token)
        ->putJson('/api/admin/inventories', [
            'room_type_id' => $this->roomType->id,
            'from' => '2027-02-01',
            'to' => '2027-02-03',
            'total_rooms' => 0,
        ])
        ->assertOk()
        ->assertJsonPath('data.*.total_rooms', [0, 0, 0]);
});

it('rejects reducing total rooms below reserved rooms and tells which days, without updating any day', function () {
    inventoryOn($this->roomType, '2027-02-01', 5, 1);
    inventoryOn($this->roomType, '2027-02-02', 5, 3);
    inventoryOn($this->roomType, '2027-02-03', 5, 4);

    $this->withToken($this->token)
        ->putJson('/api/admin/inventories', [
            'room_type_id' => $this->roomType->id,
            'from' => '2027-02-01',
            'to' => '2027-02-04',
            'total_rooms' => 2,
        ])
        ->assertUnprocessable()
        ->assertJsonPath('errors.total_rooms', [
            '2027-02-02 は予約が3室あるため、3室より少なくできません。',
            '2027-02-03 は予約が4室あるため、4室より少なくできません。',
        ]);

    expect(RoomInventory::query()->orderBy('stay_date')->pluck('total_rooms')->all())->toBe([5, 5, 5]);
});

it('validates the inventory update', function (Closure $payload, array $errors) {
    $this->withToken($this->token)
        ->putJson('/api/admin/inventories', $payload($this))
        ->assertUnprocessable()
        ->assertJsonValidationErrors($errors);
})->with([
    'missing' => [fn () => [], ['room_type_id', 'from', 'to', 'total_rooms']],
    'other hotel room type' => [fn ($t) => ['room_type_id' => $t->otherRoomType->id, 'from' => '2027-02-01', 'to' => '2027-02-01', 'total_rooms' => 1], ['room_type_id']],
    'negative rooms' => [fn ($t) => ['room_type_id' => $t->roomType->id, 'from' => '2027-02-01', 'to' => '2027-02-01', 'total_rooms' => -1], ['total_rooms']],
    'too many rooms' => [fn ($t) => ['room_type_id' => $t->roomType->id, 'from' => '2027-02-01', 'to' => '2027-02-01', 'total_rooms' => 1000], ['total_rooms']],
    'bad weekday' => [fn ($t) => ['room_type_id' => $t->roomType->id, 'from' => '2027-02-01', 'to' => '2027-02-07', 'weekdays' => [7], 'total_rooms' => 1], ['weekdays.0']],
    'duplicated weekday' => [fn ($t) => ['room_type_id' => $t->roomType->id, 'from' => '2027-02-01', 'to' => '2027-02-07', 'weekdays' => [1, 1], 'total_rooms' => 1], ['weekdays.0']],
    'no day matches weekdays' => [fn ($t) => ['room_type_id' => $t->roomType->id, 'from' => '2027-02-01', 'to' => '2027-02-03', 'weekdays' => [6], 'total_rooms' => 1], ['weekdays']],
    'over 93 days' => [fn ($t) => ['room_type_id' => $t->roomType->id, 'from' => '2027-02-01', 'to' => '2027-05-05', 'total_rooms' => 1], ['to']],
]);

it('does not touch inventories of other hotels', function () {
    inventoryOn($this->otherRoomType, '2027-02-01', 5);

    $this->withToken($this->token)
        ->putJson('/api/admin/inventories', [
            'room_type_id' => $this->otherRoomType->id,
            'from' => '2027-02-01',
            'to' => '2027-02-01',
            'total_rooms' => 0,
        ])
        ->assertUnprocessable();

    expect(RoomInventory::query()->sole()->total_rooms)->toBe(5);
});

it('requires a staff token', function () {
    $this->getJson('/api/admin/inventories')->assertUnauthorized();

    $memberToken = User::factory()->create()->createMemberToken();
    $this->withToken($memberToken)->putJson('/api/admin/inventories', [])->assertForbidden();
});
