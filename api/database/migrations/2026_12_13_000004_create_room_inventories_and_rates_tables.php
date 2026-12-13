<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        // 客室タイプ × 宿泊日の在庫（室数）
        Schema::create('room_inventories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('room_type_id')->constrained()->cascadeOnDelete();
            $table->date('stay_date');
            $table->smallInteger('total_rooms');
            $table->smallInteger('reserved_rooms')->default(0);
            $table->timestamps();

            $table->unique(['room_type_id', 'stay_date']);
        });

        // 予約で二重に売らないよう、DB でも在庫の範囲を守る
        DB::statement('ALTER TABLE room_inventories ADD CONSTRAINT room_inventories_reserved_rooms_check CHECK (reserved_rooms <= total_rooms AND reserved_rooms >= 0)');

        // プラン × 客室タイプ × 宿泊日の料金（1室1泊、税込の円）。行がある日だけ販売する
        Schema::create('rates', function (Blueprint $table) {
            $table->id();
            $table->foreignId('plan_id')->constrained()->cascadeOnDelete();
            $table->foreignId('room_type_id')->constrained()->cascadeOnDelete();
            $table->date('stay_date');
            $table->integer('price');
            $table->timestamps();

            $table->unique(['plan_id', 'room_type_id', 'stay_date']);
            $table->index('stay_date');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('rates');
        Schema::dropIfExists('room_inventories');
    }
};
