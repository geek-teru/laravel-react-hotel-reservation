<?php

namespace App\Http\Requests\Admin;

use App\Enums\MealType;
use App\Models\StaffUser;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * プランの作成・更新の入力。更新も全項目を受け取って置き換える（PUT / PATCH とも）。
 * room_type_ids はスタッフの宿の客室タイプだけを許す（他の宿の id は 422）。
 */
class SavePlanRequest extends FormRequest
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
        /** @var StaffUser $staff */
        $staff = $this->user();

        return [
            'name' => ['required', 'string', 'max:150'],
            'description' => ['required', 'string', 'max:2000'],
            'meal_type' => ['required', Rule::enum(MealType::class)],
            'cancellation_policy' => ['required', 'string', 'max:1000'],
            'is_published' => ['required', 'boolean'],
            'room_type_ids' => ['required', 'array', 'min:1'],
            'room_type_ids.*' => [
                'integer',
                'distinct',
                Rule::exists('room_types', 'id')->where('hotel_id', $staff->hotel_id),
            ],
        ];
    }

    protected function prepareForValidation(): void
    {
        foreach (['name', 'description', 'cancellation_policy'] as $key) {
            if (is_string($this->input($key))) {
                $value = trim($this->input($key));
                $this->merge([$key => $value === '' ? null : $value]);
            }
        }
    }

    /**
     * @return list<int>
     */
    public function roomTypeIds(): array
    {
        return array_values(array_map('intval', (array) $this->validated('room_type_ids')));
    }
}
