<?php

use App\Enums\HotelType;
use App\Enums\MealType;
use App\Models\Hotel;
use App\Models\HotelImage;
use App\Models\Plan;
use App\Models\RoomType;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

it('宿から画像・客室タイプ・プランをたどれる', function () {
    $hotel = Hotel::factory()->create(['hotel_type' => HotelType::Ryokan]);
    HotelImage::factory()->for($hotel)->create(['sort_order' => 2, 'url' => 'https://example.com/b.jpg']);
    HotelImage::factory()->for($hotel)->create(['sort_order' => 1, 'url' => 'https://example.com/a.jpg']);
    $room = RoomType::factory()->for($hotel)->create();
    $plan = Plan::factory()->for($hotel)->create(['meal_type' => MealType::HalfBoard]);
    $plan->roomTypes()->attach($room);

    $hotel->refresh();

    expect($hotel->hotel_type)->toBe(HotelType::Ryokan)
        ->and($hotel->images->pluck('url')->all())->toBe(['https://example.com/a.jpg', 'https://example.com/b.jpg'])
        ->and($hotel->roomTypes)->toHaveCount(1)
        ->and($hotel->plans->first()->meal_type)->toBe(MealType::HalfBoard)
        ->and($room->plans->pluck('id')->all())->toBe([$plan->id])
        ->and($plan->roomTypes->pluck('id')->all())->toBe([$room->id]);
});

it('published スコープは公開中の宿・プランだけを返す', function () {
    $published = Hotel::factory()->create();
    Hotel::factory()->unpublished()->create();
    Plan::factory()->for($published)->create();
    Plan::factory()->for($published)->unpublished()->create();

    expect(Hotel::published()->pluck('id')->all())->toBe([$published->id])
        ->and(Plan::published()->count())->toBe(1);
});

it('宿を消すと画像・客室タイプ・プランと紐づけも消える', function () {
    $hotel = Hotel::factory()->create();
    HotelImage::factory()->for($hotel)->create();
    $room = RoomType::factory()->for($hotel)->create();
    Plan::factory()->for($hotel)->create()->roomTypes()->attach($room);

    $hotel->delete();

    expect(HotelImage::count())->toBe(0)
        ->and(RoomType::count())->toBe(0)
        ->and(Plan::count())->toBe(0)
        ->and(DB::table('plan_room_type')->count())->toBe(0);
});

it('同じプランと客室タイプの組は重複して紐づけられない', function () {
    $hotel = Hotel::factory()->create();
    $room = RoomType::factory()->for($hotel)->create();
    $plan = Plan::factory()->for($hotel)->create();
    $plan->roomTypes()->attach($room);

    expect(fn () => $plan->roomTypes()->attach($room))->toThrow(QueryException::class);
});
