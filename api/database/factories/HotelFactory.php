<?php

namespace Database\Factories;

use App\Enums\HotelType;
use App\Models\Hotel;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Hotel>
 */
class HotelFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => 'テスト'.fake()->unique()->numerify('宿####'),
            'description' => fake()->realText(200),
            'hotel_type' => fake()->randomElement(HotelType::cases()),
            'prefecture' => '神奈川県',
            'area' => '箱根',
            'address' => '神奈川県足柄下郡箱根町'.fake()->numerify('###-#'),
            'checkin_time' => '15:00',
            'checkout_time' => '11:00',
            'main_image_url' => fake()->imageUrl(1200, 800),
            'is_published' => true,
        ];
    }

    /**
     * 非公開の宿。
     */
    public function unpublished(): static
    {
        return $this->state(fn (array $attributes) => [
            'is_published' => false,
        ]);
    }
}
