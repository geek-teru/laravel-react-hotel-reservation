<?php

use App\Models\Hotel;
use App\Models\Plan;
use App\Models\Rate;
use App\Models\RoomInventory;
use App\Models\RoomType;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

/**
 * 宿に客室タイプを足し、プランに紐づけて、10 日後から料金と在庫を入れる。
 *
 * @param  list<int>  $prices  宿泊日ごとの1室1泊の料金
 * @param  list<int>|int  $remaining  宿泊日ごとの残り室数（int なら全日同じ）
 */
function addSellableRoom(Hotel $hotel, Plan $plan, array $prices, array|int $remaining = 3, int $capacityMin = 1, int $capacityMax = 2): RoomType
{
    $room = RoomType::factory()->for($hotel)->create(['capacity_min' => $capacityMin, 'capacity_max' => $capacityMax]);
    $plan->roomTypes()->attach($room);

    $checkin = CarbonImmutable::today('Asia/Tokyo')->addDays(10);
    foreach ($prices as $i => $price) {
        $date = $checkin->addDays($i)->toDateString();
        RoomInventory::factory()->for($room)->create([
            'stay_date' => $date,
            'total_rooms' => 5,
            'reserved_rooms' => 5 - (is_array($remaining) ? $remaining[$i] : $remaining),
        ]);
        Rate::factory()->for($plan)->for($room)->create(['stay_date' => $date, 'price' => $price]);
    }

    return $room;
}

/**
 * @param  array<string, mixed>  $extra
 */
function plansUrl(Hotel $hotel, int $nights = 2, array $extra = []): string
{
    $checkin = CarbonImmutable::today('Asia/Tokyo')->addDays(10);

    return "/api/hotels/{$hotel->id}/plans?".http_build_query([
        'checkin' => $checkin->toDateString(),
        'checkout' => $checkin->addDays($nights)->toDateString(),
    ] + $extra);
}

it('予約できるプランと客室タイプの組み合わせを合計料金の安い順に、内訳と残り室数付きで返す', function () {
    $hotel = Hotel::factory()->create();
    $plan = Plan::factory()->for($hotel)->create(['name' => '素泊まりプラン', 'meal_type' => 'none']);
    $suite = addSellableRoom($hotel, $plan, [50000, 60000], remaining: [3, 1]);
    $twin = addSellableRoom($hotel, $plan, [30000, 40000], remaining: 2);
    $day1 = CarbonImmutable::today('Asia/Tokyo')->addDays(10)->toDateString();
    $day2 = CarbonImmutable::today('Asia/Tokyo')->addDays(11)->toDateString();

    $this->getJson(plansUrl($hotel, extra: ['adults' => 2]))
        ->assertOk()
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('data.0.room_type.id', $twin->id)
        ->assertJsonPath('data.0.plan.id', $plan->id)
        ->assertJsonPath('data.0.plan.name', '素泊まりプラン')
        ->assertJsonPath('data.0.plan.meal_type_label', '食事なし')
        ->assertJsonPath('data.0.total_price', 70000)
        ->assertJsonPath('data.0.remaining_rooms', 2)
        ->assertJsonPath('data.0.nightly_prices', [
            ['stay_date' => $day1, 'price_per_room' => 30000],
            ['stay_date' => $day2, 'price_per_room' => 40000],
        ])
        ->assertJsonPath('data.1.room_type.id', $suite->id)
        ->assertJsonPath('data.1.total_price', 110000)
        ->assertJsonPath('data.1.remaining_rooms', 1)
        ->assertJsonPath('meta.checkin', $day1)
        ->assertJsonPath('meta.nights', 2)
        ->assertJsonPath('meta.adults', 2)
        ->assertJsonPath('meta.rooms', 1);
});

it('合計料金は室数を掛け、残り室数が足りない組み合わせは出さない', function () {
    $hotel = Hotel::factory()->create();
    $plan = Plan::factory()->for($hotel)->create();
    $many = addSellableRoom($hotel, $plan, [20000, 20000], remaining: 3);
    addSellableRoom($hotel, $plan, [10000, 10000], remaining: [3, 1]);

    $this->getJson(plansUrl($hotel, extra: ['adults' => 4, 'rooms' => 2]))
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.room_type.id', $many->id)
        ->assertJsonPath('data.0.total_price', 80000)
        ->assertJsonPath('data.0.nightly_prices.0.price_per_room', 20000);
});

it('定員外・料金の無い日を含む・非公開のプラン・別の宿のプランは出さない', function () {
    $hotel = Hotel::factory()->create();
    $plan = Plan::factory()->for($hotel)->create();
    $ok = addSellableRoom($hotel, $plan, [20000, 20000]);
    addSellableRoom($hotel, $plan, [10000, 10000], capacityMin: 3, capacityMax: 4); // 定員外
    addSellableRoom($hotel, $plan, [10000]); // 2泊目の料金が無い
    $hidden = Plan::factory()->for($hotel)->unpublished()->create();
    addSellableRoom($hotel, $hidden, [10000, 10000]);
    $other = Hotel::factory()->create();
    addSellableRoom($other, Plan::factory()->for($other)->create(), [10000, 10000]);

    $this->getJson(plansUrl($hotel, extra: ['adults' => 2]))
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.room_type.id', $ok->id);
});

it('空きが無ければ空の一覧を返す', function () {
    $hotel = Hotel::factory()->create();
    $plan = Plan::factory()->for($hotel)->create();
    addSellableRoom($hotel, $plan, [20000, 20000], remaining: [1, 0]);

    $this->getJson(plansUrl($hotel))->assertOk()->assertJsonCount(0, 'data');
});

it('宿検索の最安料金とプランの空室照会の最安が一致する', function () {
    $hotel = Hotel::factory()->create();
    $plan = Plan::factory()->for($hotel)->create();
    addSellableRoom($hotel, $plan, [25000, 35000]);
    addSellableRoom($hotel, Plan::factory()->for($hotel)->create(), [22000, 30000], remaining: 1);

    $query = ['adults' => 2];
    $min = $this->getJson(plansUrl($hotel, extra: $query))->json('data.0.total_price');
    $search = $this->getJson(str_replace("/api/hotels/{$hotel->id}/plans", '/api/hotels', plansUrl($hotel, extra: $query)));

    expect($min)->toBe(52000);
    $search->assertJsonPath('data.0.min_total_price', $min);
});

it('非公開の宿は 404', function () {
    $hotel = Hotel::factory()->create(['is_published' => false]);
    addSellableRoom($hotel, Plan::factory()->for($hotel)->create(), [20000, 20000]);

    $this->getJson(plansUrl($hotel))->assertNotFound();
});

it('日程は必須で、検索と同じ条件を検証する', function (array $query, string $field) {
    $hotel = Hotel::factory()->create();

    $this->getJson("/api/hotels/{$hotel->id}/plans?".http_build_query($query))
        ->assertUnprocessable()
        ->assertJsonValidationErrors($field);
})->with(function () {
    $today = CarbonImmutable::today('Asia/Tokyo');
    $in = $today->addDays(5)->toDateString();
    $out = $today->addDays(7)->toDateString();

    return [
        '日程なし' => [[], 'checkin'],
        'checkout なし' => [['checkin' => $in], 'checkout'],
        '過去の checkin' => [['checkin' => $today->subDay()->toDateString(), 'checkout' => $out], 'checkin'],
        'checkout が checkin 以前' => [['checkin' => $in, 'checkout' => $in], 'checkout'],
        '15泊' => [['checkin' => $in, 'checkout' => $today->addDays(20)->toDateString()], 'checkout'],
        '大人 0 名' => [['checkin' => $in, 'checkout' => $out, 'adults' => 0], 'adults'],
        '室数が大人より多い' => [['checkin' => $in, 'checkout' => $out, 'adults' => 1, 'rooms' => 2], 'rooms'],
    ];
});
