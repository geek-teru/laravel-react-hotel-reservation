<?php

namespace App\Policies;

use App\Models\Plan;
use App\Models\StaffUser;
use Illuminate\Auth\Access\Response;

/**
 * プランはスタッフが属する宿のものだけ操作できる。他の宿の行は存在を漏らさないよう 404 にする。
 */
class PlanPolicy
{
    public function view(StaffUser $staff, Plan $plan): Response
    {
        return $this->belongsToHotel($staff, $plan);
    }

    public function update(StaffUser $staff, Plan $plan): Response
    {
        return $this->belongsToHotel($staff, $plan);
    }

    public function delete(StaffUser $staff, Plan $plan): Response
    {
        return $this->belongsToHotel($staff, $plan);
    }

    private function belongsToHotel(StaffUser $staff, Plan $plan): Response
    {
        return $plan->hotel_id === $staff->hotel_id
            ? Response::allow()
            : Response::denyAsNotFound();
    }
}
