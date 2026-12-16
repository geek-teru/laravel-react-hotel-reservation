<?php

use App\Models\Hotel;
use App\Models\StaffUser;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;

uses(RefreshDatabase::class);

it('creates a staff user for the hotel with a prompted password', function () {
    $hotel = Hotel::factory()->create();

    $this->artisan('staff:create', ['hotel' => $hotel->id, 'email' => 'New@Example.com', '--name' => '支配人 一郎'])
        ->expectsQuestion('パスワード（8文字以上）', 'secret-pass')
        ->expectsQuestion('パスワード（確認）', 'secret-pass')
        ->assertSuccessful();

    $staff = StaffUser::query()->sole();
    expect($staff->hotel_id)->toBe($hotel->id)
        ->and($staff->email)->toBe('new@example.com')
        ->and($staff->name)->toBe('支配人 一郎')
        ->and(Hash::check('secret-pass', $staff->password))->toBeTrue();
});

it('asks the name when the option is omitted', function () {
    $hotel = Hotel::factory()->create();

    $this->artisan('staff:create', ['hotel' => $hotel->id, 'email' => 'new@example.com'])
        ->expectsQuestion('名前', '受付 二郎')
        ->expectsQuestion('パスワード（8文字以上）', 'secret-pass')
        ->expectsQuestion('パスワード（確認）', 'secret-pass')
        ->assertSuccessful();

    expect(StaffUser::query()->sole()->name)->toBe('受付 二郎');
});

it('fails for an unknown hotel', function () {
    $this->artisan('staff:create', ['hotel' => 999, 'email' => 'new@example.com', '--name' => 'x'])
        ->assertFailed();

    expect(StaffUser::count())->toBe(0);
});

it('fails for a duplicate email, a short password or a mismatched confirmation', function (string $email, string $password, string $confirmation) {
    $hotel = Hotel::factory()->create();
    StaffUser::factory()->for($hotel)->create(['email' => 'taken@example.com']);

    $this->artisan('staff:create', ['hotel' => $hotel->id, 'email' => $email, '--name' => 'x'])
        ->expectsQuestion('パスワード（8文字以上）', $password)
        ->expectsQuestion('パスワード（確認）', $confirmation)
        ->assertFailed();

    expect(StaffUser::count())->toBe(1);
})->with([
    'duplicate email' => ['taken@example.com', 'secret-pass', 'secret-pass'],
    'short password' => ['new@example.com', 'short', 'short'],
    'mismatched confirmation' => ['new@example.com', 'secret-pass', 'other-pass'],
]);
