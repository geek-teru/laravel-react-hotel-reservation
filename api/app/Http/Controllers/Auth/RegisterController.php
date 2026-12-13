<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\RegisterRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;

/**
 * 会員登録（POST /api/auth/register）。登録した会員の API トークンを返す。
 */
class RegisterController extends Controller
{
    public function __invoke(RegisterRequest $request): JsonResponse
    {
        /** @var array{name: string, email: string, password: string} $data */
        $data = $request->safe()->only(['name', 'email', 'password']);
        $user = User::create($data);

        return response()->json([
            'token' => $user->createMemberToken(),
            'user' => new UserResource($user),
        ], 201);
    }
}
