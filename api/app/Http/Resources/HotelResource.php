<?php

namespace App\Http\Resources;

use App\Models\Hotel;
use App\Models\HotelImage;
use App\Models\Plan;
use App\Models\RoomType;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * 宿詳細。画像は sort_order 順、プランは公開中のものだけ（コントローラーで絞って読み込む）。
 *
 * @mixin Hotel
 */
class HotelResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'description' => $this->description,
            'hotel_type' => $this->hotel_type,
            'prefecture' => $this->prefecture,
            'area' => $this->area,
            'address' => $this->address,
            'checkin_time' => substr((string) $this->checkin_time, 0, 5),
            'checkout_time' => substr((string) $this->checkout_time, 0, 5),
            'main_image_url' => $this->main_image_url,
            'images' => $this->images->map(fn (HotelImage $image) => [
                'id' => $image->id,
                'url' => $image->url,
                'caption' => $image->caption,
            ])->values(),
            'room_types' => $this->roomTypes->map(fn (RoomType $room) => RoomTypeResource::make($room)->resolve($request))->values(),
            'plans' => $this->plans->map(fn (Plan $plan) => PlanResource::make($plan)->resolve($request) + [
                'room_type_ids' => $plan->roomTypes->pluck('id')->sort()->values(),
            ])->values(),
        ];
    }
}
