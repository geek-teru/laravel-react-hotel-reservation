<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * 予約一覧（GET /api/reservations）の絞り込み。
 */
class ListReservationsRequest extends FormRequest
{
    public const STATUSES = ['upcoming', 'past', 'cancelled'];

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'status' => ['sometimes', 'string', 'in:'.implode(',', self::STATUSES)],
            'page' => ['sometimes', 'integer', 'min:1'],
        ];
    }

    /**
     * upcoming（既定）/ past / cancelled。
     */
    public function status(): string
    {
        return $this->filled('status') ? $this->string('status')->value() : 'upcoming';
    }
}
