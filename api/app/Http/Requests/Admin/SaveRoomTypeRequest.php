<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;

/**
 * 客室タイプの作成・更新の入力。更新も全項目を受け取って置き換える（PUT / PATCH とも）。
 */
class SaveRoomTypeRequest extends FormRequest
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
            'name' => ['required', 'string', 'max:100'],
            'description' => ['required', 'string', 'max:2000'],
            'capacity_min' => ['required', 'integer', 'min:1', 'max:20'],
            'capacity_max' => ['required', 'integer', 'max:20', 'gte:capacity_min'],
            'size_sqm' => ['nullable', 'numeric', 'min:1', 'max:9999.9'],
            'bed_type' => ['nullable', 'string', 'max:50'],
            'image_url' => ['nullable', 'url:https,http', 'max:2048'],
        ];
    }

    protected function prepareForValidation(): void
    {
        foreach (['name', 'description', 'bed_type', 'image_url'] as $key) {
            if (is_string($this->input($key))) {
                $value = trim($this->input($key));
                $this->merge([$key => $value === '' ? null : $value]);
            }
        }
    }
}
