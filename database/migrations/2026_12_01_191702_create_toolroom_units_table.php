<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Tool Room · Unidades que aparecen en "Ubicaciones".
 * No se copian las unidades: se eligen de ves_units (VehicleUnit) las que se quieren mostrar.
 * Cuando exista la tabla de cabinas se agrega aquí su llave (cabin_id).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('toolroom_units', function (Blueprint $table) {
            $table->id();
            $table->foreignId('vehicle_unit_id')->unique()->constrained('ves_units')->cascadeOnDelete();
            $table->foreignId('added_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('toolroom_units');
    }
};
