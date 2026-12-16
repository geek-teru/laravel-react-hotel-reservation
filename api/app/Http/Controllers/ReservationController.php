<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreReservationRequest;
use App\Http\Resources\ReservationResource;
use App\Models\User;
use App\Services\ReservationService;
use Illuminate\Http\JsonResponse;

/**
 * 会員の予約（/api/reservations）。
 */
class ReservationController extends Controller
{
    /**
     * POST /api/reservations。在庫を引き当てて予約を確定する（現地払い）。満室なら 409。
     */
    public function store(StoreReservationRequest $request, ReservationService $reservations): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $reservation = $reservations->create(
            user: $user,
            plan: $request->plan(),
            roomType: $request->roomType(),
            checkin: $request->checkin(),
            checkout: $request->checkout(),
            rooms: $request->rooms(),
            adults: $request->adults(),
            guest: [
                'guest_name' => $request->string('guest_name')->value(),
                'guest_phone' => $request->string('guest_phone')->value(),
                'requests' => $request->filled('requests') ? $request->string('requests')->value() : null,
            ],
        );

        return (new ReservationResource($reservation))->response()->setStatusCode(201);
    }
}
