<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\ListReservationsRequest;
use App\Http\Resources\Admin\ReservationResource;
use App\Models\Reservation;
use App\Models\StaffUser;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

/**
 * 宿の予約台帳（/api/admin/reservations）。スタッフの宿の予約だけを扱い、他の宿の予約は 404。
 * 宿側からのキャンセルは用意しない（参照のみ）。
 */
class ReservationController extends Controller
{
    public const PER_PAGE = 50;

    /**
     * GET /api/admin/reservations?from=&to=&status=&q=。チェックイン日の昇順（同じ日は予約の古い順）。
     */
    public function index(ListReservationsRequest $request): AnonymousResourceCollection
    {
        /** @var StaffUser $staff */
        $staff = $request->user();

        $query = Reservation::query()->where('hotel_id', $staff->hotel_id);

        if ($request->filled('from')) {
            $query->where('checkin_date', '>=', $request->string('from')->value());
        }
        if ($request->filled('to')) {
            $query->where('checkin_date', '<=', $request->string('to')->value());
        }
        if (($status = $request->status()) !== null) {
            $query->where('status', $status);
        }
        if (($keyword = $request->keyword()) !== null) {
            // LIKE のワイルドカードは文字として扱う
            $pattern = '%'.addcslashes($keyword, '\\%_').'%';
            $query->where(fn ($q) => $q
                ->whereLike('code', $pattern, caseSensitive: false)
                ->orWhereLike('guest_name', $pattern, caseSensitive: false));
        }

        return ReservationResource::collection(
            $query->orderBy('checkin_date')->orderBy('id')->paginate(self::PER_PAGE)->withQueryString(),
        );
    }

    /**
     * GET /api/admin/reservations/{code}。宿泊日ごとの内訳・宿泊者情報・要望を含む詳細。
     */
    public function show(Request $request, string $code): ReservationResource
    {
        /** @var StaffUser $staff */
        $staff = $request->user();

        $reservation = Reservation::query()
            ->where('hotel_id', $staff->hotel_id)
            ->where('code', $code)
            ->with('nights')
            ->firstOrFail();

        return new ReservationResource($reservation);
    }
}
