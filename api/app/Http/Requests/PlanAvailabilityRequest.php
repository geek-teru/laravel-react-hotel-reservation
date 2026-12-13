<?php

namespace App\Http\Requests;

/**
 * プランの空室照会の条件。検索と同じ検証で、日程（checkin / checkout）を必須にする。
 */
class PlanAvailabilityRequest extends SearchHotelsRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $rules = parent::rules();

        $rules['checkin'] = ['required', ...array_values(array_diff($rules['checkin'], ['nullable', 'required_with:checkout']))];
        $rules['checkout'] = ['required', ...array_values(array_diff($rules['checkout'], ['nullable', 'required_with:checkin']))];

        return [
            'checkin' => $rules['checkin'],
            'checkout' => $rules['checkout'],
            'adults' => $rules['adults'],
            'rooms' => $rules['rooms'],
        ];
    }
}
