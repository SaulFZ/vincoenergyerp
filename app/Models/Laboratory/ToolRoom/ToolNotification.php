<?php

namespace App\Models\Laboratory\ToolRoom;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Notificación de Mantenimientos (panel de la campana).
 * kind: pm2 | failure | service | param | warn
 */
class ToolNotification extends Model
{
    public const KIND_PM2 = 'pm2';
    public const KIND_FAILURE = 'failure';
    public const KIND_SERVICE = 'service';
    public const KIND_PARAM = 'param';
    public const KIND_WARN = 'warn';

    public const KINDS = [self::KIND_PM2, self::KIND_FAILURE, self::KIND_SERVICE, self::KIND_PARAM, self::KIND_WARN];

    protected $table = 'toolroom_notifications';

    protected $fillable = [
        'kind',
        'reference',
        'title',
        'detail',
        'reasons',
        'notified_at',
        'service_code',
        'well',
        'file_path',
        'file_name',
    ];

    protected $casts = [
        'reasons' => 'array',
        'notified_at' => 'date',
    ];

    public function items(): HasMany
    {
        return $this->hasMany(ToolNotificationItem::class, 'notification_id')->orderBy('id');
    }

    /** Requiere items cargados */
    public function toFrontend(): array
    {
        return [
            'id' => $this->id,
            'kind' => $this->kind,
            'date' => $this->notified_at?->toDateString(),
            'title' => $this->title,
            'detail' => $this->detail ?? '',
            'reasons' => $this->reasons ?: null,
            'file' => $this->file_path ? [
                'name' => $this->file_name,
                'url' => route('laboratory.toolroom.maintenance.notification-file', $this),
            ] : null,
            'items' => $this->items->map->toFrontend()->values(),
        ];
    }
}
