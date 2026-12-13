<?php

namespace App\Http\Controllers;

use App\Http\Requests\PlanAvailabilityRequest;
use App\Http\Resources\PlanAvailabilityResource;
use App\Models\Hotel;
use App\Services\AvailabilityService;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

/**
 * 宿のプランの空室・料金（GET /api/hotels/{hotel}/plans）。非公開の宿は 404。
 */
class HotelPlanController extends Controller
{
    public function index(int $hotel, PlanAvailabilityRequest $request, AvailabilityService $availability): AnonymousResourceCollection
    {
        $model = Hotel::query()->published()->findOrFail($hotel);

        $items = $availability->forHotel($model, $request->checkin(), $request->checkout(), $request->adults(), $request->rooms());

        return PlanAvailabilityResource::collection($items)->additional([
            'meta' => [
                'checkin' => $request->checkin()->toDateString(),
                'checkout' => $request->checkout()->toDateString(),
                'nights' => $request->nights(),
                'adults' => $request->adults(),
                'rooms' => $request->rooms(),
            ],
        ]);
    }
}
