<?php

namespace Database\Factories;

use App\Models\Reservation;
use App\Models\ReservationNight;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ReservationNight>
 */
class ReservationNightFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'reservation_id' => Reservation::factory(),
            'stay_date' => fn (array $attributes) => Reservation::query()->findOrFail($attributes['reservation_id'])->checkin_date->toDateString(),
            'price_per_room' => fake()->numberBetween(20, 120) * 1000,
        ];
    }
}
