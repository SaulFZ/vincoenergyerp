<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Tool Room · Solicitudes de mantenimiento y su bitácora.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('toolroom_maintenances', function (Blueprint $table) {
            $table->id();
            $table->string('folio', 20)->unique();                   // MNT-0001
            $table->foreignId('tool_id')->constrained('toolroom_tools')->restrictOnDelete();
            $table->string('type', 20);                               // Correctivo | Preventivo | Calibración | Heat Test
            $table->string('level', 5)->nullable();                   // PM1 | PM2 (solo Preventivo)
            // Nueva solicitud | En revisión | En reparación | En espera | Reparado | Irreparable | Cancelado
            $table->string('status', 30)->default('Nueva solicitud')->index();
            $table->date('request_date');
            $table->date('close_date')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('assigned_to')->nullable()->constrained('users')->nullOnDelete();
            $table->text('notes')->nullable();
            $table->string('origin_kind', 20)->default('manual');     // manual | pm2 | failure | service | param | warn
            $table->foreignId('notification_id')->nullable()->constrained('toolroom_notifications')->nullOnDelete();
            // Unidad de la que salió la herramienta (para regresarla al cerrar como Reparado)
            $table->foreignId('origin_unit_id')->nullable()->constrained('toolroom_units')->nullOnDelete();
            // Reporte de falla (PDF): viene de la notificación o se sube a mano; se puede reemplazar mientras esté abierta
            $table->string('failure_report_path')->nullable();
            $table->string('failure_report_name')->nullable();
            $table->string('report_path')->nullable();                // PDF del mantenimiento
            $table->string('report_name')->nullable();
            $table->string('evidence_path')->nullable();              // PDF de evidencias (fotos del trabajo)
            $table->string('evidence_name')->nullable();
            $table->timestamps();

            $table->index(['tool_id', 'status']);
        });

        Schema::create('toolroom_maintenance_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('maintenance_id')->constrained('toolroom_maintenances')->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('kind', 20);                               // status | movement | comment
            $table->string('status', 30)->nullable();                 // estatus de reparación (kind = status)
            $table->string('text', 500)->nullable();
            $table->string('tool_status_after', 30)->nullable();      // estado con el que quedó la herramienta al cerrar
            $table->string('file_path')->nullable();
            $table->string('file_name')->nullable();
            $table->date('logged_at');
            $table->timestamps();
        });

        // Vínculo de la herramienta de una notificación con la solicitud que la atendió
        Schema::table('toolroom_notification_items', function (Blueprint $table) {
            $table->foreign('maintenance_id')->references('id')->on('toolroom_maintenances')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('toolroom_notification_items', function (Blueprint $table) {
            $table->dropForeign(['maintenance_id']);
        });
        Schema::dropIfExists('toolroom_maintenance_logs');
        Schema::dropIfExists('toolroom_maintenances');
    }
};
