<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\ListInventoriesRequest;
use App\Http\Requests\Admin\UpdateInventoriesRequest;
use App\Models\RoomInventory;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * 客室タイプの日別の在庫の管理（/api/admin/inventories）。客室タイプはスタッフの宿のものだけ（入力の検証で 422）。
 * 在庫の行が無い日は販売しない（total_rooms / reserved_rooms は null で返す）。
 */
class InventoryController extends Controller
{
    /**
     * GET /api/admin/inventories?room_type_id=&from=&to=。期間の全日を日付順に返す。
     */
    public function index(ListInventoriesRequest $request): JsonResponse
    {
        return $this->respond($request->integer('room_type_id'), $request->allDates());
    }

    /**
     * PUT /api/admin/inventories。期間・曜日で選んだ日の室数を total_rooms にする（行が無い日は作る）。
     * 予約数（reserved_rooms）を下回る日が1日でもあれば、どの日も更新せず 422 を返す。
     * 予約との競合を防ぐため、既存の行を日付順に FOR UPDATE してから判定する（予約と同じ順でロックする）。
     */
    public function update(UpdateInventoriesRequest $request): JsonResponse
    {
        $roomTypeId = $request->integer('room_type_id');
        $totalRooms = $request->integer('total_rooms');
        $dates = $request->dates();

        DB::transaction(function () use ($roomTypeId, $totalRooms, $dates) {
            $locked = RoomInventory::query()
                ->where('room_type_id', $roomTypeId)
                ->whereIn('stay_date', $dates)
                ->orderBy('stay_date')
                ->lockForUpdate()
                ->get();

            $shortages = $locked->filter(fn (RoomInventory $inventory) => $inventory->reserved_rooms > $totalRooms);
            if ($shortages->isNotEmpty()) {
                throw ValidationException::withMessages([
                    'total_rooms' => $shortages->map(fn (RoomInventory $inventory) => sprintf(
                        '%s は予約が%d室あるため、%d室より少なくできません。',
                        $inventory->stay_date->toDateString(),
                        $inventory->reserved_rooms,
                        $inventory->reserved_rooms,
                    ))->values()->all(),
                ]);
            }

            $now = Carbon::now();
            RoomInventory::query()->upsert(
                array_map(fn (string $date) => [
                    'room_type_id' => $roomTypeId,
                    'stay_date' => $date,
                    'total_rooms' => $totalRooms,
                    'reserved_rooms' => 0,
                    'created_at' => $now,
                    'updated_at' => $now,
                ], $dates),
                ['room_type_id', 'stay_date'],
                // 既存の行の reserved_rooms は予約が持つ値なので触らない
                ['total_rooms', 'updated_at'],
            );
        });

        return $this->respond($roomTypeId, $request->allDates());
    }

    /**
     * @param  list<string>  $dates
     */
    private function respond(int $roomTypeId, array $dates): JsonResponse
    {
        $inventories = RoomInventory::query()
            ->where('room_type_id', $roomTypeId)
            ->whereIn('stay_date', $dates)
            ->get()
            ->keyBy(fn (RoomInventory $inventory) => $inventory->stay_date->toDateString());

        return response()->json([
            'data' => array_map(fn (string $date) => [
                'date' => $date,
                'total_rooms' => $inventories->get($date)?->total_rooms,
                'reserved_rooms' => $inventories->get($date)?->reserved_rooms,
            ], $dates),
        ]);
    }
}
