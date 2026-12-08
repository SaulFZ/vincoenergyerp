<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Tool Room · Notificaciones de Mantenimientos y sus herramientas.
 * kind: pm2 | failure | service | param | warn
 *  - pm2 y warn los genera el comando toolroom:notifications (la noche anterior).
 *  - failure, service y param llegan del módulo de servicios.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('toolroom_notifications', function (Blueprint $table) {
            $table->id();
            $table->string('kind', 20)->index();
            $table->string('reference', 120)->nullable()->unique(); // evita duplicados (ej. pm2:15:2026-12-02)
            $table->string('title', 160);
            $table->string('detail', 500)->nullable();
            $table->json('reasons')->nullable();                     // [{label, text}] (parámetros / avisos)
            $table->date('notified_at');
            $table->string('service_code', 40)->nullable();          // ej. OS-2481
            $table->string('well', 120)->nullable();                 // pozo del servicio
            $table->string('file_path')->nullable();                 // reporte de falla (PDF)
            $table->string('file_name')->nullable();
            $table->timestamps();
        });

        Schema::create('toolroom_notification_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('notification_id')->constrained('toolroom_notifications')->cascadeOnDelete();
            $table->foreignId('tool_id')->constrained('toolroom_tools')->cascadeOnDelete();
            $table->string('type', 20);                              // tipo sugerido de la solicitud
            $table->string('level', 5)->nullable();                  // PM1 | PM2
            $table->text('notes')->nullable();
            $table->string('location', 120)->nullable();             // de dónde viene (pozo o ubicación)
            $table->unsignedBigInteger('maintenance_id')->nullable(); // FK en la migración de mantenimientos
            $table->boolean('covered')->default(false);              // cubierto por otra solicitud
            $table->timestamp('dismissed_at')->nullable();           // aviso revisado: "No por ahora"
            $table->foreignId('dismissed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('toolroom_notification_items');
        Schema::dropIfExists('toolroom_notifications');
    }
};
