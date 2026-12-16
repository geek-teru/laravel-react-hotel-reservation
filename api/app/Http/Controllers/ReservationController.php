<?php

namespace App\Http\Controllers;

use App\Http\Requests\ListReservationsRequest;
use App\Http\Requests\StoreReservationRequest;
use App\Http\Resources\ReservationResource;
use App\Models\Reservation;
use App\Models\User;
use App\Services\ReservationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;

/**
 * 会員の予約（/api/reservations）。
 */
class ReservationController extends Controller
{
    /**
     * GET /api/reservations?status=upcoming|past|cancelled。自分の予約の一覧（内訳は含めない）。
     */
    public function index(ListReservationsRequest $request, ReservationService $reservations): AnonymousResourceCollection
    {
        /** @var User $user */
        $user = $request->user();

        return ReservationResource::collection($reservations->listFor($user, $request->status()));
    }

    /**
     * GET /api/reservations/{code}。宿泊日ごとの内訳とキャンセル規定付きの詳細。他人の予約は 404。
     */
    public function show(Reservation $reservation): ReservationResource
    {
        Gate::authorize('view', $reservation);

        return new ReservationResource($reservation->load(['nights', 'plan']));
    }

    /**
     * POST /api/reservations/{code}/cancel。チェックイン日の前日まで受け付け、在庫を戻す。当日以降・キャンセル済みは 409。
     */
    public function cancel(Reservation $reservation, ReservationService $reservations): ReservationResource
    {
        Gate::authorize('cancel', $reservation);

        return new ReservationResource($reservations->cancel($reservation)->load('plan'));
    }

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
