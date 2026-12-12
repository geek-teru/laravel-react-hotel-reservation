<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;

/**
 * 死活監視用。DB には触らない（本番で DB なしでもコンテナの起動確認に使うため）。
 */
class HealthController extends Controller
{
    public function __invoke(): JsonResponse
    {
        return response()->json(['status' => 'ok']);
    }
}
