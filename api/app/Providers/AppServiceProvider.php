<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // ログインの試行はメールアドレスと IP の組で 5 回/分まで（会員とスタッフで別に数える）
        $loginLimit = function (string $prefix) {
            return function (Request $request) use ($prefix) {
                $email = mb_strtolower(trim((string) $request->input('email')));

                return Limit::perMinute(5)->by($prefix.'|'.$email.'|'.$request->ip());
            };
        };
        RateLimiter::for('login', $loginLimit('member'));
        RateLimiter::for('admin-login', $loginLimit('staff'));
    }
}
