<?php

namespace App\Models\Laboratory\ToolRoom;

use App\Models\Auth\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Certificado de una herramienta. Puede haber varios activos;
 * deja de contar solo cuando otro lo renueva (renewed_by_id).
 */
class ToolCertificate extends Model
{
    protected $table = 'toolroom_certificates';

    protected $fillable = [
        'tool_id',
        'file_path',
        'file_name',
        'issue_date',
        'expiry_date',
        'notes',
        'renewed_by_id',
        'created_by',
    ];

    protected $casts = [
        'issue_date' => 'date',
        'expiry_date' => 'date',
    ];

    public function tool(): BelongsTo
    {
        return $this->belongsTo(Tool::class, 'tool_id');
    }

    public function renewedBy(): BelongsTo
    {
        return $this->belongsTo(self::class, 'renewed_by_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function isActive(): bool
    {
        return $this->renewed_by_id === null;
    }

    public function toFrontend(): array
    {
        return [
            'id' => $this->id,
            'file' => [
                'name' => $this->file_name,
                'url' => route('laboratory.toolroom.catalog.certificates.file', $this),
            ],
            'issueDate' => $this->issue_date?->toDateString(),
            'expiryDate' => $this->expiry_date?->toDateString(),
            'notes' => $this->notes ?? '',
            'renewedById' => $this->renewed_by_id,
        ];
    }
}
