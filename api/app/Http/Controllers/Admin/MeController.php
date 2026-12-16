<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\Admin\StaffUserResource;
use App\Models\StaffUser;
use Illuminate\Http\Request;

/**
 * ログイン中のスタッフの情報（GET /api/admin/me）。
 */
class MeController extends Controller
{
    public function __invoke(Request $request): StaffUserResource
    {
        /** @var StaffUser $staff */
        $staff = $request->user();

        return new StaffUserResource($staff->load('hotel'));
    }
}
