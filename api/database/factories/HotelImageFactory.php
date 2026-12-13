<?php

namespace Database\Factories;

use App\Models\Hotel;
use App\Models\HotelImage;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<HotelImage>
 */
class HotelImageFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'hotel_id' => Hotel::factory(),
            'url' => fake()->imageUrl(1200, 800),
            'caption' => fake()->optional()->realText(30),
            'sort_order' => 0,
        ];
    }
}
