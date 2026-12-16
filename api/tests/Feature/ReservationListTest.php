<?php

use App\Models\Plan;
use App\Models\Reservation;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

/**
 * 今日から $checkinOffset 日後にチェックインし、$nights 泊する予約を作る。
 *
 * @param  array<string, mixed>  $attributes
 */
function reservationOn(User $user, int $checkinOffset, int $nights = 1, array $attributes = []): Reservation
{
    $checkin = CarbonImmutable::today('Asia/Tokyo')->addDays($checkinOffset);

    return Reservation::factory()->for($user)->create([
        'checkin_date' => $checkin->toDateString(),
        'checkout_date' => $checkin->addDays($nights)->toDateString(),
        ...$attributes,
    ]);
}

it('既定（upcoming）はチェックアウト前の確定済みの予約をチェックイン日の昇順で返す', function () {
    $user = User::factory()->create();
    $later = reservationOn($user, 20);
    $sooner = reservationOn($user, 5);
    $staying = reservationOn($user, -1, nights: 2); // 滞在中（チェックアウトは明日）
    reservationOn($user, -3, nights: 3); // 今日チェックアウト → past
    reservationOn($user, 10)->update(['status' => 'cancelled', 'cancelled_at' => now()]);
    reservationOn(User::factory()->create(), 7); // 他人の予約

    $this->withToken($user->createMemberToken())
        ->getJson('/api/reservations')
        ->assertOk()
        ->assertJsonPath('data.*.code', [$staying->code, $sooner->code, $later->code])
        ->assertJsonPath('meta.total', 3)
        ->assertJsonPath('meta.per_page', 20)
        ->assertJsonMissingPath('data.0.nightly_prices')
        ->assertJsonMissingPath('data.0.cancellation_policy')
        ->assertJsonPath('data.0.cancellable', false) // 滞在中はキャンセル不可
        ->assertJsonPath('data.1.cancellable', true);
});

it('past はチェックアウト日を迎えた確定済みの予約をチェックイン日の降順で返す', function () {
    $user = User::factory()->create();
    $older = reservationOn($user, -30, nights: 2);
    $newer = reservationOn($user, -3, nights: 3);
    reservationOn($user, -1, nights: 2); // 滞在中 → upcoming
    reservationOn($user, -10)->update(['status' => 'cancelled', 'cancelled_at' => now()]);

    $this->withToken($user->createMemberToken())
        ->getJson('/api/reservations?status=past')
        ->assertOk()
        ->assertJsonPath('data.*.code', [$newer->code, $older->code])
        ->assertJsonPath('data.0.cancellable', false);
});

it('cancelled はキャンセル済みの予約をチェックイン日の降順で返す', function () {
    $user = User::factory()->create();
    $plan = Plan::factory()->create();
    $past = reservationOn($user, -20, attributes: ['plan_id' => $plan->id, 'status' => 'cancelled', 'cancelled_at' => now()]);
    $future = reservationOn($user, 15, attributes: ['plan_id' => $plan->id, 'status' => 'cancelled', 'cancelled_at' => now()]);
    reservationOn($user, 5);

    $this->withToken($user->createMemberToken())
        ->getJson('/api/reservations?status=cancelled')
        ->assertOk()
        ->assertJsonPath('data.*.code', [$future->code, $past->code])
        ->assertJsonPath('data.0.status', 'cancelled')
        ->assertJsonPath('data.0.status_label', 'キャンセル済み')
        ->assertJsonPath('data.0.cancellable', false);
});

it('20 件ごとにページを分ける', function () {
    $user = User::factory()->create();
    $plan = Plan::factory()->create();
    foreach (range(1, 21) as $day) {
        reservationOn($user, $day, attributes: ['plan_id' => $plan->id]);
    }
    $token = $user->createMemberToken();

    $this->withToken($token)->getJson('/api/reservations')
        ->assertOk()
        ->assertJsonCount(20, 'data')
        ->assertJsonPath('meta.last_page', 2);

    $this->withToken($token)->getJson('/api/reservations?page=2')
        ->assertOk()
        ->assertJsonCount(1, 'data');
});

it('status が不正なら 422 を返す', function () {
    $user = User::factory()->create();

    $this->withToken($user->createMemberToken())
        ->getJson('/api/reservations?status=all')
        ->assertUnprocessable()
        ->assertJsonValidationErrors('status');
});

it('詳細は宿泊日ごとの内訳とプランのキャンセル規定付きで返す', function () {
    $user = User::factory()->create();
    $plan = Plan::factory()->create(['cancellation_policy' => '前日 50%、当日 100%']);
    $reservation = reservationOn($user, 10, nights: 2, attributes: ['plan_id' => $plan->id, 'total_price' => 70000]);
    $day1 = CarbonImmutable::today('Asia/Tokyo')->addDays(10)->toDateString();
    $day2 = CarbonImmutable::today('Asia/Tokyo')->addDays(11)->toDateString();
    $reservation->nights()->createMany([
        ['stay_date' => $day2, 'price_per_room' => 40000],
        ['stay_date' => $day1, 'price_per_room' => 30000],
    ]);

    $this->withToken($user->createMemberToken())
        ->getJson("/api/reservations/{$reservation->code}")
        ->assertOk()
        ->assertJsonPath('data.code', $reservation->code)
        ->assertJsonPath('data.total_price', 70000)
        ->assertJsonPath('data.nightly_prices', [
            ['stay_date' => $day1, 'price_per_room' => 30000],
            ['stay_date' => $day2, 'price_per_room' => 40000],
        ])
        ->assertJsonPath('data.cancellable', true)
        ->assertJsonPath('data.cancellation_policy', '前日 50%、当日 100%');
});

it('他人の予約・存在しない予約番号の詳細は 404 を返す', function () {
    $owner = User::factory()->create();
    $reservation = reservationOn($owner, 10);
    $other = User::factory()->create();
    $token = $other->createMemberToken();

    $this->withToken($token)->getJson("/api/reservations/{$reservation->code}")->assertNotFound();
    $this->withToken($token)->getJson('/api/reservations/ZZZZZZZZZZZZ')->assertNotFound();
});

it('id では詳細を引けない', function () {
    $user = User::factory()->create();
    $reservation = reservationOn($user, 10);

    $this->withToken($user->createMemberToken())
        ->getJson("/api/reservations/{$reservation->id}")
        ->assertNotFound();
});

it('未認証は 401、会員の ability が無いトークンは 403 を返す', function () {
    $user = User::factory()->create();
    $reservation = reservationOn($user, 10);

    $this->getJson('/api/reservations')->assertUnauthorized();
    $this->getJson("/api/reservations/{$reservation->code}")->assertUnauthorized();

    $staff = $user->createToken('staff', ['staff'])->plainTextToken;
    $this->withToken($staff)->getJson('/api/reservations')->assertForbidden();
    $this->withToken($staff)->getJson("/api/reservations/{$reservation->code}")->assertForbidden();
});
