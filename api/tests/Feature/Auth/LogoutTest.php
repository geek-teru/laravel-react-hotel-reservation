<?php

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;

uses(RefreshDatabase::class);

it('deletes only the token used for the request', function () {
    $user = User::factory()->create();
    $used = $user->createMemberToken();
    $other = $user->createMemberToken();

    $this->withToken($used)->postJson('/api/auth/logout')->assertNoContent();

    expect($user->tokens()->count())->toBe(1);

    // テスト内で解決済みのガードを捨て、トークンを毎回検証させる
    Auth::forgetGuards();
    $this->withToken($used)->postJson('/api/auth/logout')->assertUnauthorized();

    Auth::forgetGuards();
    $this->withToken($other)->postJson('/api/auth/logout')->assertNoContent();
});

it('returns 401 json without a token', function () {
    $this->post('/api/auth/logout')
        ->assertUnauthorized()
        ->assertExactJson(['message' => 'Unauthenticated.']);
});

it('rejects a token without the member ability', function () {
    $user = User::factory()->create();
    $token = $user->createToken('staff', ['staff'])->plainTextToken;

    $this->withToken($token)->postJson('/api/auth/logout')->assertForbidden();
});
