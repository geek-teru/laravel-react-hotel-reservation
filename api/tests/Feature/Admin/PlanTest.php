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
    $this->otherHotel = Hotel::factory()->create();
    $this->token = $this->staff->createStaffToken();
    $this->roomTypes = RoomType::factory()->for($this->hotel)->count(2)->create();
});

function planPayload(array $overrides = []): array
{
    return [
        'name' => '【記念日】特別会席プラン',
        'description' => '旬の食材を使った特別会席と、記念日のケーキ付き。',
        'meal_type' => 'half_board',
        'cancellation_policy' => '宿泊日の3日前から50%、当日は100%',
        'is_published' => false,
        ...$overrides,
    ];
}

it('lists only the plans of the staff hotel, including unpublished ones', function () {
    $published = Plan::factory()->for($this->hotel)->create();
    $published->roomTypes()->attach($this->roomTypes);
    $unpublished = Plan::factory()->for($this->hotel)->unpublished()->create();
    Plan::factory()->for($this->otherHotel)->create();

    $this->withToken($this->token)->getJson('/api/admin/plans')
        ->assertOk()
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('data.0.id', $published->id)
        ->assertJsonPath('data.0.is_published', true)
        ->assertJsonPath('data.0.room_type_ids', $this->roomTypes->pluck('id')->sort()->values()->all())
        ->assertJsonPath('data.1.id', $unpublished->id)
        ->assertJsonPath('data.1.is_published', false)
        ->assertJsonPath('data.1.room_type_ids', []);
});

it('creates a plan in the staff hotel with room types', function () {
    $response = $this->withToken($this->token)
        ->postJson('/api/admin/plans', planPayload([
            'hotel_id' => $this->otherHotel->id,
            'room_type_ids' => [$this->roomTypes[1]->id],
        ]))
        ->assertCreated()
        ->assertJsonPath('data.name', '【記念日】特別会席プラン')
        ->assertJsonPath('data.meal_type', 'half_board')
        ->assertJsonPath('data.meal_type_label', '朝夕食付き')
        ->assertJsonPath('data.is_published', false)
        ->assertJsonPath('data.room_type_ids', [$this->roomTypes[1]->id]);

    $plan = Plan::query()->findOrFail($response->json('data.id'));
    expect($plan->hotel_id)->toBe($this->hotel->id);
});

it('validates the plan input', function (Closure $payload, array $errors) {
    $this->withToken($this->token)
        ->postJson('/api/admin/plans', $payload($this))
        ->assertUnprocessable()
        ->assertJsonValidationErrors($errors);
})->with([
    'missing' => [fn () => [], ['name', 'description', 'meal_type', 'cancellation_policy', 'is_published', 'room_type_ids']],
    'unknown meal type' => [fn ($t) => planPayload(['meal_type' => 'lunch', 'room_type_ids' => [$t->roomTypes[0]->id]]), ['meal_type']],
    'empty room types' => [fn () => planPayload(['room_type_ids' => []]), ['room_type_ids']],
    'duplicated room types' => [fn ($t) => planPayload(['room_type_ids' => [$t->roomTypes[0]->id, $t->roomTypes[0]->id]]), ['room_type_ids.0', 'room_type_ids.1']],
    'unknown room type' => [fn () => planPayload(['room_type_ids' => [999999]]), ['room_type_ids.0']],
]);

it('rejects a room type of another hotel with 422', function () {
    $others = RoomType::factory()->for($this->otherHotel)->create();

    $this->withToken($this->token)
        ->postJson('/api/admin/plans', planPayload(['room_type_ids' => [$this->roomTypes[0]->id, $others->id]]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['room_type_ids.1']);

    expect(Plan::query()->count())->toBe(0);
});

it('updates a plan, syncs room types and publishes it', function () {
    $plan = Plan::factory()->for($this->hotel)->unpublished()->create();
    $plan->roomTypes()->attach($this->roomTypes[0]);

    $this->withToken($this->token)
        ->putJson("/api/admin/plans/{$plan->id}", planPayload([
            'name' => '素泊まりプラン',
            'meal_type' => 'none',
            'is_published' => true,
            'room_type_ids' => [$this->roomTypes[1]->id],
        ]))
        ->assertOk()
        ->assertJsonPath('data.name', '素泊まりプラン')
        ->assertJsonPath('data.is_published', true)
        ->assertJsonPath('data.room_type_ids', [$this->roomTypes[1]->id]);

    expect($plan->refresh()->is_published)->toBeTrue()
        ->and($plan->roomTypes()->pluck('room_types.id')->all())->toBe([$this->roomTypes[1]->id]);
});

it('does not change the room types when another hotel room type is given on update', function () {
    $plan = Plan::factory()->for($this->hotel)->create();
    $plan->roomTypes()->attach($this->roomTypes[0]);
    $others = RoomType::factory()->for($this->otherHotel)->create();

    $this->withToken($this->token)
        ->putJson("/api/admin/plans/{$plan->id}", planPayload(['room_type_ids' => [$others->id]]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['room_type_ids.0']);

    expect($plan->roomTypes()->pluck('room_types.id')->all())->toBe([$this->roomTypes[0]->id]);
});

it('returns 404 for a plan of another hotel', function (string $method) {
    $plan = Plan::factory()->for($this->otherHotel)->create(['name' => '他の宿のプラン']);

    $this->withToken($this->token)
        ->json($method, "/api/admin/plans/{$plan->id}", planPayload(['room_type_ids' => [$this->roomTypes[0]->id]]))
        ->assertNotFound();

    expect($plan->refresh()->name)->toBe('他の宿のプラン')
        ->and($plan->roomTypes()->count())->toBe(0);
})->with(['GET', 'PUT', 'PATCH', 'DELETE']);

it('deletes a plan without reservations along with its rates', function () {
    $plan = Plan::factory()->for($this->hotel)->create();
    $plan->roomTypes()->attach($this->roomTypes[0]);
    Rate::factory()->create(['plan_id' => $plan->id, 'room_type_id' => $this->roomTypes[0]->id]);

    $this->withToken($this->token)->deleteJson("/api/admin/plans/{$plan->id}")->assertNoContent();

    expect(Plan::query()->find($plan->id))->toBeNull()
        ->and(Rate::query()->where('plan_id', $plan->id)->exists())->toBeFalse()
        ->and(RoomType::query()->find($this->roomTypes[0]->id))->not->toBeNull();
});

it('returns 409 when deleting a plan with reservations', function (bool $cancelled) {
    $plan = Plan::factory()->for($this->hotel)->create();
    $factory = Reservation::factory()->state(['plan_id' => $plan->id]);
    ($cancelled ? $factory->cancelled() : $factory)->create();

    $this->withToken($this->token)
        ->deleteJson("/api/admin/plans/{$plan->id}")
        ->assertConflict()
        ->assertJsonPath('message', '予約のあるプランは削除できません。非公開にしてください。');

    expect(Plan::query()->find($plan->id))->not->toBeNull();
})->with(['confirmed' => false, 'cancelled' => true]);

it('rejects a member token', function () {
    $member = User::factory()->create();

    $this->withToken($member->createMemberToken())->getJson('/api/admin/plans')->assertForbidden();
});
