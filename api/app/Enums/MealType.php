<?php

namespace App\Enums;

/**
 * プランの食事条件。
 */
enum MealType: string
{
    case None = 'none';
    case Breakfast = 'breakfast';
    case Dinner = 'dinner';
    case HalfBoard = 'half_board';

    public function label(): string
    {
        return match ($this) {
            self::None => '食事なし',
            self::Breakfast => '朝食付き',
            self::Dinner => '夕食付き',
            self::HalfBoard => '朝夕食付き',
        };
    }
}
