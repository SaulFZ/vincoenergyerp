<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Tool Room · Categorías de equipamiento (Catálogo).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('toolroom_categories', function (Blueprint $table) {
            $table->id();
            $table->string('name', 80)->unique();
            $table->string('description', 160)->nullable();
            $table->string('icon', 60)->default('fa-toolbox');   // clase de Font Awesome, ej. fa-oil-well
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('toolroom_categories');
    }
};
