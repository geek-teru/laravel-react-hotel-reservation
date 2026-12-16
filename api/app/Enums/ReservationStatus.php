<?php

namespace App\Enums;

/**
 * 予約の状態。現地払いのため、予約は作成した時点で確定する。
 */
enum ReservationStatus: string
{
    case Confirmed = 'confirmed';
    case Cancelled = 'cancelled';

    public function label(): string
    {
        return match ($this) {
            self::Confirmed => '予約確定',
            self::Cancelled => 'キャンセル済み',
        };
    }
}
