<?php

namespace App\Http\Resources;

use App\Models\Plan;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * プランの概要。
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
        ];
    }
}
