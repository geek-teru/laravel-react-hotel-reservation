<?php

namespace App\Http\Resources\Admin;

use App\Models\RoomType;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * 管理 API の客室タイプ。
 *
 * @mixin RoomType
 */
class RoomTypeResource extends JsonResource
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
            'capacity_min' => $this->capacity_min,
            'capacity_max' => $this->capacity_max,
            'size_sqm' => $this->size_sqm === null ? null : (float) $this->size_sqm,
            'bed_type' => $this->bed_type,
            'image_url' => $this->image_url,
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
