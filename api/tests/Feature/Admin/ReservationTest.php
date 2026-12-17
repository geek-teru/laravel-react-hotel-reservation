<?php

use App\Models\Hotel;
use App\Models\Plan;
use App\Models\Reservation;
use App\Models\ReservationNight;
use App\Models\StaffUser;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->hotel = Hotel::factory()->create();
    $this->plan = Plan::factory()->for($this->hotel)->create();
    $this->staff = StaffUser::factory()->for($this->hotel)->create();
    $this->token = $this->staff->createStaffToken();

    $this->otherHotel = Hotel::factory()->create();
    $this->otherPlan = Plan::factory()->for($this->otherHotel)->create();
});

/**
 * プランの宿に、チェックイン日を指定した予約を作る。
 *
 * @param  array<string, mixed>  $attributes
 */
function ledgerReservation(Plan $plan, string $checkin, array $attributes = []): Reservation
{
    $date = CarbonImmutable::parse($checkin);

    return Reservation::factory()->for($plan)->create([
        'checkin_date' => $date->toDateString(),
        'checkout_date' => $date->addDay()->toDateString(),
        ...$attributes,
    ]);
}

it('lists only the reservations of the staff hotel in checkin order', function () {
    $later = ledgerReservation($this->plan, '2027-03-10');
    $sooner = ledgerReservation($this->plan, '2027-03-01');
    $cancelled = ledgerReservation($this->plan, '2027-03-05', ['status' => 'cancelled', 'cancelled_at' => now()]);
    ledgerReservation($this->otherPlan, '2027-03-02');

    $this->withToken($this->token)->getJson('/api/admin/reservations')
        ->assertOk()
        ->assertJsonPath('data.*.code', [$sooner->code, $cancelled->code, $later->code])
        ->assertJsonPath('meta.total', 3)
        ->assertJsonPath('meta.per_page', 50)
        ->assertJsonPath('data.0.guest_name', $sooner->guest_name)
        ->assertJsonPath('data.0.guest_phone', $sooner->guest_phone)
        ->assertJsonMissingPath('data.0.nightly_prices');
});

it('filters by checkin date range and status', function () {
    ledgerReservation($this->plan, '2027-02-28');
    $first = ledgerReservation($this->plan, '2027-03-01');
    $cancelled = ledgerReservation($this->plan, '2027-03-15', ['status' => 'cancelled', 'cancelled_at' => now()]);
    $last = ledgerReservation($this->plan, '2027-03-31');
    ledgerReservation($this->plan, '2027-04-01');

    $this->withToken($this->token)->getJson('/api/admin/reservations?from=2027-03-01&to=2027-03-31')
        ->assertOk()
        ->assertJsonPath('data.*.code', [$first->code, $cancelled->code, $last->code]);

    $this->withToken($this->token)->getJson('/api/admin/reservations?from=2027-03-01&to=2027-03-31&status=confirmed')
        ->assertOk()
        ->assertJsonPath('data.*.code', [$first->code, $last->code]);

    $this->withToken($this->token)->getJson('/api/admin/reservations?status=cancelled')
        ->assertOk()
        ->assertJsonPath('data.*.code', [$cancelled->code]);
});

it('searches by reservation code or guest name (partial, case-insensitive)', function () {
    $byName = ledgerReservation($this->plan, '2027-03-01', ['guest_name' => '山田 花子']);
    $byCode = ledgerReservation($this->plan, '2027-03-02', ['code' => 'ABCD2345WXYZ', 'guest_name' => '佐藤 太郎']);
    ledgerReservation($this->plan, '2027-03-03', ['guest_name' => '鈴木 一郎']);
    ledgerReservation($this->otherPlan, '2027-03-01', ['guest_name' => '山田 次郎']);

    $this->withToken($this->token)->getJson('/api/admin/reservations?q='.urlencode('山田'))
        ->assertOk()
        ->assertJsonPath('data.*.code', [$byName->code]);

    $this->withToken($this->token)->getJson('/api/admin/reservations?q=d2345w')
        ->assertOk()
        ->assertJsonPath('data.*.code', [$byCode->code]);

    // LIKE のワイルドカードは文字として扱う
    $this->withToken($this->token)->getJson('/api/admin/reservations?q='.urlencode('%'))
        ->assertOk()
        ->assertJsonCount(0, 'data');
});

it('paginates the ledger', function () {
    foreach (range(1, 51) as $i) {
        ledgerReservation($this->plan, CarbonImmutable::parse('2027-03-01')->addDays($i % 20)->toDateString());
    }

    $this->withToken($this->token)->getJson('/api/admin/reservations?page=2')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('meta.total', 51)
        ->assertJsonPath('meta.current_page', 2);
});

it('validates the filters', function (string $query, array $errors) {
    $this->withToken($this->token)->getJson('/api/admin/reservations?'.$query)
        ->assertUnprocessable()
        ->assertJsonValidationErrors($errors);
})->with([
    'bad from' => ['from=2027/03/01', ['from']],
    'to before from' => ['from=2027-03-10&to=2027-03-01', ['to']],
    'bad status' => ['status=upcoming', ['status']],
    'too long q' => ['q='.str_repeat('a', 101), ['q']],
    'bad page' => ['page=0', ['page']],
]);

it('shows a reservation of the staff hotel with nightly prices and without member email', function () {
    $member = User::factory()->create(['email' => 'member@example.com']);
    $reservation = ledgerReservation($this->plan, '2027-03-01', [
        'user_id' => $member->id,
        'checkout_date' => '2027-03-03',
        'total_price' => 70000,
        'guest_phone' => '09012345678',
        'requests' => '記念日のため、ケーキを用意してほしい',
    ]);
    ReservationNight::factory()->for($reservation)->create(['stay_date' => '2027-03-02', 'price_per_room' => 40000]);
    ReservationNight::factory()->for($reservation)->create(['stay_date' => '2027-03-01', 'price_per_room' => 30000]);

    $response = $this->withToken($this->token)->getJson("/api/admin/reservations/{$reservation->code}")
        ->assertOk()
        ->assertJsonPath('data.code', $reservation->code)
        ->assertJsonPath('data.nights', 2)
        ->assertJsonPath('data.total_price', 70000)
        ->assertJsonPath('data.nightly_prices', [
            ['stay_date' => '2027-03-01', 'price_per_room' => 30000],
            ['stay_date' => '2027-03-02', 'price_per_room' => 40000],
        ])
        ->assertJsonPath('data.guest_name', $reservation->guest_name)
        ->assertJsonPath('data.guest_phone', '09012345678')
        ->assertJsonPath('data.requests', '記念日のため、ケーキを用意してほしい')
        ->assertJsonMissingPath('data.user_id')
        ->assertJsonMissingPath('data.email');

    expect($response->getContent())->not->toContain('member@example.com');
});

it('returns 404 for a reservation of another hotel or an unknown code', function () {
    $other = ledgerReservation($this->otherPlan, '2027-03-01');

    $this->withToken($this->token)->getJson("/api/admin/reservations/{$other->code}")->assertNotFound();
    $this->withToken($this->token)->getJson('/api/admin/reservations/ZZZZZZZZZZZZ')->assertNotFound();
});

it('rejects unauthenticated requests and member tokens', function () {
    $reservation = ledgerReservation($this->plan, '2027-03-01');
    $member = User::factory()->create();

    $this->getJson('/api/admin/reservations')->assertUnauthorized();
    $this->withToken($member->createMemberToken())->getJson('/api/admin/reservations')->assertForbidden();
    $this->withToken($member->createMemberToken())->getJson("/api/admin/reservations/{$reservation->code}")->assertForbidden();
});
