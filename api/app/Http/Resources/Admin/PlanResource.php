<?php

namespace App\Http\Resources\Admin;

use App\Models\Plan;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * 管理 API のプラン。公開状態と、売る客室タイプの id を含める。
 *
 * @mixin Plan
 *
 * @property Plan $resource
 */
class PlanResource extends JsonResource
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
            'meal_type' => $this->meal_type,
            'meal_type_label' => $this->resource->meal_type->label(),
            'cancellation_policy' => $this->cancellation_policy,
            'is_published' => $this->is_published,
            'room_type_ids' => $this->whenLoaded(
                'roomTypes',
                fn () => $this->resource->roomTypes->pluck('id')->sort()->values()->all(),
            ),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
