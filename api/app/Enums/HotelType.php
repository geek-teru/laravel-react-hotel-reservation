<?php

namespace App\Enums;

/**
 * 宿の種別。
 */
enum HotelType: string
{
    case Hotel = 'hotel';
    case Ryokan = 'ryokan';

    public function label(): string
    {
        return match ($this) {
            self::Hotel => 'ホテル',
            self::Ryokan => '旅館',
        };
    }
}
