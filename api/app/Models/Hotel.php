<?php

namespace App\Models;

use App\Enums\HotelType;
use Database\Factories\HotelFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * 宿（ホテル・旅館）。
 */
class Hotel extends Model
{
    /** @use HasFactory<HotelFactory> */
    use HasFactory;

    /**
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'description',
        'hotel_type',
        'prefecture',
        'area',
        'address',
        'checkin_time',
        'checkout_time',
        'main_image_url',
        'is_published',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'hotel_type' => HotelType::class,
            'is_published' => 'boolean',
        ];
    }

    /**
     * @return HasMany<HotelImage, $this>
     */
    public function images(): HasMany
    {
        return $this->hasMany(HotelImage::class)->orderBy('sort_order');
    }

    /**
     * @return HasMany<RoomType, $this>
     */
    public function roomTypes(): HasMany
    {
        return $this->hasMany(RoomType::class);
    }

    /**
     * @return HasMany<Plan, $this>
     */
    public function plans(): HasMany
    {
        return $this->hasMany(Plan::class);
    }

    /**
     * @return HasMany<StaffUser, $this>
     */
    public function staffUsers(): HasMany
    {
        return $this->hasMany(StaffUser::class);
    }

    /**
     * 公開中の宿だけに絞る。
     *
     * @param  Builder<Hotel>  $query
     */
    public function scopePublished(Builder $query): void
    {
        $query->where('is_published', true);
    }
}
