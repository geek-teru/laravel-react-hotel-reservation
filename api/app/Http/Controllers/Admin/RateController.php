<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\ListRatesRequest;
use App\Http\Requests\Admin\UpdateRatesRequest;
use App\Models\Rate;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Carbon;

/**
 * プラン × 客室タイプの日別の料金の管理（/api/admin/rates）。プラン・客室タイプはスタッフの宿のものだけ（入力の検証で 422）。
 * 料金の行が無い日は販売しない（price は null で返す）。既存の予約の料金は reservation_nights にあるので変わらない。
 */
class RateController extends Controller
{
    /**
     * GET /api/admin/rates?plan_id=&room_type_id=&from=&to=。期間の全日を日付順に返す。
     */
    public function index(ListRatesRequest $request): JsonResponse
    {
        return $this->respond($request->integer('plan_id'), $request->integer('room_type_id'), $request->allDates());
    }

    /**
     * PUT /api/admin/rates。期間・曜日で選んだ日の料金を price にする（行が無い日は作る）。price が null なら行を消して販売を止める。
     */
    public function update(UpdateRatesRequest $request): JsonResponse
    {
        $planId = $request->integer('plan_id');
        $roomTypeId = $request->integer('room_type_id');
        $price = $request->price();
        $dates = $request->dates();

        if ($price === null) {
            Rate::query()
                ->where('plan_id', $planId)
                ->where('room_type_id', $roomTypeId)
                ->whereIn('stay_date', $dates)
                ->delete();
        } else {
            $now = Carbon::now();
            Rate::query()->upsert(
                array_map(fn (string $date) => [
                    'plan_id' => $planId,
                    'room_type_id' => $roomTypeId,
                    'stay_date' => $date,
                    'price' => $price,
                    'created_at' => $now,
                    'updated_at' => $now,
                ], $dates),
                ['plan_id', 'room_type_id', 'stay_date'],
                ['price', 'updated_at'],
            );
        }

        return $this->respond($planId, $roomTypeId, $request->allDates());
    }

    /**
     * @param  list<string>  $dates
     */
    private function respond(int $planId, int $roomTypeId, array $dates): JsonResponse
    {
        $rates = Rate::query()
            ->where('plan_id', $planId)
            ->where('room_type_id', $roomTypeId)
            ->whereIn('stay_date', $dates)
            ->get()
            ->keyBy(fn (Rate $rate) => $rate->stay_date->toDateString());

        return response()->json([
            'data' => array_map(fn (string $date) => [
                'date' => $date,
                'price' => $rates->get($date)?->price,
            ], $dates),
        ]);
    }
}
