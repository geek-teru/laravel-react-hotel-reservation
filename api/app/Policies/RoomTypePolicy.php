<?php

namespace App\Policies;

use App\Models\RoomType;
use App\Models\StaffUser;
use Illuminate\Auth\Access\Response;

/**
 * 客室タイプはスタッフが属する宿のものだけ操作できる。他の宿の行は存在を漏らさないよう 404 にする。
 */
class RoomTypePolicy
{
    public function view(StaffUser $staff, RoomType $roomType): Response
    {
        return $this->belongsToHotel($staff, $roomType);
    }

    public function update(StaffUser $staff, RoomType $roomType): Response
    {
        return $this->belongsToHotel($staff, $roomType);
    }

    public function delete(StaffUser $staff, RoomType $roomType): Response
    {
        return $this->belongsToHotel($staff, $roomType);
    }

    private function belongsToHotel(StaffUser $staff, RoomType $roomType): Response
    {
        return $roomType->hotel_id === $staff->hotel_id
            ? Response::allow()
            : Response::denyAsNotFound();
    }
}
