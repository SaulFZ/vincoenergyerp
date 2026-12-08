<?php

namespace App\Models\Laboratory\ToolRoom;

use App\Models\Auth\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Herramienta dentro de una notificación (cada una con su botón "Generar solicitud").
 */
class ToolNotificationItem extends Model
{
    protected $table = 'toolroom_notification_items';

    protected $fillable = [
        'notification_id',
        'tool_id',
        'type',
        'level',
        'notes',
        'location',
        'maintenance_id',
        'covered',
        'dismissed_at',
        'dismissed_by',
    ];

    protected $casts = [
        'covered' => 'boolean',
        'dismissed_at' => 'datetime',
    ];

    public function notification(): BelongsTo
    {
        return $this->belongsTo(ToolNotification::class, 'notification_id');
    }

    public function tool(): BelongsTo
    {
        return $this->belongsTo(Tool::class, 'tool_id');
    }

    public function maintenance(): BelongsTo
    {
        return $this->belongsTo(ToolMaintenance::class, 'maintenance_id');
    }

    public function dismissedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'dismissed_by');
    }

    /** Sigue esperando decisión (sin solicitud y sin descartar) */
    public function isPending(): bool
    {
        return $this->maintenance_id === null && $this->dismissed_at === null;
    }

    public function toFrontend(): array
    {
        return [
            'id' => $this->id,
            'toolId' => $this->tool_id,
            'type' => $this->type,
            'level' => $this->level,
            'notes' => $this->notes ?? '',
            'location' => $this->location,
            'requestId' => $this->maintenance_id,
            'covered' => $this->covered,
            'dismissed' => $this->dismissed_at !== null,
        ];
    }
}
