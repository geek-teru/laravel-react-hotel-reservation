<?php

use App\Http\Controllers\Admin\AuthController as AdminAuthController;
use App\Http\Controllers\Admin\InventoryController as AdminInventoryController;
use App\Http\Controllers\Admin\MeController as AdminMeController;
use App\Http\Controllers\Admin\PlanController as AdminPlanController;
use App\Http\Controllers\Admin\RateController as AdminRateController;
use App\Http\Controllers\Admin\ReservationController as AdminReservationController;
use App\Http\Controllers\Admin\RoomTypeController as AdminRoomTypeController;
use App\Http\Controllers\AreaController;
use App\Http\Controllers\Auth\LoginController;
use App\Http\Controllers\Auth\LogoutController;
use App\Http\Controllers\Auth\RegisterController;
use App\Http\Controllers\HealthController;
use App\Http\Controllers\HotelController;
use App\Http\Controllers\HotelPlanController;
use App\Http\Controllers\HotelSearchController;
use App\Http\Controllers\MeController;
use App\Http\Controllers\ReservationController;
use App\Http\Middleware\EnsureStaff;
use Illuminate\Support\Facades\Route;

Route::get('/health', HealthController::class);

Route::get('/hotels', HotelSearchController::class);
Route::get('/hotels/{hotel}', [HotelController::class, 'show'])->whereNumber('hotel');
Route::get('/hotels/{hotel}/plans', [HotelPlanController::class, 'index'])->whereNumber('hotel');
Route::get('/areas', AreaController::class);

Route::prefix('auth')->group(function () {
    Route::post('/register', RegisterController::class);
    Route::post('/login', LoginController::class)->middleware('throttle:login');
    Route::post('/logout', LogoutController::class)->middleware(['auth:sanctum', 'abilities:member']);
});

Route::middleware(['auth:sanctum', 'abilities:member'])->group(function () {
    Route::get('/me', [MeController::class, 'show']);
    Route::patch('/me', [MeController::class, 'update']);
    Route::put('/me/password', [MeController::class, 'updatePassword']);

    Route::get('/reservations', [ReservationController::class, 'index']);
    Route::post('/reservations', [ReservationController::class, 'store']);
    Route::get('/reservations/{reservation}', [ReservationController::class, 'show']);
    Route::post('/reservations/{reservation}/cancel', [ReservationController::class, 'cancel']);
});

// 宿のスタッフ向けの管理 API。会員のトークンは EnsureStaff で 403 になる
Route::prefix('admin')->group(function () {
    Route::post('/auth/login', [AdminAuthController::class, 'login'])->middleware('throttle:admin-login');

    Route::middleware(['auth:sanctum', EnsureStaff::class])->group(function () {
        Route::post('/auth/logout', [AdminAuthController::class, 'logout']);
        Route::get('/me', AdminMeController::class);

        // 他の宿の行は Policy で 404
        Route::apiResource('room-types', AdminRoomTypeController::class)->whereNumber('room_type');
        Route::apiResource('plans', AdminPlanController::class)->whereNumber('plan');

        // 在庫・料金は期間・曜日指定で一括 upsert。他の宿の客室タイプ・プランは入力の検証で 422
        Route::get('/inventories', [AdminInventoryController::class, 'index']);
        Route::put('/inventories', [AdminInventoryController::class, 'update']);
        Route::get('/rates', [AdminRateController::class, 'index']);
        Route::put('/rates', [AdminRateController::class, 'update']);

        // 予約台帳（参照のみ）。他の宿の予約は 404
        Route::get('/reservations', [AdminReservationController::class, 'index']);
        Route::get('/reservations/{code}', [AdminReservationController::class, 'show'])->whereAlphaNumeric('code');
    });
});
