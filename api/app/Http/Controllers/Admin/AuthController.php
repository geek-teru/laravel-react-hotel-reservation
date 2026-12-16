<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Resources\Admin\StaffUserResource;
use App\Models\StaffUser;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

/**
 * 宿のスタッフのログイン・ログアウト（/api/admin/auth）。
 */
class AuthController extends Controller
{
    /**
     * POST /api/admin/auth/login。失敗したときは、メールとパスワードのどちらが違うかを返さない。
     */
    public function login(LoginRequest $request): JsonResponse
    {
        $staff = StaffUser::query()->with('hotel')->where('email', $request->string('email')->value())->first();

        if ($staff === null || ! Hash::check($request->string('password')->value(), $staff->password)) {
            throw ValidationException::withMessages([
                'email' => 'メールアドレスまたはパスワードが正しくありません。',
            ]);
        }

        return response()->json([
            'token' => $staff->createStaffToken(),
            'staff' => new StaffUserResource($staff),
        ]);
    }

    /**
     * POST /api/admin/auth/logout。リクエストに使ったトークンだけを消す。
     */
    public function logout(Request $request): Response
    {
        /** @var StaffUser $staff */
        $staff = $request->user();
        $staff->currentAccessToken()->delete();

        return response()->noContent();
    }
}
