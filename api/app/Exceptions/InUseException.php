<?php

namespace App\Exceptions;

use Illuminate\Http\JsonResponse;
use RuntimeException;

/**
 * 予約が付いているため削除できない客室タイプ・プラン。API は 409 を返す（非公開にしてもらう）。
 */
class InUseException extends RuntimeException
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
