<?php

use App\Models\Hotel;
use App\Models\HotelImage;
use App\Models\Plan;
use App\Models\Rate;
use App\Models\RoomInventory;
use App\Models\RoomType;
use App\Models\StaffUser;
use Carbon\CarbonImmutable;
use Database\Seeders\DemoSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

uses(RefreshDatabase::class);

/**
 * @return array<string, int>
 */
function demoCounts(): array
{
    return [
        'hotels' => Hotel::count(),
        'images' => HotelImage::count(),
        'room_types' => RoomType::count(),
        'plans' => Plan::count(),
        'plan_room_type' => DB::table('plan_room_type')->count(),
        'inventories' => RoomInventory::count(),
        'rates' => Rate::count(),
        'staff_users' => StaffUser::count(),
    ];
}

it('公開中の宿 20 軒と、今日から 90 日分の在庫・料金を入れる', function () {
    $this->travelTo(CarbonImmutable::parse('2027-01-10 09:00', 'Asia/Tokyo'));

    $this->seed(DemoSeeder::class);

    $roomTypeCount = RoomType::count();
    $pairCount = DB::table('plan_room_type')->count();

    expect(Hotel::published()->count())->toBe(20)
        ->and(Hotel::query()->distinct()->count('area'))->toBeGreaterThanOrEqual(6)
        ->and(Hotel::query()->distinct()->count('hotel_type'))->toBe(2)
        ->and(RoomInventory::count())->toBe($roomTypeCount * DemoSeeder::DAYS)
        ->and(Rate::count())->toBe($pairCount * DemoSeeder::DAYS)
        ->and(RoomInventory::min('stay_date'))->toBe('2027-01-10')
        ->and(RoomInventory::max('stay_date'))->toBe('2027-04-09');

    Hotel::query()->withCount(['roomTypes', 'plans'])->get()->each(function (Hotel $hotel) {
        expect($hotel->room_types_count)->toBeBetween(2, 4)
            ->and($hotel->plans_count)->toBeBetween(2, 3);
    });
});

it('何度流しても重複せず、在庫・料金の既存の行を書き換えない', function () {
    $this->travelTo(CarbonImmutable::parse('2027-01-10 09:00', 'Asia/Tokyo'));
    $this->seed(DemoSeeder::class);
    $before = demoCounts();

    $inventory = RoomInventory::query()->orderBy('id')->first();
    $inventory->update(['reserved_rooms' => 1]);
    $rate = Rate::query()->orderBy('id')->first();
    $rate->update(['price' => 12345]);

    $this->seed(DemoSeeder::class);

    expect(demoCounts())->toBe($before)
        ->and($inventory->fresh()->reserved_rooms)->toBe(1)
        ->and($rate->fresh()->price)->toBe(12345);
});

it('各宿にデモスタッフを 1 名作り、流し直してもパスワードを書き換えない', function () {
    config(['app.demo_staff_password' => 'demo-pass-123']);
    $this->seed(DemoSeeder::class);

    expect(StaffUser::count())->toBe(20)
        ->and(StaffUser::query()->distinct()->count('hotel_id'))->toBe(20);

    $staff = StaffUser::query()->where('email', DemoSeeder::staffEmail(1))->sole();
    expect($staff->hotel->name)->toBe('箱根 翠霞亭')
        ->and(Hash::check('demo-pass-123', $staff->password))->toBeTrue();

    $staff->update(['password' => 'changed-pass-456']);
    $this->seed(DemoSeeder::class);

    expect(StaffUser::count())->toBe(20)
        ->and(Hash::check('changed-pass-456', $staff->fresh()->password))->toBeTrue();
});

it('日を変えて流し直すと、90 日先まで在庫・料金が延びる', function () {
    $this->travelTo(CarbonImmutable::parse('2027-01-10 09:00', 'Asia/Tokyo'));
    $this->seed(DemoSeeder::class);
    $before = demoCounts();

    $this->travelTo(CarbonImmutable::parse('2027-01-15 09:00', 'Asia/Tokyo'));
    $this->seed(DemoSeeder::class);

    expect(RoomInventory::count())->toBe($before['inventories'] + RoomType::count() * 5)
        ->and(Rate::count())->toBe($before['rates'] + DB::table('plan_room_type')->count() * 5)
        ->and(RoomInventory::max('stay_date'))->toBe('2027-04-14');
});

it('土曜と祝前日は割増の料金になる', function () {
    // 2027-02-06 は土曜、2027-02-10 は建国記念の日の前日、2027-02-09 は平日
    $this->travelTo(CarbonImmutable::parse('2027-02-01 09:00', 'Asia/Tokyo'));
    $this->seed(DemoSeeder::class);

    $pair = DB::table('plan_room_type')->orderBy('plan_id')->orderBy('room_type_id')->first();
    $price = fn (string $date) => Rate::query()
        ->where('plan_id', $pair->plan_id)
        ->where('room_type_id', $pair->room_type_id)
        ->whereDate('stay_date', $date)
        ->value('price');

    expect($price('2027-02-06'))->toBeGreaterThan($price('2027-02-09'))
        ->and($price('2027-02-10'))->toBe($price('2027-02-06'));
});

it('日本の祝日を振替休日・国民の休日を含めて計算する', function () {
    $holidays = array_keys(DemoSeeder::holidaysOf(2026));

    expect($holidays)->toContain(
        '2026-01-12', // 成人の日
        '2026-03-20', // 春分の日
        '2026-05-06', // 振替休日（憲法記念日が日曜）
        '2026-09-21', // 敬老の日
        '2026-09-22', // 国民の休日
        '2026-09-23', // 秋分の日
        '2026-10-12', // スポーツの日
    )->and($holidays)->toHaveCount(18);
});
