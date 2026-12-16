<?php

namespace App\Models;

use Database\Factories\StaffUserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Laravel\Sanctum\HasApiTokens;

/**
 * 宿のスタッフ。会員（users）とは別のテーブルで持ち、1つの宿に属する。
 */
class StaffUser extends Authenticatable
{
    /** スタッフ向けのトークンに付ける ability。/api/admin の保護ルートは EnsureStaff で確かめる。 */
    public const ABILITY_STAFF = 'staff';

    /** @use HasFactory<StaffUserFactory> */
    use HasApiTokens, HasFactory;

    /**
     * @var list<string>
     */
    protected $fillable = [
        'hotel_id',
        'name',
        'email',
        'password',
    ];

    /**
     * @var list<string>
     */
    protected $hidden = [
        'password',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'password' => 'hashed',
        ];
    }

    /**
     * @return BelongsTo<Hotel, $this>
     */
    public function hotel(): BelongsTo
    {
        return $this->belongsTo(Hotel::class);
    }

    /**
     * スタッフ向けの API トークンを発行し、平文のトークンを返す。
     */
    public function createStaffToken(): string
    {
        return $this->createToken('admin', [self::ABILITY_STAFF])->plainTextToken;
    }
}
