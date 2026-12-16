<?php

namespace App\Console\Commands;

use App\Models\Hotel;
use App\Models\StaffUser;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rules\Password;

/**
 * 宿のスタッフのアカウントを作る。パスワードは引数に取らず、対話で入力する（シェルの履歴に残さないため）。
 */
class CreateStaffUser extends Command
{
    /**
     * @var string
     */
    protected $signature = 'staff:create
        {hotel : 所属する宿の id}
        {email : ログインに使うメールアドレス}
        {--name= : スタッフの名前（省略時は対話で入力）}';

    /**
     * @var string
     */
    protected $description = '宿のスタッフのアカウントを作る';

    public function handle(): int
    {
        $hotel = Hotel::query()->find($this->argument('hotel'));
        if ($hotel === null) {
            $this->error('宿が見つかりません: '.$this->argument('hotel'));

            return self::FAILURE;
        }

        $name = $this->option('name') ?? $this->ask('名前');
        $password = $this->secret('パスワード（8文字以上）');
        $confirmation = $this->secret('パスワード（確認）');

        $validator = Validator::make([
            'email' => mb_strtolower(trim((string) $this->argument('email'))),
            'name' => $name,
            'password' => $password,
            'password_confirmation' => $confirmation,
        ], [
            'email' => ['required', 'string', 'email', 'max:255', 'unique:staff_users,email'],
            'name' => ['required', 'string', 'max:100'],
            'password' => ['required', 'string', 'confirmed', Password::defaults()],
        ]);

        if ($validator->fails()) {
            foreach ($validator->errors()->all() as $message) {
                $this->error($message);
            }

            return self::FAILURE;
        }

        /** @var array{email: string, name: string, password: string} $data */
        $data = $validator->safe()->only(['email', 'name', 'password']);
        $staff = StaffUser::create([...$data, 'hotel_id' => $hotel->id]);

        $this->info("スタッフを作成しました: id={$staff->id} {$staff->email}（{$hotel->name}）");

        return self::SUCCESS;
    }
}
