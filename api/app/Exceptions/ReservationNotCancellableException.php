<?php

namespace App\Exceptions;

use Illuminate\Http\JsonResponse;
use RuntimeException;

/**
 * キャンセルを受け付けられない予約（キャンセル済み、チェックイン当日以降）。API は 409 を返す。
 */
class ReservationNotCancellableException extends RuntimeException
{
    /**
     * 業務上の想定内の結果なので、エラーログに残さない。
     */
    public function report(): void {}

    public function render(): JsonResponse
    {
        return response()->json(['message' => $this->getMessage()], 409);
    }
}
