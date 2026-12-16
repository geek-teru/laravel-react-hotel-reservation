<?php

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;

uses(RefreshDatabase::class);

it('returns the current member', function () {
    $user = User::factory()->create(['name' => '山田 太郎', 'email' => 'taro@example.com', 'phone' => '090-1234-5678']);

    $this->withToken($user->createMemberToken())
        ->getJson('/api/me')
        ->assertOk()
        ->assertExactJson(['data' => [
            'id' => $user->id,
            'name' => '山田 太郎',
            'email' => 'taro@example.com',
            'phone' => '090-1234-5678',
        ]]);
});

it('returns 401 json without a token', function (string $method, string $uri) {
    $this->json($method, $uri)
        ->assertUnauthorized()
        ->assertExactJson(['message' => 'Unauthenticated.']);
})->with([
    ['GET', '/api/me'],
    ['PATCH', '/api/me'],
    ['PUT', '/api/me/password'],
]);

it('rejects a token without the member ability', function (string $method, string $uri) {
    $user = User::factory()->create();
    $token = $user->createToken('staff', ['staff'])->plainTextToken;

    $this->withToken($token)->json($method, $uri)->assertForbidden();
})->with([
    ['GET', '/api/me'],
    ['PATCH', '/api/me'],
    ['PUT', '/api/me/password'],
]);

it('updates name and phone but not email', function () {
    $user = User::factory()->create(['email' => 'taro@example.com', 'phone' => null]);

    $this->withToken($user->createMemberToken())
        ->patchJson('/api/me', ['name' => '山田 花子', 'phone' => ' 03-1234-5678 ', 'email' => 'other@example.com'])
        ->assertOk()
        ->assertJsonPath('data.name', '山田 花子')
        ->assertJsonPath('data.phone', '03-1234-5678')
        ->assertJsonPath('data.email', 'taro@example.com');

    expect($user->fresh())
        ->name->toBe('山田 花子')
        ->phone->toBe('03-1234-5678')
        ->email->toBe('taro@example.com');
});

it('updates only the given fields and clears phone with an empty value', function () {
    $user = User::factory()->create(['name' => '山田 太郎', 'phone' => '090-1234-5678']);
    $token = $user->createMemberToken();

    $this->withToken($token)->patchJson('/api/me', ['phone' => ''])
        ->assertOk()
        ->assertJsonPath('data.name', '山田 太郎')
        ->assertJsonPath('data.phone', null);
});

it('validates the profile input', function (array $input, string $field) {
    $user = User::factory()->create();

    $this->withToken($user->createMemberToken())
        ->patchJson('/api/me', $input)
        ->assertUnprocessable()
        ->assertJsonValidationErrors($field);
})->with([
    'empty name' => [['name' => ''], 'name'],
    'long name' => [['name' => str_repeat('a', 256)], 'name'],
    'long phone' => [['phone' => str_repeat('1', 21)], 'phone'],
    'invalid phone' => [['phone' => 'abc'], 'phone'],
]);

it('changes the password and keeps only the current token', function () {
    $user = User::factory()->create(['password' => 'old-password']);
    $current = $user->createMemberToken();
    $other = $user->createMemberToken();

    $this->withToken($current)
        ->putJson('/api/me/password', [
            'current_password' => 'old-password',
            'password' => 'new-password',
            'password_confirmation' => 'new-password',
        ])
        ->assertNoContent();

    expect(Hash::check('new-password', $user->fresh()->password))->toBeTrue()
        ->and($user->tokens()->count())->toBe(1);

    Auth::forgetGuards();
    $this->withToken($other)->getJson('/api/me')->assertUnauthorized();

    Auth::forgetGuards();
    $this->withToken($current)->getJson('/api/me')->assertOk();

    $this->postJson('/api/auth/login', ['email' => $user->email, 'password' => 'new-password'])->assertOk();
});

it('rejects a wrong current password', function () {
    $user = User::factory()->create(['password' => 'old-password']);
    $token = $user->createMemberToken();
    $user->createMemberToken();

    $this->withToken($token)
        ->putJson('/api/me/password', [
            'current_password' => 'wrong-password',
            'password' => 'new-password',
            'password_confirmation' => 'new-password',
        ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('current_password');

    expect(Hash::check('old-password', $user->fresh()->password))->toBeTrue()
        ->and($user->tokens()->count())->toBe(2);
});

it('validates the new password', function (array $input, string $field) {
    $user = User::factory()->create(['password' => 'old-password']);

    $this->withToken($user->createMemberToken())
        ->putJson('/api/me/password', ['current_password' => 'old-password', ...$input])
        ->assertUnprocessable()
        ->assertJsonValidationErrors($field);
})->with([
    'too short' => [['password' => 'short', 'password_confirmation' => 'short'], 'password'],
    'not confirmed' => [['password' => 'new-password', 'password_confirmation' => 'mismatch'], 'password'],
    'same as current' => [['password' => 'old-password', 'password_confirmation' => 'old-password'], 'password'],
]);
