<?php

namespace App\Models\Laboratory\ToolRoom;

use App\Models\Auth\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Movimiento de la bitácora de una solicitud.
 * kind: status (cambio de estatus) | movement (estado / ubicación de la herramienta, PDF…) | comment
 */
class ToolMaintenanceLog extends Model
{
    public const KIND_STATUS = 'status';
    public const KIND_MOVEMENT = 'movement';
    public const KIND_COMMENT = 'comment';

    protected $table = 'toolroom_maintenance_logs';

    protected $fillable = [
        'maintenance_id',
        'user_id',
        'kind',
        'status',
        'text',
        'tool_status_after',
        'file_path',
        'file_name',
        'logged_at',
    ];

    protected $casts = [
        'logged_at' => 'date',
    ];

    public function maintenance(): BelongsTo
    {
        return $this->belongsTo(ToolMaintenance::class, 'maintenance_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function toFrontend(): array
    {
        return [
            'id' => $this->id,
            'date' => $this->logged_at?->toDateString(),
            'status' => $this->kind === self::KIND_STATUS ? $this->status : null,
            'text' => $this->text ?? '',
            'system' => $this->kind === self::KIND_MOVEMENT,
            'toolAfter' => $this->tool_status_after,
            'user' => $this->user?->name ?? 'Sistema',
            'file' => $this->file_path ? [
                'name' => $this->file_name,
                'url' => route('laboratory.toolroom.maintenance.log-file', $this),
            ] : null,
        ];
    }
}
