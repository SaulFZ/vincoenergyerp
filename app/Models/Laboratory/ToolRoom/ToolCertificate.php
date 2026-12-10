<?php

namespace App\Models\Laboratory\ToolRoom;

use App\Models\Auth\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Certificado de una herramienta. Puede haber varios activos.
 * Deja de contar cuando:
 *  - otro lo renueva (renewed_by_id). Solo se renuevan los que están por vencer o vencidos.
 *  - se retira porque ya no se va a renovar (retired_at, con motivo y quién).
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
        'retired_at',
        'retire_reason',
        'retired_by',
        'created_by',
    ];

    /** Días antes del vencimiento en que pasa a "Por vencer" (y ya se puede renovar) */
    public const WARNING_DAYS = 30;

    protected $casts = [
        'issue_date' => 'date',
        'expiry_date' => 'date',
        'retired_at' => 'date',
    ];

    public function tool(): BelongsTo
    {
        return $this->belongsTo(Tool::class, 'tool_id');
    }

    public function renewedBy(): BelongsTo
    {
        return $this->belongsTo(self::class, 'renewed_by_id');
    }

    public function retiredBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'retired_by');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /** Activo = ni renovado por otro ni retirado */
    public function isActive(): bool
    {
        return $this->renewed_by_id === null && $this->retired_at === null;
    }

    /** Se puede renovar solo si está por vencer o ya venció */
    public function isRenewable(): bool
    {
        return $this->isActive()
            && $this->expiry_date
            && $this->expiry_date->lte(now()->startOfDay()->addDays(self::WARNING_DAYS));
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
            'retired' => $this->retired_at ? [
                'date' => $this->retired_at->toDateString(),
                'reason' => $this->retire_reason,
                'by' => $this->retiredBy?->name,
            ] : null,
        ];
    }
}
