<?php

namespace App\Policies;

use App\Models\Reservation;
use App\Models\User;
use Illuminate\Auth\Access\Response;

/**
 * 予約は本人だけが見られ、キャンセルできる。他人の予約は存在を漏らさないよう 404 にする。
 */
class ReservationPolicy
{
    public function view(User $user, Reservation $reservation): Response
    {
        return $this->owns($user, $reservation);
    }

    public function cancel(User $user, Reservation $reservation): Response
    {
        return $this->owns($user, $reservation);
    }

    private function owns(User $user, Reservation $reservation): Response
    {
        return $reservation->user_id === $user->id
            ? Response::allow()
            : Response::denyAsNotFound();
    }
}
