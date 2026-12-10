<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Tool Room · Certificados de cada herramienta (historial).
 * Varios pueden estar activos a la vez. Uno deja de contar si otro lo renueva (renewed_by_id)
 * o si se retira porque ya no se va a renovar (retired_at, con motivo y quién).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('toolroom_certificates', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tool_id')->constrained('toolroom_tools')->cascadeOnDelete();
            $table->string('file_path');
            $table->string('file_name');
            $table->date('issue_date');
            $table->date('expiry_date');
            $table->string('notes', 160)->nullable();
            $table->foreignId('renewed_by_id')->nullable()->constrained('toolroom_certificates')->nullOnDelete();
            // Retirado: ya no se va a renovar, deja de contar (queda en el historial)
            $table->date('retired_at')->nullable();
            $table->string('retire_reason', 200)->nullable();
            $table->foreignId('retired_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['tool_id', 'expiry_date']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('toolroom_certificates');
    }
};
