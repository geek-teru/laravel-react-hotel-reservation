<?php

namespace App\Models;

use Database\Factories\ReservationNightFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * 予約の宿泊日ごとの内訳。予約時点の1室1泊の料金を持つ。
 *
 * @property Carbon $stay_date
 */
class ReservationNight extends Model
{
    /** @use HasFactory<ReservationNightFactory> */
    use HasFactory;

    /**
     * @var list<string>
     */
    protected $fillable = [
        'reservation_id',
        'stay_date',
        'price_per_room',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'stay_date' => 'date',
            'price_per_room' => 'integer',
        ];
    }

    /**
     * @return BelongsTo<Reservation, $this>
     */
    public function reservation(): BelongsTo
    {
        return $this->belongsTo(Reservation::class);
    }
}
