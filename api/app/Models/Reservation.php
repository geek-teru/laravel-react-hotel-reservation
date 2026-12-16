<?php

namespace App\Models;

use App\Enums\ReservationStatus;
use Database\Factories\ReservationFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * 会員の予約（現地払い）。宿・プラン・客室タイプの名前は予約時点の写しを持つ。
 *
 * @property ReservationStatus $status
 * @property Carbon $checkin_date
 * @property Carbon $checkout_date
 * @property Carbon|null $cancelled_at
 */
class Reservation extends Model
{
    /** @use HasFactory<ReservationFactory> */
    use HasFactory;

    /** 予約番号に使う文字。読み違えやすい 0 / O / 1 / I / L は除く。 */
    private const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

    private const CODE_LENGTH = 12;

    /**
     * @var list<string>
     */
    protected $fillable = [
        'code',
        'user_id',
        'hotel_id',
        'plan_id',
        'room_type_id',
        'hotel_name',
        'plan_name',
        'room_type_name',
        'checkin_date',
        'checkout_date',
        'rooms',
        'adults',
        'total_price',
        'status',
        'guest_name',
        'guest_phone',
        'requests',
        'cancelled_at',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'checkin_date' => 'date',
            'checkout_date' => 'date',
            'rooms' => 'integer',
            'adults' => 'integer',
            'total_price' => 'integer',
            'status' => ReservationStatus::class,
            'cancelled_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        // 予約番号を渡されなければ作成時に振る
        static::creating(function (Reservation $reservation) {
            $reservation->code ??= self::generateCode();
        });
    }

    /**
     * 推測しにくい予約番号を作る（暗号論的な乱数を使う）。
     */
    public static function generateCode(): string
    {
        $max = strlen(self::CODE_ALPHABET) - 1;
        $code = '';
        for ($i = 0; $i < self::CODE_LENGTH; $i++) {
            $code .= self::CODE_ALPHABET[random_int(0, $max)];
        }

        return $code;
    }

    /**
     * キャンセルを受け付けるか。確定済みで、チェックイン日の前日まで（日本時間）。
     */
    public function isCancellable(): bool
    {
        return $this->status === ReservationStatus::Confirmed
            && $this->checkin_date->toDateString() > today('Asia/Tokyo')->toDateString();
    }

    /**
     * URL では id でなく予約番号で引く。
     */
    public function getRouteKeyName(): string
    {
        return 'code';
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @return BelongsTo<Hotel, $this>
     */
    public function hotel(): BelongsTo
    {
        return $this->belongsTo(Hotel::class);
    }

    /**
     * @return BelongsTo<Plan, $this>
     */
    public function plan(): BelongsTo
    {
        return $this->belongsTo(Plan::class);
    }

    /**
     * @return BelongsTo<RoomType, $this>
     */
    public function roomType(): BelongsTo
    {
        return $this->belongsTo(RoomType::class);
    }

    /**
     * 宿泊日ごとの内訳。
     *
     * @return HasMany<ReservationNight, $this>
     */
    public function nights(): HasMany
    {
        return $this->hasMany(ReservationNight::class)->orderBy('stay_date');
    }
}
