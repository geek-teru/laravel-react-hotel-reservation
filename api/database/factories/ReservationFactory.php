<?php

namespace Database\Factories;

use App\Enums\ReservationStatus;
use App\Models\Plan;
use App\Models\Reservation;
use App\Models\RoomType;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Reservation>
 */
class ReservationFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $checkin = today('Asia/Tokyo')->addDays(fake()->numberBetween(1, 60));
        $nights = fake()->numberBetween(1, 3);

        return [
            'user_id' => User::factory(),
            'plan_id' => Plan::factory(),
            // 宿・客室タイプはプランにそろえる
            'hotel_id' => fn (array $attributes) => Plan::query()->findOrFail($attributes['plan_id'])->hotel_id,
            'room_type_id' => fn (array $attributes) => RoomType::factory()->create([
                'hotel_id' => $attributes['hotel_id'],
            ])->id,
            'hotel_name' => fn (array $attributes) => Plan::query()->findOrFail($attributes['plan_id'])->hotel->name,
            'plan_name' => fn (array $attributes) => Plan::query()->findOrFail($attributes['plan_id'])->name,
            'room_type_name' => fn (array $attributes) => RoomType::query()->findOrFail($attributes['room_type_id'])->name,
            'checkin_date' => $checkin->toDateString(),
            'checkout_date' => $checkin->copy()->addDays($nights)->toDateString(),
            'rooms' => 1,
            'adults' => 2,
            'total_price' => fake()->numberBetween(20, 120) * 1000 * $nights,
            'status' => ReservationStatus::Confirmed,
            'guest_name' => fake()->name(),
            'guest_phone' => '090'.fake()->numerify('########'),
            'requests' => null,
            'cancelled_at' => null,
        ];
    }

    /**
     * キャンセル済みの予約。
     */
    public function cancelled(): static
    {
        return $this->state(fn (array $attributes) => [
            'status' => ReservationStatus::Cancelled,
            'cancelled_at' => now(),
        ]);
    }
}
