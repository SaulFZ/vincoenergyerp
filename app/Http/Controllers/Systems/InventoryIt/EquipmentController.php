<?php

namespace App\Http\Controllers\Systems\InventoryIt;

use App\Http\Controllers\Controller;
use App\Models\RH\OrgManagement\Area;
use App\Models\Systems\InventoryIt\ItEquipment;
use App\Models\Systems\InventoryIt\ItEquipmentComponent;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\View\View;

class EquipmentController extends Controller
{
    /**
     * Números de serie genéricos que no cuentan como duplicado
     * (equipos o accesorios sin etiqueta).
     */
    private const SERIES_GENERICAS = [
        'na', 'n/a', 'n.a', 'n.a.', 'n-a',
        'sn', 's/n', 's-n', 's.n.', 'sin serie', 'sin numero de serie', 'sin n/s', 'sin ns',
        'no aplica', 'no tiene', 'ninguno', 'ninguna', 'pendiente', 'generico', 'generica',
        '0', '00', '000', '-', '--', '---', '.', 'x', 'xx', 'xxx',
    ];

    /**
     * Muestra el inventario de equipos con datos reales de la BD.
     */
    public function index(): View
    {
        $equipments = ItEquipment::with(['area:id,name,code', 'components'])
            ->orderByDesc('id')
            ->get()
            ->map(fn (ItEquipment $eq) => $eq->toFrontendArray())
            ->values();

        $areas = Area::where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name', 'code']);

        return view('modules.systems.inventory-it.equipment', [
            'initialEquipments' => $equipments,
            'areas'             => $areas,
        ]);
    }

    /**
     * Guarda un nuevo equipo y sus accesorios o componentes.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $this->validar($request);

        if ($error = $this->verificarSeries($validated)) {
            return $error;
        }

        $equipment = DB::transaction(function () use ($validated) {
            $eq = ItEquipment::create([
                'codigo'     => ItEquipment::generarSiguienteFolio($validated['tipo']),
                'tipo'       => $validated['tipo'],
                ...$this->datosEquipo($validated),
                'created_by' => Auth::id(),
            ]);

            $this->guardarComponentes($eq, $validated['extras'] ?? []);

            return $eq->load(['area:id,name,code', 'components']);
        });

        return response()->json([
            'message'   => "Equipo {$equipment->codigo} registrado correctamente.",
            'equipment' => $equipment->toFrontendArray(),
        ], 201);
    }

    /**
     * Actualiza un equipo existente. La categoría y el folio no cambian;
     * los accesorios se reemplazan por la lista enviada desde el formulario.
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $equipment = ItEquipment::findOrFail($id);

        $request->merge(['tipo' => $equipment->tipo]);

        $validated = $this->validar($request);

        if ($error = $this->verificarSeries($validated, $equipment)) {
            return $error;
        }

        DB::transaction(function () use ($equipment, $validated) {
            $equipment->update($this->datosEquipo($validated));

            $equipment->components()->delete();
            $this->guardarComponentes($equipment, $validated['extras'] ?? []);
        });

        $equipment->load(['area:id,name,code', 'components']);

        return response()->json([
            'message'   => "Equipo {$equipment->codigo} actualizado correctamente.",
            'equipment' => $equipment->toFrontendArray(),
        ]);
    }

    /* ---------------------------------------------------------------
       Auxiliares
    --------------------------------------------------------------- */

    private function validar(Request $request): array
    {
        return $request->validate([
            'tipo'                     => ['required', 'string', 'max:40', Rule::in(array_keys(ItEquipment::PREFIJOS))],
            'subtipo'                  => ['required', 'string', 'max:120'],
            'marca'                    => ['required', 'string', 'max:100'],
            'modelo'                   => ['required', 'string', 'max:150'],
            'serie'                    => ['nullable', 'string', 'max:190'],
            'serie_teclado'            => ['nullable', 'string', 'max:100'],
            'serie_mouse'              => ['nullable', 'string', 'max:100'],
            'serie_receptor'           => ['nullable', 'string', 'max:100'],
            'estado'                   => ['required', 'string', 'max:40', Rule::in(ItEquipment::ESTADOS)],
            'condicion'                => ['required', 'string', 'max:40', Rule::in(ItEquipment::CONDICIONES)],
            'estatus'                  => ['required', 'string', 'max:40', Rule::in(ItEquipment::ESTATUS)],
            'area_id'                  => ['nullable', 'integer', 'exists:areas,id'],
            'fecha_alta'               => ['required', 'date'],
            'garantia_hasta'           => ['nullable', 'date', 'after_or_equal:fecha_alta'],
            'specs'                    => ['nullable', 'array'],
            'observaciones'            => ['nullable', 'string', 'max:3000'],
            'extras'                   => ['nullable', 'array'],
            'extras.*.tipo'            => ['required_with:extras', 'string', 'max:120'],
            'extras.*.marca'           => ['nullable', 'string', 'max:100'],
            'extras.*.modelo'          => ['nullable', 'string', 'max:150'],
            'extras.*.serie'           => ['nullable', 'string', 'max:190'],
            'extras.*.serie_teclado'   => ['nullable', 'string', 'max:100'],
            'extras.*.serie_mouse'     => ['nullable', 'string', 'max:100'],
            'extras.*.serie_receptor'  => ['nullable', 'string', 'max:100'],
        ]);
    }

    /**
     * Columnas comunes para crear o actualizar (sin folio ni categoría).
     */
    private function datosEquipo(array $v): array
    {
        $specs = collect($v['specs'] ?? [])
            ->map(fn ($x) => is_string($x) ? trim($x) : $x)
            ->filter(fn ($x) => $x !== '' && $x !== null)
            ->all();

        return [
            'subtipo'        => $v['subtipo'],
            'marca'          => trim($v['marca']),
            'modelo'         => trim($v['modelo']),
            'serie'          => $this->texto($v['serie'] ?? null),
            'serie_teclado'  => $this->texto($v['serie_teclado'] ?? null),
            'serie_mouse'    => $this->texto($v['serie_mouse'] ?? null),
            'serie_receptor' => $this->texto($v['serie_receptor'] ?? null),
            'estado'         => $v['estado'],
            'condicion'      => $v['condicion'],
            'estatus'        => $v['estatus'],
            'area_id'        => $v['area_id'] ?? null,
            'fecha_alta'     => $v['fecha_alta'],
            'garantia_hasta' => $v['garantia_hasta'] ?? null,
            'specs'          => $specs,
            'observaciones'  => $this->texto($v['observaciones'] ?? null),
        ];
    }

    private function guardarComponentes(ItEquipment $eq, array $extras): void
    {
        foreach ($extras as $comp) {
            $eq->components()->create([
                'tipo'           => $comp['tipo'],
                'marca'          => $this->texto($comp['marca'] ?? null),
                'modelo'         => $this->texto($comp['modelo'] ?? null),
                'serie'          => $this->texto($comp['serie'] ?? null),
                'serie_teclado'  => $this->texto($comp['serie_teclado'] ?? null),
                'serie_mouse'    => $this->texto($comp['serie_mouse'] ?? null),
                'serie_receptor' => $this->texto($comp['serie_receptor'] ?? null),
            ]);
        }
    }

    /**
     * Valida que los números de serie reales no se repitan.
     * Solo revisa series: marca y modelo sí pueden repetirse.
     * En edición se ignora el propio equipo y sus accesorios.
     */
    private function verificarSeries(array $validated, ?ItEquipment $excluir = null): ?JsonResponse
    {
        $series = collect([
            $validated['serie'] ?? null,
            $validated['serie_teclado'] ?? null,
            $validated['serie_mouse'] ?? null,
            $validated['serie_receptor'] ?? null,
        ]);

        // En combos la columna "serie" guarda el resumen "KB: … · MS: …"
        if (!empty($validated['serie_teclado']) || !empty($validated['serie_mouse'])) {
            $series->shift();
        }

        foreach ($validated['extras'] ?? [] as $comp) {
            if (!empty($comp['serie_teclado']) || !empty($comp['serie_mouse'])) {
                $series->push($comp['serie_teclado'] ?? null, $comp['serie_mouse'] ?? null, $comp['serie_receptor'] ?? null);
            } else {
                $series->push($comp['serie'] ?? null);
            }
        }

        $series = $series
            ->map(fn ($s) => trim((string) $s))
            ->filter(fn ($s) => $this->esSerieReal($s))
            ->values();

        if ($series->isEmpty()) {
            return null;
        }

        if ($series->count() !== $series->unique(fn ($s) => mb_strtolower($s))->count()) {
            return response()->json([
                'message' => 'Hay números de serie repetidos dentro del mismo registro.',
            ], 422);
        }

        $enEquipos = ItEquipment::query()
            ->when($excluir, fn ($q) => $q->whereKeyNot($excluir->getKey()))
            ->where(function ($q) use ($series) {
                $q->whereIn('serie', $series)
                    ->orWhereIn('serie_teclado', $series)
                    ->orWhereIn('serie_mouse', $series)
                    ->orWhereIn('serie_receptor', $series);
            })
            ->first();

        if ($enEquipos) {
            return response()->json([
                'message' => "El número de serie ya se encuentra registrado en el equipo {$enEquipos->codigo}.",
            ], 422);
        }

        $enComponentes = ItEquipmentComponent::with('equipment:id,codigo')
            ->when($excluir, fn ($q) => $q->whereNotIn('id', $excluir->components()->pluck('id')))
            ->where(function ($q) use ($series) {
                $q->whereIn('serie', $series)
                    ->orWhereIn('serie_teclado', $series)
                    ->orWhereIn('serie_mouse', $series)
                    ->orWhereIn('serie_receptor', $series);
            })
            ->first();

        if ($enComponentes) {
            $folio = $enComponentes->equipment?->codigo ?? 'existente';

            return response()->json([
                'message' => "Uno de los números de serie ya está registrado como accesorio en el equipo {$folio}.",
            ], 422);
        }

        return null;
    }

    private function esSerieReal(?string $serie): bool
    {
        $n = Str::lower(Str::ascii(trim((string) $serie)));

        return $n !== '' && !in_array($n, self::SERIES_GENERICAS, true);
    }

    private function texto(?string $valor): ?string
    {
        $valor = trim((string) $valor);

        return $valor === '' ? null : $valor;
    }
}
