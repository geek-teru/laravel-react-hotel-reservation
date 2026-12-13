<?php

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->user = User::factory()->create([
        'email' => 'taro@example.com',
        'password' => 'password123',
        'phone' => '090-1234-5678',
    ]);
});

it('logs in and returns a member token', function () {
    $this->postJson('/api/auth/login', ['email' => 'taro@example.com', 'password' => 'password123'])
        ->assertOk()
        ->assertJsonStructure(['token', 'user' => ['id', 'name', 'email', 'phone']])
        ->assertJsonPath('user.id', $this->user->id)
        ->assertJsonPath('user.phone', '090-1234-5678');

    $token = $this->user->tokens()->sole();
    expect($token->abilities)->toBe(['member'])
        ->and($token->expires_at)->toBeNull();
});

it('accepts the email case-insensitively', function () {
    $this->postJson('/api/auth/login', ['email' => 'Taro@Example.com', 'password' => 'password123'])
        ->assertOk();
});

it('returns the same 422 for a wrong password and an unknown email', function (string $email, string $password) {
    $this->postJson('/api/auth/login', ['email' => $email, 'password' => $password])
        ->assertUnprocessable()
        ->assertExactJsonStructure(['message', 'errors' => ['email']])
        ->assertJsonPath('errors.email.0', 'メールアドレスまたはパスワードが正しくありません。');
})->with([
    'wrong password' => ['taro@example.com', 'wrong-password'],
    'unknown email' => ['nobody@example.com', 'password123'],
]);

it('validates the input', function () {
    $this->postJson('/api/auth/login', [])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['email', 'password']);
});

it('limits login attempts to 5 per minute per email and IP', function () {
    for ($i = 0; $i < 5; $i++) {
        $this->postJson('/api/auth/login', ['email' => 'taro@example.com', 'password' => 'wrong-password'])
            ->assertUnprocessable();
    }

    // 6 回目は正しいパスワードでも弾く
    $this->postJson('/api/auth/login', ['email' => 'taro@example.com', 'password' => 'password123'])
        ->assertTooManyRequests();

    // 別のメールアドレスは制限されない
    $this->postJson('/api/auth/login', ['email' => 'other@example.com', 'password' => 'password123'])
        ->assertUnprocessable();
});

it('rejects an expired token', function () {
    $token = $this->user->createMemberToken();
    $this->travel(31)->days();

    $this->withToken($token)->postJson('/api/auth/logout')->assertUnauthorized();
});
