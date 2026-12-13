<?php

namespace App\Http\Controllers;

use App\Http\Resources\HotelResource;
use App\Models\Hotel;

/**
 * 宿詳細（GET /api/hotels/{hotel}）。非公開の宿は 404。
 */
class HotelController extends Controller
{
    public function show(int $hotel): HotelResource
    {
        $model = Hotel::query()
            ->published()
            ->with([
                'images',
                'roomTypes' => fn ($q) => $q->orderBy('id'),
                'plans' => fn ($q) => $q->published()->orderBy('id')->with('roomTypes:room_types.id'),
            ])
            ->findOrFail($hotel);

        return new HotelResource($model);
    }
}
