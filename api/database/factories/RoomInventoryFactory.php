<?php

namespace Database\Factories;

use App\Models\RoomInventory;
use App\Models\RoomType;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<RoomInventory>
 */
class RoomInventoryFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'room_type_id' => RoomType::factory(),
            'stay_date' => today('Asia/Tokyo')->addDays(fake()->unique()->numberBetween(0, 89))->toDateString(),
            'total_rooms' => 5,
            'reserved_rooms' => 0,
        ];
    }

    /**
     * 満室の在庫。
     */
    public function soldOut(): static
    {
        return $this->state(fn (array $attributes) => [
            'reserved_rooms' => $attributes['total_rooms'],
        ]);
    }
}
