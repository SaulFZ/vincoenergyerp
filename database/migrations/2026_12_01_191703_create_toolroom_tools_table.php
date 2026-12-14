<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Tool Room · Herramientas / equipos del Catálogo, con sus parámetros de mantenimiento.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('toolroom_tools', function (Blueprint $table) {
            $table->id();
            $table->foreignId('category_id')->constrained('toolroom_categories')->restrictOnDelete();

            // ── Datos generales ──
            $table->string('name', 120);
            $table->string('model', 120)->nullable();
            $table->string('serial', 120)->index();
            $table->string('supplier', 120)->nullable();          // Fabricante
            $table->string('description', 500)->nullable();
            // Especificaciones: PDF con todas las especificaciones del equipo
            $table->string('spec_path')->nullable();
            $table->string('spec_name')->nullable();

            // ── Ubicación ──
            // location: Base VES | Laboratorio | Rack Rojo | número económico de la unidad | pozo (servicio)
            $table->string('location', 120)->default('Base VES');
            $table->foreignId('toolroom_unit_id')->nullable()->constrained('toolroom_units')->nullOnDelete();

            // ── Estado de la herramienta ──
            // Disponible | En uso | En operación | Con falla | En mantenimiento | Dado de baja
            $table->string('status', 30)->default('Disponible')->index();
            $table->date('decommissioned_at')->nullable();
            $table->string('decommission_reason', 200)->nullable();
            $table->foreignId('decommissioned_by')->nullable()->constrained('users')->nullOnDelete();

            // ── Documentos ──
            $table->boolean('requires_certification')->default(false);
            $table->string('manual_path')->nullable();
            $table->string('manual_name')->nullable();

            // ── Parámetros (solo valores; el semáforo se calcula en la vista) ──
            $table->unsignedInteger('runs_max')->nullable();       // Corridas: máximo (rojo)
            $table->unsignedInteger('runs_warn')->nullable();      //   aviso (amarillo)
            $table->unsignedInteger('runs_now')->default(0);       //   actuales (se suman con los servicios)
            $table->unsignedInteger('hours_max')->nullable();      // Horas de uso: máximo
            $table->unsignedInteger('hours_warn')->nullable();     //   aviso
            $table->decimal('hours', 10, 2)->default(0);           //   acumuladas
            $table->unsignedTinyInteger('pm2_months')->nullable(); // Cada cuántos meses el PM2
            $table->date('last_pm2')->nullable();                  // Último PM2 (lo actualiza Mantenimientos)
            $table->decimal('max_temp', 8, 2)->nullable();
            $table->char('temp_unit', 1)->default('C');            // C | F
            $table->decimal('h2s', 5, 2)->nullable();              // % de exposición
            $table->boolean('fishing')->nullable();                // Pesca: va a PM2 si queda atrapada
            $table->decimal('max_pressure', 10, 2)->nullable();    // psi

            $table->timestamps();

            // El Excel trae series repetidas en equipos distintos: lo que no se repite es serie + modelo
            $table->unique(['serial', 'model']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('toolroom_tools');
    }
};
