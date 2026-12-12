<?php

use Tests\TestCase;

/*
|--------------------------------------------------------------------------
| Test Case
|--------------------------------------------------------------------------
|
| Feature テストは Laravel の TestCase を使う。DB を使うテストは
| ファイル側で uses(RefreshDatabase::class) を宣言する。
|
*/

pest()->extend(TestCase::class)
    ->in('Feature');
