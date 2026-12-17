<?php

namespace App\Http\Requests\Admin;

use App\Enums\ReservationStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * 予約台帳（GET /api/admin/reservations）の絞り込み。どれも任意。
 * from / to はチェックイン日の範囲（両端を含む）、q は予約番号・宿泊者名の部分一致。
 */
class ListReservationsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'from' => ['sometimes', 'date_format:Y-m-d'],
            'to' => ['sometimes', 'date_format:Y-m-d', Rule::when($this->filled('from'), 'after_or_equal:from')],
            'status' => ['sometimes', Rule::enum(ReservationStatus::class)],
            'q' => ['sometimes', 'nullable', 'string', 'max:100'],
            'page' => ['sometimes', 'integer', 'min:1'],
        ];
    }

    public function status(): ?ReservationStatus
    {
        return $this->filled('status') ? ReservationStatus::from($this->string('status')->value()) : null;
    }

    /**
     * 前後の空白を除いた検索語。空なら null。
     */
    public function keyword(): ?string
    {
        $q = $this->string('q')->trim()->value();

        return $q === '' ? null : $q;
    }
}
