<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Tool Room · Certificados de cada herramienta (historial).
 * Varios pueden estar activos a la vez; uno deja de contar solo si otro lo renueva (renewed_by_id).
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
