<?php

namespace Database\Factories;

use App\Models\Plan;
use App\Models\Rate;
use App\Models\RoomType;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Rate>
 */
class RateFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'plan_id' => Plan::factory(),
            // プランと同じ宿の客室タイプにする
            'room_type_id' => fn (array $attributes) => RoomType::factory()->create([
                'hotel_id' => Plan::query()->findOrFail($attributes['plan_id'])->hotel_id,
            ])->id,
            'stay_date' => today('Asia/Tokyo')->addDays(fake()->unique()->numberBetween(0, 89))->toDateString(),
            'price' => fake()->numberBetween(20, 120) * 1000,
        ];
    }
}
