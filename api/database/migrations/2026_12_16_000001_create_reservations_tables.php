<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        // 予約。宿・プラン・客室タイプは restrict にして、予約のあるものを消せないようにする
        Schema::create('reservations', function (Blueprint $table) {
            $table->id();
            // 予約番号。推測しにくい英数字で、URL には id でなく code を使う
            $table->string('code', 12)->unique();
            $table->foreignId('user_id')->constrained()->restrictOnDelete();
            $table->foreignId('hotel_id')->constrained()->restrictOnDelete();
            $table->foreignId('plan_id')->constrained()->restrictOnDelete();
            $table->foreignId('room_type_id')->constrained()->restrictOnDelete();
            // 予約時点の名前の写し（あとで宿側が名前を変えても予約の表示は変わらない）
            $table->string('hotel_name', 100);
            $table->string('plan_name', 150);
            $table->string('room_type_name', 100);
            $table->date('checkin_date');
            $table->date('checkout_date');
            $table->smallInteger('rooms');
            $table->smallInteger('adults');
            $table->integer('total_price');
            $table->string('status', 20);
            $table->string('guest_name', 100);
            $table->string('guest_phone', 20);
            $table->text('requests')->nullable();
            $table->timestampTz('cancelled_at')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'checkin_date']);
            $table->index(['hotel_id', 'checkin_date']);
        });

        // 宿泊日ごとの内訳。予約時点の1室1泊の料金を保存する
        Schema::create('reservation_nights', function (Blueprint $table) {
            $table->id();
            $table->foreignId('reservation_id')->constrained()->cascadeOnDelete();
            $table->date('stay_date');
            $table->integer('price_per_room');
            $table->timestamps();

            $table->unique(['reservation_id', 'stay_date']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('reservation_nights');
        Schema::dropIfExists('reservations');
    }
};
