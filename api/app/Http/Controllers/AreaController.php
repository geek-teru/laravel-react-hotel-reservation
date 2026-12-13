<?php

namespace App\Http\Controllers;

use App\Models\Hotel;
use Illuminate\Http\JsonResponse;

/**
 * 検索フォーム用のエリア一覧（GET /api/areas）。公開中の宿がある都道府県・エリアと宿数。
 */
class AreaController extends Controller
{
    public function __invoke(): JsonResponse
    {
        $areas = Hotel::query()
            ->published()
            ->toBase()
            ->select('prefecture', 'area')
            ->selectRaw('count(*) as hotel_count')
            ->groupBy('prefecture', 'area')
            ->orderBy('prefecture')
            ->orderBy('area')
            ->get()
            ->map(fn (object $row) => [
                'prefecture' => $row->prefecture,
                'area' => $row->area,
                'hotel_count' => (int) $row->hotel_count,
            ]);

        return response()->json(['data' => $areas]);
    }
}
