<?php

use App\Http\Controllers\AreaController;
use App\Http\Controllers\HealthController;
use App\Http\Controllers\HotelSearchController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::get('/health', HealthController::class);

Route::get('/hotels', HotelSearchController::class);
Route::get('/areas', AreaController::class);

Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');
