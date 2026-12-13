<?php

namespace App\Http\Requests;

use App\Enums\HotelType;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * 宿検索・空室照会の条件。日程（checkin / checkout）は両方指定するか、両方省略する。
 */
class SearchHotelsRequest extends FormRequest
{
    /** 1回の検索で指定できる最大の泊数。 */
    public const MAX_NIGHTS = 14;

    public const SORTS = ['recommended', 'price_asc', 'price_desc'];

    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $today = CarbonImmutable::today('Asia/Tokyo')->toDateString();

        return [
            'prefecture' => ['nullable', 'string', 'max:10'],
            'area' => ['nullable', 'string', 'max:50'],
            'hotel_type' => ['nullable', Rule::enum(HotelType::class)],
            'checkin' => ['nullable', 'required_with:checkout', 'date_format:Y-m-d', 'after_or_equal:'.$today],
            'checkout' => ['nullable', 'required_with:checkin', 'date_format:Y-m-d', 'after:checkin'],
            'adults' => ['nullable', 'integer', 'between:1,10'],
            'rooms' => ['nullable', 'integer', 'between:1,5', 'lte:adults'],
            'min_price' => ['nullable', 'integer', 'min:0'],
            'max_price' => ['nullable', 'integer', 'min:0'],
            'sort' => ['nullable', Rule::in(self::SORTS)],
            'page' => ['nullable', 'integer', 'min:1'],
        ];
    }

    protected function prepareForValidation(): void
    {
        // lte:adults を既定値でも判定できるよう、先に既定値を入れる
        $this->merge([
            'adults' => $this->input('adults', 2),
            'rooms' => $this->input('rooms', 1),
        ]);
    }

    /**
     * @return array<int, \Closure(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator) {
                $datesValid = ! $validator->errors()->hasAny(['checkin', 'checkout']) && $this->hasDates();
                if ($datesValid && $this->nights() > self::MAX_NIGHTS) {
                    $validator->errors()->add('checkout', '泊数は'.self::MAX_NIGHTS.'泊までです。');
                }

                $pricesValid = ! $validator->errors()->hasAny(['min_price', 'max_price']) && $this->filled(['min_price', 'max_price']);
                if ($pricesValid && $this->integer('min_price') > $this->integer('max_price')) {
                    $validator->errors()->add('max_price', '上限は下限以上にしてください。');
                }
            },
        ];
    }

    public function hasDates(): bool
    {
        return $this->filled('checkin') && $this->filled('checkout');
    }

    public function checkin(): CarbonImmutable
    {
        return CarbonImmutable::createFromFormat('!Y-m-d', $this->string('checkin')->value(), 'Asia/Tokyo');
    }

    public function checkout(): CarbonImmutable
    {
        return CarbonImmutable::createFromFormat('!Y-m-d', $this->string('checkout')->value(), 'Asia/Tokyo');
    }

    public function nights(): int
    {
        return (int) $this->checkin()->diffInDays($this->checkout());
    }

    public function adults(): int
    {
        return $this->integer('adults', 2);
    }

    public function rooms(): int
    {
        return $this->integer('rooms', 1);
    }

    public function sort(): string
    {
        return $this->string('sort', 'recommended')->value();
    }
}
