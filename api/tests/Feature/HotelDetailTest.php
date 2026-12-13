<?php

use App\Models\Hotel;
use App\Models\HotelImage;
use App\Models\Plan;
use App\Models\RoomType;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

it('宿の基本情報・画像・客室タイプ・公開中のプランを返す', function () {
    $hotel = Hotel::factory()->create([
        'name' => '湯河原の宿',
        'checkin_time' => '15:00',
        'checkout_time' => '11:00',
    ]);
    HotelImage::factory()->for($hotel)->create(['url' => 'https://example.com/b.jpg', 'sort_order' => 2]);
    HotelImage::factory()->for($hotel)->create(['url' => 'https://example.com/a.jpg', 'sort_order' => 1]);
    $room = RoomType::factory()->for($hotel)->create(['name' => '和室', 'capacity_min' => 1, 'capacity_max' => 4]);
    $plan = Plan::factory()->for($hotel)->create(['name' => '朝食付きプラン', 'meal_type' => 'breakfast']);
    $plan->roomTypes()->attach($room);
    Plan::factory()->for($hotel)->unpublished()->create(['name' => '非公開プラン']);

    $this->getJson("/api/hotels/{$hotel->id}")
        ->assertOk()
        ->assertJsonPath('data.id', $hotel->id)
        ->assertJsonPath('data.name', '湯河原の宿')
        ->assertJsonPath('data.checkin_time', '15:00')
        ->assertJsonPath('data.checkout_time', '11:00')
        ->assertJsonPath('data.images.0.url', 'https://example.com/a.jpg')
        ->assertJsonPath('data.images.1.url', 'https://example.com/b.jpg')
        ->assertJsonCount(1, 'data.room_types')
        ->assertJsonPath('data.room_types.0.name', '和室')
        ->assertJsonPath('data.room_types.0.capacity_max', 4)
        ->assertJsonCount(1, 'data.plans')
        ->assertJsonPath('data.plans.0.name', '朝食付きプラン')
        ->assertJsonPath('data.plans.0.meal_type', 'breakfast')
        ->assertJsonPath('data.plans.0.meal_type_label', '朝食付き')
        ->assertJsonPath('data.plans.0.room_type_ids', [$room->id]);
});

it('非公開の宿・存在しない宿は 404', function () {
    $hidden = Hotel::factory()->create(['is_published' => false]);

    $this->getJson("/api/hotels/{$hidden->id}")->assertNotFound();
    $this->getJson('/api/hotels/999999')->assertNotFound();
});

it('宿詳細はクエリの数が客室・プランの数で増えない', function () {
    $hotel = Hotel::factory()->create();
    $rooms = RoomType::factory()->for($hotel)->count(3)->create();
    Plan::factory()->for($hotel)->count(3)->create()->each(fn (Plan $plan) => $plan->roomTypes()->attach($rooms));

    DB::enableQueryLog();
    $this->getJson("/api/hotels/{$hotel->id}")->assertOk()->assertJsonCount(3, 'data.plans');

    // 宿・画像・客室タイプ・プラン・プランの客室タイプ
    expect(DB::getQueryLog())->toHaveCount(5);
});
