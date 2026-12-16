<?php

namespace App\Http\Requests\Admin;

/**
 * 在庫の一括更新（PUT /api/admin/inventories）の入力。期間・曜日で選んだ日の室数を total_rooms にする。
 */
class UpdateInventoriesRequest extends ListInventoriesRequest
{
    /** 1客室タイプ・1日あたりの室数の上限（smallint に収まる範囲で、現実的な値）。 */
    public const MAX_ROOMS = 999;

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            ...parent::rules(),
            ...$this->weekdayRules(),
            'total_rooms' => ['required', 'integer', 'between:0,'.self::MAX_ROOMS],
        ];
    }
}
