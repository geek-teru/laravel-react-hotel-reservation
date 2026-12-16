<?php

use App\Models\Hotel;
use App\Models\Plan;
use App\Models\Rate;
use App\Models\Reservation;
use App\Models\RoomInventory;
use App\Models\RoomType;
use App\Models\StaffUser;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->hotel = Hotel::factory()->create();
    $this->staff = StaffUser::factory()->for($this->hotel)->create();
    $this->otherHotel = Hotel::factory()->create();
    $this->token = $this->staff->createStaffToken();
});

function roomTypePayload(array $overrides = []): array
{
    return [
        'name' => '露天風呂付き和洋室',
        'description' => '源泉かけ流しの露天風呂が付いた和洋室。',
        'capacity_min' => 1,
        'capacity_max' => 3,
        'size_sqm' => 52.5,
        'bed_type' => 'ツイン',
        'image_url' => 'https://example.com/room.jpg',
        ...$overrides,
    ];
}

it('lists only the room types of the staff hotel', function () {
    $mine = RoomType::factory()->for($this->hotel)->count(2)->create();
    RoomType::factory()->for($this->otherHotel)->create();

    $this->withToken($this->token)->getJson('/api/admin/room-types')
        ->assertOk()
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('data.*.id', $mine->pluck('id')->all());
});

it('creates a room type in the staff hotel', function () {
    $response = $this->withToken($this->token)
        ->postJson('/api/admin/room-types', roomTypePayload(['hotel_id' => $this->otherHotel->id]))
        ->assertCreated()
        ->assertJsonPath('data.name', '露天風呂付き和洋室')
        ->assertJsonPath('data.capacity_max', 3)
        ->assertJsonPath('data.size_sqm', 52.5);

    // hotel_id は受け取らず、スタッフの宿にする
    $roomType = RoomType::query()->findOrFail($response->json('data.id'));
    expect($roomType->hotel_id)->toBe($this->hotel->id);
});

it('validates the room type input', function (array $payload, array $errors) {
    $this->withToken($this->token)
        ->postJson('/api/admin/room-types', $payload)
        ->assertUnprocessable()
        ->assertJsonValidationErrors($errors);
})->with([
    'missing' => [[], ['name', 'description', 'capacity_min', 'capacity_max']],
    'capacity_max < capacity_min' => [roomTypePayload(['capacity_min' => 3, 'capacity_max' => 2]), ['capacity_max']],
    'capacity_min 0' => [roomTypePayload(['capacity_min' => 0]), ['capacity_min']],
    'too long name' => [roomTypePayload(['name' => str_repeat('あ', 101)]), ['name']],
    'bad url' => [roomTypePayload(['image_url' => 'javascript:alert(1)']), ['image_url']],
]);

it('shows and updates a room type of the staff hotel', function () {
    $roomType = RoomType::factory()->for($this->hotel)->create();

    $this->withToken($this->token)->getJson("/api/admin/room-types/{$roomType->id}")
        ->assertOk()
        ->assertJsonPath('data.id', $roomType->id);

    $this->withToken($this->token)
        ->putJson("/api/admin/room-types/{$roomType->id}", roomTypePayload(['name' => '特別室', 'size_sqm' => null]))
        ->assertOk()
        ->assertJsonPath('data.name', '特別室')
        ->assertJsonPath('data.size_sqm', null);

    expect($roomType->refresh()->name)->toBe('特別室');
});

it('returns 404 for a room type of another hotel', function (string $method) {
    $roomType = RoomType::factory()->for($this->otherHotel)->create(['name' => '他の宿の部屋']);

    $this->withToken($this->token)
        ->json($method, "/api/admin/room-types/{$roomType->id}", roomTypePayload())
        ->assertNotFound();

    expect($roomType->refresh()->name)->toBe('他の宿の部屋');
})->with(['GET', 'PUT', 'PATCH', 'DELETE']);

it('deletes a room type without reservations along with its links, inventories and rates', function () {
    $roomType = RoomType::factory()->for($this->hotel)->create();
    $plan = Plan::factory()->for($this->hotel)->create();
    $plan->roomTypes()->attach($roomType);
    RoomInventory::factory()->create(['room_type_id' => $roomType->id]);
    Rate::factory()->create(['plan_id' => $plan->id, 'room_type_id' => $roomType->id]);

    $this->withToken($this->token)->deleteJson("/api/admin/room-types/{$roomType->id}")->assertNoContent();

    expect(RoomType::query()->find($roomType->id))->toBeNull()
        ->and($plan->roomTypes()->count())->toBe(0)
        ->and(RoomInventory::query()->where('room_type_id', $roomType->id)->exists())->toBeFalse()
        ->and(Rate::query()->where('room_type_id', $roomType->id)->exists())->toBeFalse();
});

it('returns 409 when deleting a room type with reservations', function (bool $cancelled) {
    $plan = Plan::factory()->for($this->hotel)->create();
    $factory = Reservation::factory()->state(['plan_id' => $plan->id]);
    $reservation = ($cancelled ? $factory->cancelled() : $factory)->create();

    $this->withToken($this->token)
        ->deleteJson("/api/admin/room-types/{$reservation->room_type_id}")
        ->assertConflict()
        ->assertJsonStructure(['message']);

    expect(RoomType::query()->find($reservation->room_type_id))->not->toBeNull();
})->with(['confirmed' => false, 'cancelled' => true]);

it('rejects a member token', function () {
    $member = User::factory()->create();

    $this->withToken($member->createMemberToken())->getJson('/api/admin/room-types')->assertForbidden();
});

it('returns 401 without a token', function () {
    $this->getJson('/api/admin/room-types')->assertUnauthorized();
});
