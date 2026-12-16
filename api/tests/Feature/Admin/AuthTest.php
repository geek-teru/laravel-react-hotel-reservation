<?php

use App\Models\Hotel;
use App\Models\StaffUser;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->hotel = Hotel::factory()->create(['name' => '箱根 翠霞亭']);
    $this->staff = StaffUser::factory()->for($this->hotel)->create([
        'name' => '受付 花子',
        'email' => 'hanako@example.com',
        'password' => 'password123',
    ]);
});

it('logs in and returns a staff token', function () {
    $this->postJson('/api/admin/auth/login', ['email' => 'hanako@example.com', 'password' => 'password123'])
        ->assertOk()
        ->assertJsonStructure(['token', 'staff' => ['id', 'name', 'email', 'hotel' => ['id', 'name']]])
        ->assertJsonPath('staff.id', $this->staff->id)
        ->assertJsonPath('staff.hotel', ['id' => $this->hotel->id, 'name' => '箱根 翠霞亭'])
        ->assertJsonMissingPath('staff.password');

    $token = $this->staff->tokens()->sole();
    expect($token->name)->toBe('admin')
        ->and($token->abilities)->toBe(['staff']);
});

it('accepts the email case-insensitively', function () {
    $this->postJson('/api/admin/auth/login', ['email' => ' Hanako@Example.com ', 'password' => 'password123'])
        ->assertOk();
});

it('returns the same 422 for a wrong password and an unknown email', function (string $email, string $password) {
    $this->postJson('/api/admin/auth/login', ['email' => $email, 'password' => $password])
        ->assertUnprocessable()
        ->assertExactJsonStructure(['message', 'errors' => ['email']])
        ->assertJsonPath('errors.email.0', 'メールアドレスまたはパスワードが正しくありません。');
})->with([
    'wrong password' => ['hanako@example.com', 'wrong-password'],
    'unknown email' => ['nobody@example.com', 'password123'],
]);

it('does not let a member log in to the admin api', function () {
    User::factory()->create(['email' => 'taro@example.com', 'password' => 'password123']);

    $this->postJson('/api/admin/auth/login', ['email' => 'taro@example.com', 'password' => 'password123'])
        ->assertUnprocessable();
});

it('validates the input', function () {
    $this->postJson('/api/admin/auth/login', [])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['email', 'password']);
});

it('limits login attempts to 5 per minute per email and IP, separately from members', function () {
    for ($i = 0; $i < 5; $i++) {
        $this->postJson('/api/admin/auth/login', ['email' => 'hanako@example.com', 'password' => 'wrong-password'])
            ->assertUnprocessable();
    }

    // 6 回目は正しいパスワードでも弾く
    $this->postJson('/api/admin/auth/login', ['email' => 'hanako@example.com', 'password' => 'password123'])
        ->assertTooManyRequests();

    // 会員のログインは別に数える
    $this->postJson('/api/auth/login', ['email' => 'hanako@example.com', 'password' => 'password123'])
        ->assertUnprocessable();
});

it('returns the current staff with the hotel', function () {
    $this->withToken($this->staff->createStaffToken())
        ->getJson('/api/admin/me')
        ->assertOk()
        ->assertExactJson(['data' => [
            'id' => $this->staff->id,
            'name' => '受付 花子',
            'email' => 'hanako@example.com',
            'hotel' => ['id' => $this->hotel->id, 'name' => '箱根 翠霞亭'],
        ]]);
});

it('logs out and revokes only the current token', function () {
    $token = $this->staff->createStaffToken();
    $other = $this->staff->createStaffToken();

    $this->withToken($token)->postJson('/api/admin/auth/logout')->assertNoContent();

    expect($this->staff->tokens()->count())->toBe(1);

    $this->app['auth']->forgetGuards();
    $this->withToken($token)->getJson('/api/admin/me')->assertUnauthorized();

    $this->app['auth']->forgetGuards();
    $this->withToken($other)->getJson('/api/admin/me')->assertOk();
});

it('returns 401 json without a token', function (string $method, string $uri) {
    $this->json($method, $uri)
        ->assertUnauthorized()
        ->assertExactJson(['message' => 'Unauthenticated.']);
})->with([
    ['GET', '/api/admin/me'],
    ['POST', '/api/admin/auth/logout'],
]);

it('rejects a member token on the admin api', function (string $method, string $uri) {
    $member = User::factory()->create();

    $this->withToken($member->createMemberToken())->json($method, $uri)->assertForbidden();
})->with([
    ['GET', '/api/admin/me'],
    ['POST', '/api/admin/auth/logout'],
]);

it('rejects a staff token without the staff ability', function () {
    $token = $this->staff->createToken('admin', ['member'])->plainTextToken;

    $this->withToken($token)->getJson('/api/admin/me')->assertForbidden();
});

it('rejects a staff token on the member api', function (string $method, string $uri) {
    $this->withToken($this->staff->createStaffToken())->json($method, $uri)->assertForbidden();
})->with([
    ['GET', '/api/me'],
    ['GET', '/api/reservations'],
    ['POST', '/api/auth/logout'],
]);

it('rejects an expired token', function () {
    $token = $this->staff->createStaffToken();
    $this->travel(31)->days();

    $this->withToken($token)->getJson('/api/admin/me')->assertUnauthorized();
});
