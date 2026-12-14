<?php

namespace App\Models\Laboratory\ToolRoom;

use App\Models\Auth\User;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

/**
 * Herramienta / equipo del Catálogo.
 *
 * Estado de la herramienta (cómo está el equipo) y quién lo pone:
 *  - Disponible / Dado de baja → Catálogo (formulario del equipo)
 *  - En uso                    → Catálogo · Ubicaciones (asignada a una unidad)
 *  - En operación              → módulo de servicios
 *  - Con falla / En mantenimiento → Mantenimientos
 */
class Tool extends Model
{
    use HasFactory;

    public const STATUS_AVAILABLE = 'Disponible';
    public const STATUS_IN_USE = 'En uso';
    public const STATUS_IN_OPERATION = 'En operación';
    public const STATUS_FAIL = 'Con falla';
    public const STATUS_MAINTENANCE = 'En mantenimiento';
    public const STATUS_OUT = 'Dado de baja';

    public const STATUSES = [
        self::STATUS_AVAILABLE,
        self::STATUS_IN_USE,
        self::STATUS_IN_OPERATION,
        self::STATUS_FAIL,
        self::STATUS_MAINTENANCE,
        self::STATUS_OUT,
    ];

    /** Los que se eligen en el formulario del Catálogo */
    public const CATALOG_STATUSES = [self::STATUS_AVAILABLE, self::STATUS_OUT];

    /** Ubicaciones fijas (además de las unidades y los pozos) */
    public const LOCATION_BASE = 'Base VES';
    public const LOCATION_LAB = 'Laboratorio';
    public const LOCATION_RACK = 'Rack Rojo';
    public const LOCATIONS = [self::LOCATION_BASE, self::LOCATION_LAB, self::LOCATION_RACK];

    protected $table = 'toolroom_tools';

    protected $fillable = [
        'category_id',
        'name',
        'model',
        'serial',
        'supplier',
        'description',
        'spec_path',
        'spec_name',
        'location',
        'toolroom_unit_id',
        'status',
        'decommissioned_at',
        'decommission_reason',
        'decommissioned_by',
        'requires_certification',
        'manual_path',
        'manual_name',
        'runs_max',
        'runs_warn',
        'runs_now',
        'hours_max',
        'hours_warn',
        'hours',
        'pm2_months',
        'last_pm2',
        'max_temp',
        'temp_unit',
        'h2s',
        'fishing',
        'max_pressure',
    ];

    protected $casts = [
        'requires_certification' => 'boolean',
        'fishing' => 'boolean',
        'last_pm2' => 'date',
        'decommissioned_at' => 'date',
        'hours' => 'float',
        'max_temp' => 'float',
        'h2s' => 'float',
        'max_pressure' => 'float',
        'runs_max' => 'integer',
        'runs_warn' => 'integer',
        'runs_now' => 'integer',
        'hours_max' => 'integer',
        'hours_warn' => 'integer',
        'pm2_months' => 'integer',
    ];

    // ── Relaciones ──────────────────────────────────────────
    public function category(): BelongsTo
    {
        return $this->belongsTo(ToolCategory::class, 'category_id');
    }

    public function unit(): BelongsTo
    {
        return $this->belongsTo(ToolUnit::class, 'toolroom_unit_id');
    }

    public function certificates(): HasMany
    {
        return $this->hasMany(ToolCertificate::class, 'tool_id');
    }

    public function maintenances(): HasMany
    {
        return $this->hasMany(ToolMaintenance::class, 'tool_id');
    }

    /** Última solicitud: su estatus es el "proceso de reparación" del Catálogo */
    public function latestMaintenance(): HasOne
    {
        return $this->hasOne(ToolMaintenance::class, 'tool_id')->latestOfMany();
    }

    public function decommissionedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'decommissioned_by');
    }

    // ── Reglas ──────────────────────────────────────────────
    /** Solicitud abierta (una herramienta solo puede tener una) */
    public function openMaintenance(): ?ToolMaintenance
    {
        return $this->maintenances()->whereNotIn('status', ToolMaintenance::CLOSED_STATUSES)->latest('id')->first();
    }

    public function hasOpenMaintenance(): bool
    {
        return $this->maintenances()->whereNotIn('status', ToolMaintenance::CLOSED_STATUSES)->exists();
    }

    /**
     * Desde cuándo se cuenta el PM2 por tiempo:
     *  - el último PM2 (se actualiza solo al cerrar un PM2 como Reparado, o se captura
     *    a mano si la herramienta ya tuvo PM2 antes del sistema);
     *  - si nunca ha tenido, la fecha en que se dio de alta.
     */
    public function pm2BaseDate(): ?\Illuminate\Support\Carbon
    {
        return $this->last_pm2?->copy() ?? $this->created_at?->copy()->startOfDay();
    }

    /** Fecha en que le toca el siguiente PM2 (null si no tiene periodo definido) */
    public function nextPm2Date(): ?\Illuminate\Support\Carbon
    {
        $base = $this->pm2BaseDate();

        return $this->pm2_months && $base ? $base->addMonthsNoOverflow($this->pm2_months) : null;
    }

    // ── Forma que usan las vistas (JS) ──────────────────────
    public function paramsToFrontend(): array
    {
        return [
            'runs' => $this->runs_max,
            'runsWarn' => $this->runs_warn,
            'runsNow' => $this->runs_now ?? 0,
            'hoursMax' => $this->hours_max,
            'hoursWarn' => $this->hours_warn,
            'pm2Months' => $this->pm2_months,
            'lastPm2' => $this->last_pm2?->toDateString(),
            'registeredAt' => $this->created_at?->toDateString(),   // base del PM2 si nunca ha tenido
            'maxTemp' => $this->max_temp,
            'tempUnit' => $this->temp_unit ?: 'C',
            'h2s' => $this->h2s,
            'fishing' => $this->fishing,
            'maxPressure' => $this->max_pressure,
        ];
    }

    /** Catálogo: todo el detalle (requiere certificates, latestMaintenance y decommissionedBy cargados) */
    public function toCatalog(): array
    {
        return [
            'id' => $this->id,
            'categoryId' => $this->category_id,
            'name' => $this->name,
            'description' => $this->description,
            // PDF con todas las especificaciones del equipo
            'spec' => $this->spec_path ? [
                'name' => $this->spec_name,
                'url' => route('laboratory.toolroom.catalog.tools.spec', $this),
            ] : null,
            'model' => $this->model,
            'serial' => $this->serial,
            'location' => $this->location,
            'unitId' => $this->toolroom_unit_id,
            'supplier' => $this->supplier,
            'hours' => $this->hours ?? 0,
            'status' => $this->status,
            'repair' => $this->latestMaintenance?->status,
            'manual' => $this->manual_path ? [
                'name' => $this->manual_name,
                'url' => route('laboratory.toolroom.catalog.tools.manual', $this),
            ] : null,
            'requiresCert' => $this->requires_certification,
            'certificates' => $this->certificates->map->toFrontend()->values(),
            'params' => $this->paramsToFrontend(),
            'decommission' => $this->status === self::STATUS_OUT && $this->decommissioned_at ? [
                'date' => $this->decommissioned_at->toDateString(),
                'reason' => $this->decommission_reason,
                'by' => $this->decommissionedBy?->name ?? '—',
            ] : null,
        ];
    }

    /** Mantenimientos: lo necesario para solicitudes y notificaciones */
    public function toMaintenance(): array
    {
        return [
            'id' => $this->id,
            'categoryId' => $this->category_id,
            'name' => $this->name,
            'description' => $this->description,
            'model' => $this->model,
            'serial' => $this->serial,
            'location' => $this->location,
            'status' => $this->status,
            'hours' => $this->hours ?? 0,
            'repair' => $this->latestMaintenance?->status,
            'params' => $this->paramsToFrontend(),
        ];
    }
}
