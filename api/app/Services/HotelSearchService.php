<?php

namespace App\Services;

use App\Http\Requests\SearchHotelsRequest;
use App\Models\Hotel;
use Carbon\CarbonImmutable;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Support\Facades\DB;

/**
 * 宿検索。空室判定と最安料金の集計を SQL で行い、宿ごとに1行にまとめる。
 */
class HotelSearchService
{
    public const PER_PAGE = 20;

    /** 日程未指定のときに最安料金を探す日数（今日から）。 */
    public const UNDATED_DAYS = 30;

    /**
     * @return LengthAwarePaginator<int, Hotel>
     */
    public function search(SearchHotelsRequest $request): LengthAwarePaginator
    {
        $dated = $request->hasDates();
        $priceColumn = $dated ? 'min_total_price' : 'min_price_per_night';

        $prices = $dated
            ? $this->minTotalPrices($request->checkin(), $request->checkout(), $request->nights(), $request->adults(), $request->rooms())
            : $this->minPricesPerNight();

        $query = Hotel::query()
            ->published()
            ->joinSub($prices, 'prices', 'prices.hotel_id', '=', 'hotels.id')
            ->select('hotels.*', "prices.{$priceColumn}")
            ->when($request->filled('prefecture'), fn (Builder $q) => $q->where('hotels.prefecture', $request->string('prefecture')->value()))
            ->when($request->filled('area'), fn (Builder $q) => $q->where('hotels.area', $request->string('area')->value()))
            ->when($request->filled('hotel_type'), fn (Builder $q) => $q->where('hotels.hotel_type', $request->string('hotel_type')->value()))
            ->when($request->filled('min_price'), fn (Builder $q) => $q->where("prices.{$priceColumn}", '>=', $request->integer('min_price')))
            ->when($request->filled('max_price'), fn (Builder $q) => $q->where("prices.{$priceColumn}", '<=', $request->integer('max_price')));

        match ($request->sort()) {
            'price_asc' => $query->orderBy("prices.{$priceColumn}"),
            'price_desc' => $query->orderByDesc("prices.{$priceColumn}"),
            default => null, // recommended: 人気度などの指標がまだ無いので登録順
        };
        $query->orderBy('hotels.id');

        return $query->paginate(self::PER_PAGE)->withQueryString();
    }

    /**
     * 宿泊日すべてに料金があり、空室が rooms 室以上ある（プラン, 客室タイプ）の合計料金の、宿ごとの最安。
     * 合計料金 = 宿泊日の1室1泊の料金の和 × rooms。
     */
    private function minTotalPrices(CarbonImmutable $checkin, CarbonImmutable $checkout, int $nights, int $adults, int $rooms): QueryBuilder
    {
        $guestsPerRoom = (int) ceil($adults / $rooms);

        $candidates = DB::table('rates')
            ->join('plans', 'plans.id', '=', 'rates.plan_id')
            ->join('plan_room_type', function ($join) {
                $join->on('plan_room_type.plan_id', '=', 'rates.plan_id')
                    ->on('plan_room_type.room_type_id', '=', 'rates.room_type_id');
            })
            ->join('room_types', 'room_types.id', '=', 'rates.room_type_id')
            ->join('room_inventories', function ($join) {
                $join->on('room_inventories.room_type_id', '=', 'rates.room_type_id')
                    ->on('room_inventories.stay_date', '=', 'rates.stay_date');
            })
            ->where('plans.is_published', true)
            ->where('room_types.capacity_min', '<=', $guestsPerRoom)
            ->where('room_types.capacity_max', '>=', $guestsPerRoom)
            ->whereRaw('room_inventories.total_rooms - room_inventories.reserved_rooms >= ?', [$rooms])
            ->where('rates.stay_date', '>=', $checkin->toDateString())
            ->where('rates.stay_date', '<', $checkout->toDateString())
            ->groupBy('plans.hotel_id', 'rates.plan_id', 'rates.room_type_id')
            ->havingRaw('count(*) = ?', [$nights])
            ->selectRaw('plans.hotel_id, sum(rates.price) * ? as total_price', [$rooms]);

        return DB::query()
            ->fromSub($candidates, 'candidates')
            ->groupBy('hotel_id')
            ->selectRaw('hotel_id, min(total_price) as min_total_price');
    }

    /**
     * 今日から UNDATED_DAYS 日の、公開中プランの1室1泊の最安料金（宿ごと）。空室・定員は問わない。
     */
    private function minPricesPerNight(): QueryBuilder
    {
        $today = CarbonImmutable::today('Asia/Tokyo');

        return DB::table('rates')
            ->join('plans', 'plans.id', '=', 'rates.plan_id')
            ->join('plan_room_type', function ($join) {
                $join->on('plan_room_type.plan_id', '=', 'rates.plan_id')
                    ->on('plan_room_type.room_type_id', '=', 'rates.room_type_id');
            })
            ->where('plans.is_published', true)
            ->where('rates.stay_date', '>=', $today->toDateString())
            ->where('rates.stay_date', '<', $today->addDays(self::UNDATED_DAYS)->toDateString())
            ->groupBy('plans.hotel_id')
            ->selectRaw('plans.hotel_id, min(rates.price) as min_price_per_night');
    }
}
