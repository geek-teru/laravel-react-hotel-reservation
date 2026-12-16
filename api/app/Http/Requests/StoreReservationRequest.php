<?php

namespace App\Http\Requests;

use App\Models\Plan;
use App\Models\RoomType;
use Illuminate\Validation\Validator;

/**
 * 予約作成の入力。日程・人数の検証は空室照会と同じで、人数・室数も必須にする。
 * プランが公開中（宿も公開中）で、客室タイプがプランに紐づき、1室あたりの人数が定員内であることも確かめる。
 */
class StoreReservationRequest extends PlanAvailabilityRequest
{
    private ?Plan $plan = null;

    private ?RoomType $roomType = null;

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $rules = parent::rules();

        return [
            'plan_id' => ['required', 'integer'],
            'room_type_id' => ['required', 'integer'],
            'checkin' => $rules['checkin'],
            'checkout' => $rules['checkout'],
            'adults' => ['required', ...$rules['adults']],
            'rooms' => ['required', ...$rules['rooms']],
            'guest_name' => ['required', 'string', 'max:100'],
            'guest_phone' => ['required', 'string', 'max:20', 'regex:/^[0-9+\-() ]+$/'],
            'requests' => ['nullable', 'string', 'max:1000'],
        ];
    }

    protected function prepareForValidation(): void
    {
        // 検索と違い、人数・室数に既定値を入れない（予約では明示させる）
        foreach (['guest_name', 'guest_phone', 'requests'] as $key) {
            if (is_string($this->input($key))) {
                $value = trim($this->input($key));
                $this->merge([$key => $value === '' ? null : $value]);
            }
        }
    }

    /**
     * @return array<int, \Closure(Validator): void>
     */
    public function after(): array
    {
        return [
            ...parent::after(),
            function (Validator $validator) {
                if ($validator->errors()->hasAny(['plan_id', 'room_type_id', 'adults', 'rooms'])) {
                    return;
                }

                $plan = Plan::query()
                    ->published()
                    ->whereHas('hotel', fn ($q) => $q->published())
                    ->with('hotel')
                    ->find($this->integer('plan_id'));
                if ($plan === null) {
                    $validator->errors()->add('plan_id', '予約できないプランです。');

                    return;
                }

                $roomType = $plan->roomTypes()->whereKey($this->integer('room_type_id'))->first();
                if ($roomType === null) {
                    $validator->errors()->add('room_type_id', 'このプランでは選べない客室タイプです。');

                    return;
                }

                $guestsPerRoom = (int) ceil($this->adults() / $this->rooms());
                if ($guestsPerRoom < $roomType->capacity_min || $guestsPerRoom > $roomType->capacity_max) {
                    $validator->errors()->add('adults', '1室あたりの人数が客室の定員に合いません。');

                    return;
                }

                $this->plan = $plan;
                $this->roomType = $roomType;
            },
        ];
    }

    public function plan(): Plan
    {
        assert($this->plan !== null);

        return $this->plan;
    }

    public function roomType(): RoomType
    {
        assert($this->roomType !== null);

        return $this->roomType;
    }
}
