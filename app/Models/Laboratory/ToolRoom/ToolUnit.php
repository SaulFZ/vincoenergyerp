<?php

namespace App\Models\Laboratory\ToolRoom;

use App\Models\Core\VehicleUnit;
use App\Models\Auth\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Unidad que aparece en "Ubicaciones" del Catálogo.
 * Solo guarda cuál unidad de ves_units se quiere mostrar; los datos vienen de VehicleUnit.
 * (Cuando exista la tabla de cabinas se agrega aquí su relación.)
 */
class ToolUnit extends Model
{
    protected $table = 'toolroom_units';

    protected $fillable = [
        'vehicle_unit_id',
        'added_by',
    ];

    public function vehicleUnit(): BelongsTo
    {
        return $this->belongsTo(VehicleUnit::class, 'vehicle_unit_id');
    }

    public function addedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'added_by');
    }

    public function tools(): HasMany
    {
        return $this->hasMany(Tool::class, 'toolroom_unit_id');
    }

    /** Nombre que se muestra: el número económico de la unidad (ej. VH-202) */
    public function getNameAttribute(): string
    {
        return (string) ($this->vehicleUnit?->economic_number ?? "Unidad {$this->vehicle_unit_id}");
    }

    public function toFrontend(): array
    {
        $vehicle = $this->vehicleUnit;

        return [
            'id' => $this->id,
            'name' => $this->name,
            'kind' => 'Unidad',
            'detail' => collect([$vehicle?->unit_type, $vehicle?->brand, $vehicle?->plate_number])->filter()->implode(' · '),
        ];
    }
}
