<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('province_stunting_data', function (Blueprint $table) {
            $table->string('wilayah')->nullable()->after('province_name');
        });
    }

    public function down(): void
    {
        Schema::table('province_stunting_data', function (Blueprint $table) {
            $table->dropColumn('wilayah');
        });
    }
};