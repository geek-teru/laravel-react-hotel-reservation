<?php

namespace Database\Factories;

use App\Enums\MealType;
use App\Models\Hotel;
use App\Models\Plan;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Plan>
 */
class PlanFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'hotel_id' => Hotel::factory(),
            'name' => fake()->randomElement(['素泊まり', '朝食付き', '1泊2食付き', '記念日']).'プラン',
            'description' => fake()->realText(150),
            'meal_type' => fake()->randomElement(MealType::cases()),
            'cancellation_policy' => '宿泊日の3日前から宿泊料金の50%、当日は100%',
            'is_published' => true,
        ];
    }

    /**
     * 非公開のプラン。
     */
    public function unpublished(): static
    {
        return $this->state(fn (array $attributes) => [
            'is_published' => false,
        ]);
    }
}
