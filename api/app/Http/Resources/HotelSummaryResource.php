<?php

namespace App\Http\Resources;

use App\Models\Hotel;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * 宿検索の1件。料金は日程ありなら min_total_price、日程なしなら min_price_per_night だけが入り、もう一方は null。
 *
 * @mixin Hotel
 */
class HotelSummaryResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $minTotal = $this->resource->getAttribute('min_total_price');
        $minPerNight = $this->resource->getAttribute('min_price_per_night');

        return [
            'id' => $this->id,
            'name' => $this->name,
            'hotel_type' => $this->hotel_type,
            'prefecture' => $this->prefecture,
            'area' => $this->area,
            'main_image_url' => $this->main_image_url,
            'min_total_price' => $minTotal === null ? null : (int) $minTotal,
            'min_price_per_night' => $minPerNight === null ? null : (int) $minPerNight,
        ];
    }
}
