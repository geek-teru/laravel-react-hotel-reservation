<?php

namespace App\Models;

use Database\Factories\RoomInventoryFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * 客室タイプ × 宿泊日の在庫（室数）。
 */
class RoomInventory extends Model
{
    /** @use HasFactory<RoomInventoryFactory> */
    use HasFactory;

    /**
     * @var list<string>
     */
    protected $fillable = [
        'room_type_id',
        'stay_date',
        'total_rooms',
        'reserved_rooms',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'stay_date' => 'date',
            'total_rooms' => 'integer',
            'reserved_rooms' => 'integer',
        ];
    }

    /**
     * @return BelongsTo<RoomType, $this>
     */
    public function roomType(): BelongsTo
    {
        return $this->belongsTo(RoomType::class);
    }

    /**
     * 残り室数。
     */
    public function availableRooms(): int
    {
        return $this->total_rooms - $this->reserved_rooms;
    }
}
