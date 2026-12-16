<?php

namespace Database\Seeders;

use App\Enums\HotelType;
use App\Enums\MealType;
use App\Models\Hotel;
use App\Models\Plan;
use App\Models\RoomType;
use Carbon\CarbonImmutable;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * デモ用の架空の宿と、今日から 90 日分の在庫・料金を入れる。
 *
 * - 何度流しても壊れない。宿は名前、客室タイプ・プランは宿 × 名前をキーに updateOrCreate する
 * - 在庫・料金は無い日だけ足す（既存の行は書き換えないので、予約済みの室数や手で直した料金は残る）
 * - 再実行すると、その日から 90 日先まで在庫・料金が延びる
 * - 本番でも流すので faker は使わない（composer install --no-dev では入らない）
 * - 各宿にデモスタッフを 1 名作る（staff{宿の番号}@hotel-demo.test）。パスワードは config('app.demo_staff_password')。
 *   すでにいるスタッフは書き換えない（変えたパスワードは残る）
 */
class DemoSeeder extends Seeder
{
    /** 在庫・料金を入れる日数（今日を含む） */
    public const DAYS = 90;

    /** 土曜・祝前日の割増率 */
    private const PEAK_FACTOR = 1.3;

    /**
     * 宿の定義。base は基準の1室1泊の料金（円）。
     *
     * @var list<array{name: string, type: HotelType, prefecture: string, area: string, address: string, base: int, catch: string}>
     */
    private const HOTELS = [
        ['name' => '箱根 翠霞亭', 'type' => HotelType::Ryokan, 'prefecture' => '神奈川県', 'area' => '箱根', 'address' => '神奈川県足柄下郡箱根町仙石原9-101', 'base' => 38000, 'catch' => '仙石原のすすき野を望む、源泉かけ流しの湯宿'],
        ['name' => '箱根 湯ノ森テラス', 'type' => HotelType::Hotel, 'prefecture' => '神奈川県', 'area' => '箱根', 'address' => '神奈川県足柄下郡箱根町湯本9-102', 'base' => 32000, 'catch' => '森に浮かぶテラスとインフィニティ露天のあるホテル'],
        ['name' => '箱根 強羅 花かんむり', 'type' => HotelType::Ryokan, 'prefecture' => '神奈川県', 'area' => '箱根', 'address' => '神奈川県足柄下郡箱根町強羅9-103', 'base' => 44000, 'catch' => '全室に露天風呂を備えた、四季の花を愛でる宿'],
        ['name' => '京都 東山 白藍', 'type' => HotelType::Ryokan, 'prefecture' => '京都府', 'area' => '京都', 'address' => '京都府京都市東山区架空町9-201', 'base' => 48000, 'catch' => '石畳の路地に佇む、数寄屋造りの小さな宿'],
        ['name' => 'ホテル鴨川リヴァージュ京都', 'type' => HotelType::Hotel, 'prefecture' => '京都府', 'area' => '京都', 'address' => '京都府京都市中京区架空町9-202', 'base' => 36000, 'catch' => '鴨川のせせらぎを眺めるリバーサイドホテル'],
        ['name' => '京都 嵐山 竹灯りの宿', 'type' => HotelType::Ryokan, 'prefecture' => '京都府', 'area' => '京都', 'address' => '京都府京都市右京区架空町9-203', 'base' => 42000, 'catch' => '竹林の小径に灯がともる、嵐山の静かな宿'],
        ['name' => '京都 祇園 季の音', 'type' => HotelType::Ryokan, 'prefecture' => '京都府', 'area' => '京都', 'address' => '京都府京都市東山区架空町9-204', 'base' => 60000, 'catch' => '一日五組限定、祇園の町家を改装した宿'],
        ['name' => '軽井沢 森の音ヴィラ', 'type' => HotelType::Hotel, 'prefecture' => '長野県', 'area' => '軽井沢', 'address' => '長野県北佐久郡軽井沢町架空9-301', 'base' => 40000, 'catch' => '広い森の敷地に点在する一棟貸しのヴィラ'],
        ['name' => '軽井沢 リーフガーデンホテル', 'type' => HotelType::Hotel, 'prefecture' => '長野県', 'area' => '軽井沢', 'address' => '長野県北佐久郡軽井沢町架空9-302', 'base' => 28000, 'catch' => '旧軽井沢の散策に便利な、緑に囲まれたホテル'],
        ['name' => '軽井沢 雲場の宿', 'type' => HotelType::Ryokan, 'prefecture' => '長野県', 'area' => '軽井沢', 'address' => '長野県北佐久郡軽井沢町架空9-303', 'base' => 35000, 'catch' => '池のほとりで信州の旬を味わう和の宿'],
        ['name' => '恩納 シーグラスリゾート', 'type' => HotelType::Hotel, 'prefecture' => '沖縄県', 'area' => '恩納・読谷', 'address' => '沖縄県国頭郡恩納村架空9-401', 'base' => 45000, 'catch' => '全室オーシャンビュー、白砂のプライベートビーチ'],
        ['name' => '読谷 サンセットテラス', 'type' => HotelType::Hotel, 'prefecture' => '沖縄県', 'area' => '恩納・読谷', 'address' => '沖縄県中頭郡読谷村架空9-402', 'base' => 30000, 'catch' => '残波の夕日を独り占めするテラス付きの客室'],
        ['name' => '石垣 碧凪', 'type' => HotelType::Hotel, 'prefecture' => '沖縄県', 'area' => '石垣島', 'address' => '沖縄県石垣市架空9-403', 'base' => 52000, 'catch' => '珊瑚の海に面した、プール付きのスイートヴィラ'],
        ['name' => 'ホテル丸の内アトリエ', 'type' => HotelType::Hotel, 'prefecture' => '東京都', 'area' => '銀座・丸の内', 'address' => '東京都千代田区丸の内架空9-501', 'base' => 34000, 'catch' => '駅から徒歩数分、アートに囲まれた都市のホテル'],
        ['name' => '銀座 ルミエールホテル', 'type' => HotelType::Hotel, 'prefecture' => '東京都', 'area' => '銀座・丸の内', 'address' => '東京都中央区銀座架空9-502', 'base' => 39000, 'catch' => '銀座の夜景を見下ろす、上層階のラグジュアリーホテル'],
        ['name' => '熱海 潮騒の宿 凪', 'type' => HotelType::Ryokan, 'prefecture' => '静岡県', 'area' => '熱海・伊豆', 'address' => '静岡県熱海市架空9-601', 'base' => 36000, 'catch' => '相模湾を一望する露天風呂と、地魚の会席'],
        ['name' => '伊豆高原 星見の宿', 'type' => HotelType::Ryokan, 'prefecture' => '静岡県', 'area' => '熱海・伊豆', 'address' => '静岡県伊東市架空9-602', 'base' => 30000, 'catch' => '満天の星を眺める展望風呂のある森の宿'],
        ['name' => '下田 オーシャンテラス蒼', 'type' => HotelType::Hotel, 'prefecture' => '静岡県', 'area' => '熱海・伊豆', 'address' => '静岡県下田市架空9-603', 'base' => 33000, 'catch' => '白浜の海を目の前にした、テラス付きのホテル'],
        ['name' => '金沢 ひがし茶屋 灯香', 'type' => HotelType::Ryokan, 'prefecture' => '石川県', 'area' => '金沢', 'address' => '石川県金沢市架空9-701', 'base' => 37000, 'catch' => '茶屋街の格子戸の奥で、加賀料理を味わう宿'],
        ['name' => '金沢 兼六ステイ', 'type' => HotelType::Hotel, 'prefecture' => '石川県', 'area' => '金沢', 'address' => '石川県金沢市架空9-702', 'base' => 24000, 'catch' => '兼六園まで歩いて行ける、落ち着いたホテル'],
    ];

    /**
     * 客室タイプのひな形（宿ごとに先頭から 2〜4 件を使う）。factor は基準料金への倍率。
     *
     * @var array<string, list<array{name: string, description: string, min: int, max: int, sqm: float, bed: string, factor: float, rooms: int}>>
     */
    private const ROOM_TYPES = [
        'ryokan' => [
            ['name' => '和室 10畳', 'description' => '畳の香りが心地よい、落ち着いた和室です。', 'min' => 1, 'max' => 4, 'sqm' => 35.0, 'bed' => '布団', 'factor' => 1.0, 'rooms' => 6],
            ['name' => '露天風呂付き和室', 'description' => '客室の露天風呂で、好きな時間に湯浴みを楽しめます。', 'min' => 2, 'max' => 4, 'sqm' => 48.0, 'bed' => '布団', 'factor' => 1.5, 'rooms' => 3],
            ['name' => '和洋室', 'description' => 'ベッドと畳の小上がりを備えた、ゆとりのある客室です。', 'min' => 2, 'max' => 5, 'sqm' => 52.0, 'bed' => 'ツイン＋布団', 'factor' => 1.3, 'rooms' => 4],
            ['name' => '特別室 離れ', 'description' => '庭園に面した一棟の離れ。専用の露天風呂と縁側付きです。', 'min' => 2, 'max' => 6, 'sqm' => 85.0, 'bed' => 'ツイン＋布団', 'factor' => 2.4, 'rooms' => 1],
        ],
        'hotel' => [
            ['name' => 'スタンダードツイン', 'description' => '機能的にまとめた、ゆとりのあるツインルームです。', 'min' => 1, 'max' => 2, 'sqm' => 30.0, 'bed' => 'ツイン', 'factor' => 1.0, 'rooms' => 10],
            ['name' => 'デラックスダブル', 'description' => '眺めの良い上層階の、キングサイズベッドの客室です。', 'min' => 1, 'max' => 2, 'sqm' => 38.0, 'bed' => 'ダブル', 'factor' => 1.3, 'rooms' => 6],
            ['name' => 'ファミリールーム', 'description' => 'ご家族やグループで過ごせる、4名まで泊まれる客室です。', 'min' => 2, 'max' => 4, 'sqm' => 55.0, 'bed' => 'ツイン＋ソファベッド', 'factor' => 1.6, 'rooms' => 4],
            ['name' => 'スイート', 'description' => 'リビングとベッドルームが分かれた、最上級のスイートです。', 'min' => 2, 'max' => 4, 'sqm' => 90.0, 'bed' => 'キング', 'factor' => 2.5, 'rooms' => 2],
        ],
    ];

    /**
     * プランのひな形（宿ごとに先頭から 2〜3 件を使う）。factor は基準料金への倍率。
     *
     * @var array<string, list<array{name: string, description: string, meal: MealType, factor: float}>>
     */
    private const PLANS = [
        'ryokan' => [
            ['name' => '【スタンダード】旬の会席 1泊2食付き', 'description' => '地元の旬の食材を使った会席料理と、朝の和定食をお楽しみください。', 'meal' => MealType::HalfBoard, 'factor' => 1.0],
            ['name' => '【朝食付き】夕食は街で楽しむプラン', 'description' => '夕食は外で自由に。朝は滋味あふれる和朝食をご用意します。', 'meal' => MealType::Breakfast, 'factor' => 0.75],
            ['name' => '【特選】料理長おまかせ懐石と記念日の祝い膳', 'description' => '料理長が腕をふるう特別懐石に、記念日のお祝いを添えました。', 'meal' => MealType::HalfBoard, 'factor' => 1.35],
        ],
        'hotel' => [
            ['name' => '【朝食付き】シェフ特製ブレックファスト', 'description' => 'ビュッフェとシェフ特製の卵料理で一日を始めましょう。', 'meal' => MealType::Breakfast, 'factor' => 1.0],
            ['name' => '【素泊まり】自由気ままにステイ', 'description' => '食事なしのシンプルなプラン。チェックアウトは 12 時までゆっくりと。', 'meal' => MealType::None, 'factor' => 0.85],
            ['name' => '【記念日】ディナーコースとスパークリングワイン', 'description' => 'メインダイニングのディナーコースと、お部屋にスパークリングワインをご用意します。', 'meal' => MealType::Dinner, 'factor' => 1.45],
        ],
    ];

    private const CANCELLATION_POLICY = "宿泊日の7日前から3日前まで: 宿泊料金の20%\n宿泊日の2日前から前日まで: 宿泊料金の50%\n当日・連絡なしの不泊: 宿泊料金の100%";

    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $today = CarbonImmutable::today('Asia/Tokyo');
        $dates = [];
        for ($i = 0; $i < self::DAYS; $i++) {
            $dates[] = $today->addDays($i);
        }
        $holidays = self::holidaysBetween($today, $today->addDays(self::DAYS));

        DB::transaction(function () use ($dates, $holidays) {
            foreach (self::HOTELS as $index => $definition) {
                $this->seedHotel($index, $definition, $dates, $holidays);
            }
        });
    }

    /**
     * @param  array{name: string, type: HotelType, prefecture: string, area: string, address: string, base: int, catch: string}  $definition
     * @param  list<CarbonImmutable>  $dates
     * @param  array<string, true>  $holidays
     */
    private function seedHotel(int $index, array $definition, array $dates, array $holidays): void
    {
        $no = $index + 1;
        $isRyokan = $definition['type'] === HotelType::Ryokan;

        $hotel = Hotel::query()->updateOrCreate(
            ['name' => $definition['name']],
            [
                'description' => $definition['catch'].'。'.$definition['area'].'の旅をゆったりと過ごせるよう、心を込めておもてなしします。（デモ用の架空の宿です）',
                'hotel_type' => $definition['type'],
                'prefecture' => $definition['prefecture'],
                'area' => $definition['area'],
                'address' => $definition['address'],
                'checkin_time' => $isRyokan ? '15:00' : '14:00',
                'checkout_time' => $isRyokan ? '10:00' : '11:00',
                'main_image_url' => self::imageUrl("hotel-{$no}-main"),
                'is_published' => true,
            ],
        );

        $hotel->staffUsers()->firstOrCreate(
            ['email' => self::staffEmail($no)],
            ['name' => "{$definition['name']} スタッフ", 'password' => (string) config('app.demo_staff_password')],
        );

        foreach (['外観', 'ロビー', '大浴場・スパ'] as $sort => $caption) {
            $hotel->images()->updateOrCreate(
                ['sort_order' => $sort],
                ['url' => self::imageUrl("hotel-{$no}-{$sort}"), 'caption' => $caption],
            );
        }

        $kind = $isRyokan ? 'ryokan' : 'hotel';

        /** @var list<array{model: RoomType, factor: float, rooms: int}> $roomTypes */
        $roomTypes = [];
        foreach (array_slice(self::ROOM_TYPES[$kind], 0, 2 + $index % 3) as $r => $room) {
            $roomTypes[] = [
                'model' => $hotel->roomTypes()->updateOrCreate(
                    ['name' => $room['name']],
                    [
                        'description' => $room['description'],
                        'capacity_min' => $room['min'],
                        'capacity_max' => $room['max'],
                        'size_sqm' => $room['sqm'],
                        'bed_type' => $room['bed'],
                        'image_url' => self::imageUrl("hotel-{$no}-room-{$r}"),
                    ],
                ),
                'factor' => $room['factor'],
                'rooms' => $room['rooms'],
            ];
        }

        /** @var list<array{model: Plan, factor: float}> $plans */
        $plans = [];
        foreach (array_slice(self::PLANS[$kind], 0, 2 + $index % 2) as $plan) {
            $model = $hotel->plans()->updateOrCreate(
                ['name' => $plan['name']],
                [
                    'description' => $plan['description'],
                    'meal_type' => $plan['meal'],
                    'cancellation_policy' => self::CANCELLATION_POLICY,
                    'is_published' => true,
                ],
            );
            $model->roomTypes()->syncWithoutDetaching(array_map(fn ($r) => $r['model']->id, $roomTypes));
            $plans[] = ['model' => $model, 'factor' => $plan['factor']];
        }

        $now = now();
        $inventories = [];
        $rates = [];
        foreach ($dates as $date) {
            $day = $date->toDateString();
            $dayFactor = self::isPeak($date, $holidays) ? self::PEAK_FACTOR : 1.0;

            foreach ($roomTypes as $room) {
                $inventories[] = [
                    'room_type_id' => $room['model']->id,
                    'stay_date' => $day,
                    'total_rooms' => $room['rooms'],
                    'reserved_rooms' => 0,
                    'created_at' => $now,
                    'updated_at' => $now,
                ];

                foreach ($plans as $plan) {
                    $rates[] = [
                        'plan_id' => $plan['model']->id,
                        'room_type_id' => $room['model']->id,
                        'stay_date' => $day,
                        // 100 円単位に丸める
                        'price' => (int) (round($definition['base'] * $room['factor'] * $plan['factor'] * $dayFactor / 100) * 100),
                        'created_at' => $now,
                        'updated_at' => $now,
                    ];
                }
            }
        }

        // unique 制約に当たる（すでにある）日は飛ばす
        foreach (array_chunk($inventories, 1000) as $chunk) {
            DB::table('room_inventories')->insertOrIgnore($chunk);
        }
        foreach (array_chunk($rates, 1000) as $chunk) {
            DB::table('rates')->insertOrIgnore($chunk);
        }
    }

    /**
     * デモスタッフのメールアドレス。$no は HOTELS の 1 始まりの番号。
     */
    public static function staffEmail(int $no): string
    {
        return "staff{$no}@hotel-demo.test";
    }

    /**
     * デモ用のプレースホルダー画像（実在の宿の写真ではない）。
     */
    private static function imageUrl(string $seed): string
    {
        return "https://picsum.photos/seed/{$seed}/1200/800";
    }

    /**
     * 土曜日か祝前日なら割増の日。
     *
     * @param  array<string, true>  $holidays
     */
    public static function isPeak(CarbonImmutable $date, array $holidays): bool
    {
        return $date->isSaturday() || isset($holidays[$date->addDay()->toDateString()]);
    }

    /**
     * 期間に含まれる年の日本の祝日（振替休日・国民の休日を含む）を 'Y-m-d' => true で返す。
     *
     * @return array<string, true>
     */
    public static function holidaysBetween(CarbonImmutable $from, CarbonImmutable $to): array
    {
        $holidays = [];
        foreach (range($from->year, $to->year) as $year) {
            $holidays += self::holidaysOf($year);
        }

        return $holidays;
    }

    /**
     * 1年分の日本の祝日。2020 年以降の祝日法に沿う（春分・秋分は近似式）。
     *
     * @return array<string, true>
     */
    public static function holidaysOf(int $year): array
    {
        $date = fn (int $month, int $day) => CarbonImmutable::create($year, $month, $day, 0, 0, 0, 'Asia/Tokyo');
        $nthMonday = fn (int $month, int $n) => $date($month, 1)->modify('first monday of this month')->addWeeks($n - 1);
        $offset = $year - 1980;

        $days = [
            $date(1, 1),                 // 元日
            $nthMonday(1, 2),            // 成人の日
            $date(2, 11),                // 建国記念の日
            $date(2, 23),                // 天皇誕生日
            $date(3, (int) floor(20.8431 + 0.242194 * $offset - floor($offset / 4))), // 春分の日
            $date(4, 29),                // 昭和の日
            $date(5, 3),                 // 憲法記念日
            $date(5, 4),                 // みどりの日
            $date(5, 5),                 // こどもの日
            $nthMonday(7, 3),            // 海の日
            $date(8, 11),                // 山の日
            $nthMonday(9, 3),            // 敬老の日
            $date(9, (int) floor(23.2488 + 0.242194 * $offset - floor($offset / 4))), // 秋分の日
            $nthMonday(10, 2),           // スポーツの日
            $date(11, 3),                // 文化の日
            $date(11, 23),               // 勤労感謝の日
        ];

        $holidays = [];
        foreach ($days as $day) {
            $holidays[$day->toDateString()] = true;
        }

        // 国民の休日: 前後が祝日に挟まれた平日
        foreach ($days as $day) {
            $between = $day->addDay();
            if (! isset($holidays[$between->toDateString()])
                && isset($holidays[$between->addDay()->toDateString()])
                && ! $between->isSunday()) {
                $holidays[$between->toDateString()] = true;
            }
        }

        // 振替休日: 日曜の祝日のあと、最初の祝日でない日
        foreach ($days as $day) {
            if ($day->isSunday()) {
                $substitute = $day->addDay();
                while (isset($holidays[$substitute->toDateString()])) {
                    $substitute = $substitute->addDay();
                }
                $holidays[$substitute->toDateString()] = true;
            }
        }

        ksort($holidays);

        return $holidays;
    }
}
