<?php

namespace App\Http\Requests\Admin;

use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Validator;

/**
 * 料金の一括更新（PUT /api/admin/rates）の入力。期間・曜日で選んだ日の料金を price にする。
 * price に null を渡すと、その日の販売を止める（料金の行を消す）。
 * プランと客室タイプは自分の宿のもので、プランに紐づいていること（plan_room_type）。
 */
class UpdateRatesRequest extends ListRatesRequest
{
    /** 1室1泊の料金の上限（税込の円）。 */
    public const MAX_PRICE = 9_999_999;

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            ...parent::rules(),
            ...$this->weekdayRules(),
            'price' => ['present', 'nullable', 'integer', 'between:1,'.self::MAX_PRICE],
        ];
    }

    /**
     * @return array<int, \Closure(Validator): void>
     */
    public function after(): array
    {
        return [
            ...parent::after(),
            function (Validator $validator) {
                if ($validator->errors()->hasAny(['plan_id', 'room_type_id'])) {
                    return;
                }
                $linked = DB::table('plan_room_type')
                    ->where('plan_id', $this->integer('plan_id'))
                    ->where('room_type_id', $this->integer('room_type_id'))
                    ->exists();
                if (! $linked) {
                    $validator->errors()->add('room_type_id', 'この客室タイプはプランに含まれていません。');
                }
            },
        ];
    }

    public function price(): ?int
    {
        return $this->input('price') === null ? null : $this->integer('price');
    }
}
