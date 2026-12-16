<?php

namespace App\Http\Requests\Admin;

use App\Models\StaffUser;
use Illuminate\Validation\Rule;

/**
 * 在庫の参照（GET /api/admin/inventories）の条件。客室タイプはスタッフの宿のものだけ（他の宿は 422）。
 */
class ListInventoriesRequest extends DateRangeRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        /** @var StaffUser $staff */
        $staff = $this->user();

        return [
            'room_type_id' => ['required', 'integer', Rule::exists('room_types', 'id')->where('hotel_id', $staff->hotel_id)],
            ...$this->dateRangeRules(),
        ];
    }
}
