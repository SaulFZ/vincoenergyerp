<?php

namespace App\Models\Laboratory\ToolRoom;

use App\Helpers\PermissionHelper;
use App\Models\Auth\User;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Solicitud de mantenimiento de una herramienta.
 * "status" es el ESTATUS DE REPARACIÓN (en qué va la solicitud), distinto al estado de la herramienta.
 */
class ToolMaintenance extends Model
{
    use HasFactory;

    public const STATUS_NEW = 'Nueva solicitud';
    public const STATUS_REVIEW = 'En revisión';
    public const STATUS_REPAIRING = 'En reparación';
    public const STATUS_ON_HOLD = 'En espera';
    public const STATUS_REPAIRED = 'Reparado';
    public const STATUS_UNREPAIRABLE = 'Irreparable';
    public const STATUS_CANCELLED = 'Cancelado';

    public const STATUSES = [
        self::STATUS_NEW,
        self::STATUS_REVIEW,
        self::STATUS_REPAIRING,
        self::STATUS_ON_HOLD,
        self::STATUS_REPAIRED,
        self::STATUS_UNREPAIRABLE,
        self::STATUS_CANCELLED,
    ];

    /** Los que elige quien atiende ("Nueva solicitud" y "En revisión" los pone el sistema) */
    public const MANAGE_STATUSES = [
        self::STATUS_REPAIRING,
        self::STATUS_ON_HOLD,
        self::STATUS_REPAIRED,
        self::STATUS_UNREPAIRABLE,
        self::STATUS_CANCELLED,
    ];

    public const CLOSED_STATUSES = [self::STATUS_REPAIRED, self::STATUS_UNREPAIRABLE, self::STATUS_CANCELLED];

    public const TYPE_CORRECTIVE = 'Correctivo';
    public const TYPE_PREVENTIVE = 'Preventivo';
    public const TYPES = [self::TYPE_CORRECTIVE, self::TYPE_PREVENTIVE, 'Calibración', 'Heat Test'];
    public const LEVELS = ['PM1', 'PM2'];

    public const ORIGINS = ['manual', 'pm2', 'failure', 'service', 'param', 'warn'];

    protected $table = 'toolroom_maintenances';

    protected $fillable = [
        'folio',
        'tool_id',
        'type',
        'level',
        'status',
        'request_date',
        'close_date',
        'created_by',
        'assigned_to',
        'notes',
        'origin_kind',
        'notification_id',
        'origin_unit_id',
        'failure_report_path',
        'failure_report_name',
        'report_path',
        'report_name',
        'evidence_path',
        'evidence_name',
    ];

    protected $casts = [
        'request_date' => 'date',
        'close_date' => 'date',
    ];

    // ── Relaciones ──────────────────────────────────────────
    public function tool(): BelongsTo
    {
        return $this->belongsTo(Tool::class, 'tool_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function assignee(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_to');
    }

    public function notification(): BelongsTo
    {
        return $this->belongsTo(ToolNotification::class, 'notification_id');
    }

    /** Unidad de la que salió la herramienta por esta solicitud */
    public function originUnit(): BelongsTo
    {
        return $this->belongsTo(ToolUnit::class, 'origin_unit_id');
    }

    public function logs(): HasMany
    {
        return $this->hasMany(ToolMaintenanceLog::class, 'maintenance_id')->orderBy('id');
    }

    // ── Reglas ──────────────────────────────────────────────
    /**
     * ¿Puede atenderla este usuario? (cambiar estatus, comentar, subir PDF)
     * Su asignado con permiso de atender, o quien tiene permiso de asignar (interviene en todas).
     */
    public function canBeManagedBy(?int $userId): bool
    {
        if (PermissionHelper::hasDirectPermission('asignar_mantenimientos_toolroom')) {
            return true;
        }

        return $userId !== null
            && (int) $this->assigned_to === $userId
            && PermissionHelper::hasDirectPermission('atender_mantenimientos_toolroom');
    }

    public function isClosed(): bool
    {
        return in_array($this->status, self::CLOSED_STATUSES, true);
    }

    /** Siguiente folio: MNT-0001, MNT-0002… (llamar dentro de una transacción) */
    public static function nextFolio(): string
    {
        $last = static::query()->lockForUpdate()->max('id') ?? 0;

        return sprintf('MNT-%04d', $last + 1);
    }

    /** Agrega un movimiento a la bitácora */
    public function log(string $kind, ?string $text, array $extra = []): ToolMaintenanceLog
    {
        return $this->logs()->create(array_merge([
            'kind' => $kind,
            'text' => $text,
            'user_id' => auth()->id(),
            'logged_at' => now()->toDateString(),
        ], $extra));
    }

    // ── Forma que usan las vistas (JS) ──────────────────────
    /** Requiere creator, assignee y logs.user cargados */
    public function toFrontend(): array
    {
        return [
            'id' => $this->id,
            'folio' => $this->folio,
            'toolId' => $this->tool_id,
            'type' => $this->type,
            'level' => $this->level,
            'status' => $this->status,
            'requestDate' => $this->request_date?->toDateString(),
            'closeDate' => $this->close_date?->toDateString(),
            'createdBy' => $this->creator?->name ?? '—',
            'assignedTo' => $this->assignee?->name ?? 'Sin asignar',
            'assignedToId' => $this->assigned_to,
            'notes' => $this->notes ?? '',
            'origin' => ['kind' => $this->origin_kind ?: 'manual', 'notificationId' => $this->notification_id],
            // Unidad a la que puede regresar al cerrarla como Reparado (si la unidad sigue en Ubicaciones)
            'originUnit' => $this->originUnit ? ['id' => $this->originUnit->id, 'name' => $this->originUnit->name] : null,
            // Reporte de falla (PDF) de la solicitud: de la notificación o subido a mano
            'failureReport' => $this->failure_report_path ? [
                'name' => $this->failure_report_name,
                'url' => route('laboratory.toolroom.maintenance.failure-report', $this),
            ] : null,
            'report' => $this->report_path ? [
                'name' => $this->report_name,
                'url' => route('laboratory.toolroom.maintenance.report', $this),
            ] : null,
            'evidence' => $this->evidence_path ? [
                'name' => $this->evidence_name,
                'url' => route('laboratory.toolroom.maintenance.evidence', $this),
            ] : null,
            'history' => $this->logs->map->toFrontend()->values(),
        ];
    }
}
