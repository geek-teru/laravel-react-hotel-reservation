# テーブルと関係（ER 図）

API（Laravel）の業務テーブル。Laravel 標準の `password_reset_tokens` / `sessions` / `cache` / `jobs` 系は省略している。

```mermaid
erDiagram
    hotels ||--o{ hotel_images : "写真"
    hotels ||--o{ room_types : "客室タイプ"
    hotels ||--o{ plans : "プラン"
    hotels ||--o{ staff_users : "スタッフ"
    plans }o--o{ room_types : "plan_room_type"
    room_types ||--o{ room_inventories : "日ごとの在庫"
    plans ||--o{ rates : "日ごとの料金"
    room_types ||--o{ rates : "日ごとの料金"
    users ||--o{ reservations : "予約"
    hotels ||--o{ reservations : ""
    plans ||--o{ reservations : ""
    room_types ||--o{ reservations : ""
    reservations ||--|{ reservation_nights : "泊ごとの内訳"

    hotels {
        bigint id PK
        string name
        text description
        string hotel_type "hotel / ryokan"
        string prefecture
        string area
        string address
        time checkin_time
        time checkout_time
        string main_image_url
        boolean is_published
    }
    hotel_images {
        bigint id PK
        bigint hotel_id FK
        string url
        string caption
        smallint sort_order
    }
    room_types {
        bigint id PK
        bigint hotel_id FK
        string name
        text description
        smallint capacity_min
        smallint capacity_max
        decimal size_sqm
        string bed_type
        string image_url
    }
    plans {
        bigint id PK
        bigint hotel_id FK
        string name
        text description
        string meal_type
        text cancellation_policy
        boolean is_published
    }
    plan_room_type {
        bigint plan_id PK, FK
        bigint room_type_id PK, FK
    }
    room_inventories {
        bigint id PK
        bigint room_type_id FK "UNIQUE(room_type_id, stay_date)"
        date stay_date
        smallint total_rooms
        smallint reserved_rooms
    }
    rates {
        bigint id PK
        bigint plan_id FK "UNIQUE(plan_id, room_type_id, stay_date)"
        bigint room_type_id FK
        date stay_date
        int price "1室1泊（円）"
    }
    users {
        bigint id PK
        string name
        string email UK
        string phone
        string password
    }
    staff_users {
        bigint id PK
        bigint hotel_id FK
        string name
        string email UK
        string password
    }
    reservations {
        bigint id PK
        string code UK "予約番号"
        bigint user_id FK
        bigint hotel_id FK
        bigint plan_id FK
        bigint room_type_id FK
        string hotel_name "予約時点の名前を保存"
        string plan_name
        string room_type_name
        date checkin_date
        date checkout_date
        smallint rooms
        smallint adults
        int total_price
        string status "confirmed / cancelled"
        string guest_name
        string guest_phone
        text requests
        timestamptz cancelled_at
    }
    reservation_nights {
        bigint id PK
        bigint reservation_id FK "UNIQUE(reservation_id, stay_date)"
        date stay_date
        int price_per_room "予約時点の料金"
    }
```

## 設計のポイント

- **在庫は客室タイプ × 日付の 1 行**（`room_inventories`）。売れた室数を `reserved_rooms` に持ち、残室は `total_rooms - reserved_rooms` で出す。プランは在庫を持たず、同じ客室タイプを複数のプランで売る
- **料金はプラン × 客室タイプ × 日付の 1 行**（`rates`）。料金の行が無い日は販売停止として扱う
- **予約は作った時点の値を写して持つ**。宿名・プラン名・客室タイプ名と泊ごとの料金（`reservation_nights`）を保存し、あとで宿側が名前や料金を変えても予約の内容は変わらない
- 予約から宿・プラン・客室タイプへの外部キーは `restrictOnDelete`。予約のある客室タイプ・プランは消せない（管理 API は使用中として 409 を返し、非公開にしてもらう）
- 会員（`users`）と宿のスタッフ（`staff_users`）は別のテーブル。どちらも Sanctum の `personal_access_tokens` にトークンを持ち、ability（`member` / `staff`）で区別する
