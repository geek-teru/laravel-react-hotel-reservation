<?php

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

function registerPayload(array $overrides = []): array
{
    return array_merge([
        'name' => '山田 太郎',
        'email' => 'taro@example.com',
        'password' => 'password123',
        'password_confirmation' => 'password123',
    ], $overrides);
}

it('registers a member and returns a token', function () {
    $response = $this->postJson('/api/auth/register', registerPayload())
        ->assertCreated()
        ->assertJsonStructure(['token', 'user' => ['id', 'name', 'email', 'phone']])
        ->assertJsonPath('user.name', '山田 太郎')
        ->assertJsonPath('user.email', 'taro@example.com')
        ->assertJsonPath('user.phone', null)
        ->assertJsonMissingPath('user.password');

    $user = User::where('email', 'taro@example.com')->sole();
    expect($user->tokens)->toHaveCount(1)
        ->and($user->tokens->first()->abilities)->toBe(['member'])
        ->and($user->tokens->first()->name)->toBe('web');

    // 返ったトークンで保護ルートを呼べる
    $this->withToken($response->json('token'))
        ->postJson('/api/auth/logout')
        ->assertNoContent();
});

it('normalizes the email to lowercase', function () {
    $this->postJson('/api/auth/register', registerPayload(['email' => ' Taro@Example.COM ']))
        ->assertCreated()
        ->assertJsonPath('user.email', 'taro@example.com');
});

it('rejects a duplicate email', function () {
    User::factory()->create(['email' => 'taro@example.com']);

    $this->postJson('/api/auth/register', registerPayload(['email' => 'TARO@example.com']))
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['email']);
});

it('validates the input', function (array $overrides, string $field) {
    $this->postJson('/api/auth/register', registerPayload($overrides))
        ->assertUnprocessable()
        ->assertJsonValidationErrors([$field]);
})->with([
    'name missing' => [['name' => ''], 'name'],
    'invalid email' => [['email' => 'not-an-email'], 'email'],
    'short password' => [['password' => 'short', 'password_confirmation' => 'short'], 'password'],
    'confirmation mismatch' => [['password_confirmation' => 'different123'], 'password'],
]);
