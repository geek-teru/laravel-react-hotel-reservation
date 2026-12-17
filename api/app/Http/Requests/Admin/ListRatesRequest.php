<?php

namespace App\Http\Requests\Admin;

use App\Models\StaffUser;
use Illuminate\Validation\Rule;

/**
 * 料金の参照（GET /api/admin/rates）の条件。プラン・客室タイプはスタッフの宿のものだけ（他の宿は 422）。
 */
class ListRatesRequest extends DateRangeRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        /** @var StaffUser $staff */
        $staff = $this->user();

        return [
            'plan_id' => ['required', 'integer', Rule::exists('plans', 'id')->where('hotel_id', $staff->hotel_id)],
            'room_type_id' => ['required', 'integer', Rule::exists('room_types', 'id')->where('hotel_id', $staff->hotel_id)],
            ...$this->dateRangeRules(),
        ];
    }
}
