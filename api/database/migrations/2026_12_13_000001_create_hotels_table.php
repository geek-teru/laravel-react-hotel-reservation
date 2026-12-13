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
        Schema::create('hotels', function (Blueprint $table) {
            $table->id();
            $table->string('name', 100);
            $table->text('description');
            $table->string('hotel_type', 20);
            $table->string('prefecture', 10);
            $table->string('area', 50);
            $table->string('address', 255);
            $table->time('checkin_time');
            $table->time('checkout_time');
            $table->string('main_image_url', 2048)->nullable();
            $table->boolean('is_published')->default(false);
            $table->timestamps();

            $table->index(['prefecture', 'area']);
        });

        Schema::create('hotel_images', function (Blueprint $table) {
            $table->id();
            $table->foreignId('hotel_id')->constrained()->cascadeOnDelete();
            $table->string('url', 2048);
            $table->string('caption', 100)->nullable();
            $table->smallInteger('sort_order')->default(0);
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('hotel_images');
        Schema::dropIfExists('hotels');
    }
};
