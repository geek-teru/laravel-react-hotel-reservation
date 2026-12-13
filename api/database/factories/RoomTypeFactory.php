<?php

namespace Database\Factories;

use App\Models\Hotel;
use App\Models\RoomType;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<RoomType>
 */
class RoomTypeFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'hotel_id' => Hotel::factory(),
            'name' => fake()->randomElement(['和室', '和洋室', 'スタンダードツイン', 'デラックスダブル', 'スイート']),
            'description' => fake()->realText(100),
            'capacity_min' => 1,
            'capacity_max' => 2,
            'size_sqm' => fake()->randomFloat(1, 25, 80),
            'bed_type' => fake()->optional()->randomElement(['ツイン', 'ダブル', '布団']),
            'image_url' => fake()->imageUrl(1200, 800),
        ];
    }
}
