<?php

namespace App\Http\Resources\Admin;

use App\Models\StaffUser;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * 宿のスタッフ。所属する宿の id と名前を含める。
 *
 * @mixin StaffUser
 */
class StaffUserResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'hotel' => [
                'id' => $this->hotel->id,
                'name' => $this->hotel->name,
            ],
        ];
    }
}
