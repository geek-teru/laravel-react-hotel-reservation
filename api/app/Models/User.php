<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

/**
 * 会員。宿のスタッフは別のテーブルで持つ。
 */
class User extends Authenticatable
{
    /** 会員向けのトークンに付ける ability。会員向けの保護ルートは abilities:member で確かめる。 */
    public const ABILITY_MEMBER = 'member';

    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'email',
        'phone',
        'password',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
        ];
    }

    /**
     * 会員向けの API トークンを発行し、平文のトークンを返す。
     */
    public function createMemberToken(): string
    {
        return $this->createToken('web', [self::ABILITY_MEMBER])->plainTextToken;
    }
}
