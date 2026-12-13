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
 * 宿・客室タイプ・プランを作り、checkin から $nights 泊分の在庫と料金を入れる。
 *
 * @param  array<string, mixed>  $hotelAttrs
 * @param  list<int>|int  $prices  宿泊日ごとの1室1泊の料金（int なら全日同じ）
 * @return array{hotel: Hotel, room: RoomType, plan: Plan}
 */
function sellableHotel(
    array $hotelAttrs = [],
    array|int $prices = 30000,
    int $nights = 2,
    int $totalRooms = 3,
    int $capacityMin = 1,
    int $capacityMax = 2,
    int $offsetDays = 10,
): array {
    $hotel = Hotel::factory()->create($hotelAttrs);
    $room = RoomType::factory()->for($hotel)->create(['capacity_min' => $capacityMin, 'capacity_max' => $capacityMax]);
    $plan = Plan::factory()->for($hotel)->create();
    $plan->roomTypes()->attach($room);

    $checkin = CarbonImmutable::today('Asia/Tokyo')->addDays($offsetDays);
    for ($i = 0; $i < $nights; $i++) {
        $date = $checkin->addDays($i)->toDateString();
        RoomInventory::factory()->for($room)->create(['stay_date' => $date, 'total_rooms' => $totalRooms]);
        Rate::factory()->for($plan)->for($room)->create([
            'stay_date' => $date,
            'price' => is_array($prices) ? $prices[$i] : $prices,
        ]);
    }

    return compact('hotel', 'room', 'plan');
}

/**
 * @return array{checkin: string, checkout: string}
 */
function stay(int $nights = 2, int $offsetDays = 10): array
{
    $checkin = CarbonImmutable::today('Asia/Tokyo')->addDays($offsetDays);

    return ['checkin' => $checkin->toDateString(), 'checkout' => $checkin->addDays($nights)->toDateString()];
}

it('日程を指定すると空室のある宿と最安の合計料金を返す', function () {
    ['hotel' => $hotel] = sellableHotel(['name' => '箱根の宿'], prices: [30000, 40000]);

    $this->getJson('/api/hotels?'.http_build_query(stay() + ['adults' => 2]))
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $hotel->id)
        ->assertJsonPath('data.0.name', '箱根の宿')
        ->assertJsonPath('data.0.min_total_price', 70000)
        ->assertJsonPath('data.0.min_price_per_night', null)
        ->assertJsonPath('meta.per_page', 20)
        ->assertJsonPath('meta.total', 1);
});

it('合計料金は室数を掛け、宿の中で最安の組み合わせを返す', function () {
    ['hotel' => $hotel, 'plan' => $plan] = sellableHotel(prices: 30000);
    // 同じ宿のより安い客室タイプ
    $cheap = RoomType::factory()->for($hotel)->create(['capacity_min' => 1, 'capacity_max' => 2]);
    $plan->roomTypes()->attach($cheap);
    for ($i = 0; $i < 2; $i++) {
        $date = CarbonImmutable::today('Asia/Tokyo')->addDays(10 + $i)->toDateString();
        RoomInventory::factory()->for($cheap)->create(['stay_date' => $date, 'total_rooms' => 2]);
        Rate::factory()->for($plan)->for($cheap)->create(['stay_date' => $date, 'price' => 20000]);
    }

    $this->getJson('/api/hotels?'.http_build_query(stay() + ['adults' => 4, 'rooms' => 2]))
        ->assertOk()
        ->assertJsonPath('data.0.min_total_price', 20000 * 2 * 2);
});

it('満室の日を含む日程では宿が出ない', function () {
    ['room' => $room] = sellableHotel(totalRooms: 2);
    RoomInventory::query()->where('room_type_id', $room->id)
        ->where('stay_date', CarbonImmutable::today('Asia/Tokyo')->addDays(11)->toDateString())
        ->update(['reserved_rooms' => 2]);

    $this->getJson('/api/hotels?'.http_build_query(stay()))
        ->assertOk()
        ->assertJsonCount(0, 'data');
    // 満室の日を含まない1泊なら出る
    $this->getJson('/api/hotels?'.http_build_query(stay(nights: 1)))
        ->assertJsonCount(1, 'data');
});

it('残り室数が指定の室数に足りなければ出ない', function () {
    sellableHotel(totalRooms: 1);

    $this->getJson('/api/hotels?'.http_build_query(stay() + ['adults' => 2, 'rooms' => 2]))
        ->assertOk()
        ->assertJsonCount(0, 'data');
});

it('料金が無い日を含む日程では出ない', function () {
    sellableHotel(nights: 2);

    $this->getJson('/api/hotels?'.http_build_query(stay(nights: 3)))
        ->assertOk()
        ->assertJsonCount(0, 'data');
});

it('1室あたりの人数が定員外なら出ない', function (int $adults, int $rooms, int $expected) {
    sellableHotel(capacityMin: 2, capacityMax: 3);

    $this->getJson('/api/hotels?'.http_build_query(stay() + ['adults' => $adults, 'rooms' => $rooms]))
        ->assertOk()
        ->assertJsonCount($expected, 'data');
})->with([
    '1名1室は定員未満' => [1, 1, 0],
    '2名1室は定員内' => [2, 1, 1],
    '4名1室は定員超過' => [4, 1, 0],
    '4名2室は1室2名で定員内' => [4, 2, 1],
    '5名2室は1室3名で定員内' => [5, 2, 1],
]);

it('非公開の宿・非公開のプラン・客室タイプに紐づかない料金は出ない', function () {
    sellableHotel(['is_published' => false]);
    ['plan' => $plan] = sellableHotel();
    $plan->update(['is_published' => false]);
    ['plan' => $plan2, 'room' => $room2] = sellableHotel();
    $plan2->roomTypes()->detach($room2);

    $this->getJson('/api/hotels?'.http_build_query(stay()))
        ->assertOk()
        ->assertJsonCount(0, 'data');
    $this->getJson('/api/hotels')
        ->assertOk()
        ->assertJsonCount(0, 'data');
});

it('都道府県・エリア・種別で絞り込める', function () {
    sellableHotel(['prefecture' => '神奈川県', 'area' => '箱根', 'hotel_type' => 'ryokan', 'name' => 'A']);
    sellableHotel(['prefecture' => '神奈川県', 'area' => '湯河原', 'hotel_type' => 'hotel', 'name' => 'B']);
    sellableHotel(['prefecture' => '京都府', 'area' => '京都', 'hotel_type' => 'ryokan', 'name' => 'C']);

    $names = fn (array $query) => collect($this->getJson('/api/hotels?'.http_build_query($query))->assertOk()->json('data'))
        ->pluck('name')->all();

    expect($names(['prefecture' => '神奈川県']))->toBe(['A', 'B'])
        ->and($names(['prefecture' => '神奈川県', 'area' => '湯河原']))->toBe(['B'])
        ->and($names(['hotel_type' => 'ryokan']))->toBe(['A', 'C']);
});

it('合計料金で絞り込み・並び替えができる', function () {
    sellableHotel(['name' => '中'], prices: 30000);
    sellableHotel(['name' => '安'], prices: 10000);
    sellableHotel(['name' => '高'], prices: 50000);

    $names = fn (array $query) => collect($this->getJson('/api/hotels?'.http_build_query(stay() + $query))->assertOk()->json('data'))
        ->pluck('name')->all();

    expect($names(['sort' => 'price_asc']))->toBe(['安', '中', '高'])
        ->and($names(['sort' => 'price_desc']))->toBe(['高', '中', '安'])
        ->and($names(['sort' => 'recommended']))->toBe(['中', '安', '高'])
        // 2泊の合計: 安 20000 / 中 60000 / 高 100000
        ->and($names(['min_price' => 20001, 'max_price' => 100000, 'sort' => 'price_asc']))->toBe(['中', '高'])
        ->and($names(['max_price' => 60000, 'sort' => 'price_asc']))->toBe(['安', '中']);
});

it('日程なしでは今後30日の1室1泊の最安料金を返し、それで絞り込む', function () {
    sellableHotel(['name' => '近い'], prices: [30000, 25000], offsetDays: 3);
    // 30日より先の料金だけの宿は出ない
    sellableHotel(['name' => '遠い'], prices: 10000, offsetDays: 40);
    // 満室でも日程なしなら出る
    ['room' => $room] = sellableHotel(['name' => '満室'], prices: 50000, offsetDays: 5);
    RoomInventory::query()->where('room_type_id', $room->id)->update(['reserved_rooms' => 3]);

    $response = $this->getJson('/api/hotels?sort=price_asc')->assertOk();

    expect(collect($response->json('data'))->map(fn ($h) => [$h['name'], $h['min_price_per_night'], $h['min_total_price']])->all())
        ->toBe([['近い', 25000, null], ['満室', 50000, null]]);
    $this->getJson('/api/hotels?max_price=30000')->assertJsonCount(1, 'data');
});

it('20件ごとにページ分けする', function () {
    foreach (range(1, 21) as $i) {
        sellableHotel(nights: 1);
    }

    $this->getJson('/api/hotels?'.http_build_query(stay(nights: 1) + ['page' => 2]))
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('meta.current_page', 2)
        ->assertJsonPath('meta.last_page', 2)
        ->assertJsonPath('meta.total', 21);
});

it('検索条件を検証する', function (array $query, string $field) {
    $this->getJson('/api/hotels?'.http_build_query($query))
        ->assertStatus(422)
        ->assertJsonValidationErrors($field);
})->with([
    '過去のチェックイン' => fn () => [stay(offsetDays: -1), 'checkin'],
    'チェックアウトがチェックイン以前' => fn () => [['checkin' => stay()['checkin'], 'checkout' => stay()['checkin']], 'checkout'],
    '15泊' => fn () => [stay(nights: 15), 'checkout'],
    'チェックアウトだけ' => fn () => [['checkout' => stay()['checkout']], 'checkin'],
    '日付の形式' => fn () => [['checkin' => '2027/01/10', 'checkout' => '2027/01/11'], 'checkin'],
    '大人0名' => [['adults' => 0], 'adults'],
    '大人11名' => [['adults' => 11], 'adults'],
    '6室' => [['adults' => 10, 'rooms' => 6], 'rooms'],
    '大人より多い室数' => [['adults' => 2, 'rooms' => 3], 'rooms'],
    '並び順' => [['sort' => 'popular'], 'sort'],
    '種別' => [['hotel_type' => 'minshuku'], 'hotel_type'],
    '料金の上下逆' => [['min_price' => 50000, 'max_price' => 10000], 'max_price'],
]);

it('14泊までは検索できる', function () {
    $this->getJson('/api/hotels?'.http_build_query(stay(nights: 14)))->assertOk();
});

it('エリア一覧は公開中の宿がある都道府県・エリアと宿数を返す', function () {
    Hotel::factory()->count(2)->create(['prefecture' => '神奈川県', 'area' => '箱根']);
    Hotel::factory()->create(['prefecture' => '京都府', 'area' => '京都']);
    Hotel::factory()->unpublished()->create(['prefecture' => '沖縄県', 'area' => '恩納']);

    $this->getJson('/api/areas')
        ->assertOk()
        ->assertExactJson(['data' => [
            ['prefecture' => '京都府', 'area' => '京都', 'hotel_count' => 1],
            ['prefecture' => '神奈川県', 'area' => '箱根', 'hotel_count' => 2],
        ]]);
});
