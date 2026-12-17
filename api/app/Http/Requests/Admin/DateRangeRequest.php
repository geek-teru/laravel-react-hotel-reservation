<?php

namespace App\Http\Requests\Admin;

use Carbon\CarbonImmutable;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

/**
 * 在庫・料金の管理 API で共通の期間指定。from / to は宿泊日で両端を含み、最大 MAX_DAYS 日。
 * weekdays（0=日〜6=土）を渡すと、その曜日の日だけを対象にする。
 */
abstract class DateRangeRequest extends FormRequest
{
    /** 1回に扱える最大の日数（約3か月）。 */
    public const MAX_DAYS = 93;

    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    protected function dateRangeRules(): array
    {
        return [
            'from' => ['required', 'date_format:Y-m-d'],
            'to' => ['required', 'date_format:Y-m-d', 'after_or_equal:from'],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    protected function weekdayRules(): array
    {
        return [
            'weekdays' => ['nullable', 'array', 'min:1'],
            'weekdays.*' => ['integer', 'between:0,6', 'distinct'],
        ];
    }

    /**
     * @return array<int, \Closure(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator) {
                if ($validator->errors()->hasAny(['from', 'to'])) {
                    return;
                }
                if ($this->from()->diffInDays($this->to()) + 1 > self::MAX_DAYS) {
                    $validator->errors()->add('to', '期間は'.self::MAX_DAYS.'日までです。');

                    return;
                }
                // 曜日で絞った結果、対象の日が無い（例: 平日だけの期間に土曜を指定）
                if ($this->has('weekdays') && ! $validator->errors()->has('weekdays*') && $this->dates() === []) {
                    $validator->errors()->add('weekdays', '期間内に指定の曜日の日がありません。');
                }
            },
        ];
    }

    public function from(): CarbonImmutable
    {
        return CarbonImmutable::createFromFormat('!Y-m-d', $this->string('from')->value(), 'Asia/Tokyo');
    }

    public function to(): CarbonImmutable
    {
        return CarbonImmutable::createFromFormat('!Y-m-d', $this->string('to')->value(), 'Asia/Tokyo');
    }

    /**
     * 期間の全日（weekdays の指定があればその曜日だけ）を日付順の Y-m-d で返す。
     *
     * @return list<string>
     */
    public function dates(): array
    {
        $weekdays = $this->filled('weekdays')
            ? array_map('intval', (array) $this->input('weekdays'))
            : null;

        $dates = [];
        for ($date = $this->from(); $date->lte($this->to()); $date = $date->addDay()) {
            if ($weekdays === null || in_array($date->dayOfWeek, $weekdays, true)) {
                $dates[] = $date->toDateString();
            }
        }

        return $dates;
    }

    /**
     * 期間の全日を日付順の Y-m-d で返す（曜日で絞らない。一覧の返却用）。
     *
     * @return list<string>
     */
    public function allDates(): array
    {
        $dates = [];
        for ($date = $this->from(); $date->lte($this->to()); $date = $date->addDay()) {
            $dates[] = $date->toDateString();
        }

        return $dates;
    }
}
