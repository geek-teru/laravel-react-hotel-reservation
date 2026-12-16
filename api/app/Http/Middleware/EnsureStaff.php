<?php

namespace App\Http\Middleware;

use App\Models\StaffUser;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * /api/admin の保護ルート用。auth:sanctum のあとに置き、トークンの持ち主が宿のスタッフで、
 * トークンに ability staff があることを確かめる。会員のトークンは 403。
 *
 * staff ガード（driver sanctum、provider staff_users）は、持ち主が StaffUser でないトークンを null にする。
 */
class EnsureStaff
{
    public function handle(Request $request, Closure $next): Response
    {
        $staff = $request->user('staff');

        if ($staff === null || ! $staff->tokenCan(StaffUser::ABILITY_STAFF)) {
            abort(403, 'This action is unauthorized.');
        }

        return $next($request);
    }
}
