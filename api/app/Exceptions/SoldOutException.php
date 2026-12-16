<?php

namespace App\Exceptions;

use Illuminate\Http\JsonResponse;
use RuntimeException;

/**
 * 予約しようとした宿泊日の在庫・料金が足りない（満室・販売終了）。API は 409 を返す。
 */
class SoldOutException extends RuntimeException
{
    public function __construct(string $message = '指定の日程は満室か、販売を終了しています。')
    {
        parent::__construct($message);
    }

    /**
     * 満室は業務上の想定内の結果なので、エラーログに残さない。
     */
    public function report(): void {}

    public function render(): JsonResponse
    {
        return response()->json(['message' => $this->getMessage()], 409);
    }
}
