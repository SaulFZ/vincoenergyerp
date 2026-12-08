<?php

namespace App\Models\Laboratory\ToolRoom;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Categoría de equipamiento del Catálogo.
 */
class ToolCategory extends Model
{
    use HasFactory;

    public const DEFAULT_ICON = 'fa-toolbox';

    protected $table = 'toolroom_categories';

    protected $fillable = [
        'name',
        'description',
        'icon',
    ];

    public function tools(): HasMany
    {
        return $this->hasMany(Tool::class, 'category_id');
    }

    /** Forma que usan las vistas (JS) */
    public function toFrontend(): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'description' => $this->description,
            'icon' => $this->icon ?: self::DEFAULT_ICON,
        ];
    }
}
