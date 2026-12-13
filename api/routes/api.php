<?php

use App\Http\Controllers\AreaController;
use App\Http\Controllers\Auth\LoginController;
use App\Http\Controllers\Auth\LogoutController;
use App\Http\Controllers\Auth\RegisterController;
use App\Http\Controllers\HealthController;
use App\Http\Controllers\HotelController;
use App\Http\Controllers\HotelPlanController;
use App\Http\Controllers\HotelSearchController;
use Illuminate\Http\Request;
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

Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');
