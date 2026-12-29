<?php

namespace App\Http\Controllers\Laboratory\ToolRoom;

use App\Helpers\PermissionHelper;
use App\Http\Controllers\Controller;
use App\Models\Core\VehicleUnit;
use App\Models\Laboratory\ToolRoom\Tool;
use App\Models\Laboratory\ToolRoom\ToolCategory;
use App\Models\Laboratory\ToolRoom\ToolCertificate;
use App\Models\Laboratory\ToolRoom\ToolUnit;
use App\Services\Laboratory\ToolRoom\ToolRoomFiles;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Illuminate\View\View;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Catálogo de Tool Room: categorías, equipos, certificados, manuales y Ubicaciones.
 * Toda la vista se gestiona desde este controlador.
 */
class ToolCatalogController extends Controller
{
    /**
     * Muestra el catálogo de Tool Room (categorías y equipos).
     */
    public function index(): View
    {
        // $permissions decide qué botones se pintan (catálogo y Ubicaciones)
        return view('modules.laboratory.toolroom.catalog', [
            'permissions' => $this->permissions(),
        ]);
    }

    // ======================================================
    // CONSULTA
    // ======================================================

    /**
     * Todo lo que necesita la vista: categorías, equipos, unidades de Ubicaciones
     * y las unidades (ves_units) que aún se pueden agregar.
     */
    public function data(): JsonResponse
    {
        $categories = ToolCategory::query()->orderBy('name')->get();

        $tools = Tool::query()
            ->with(['certificates.retiredBy:id,name', 'latestMaintenance', 'decommissionedBy:id,name'])
            ->orderBy('name')
            ->orderBy('serial')
            ->get();

        $units = ToolUnit::query()->with('vehicleUnit')->get()
            ->sortBy(fn (ToolUnit $unit) => $unit->name, SORT_NATURAL)
            ->values();

        $availableUnits = VehicleUnit::query()
            ->whereNotIn('id', $units->pluck('vehicle_unit_id'))
            ->orderBy('economic_number')
            ->get(['id', 'economic_number', 'unit_type', 'brand', 'status', 'plate_number'])
            ->map(fn (VehicleUnit $vehicle) => [
                'id' => $vehicle->id,
                'name' => $vehicle->economic_number,
                'detail' => collect([$vehicle->unit_type, $vehicle->brand, $vehicle->plate_number])->filter()->implode(' · '),
                'status' => $vehicle->status,
            ]);

        return response()->json([
            'categories' => $categories->map->toFrontend()->values(),
            'tools' => $tools->map->toCatalog()->values(),
            'units' => $units->map->toFrontend()->values(),
            'availableUnits' => $availableUnits->values(),
            'permissions' => $this->permissions(),
        ]);
    }

    // ======================================================
    // CATEGORÍAS
    // ======================================================

    public function storeCategory(Request $request): JsonResponse
    {
        abort_unless(PermissionHelper::hasDirectPermission('gestionar_catalogo_toolroom'), 403, 'No tienes permiso para modificar el inventario.');

        $data = $request->validate([
            'name' => ['required', 'string', 'max:80', 'not_regex:/[()]/', Rule::unique('toolroom_categories', 'name')],
            'description' => ['nullable', 'string', 'max:160'],
            'icon' => ['required', 'string', 'max:60', 'regex:/^fa-[a-z0-9-]+$/'],
        ], [
            'name.unique' => 'Ya existe una categoría con ese nombre.',
            'name.not_regex' => 'El nombre no puede llevar paréntesis.',
        ]);

        $category = ToolCategory::create($data);

        return response()->json([
            'message' => "Categoría {$category->name} creada",
            'category' => $category->toFrontend(),
        ], 201);
    }

    /**
     * Edita nombre, descripción e ícono de una categoría.
     * Las herramientas se ligan por id (category_id), así que no se afecta nada más.
     */
    public function updateCategory(Request $request, ToolCategory $category): JsonResponse
    {
        abort_unless(PermissionHelper::hasDirectPermission('gestionar_catalogo_toolroom'), 403, 'No tienes permiso para modificar el inventario.');

        $data = $request->validate([
            'name' => ['required', 'string', 'max:80', 'not_regex:/[()]/', Rule::unique('toolroom_categories', 'name')->ignore($category->id)],
            'description' => ['nullable', 'string', 'max:160'],
            'icon' => ['required', 'string', 'max:60', 'regex:/^fa-[a-z0-9-]+$/'],
        ], [
            'name.unique' => 'Ya existe una categoría con ese nombre.',
            'name.not_regex' => 'El nombre no puede llevar paréntesis.',
        ]);

        $category->update($data);

        return response()->json([
            'message' => "Categoría {$category->name} actualizada",
            'category' => $category->toFrontend(),
        ]);
    }

    /** Elimina una categoría vacía (sin equipos). Con equipos no se puede: primero se mueven o eliminan. */
    public function destroyCategory(ToolCategory $category): JsonResponse
    {
        abort_unless(PermissionHelper::hasDirectPermission('gestionar_catalogo_toolroom'), 403, 'No tienes permiso para modificar el inventario.');

        $count = $category->tools()->count();
        if ($count) {
            throw ValidationException::withMessages([
                'category' => "La categoría tiene {$count} equipo(s): solo se puede eliminar cuando está vacía.",
            ]);
        }

        $name = $category->name;
        $category->delete();

        return response()->json(['message' => "Categoría {$name} eliminada"]);
    }

    // ======================================================
    // EQUIPOS
    // ======================================================

    public function storeTool(Request $request): JsonResponse
    {
        abort_unless(PermissionHelper::hasDirectPermission('gestionar_catalogo_toolroom'), 403, 'No tienes permiso para modificar el inventario.');

        $data = $this->validateTool($request);

        $tool = DB::transaction(function () use ($request, $data) {
            $status = $data['status'] ?? Tool::STATUS_AVAILABLE;
            $tool = Tool::create(array_merge($data['fields'], [
                'status' => $status,
                'location' => in_array($data['fields']['location'] ?? null, Tool::LOCATIONS, true)
                    ? $data['fields']['location'] : Tool::LOCATION_BASE,
            ], $this->decommissionFields($status, $data, null)));

            $this->storeManual($request, $tool);
            $this->storeSpec($request, $tool);

            return $tool;
        });

        return response()->json(['message' => "Equipo {$tool->name} S/N {$tool->serial} agregado", 'id' => $tool->id], 201);
    }

    /** Se usa POST (no PUT) porque puede llevar el manual y las especificaciones (PDF) en el mismo FormData */
    public function updateTool(Request $request, Tool $tool): JsonResponse
    {
        abort_unless(PermissionHelper::hasDirectPermission('gestionar_catalogo_toolroom'), 403, 'No tienes permiso para modificar el inventario.');

        $data = $this->validateTool($request, $tool);

        DB::transaction(function () use ($request, $data, $tool) {
            $fields = $data['fields'];

            // Estado: con solicitud abierta, En uso o En operación no se cambia desde aquí
            $locked = $tool->hasOpenMaintenance()
                || in_array($tool->status, [Tool::STATUS_IN_USE, Tool::STATUS_IN_OPERATION], true);
            $status = $locked ? $tool->status : ($data['status'] ?? $tool->status);
            if (! $locked && ! in_array($status, array_merge([$tool->status], Tool::CATALOG_STATUSES), true)) {
                throw ValidationException::withMessages(['status' => 'Ese estado no se puede elegir desde Inventario.']);
            }

            // Ubicación: si está en una unidad o en un servicio se cambia desde Ubicaciones / servicios
            if (in_array($tool->status, [Tool::STATUS_IN_USE, Tool::STATUS_IN_OPERATION], true)
                || ! in_array($fields['location'] ?? null, Tool::LOCATIONS, true)) {
                unset($fields['location']);
            } elseif ($tool->toolroom_unit_id) {
                $fields['toolroom_unit_id'] = null;   // salió de la unidad
            }

            $tool->update(array_merge($fields, ['status' => $status], $this->decommissionFields($status, $data, $tool)));
            $this->storeManual($request, $tool);
            $this->storeSpec($request, $tool);

            // Quitar el manual o las especificaciones (sin subir otro): se borra el archivo del servidor
            if ($request->boolean('remove_manual') && ! $request->hasFile('manual')) {
                $this->removeDocument($tool, 'manual');
            }
            if ($request->boolean('remove_spec') && ! $request->hasFile('spec')) {
                $this->removeDocument($tool, 'spec');
            }
        });

        return response()->json(['message' => "Equipo {$tool->name} S/N {$tool->serial} actualizado"]);
    }

    /** Valida el formulario del equipo y separa los campos de la tabla */
    private function validateTool(Request $request, ?Tool $tool = null): array
    {
        $outRule = Rule::requiredIf(fn () => $request->input('status') === Tool::STATUS_OUT
            && (! $tool || ! $tool->hasOpenMaintenance()));

        $data = $request->validate([
            'category_id' => ['required', 'integer', 'exists:toolroom_categories,id'],
            'name' => ['required', 'string', 'max:120'],
            'model' => ['nullable', 'string', 'max:120'],
            'serial' => ['required', 'string', 'max:120',
                Rule::unique('toolroom_tools', 'serial')
                    ->where(fn ($query) => $request->filled('model')
                        ? $query->where('model', $request->input('model'))
                        : $query->whereNull('model'))
                    ->ignore($tool?->id)],
            'supplier' => ['nullable', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:500'],
            'spec' => ['nullable', 'file', 'mimes:pdf', 'max:10240'],   // PDF de especificaciones
            'location' => ['nullable', 'string', 'max:120'],
            'status' => ['nullable', 'string', Rule::in(Tool::STATUSES)],
            'requires_certification' => ['required', 'boolean'],
            'manual' => ['nullable', 'file', 'mimes:pdf', 'max:102400'],   // hasta 100 MB
            'decommissioned_at' => ['nullable', 'date', $outRule],
            'decommission_reason' => ['nullable', 'string', 'max:200', $outRule],
            // Parámetros
            'runs_max' => ['nullable', 'integer', 'min:1'],
            'runs_warn' => ['nullable', 'integer', 'min:1'],
            'hours_max' => ['nullable', 'integer', 'min:1'],
            'hours_warn' => ['nullable', 'integer', 'min:1'],
            'pm2_months' => ['nullable', 'integer', 'between:1,60'],
            // Solo para herramientas que ya tuvieron PM2 antes del sistema (se captura a mano)
            'last_pm2' => ['nullable', 'date', 'before_or_equal:today'],
            'max_temp' => ['nullable', 'numeric', 'min:0'],
            'temp_unit' => ['nullable', Rule::in(['C', 'F'])],
            'h2s' => ['nullable', 'numeric', 'between:0,100'],
            'fishing' => ['nullable', 'boolean'],
            'max_pressure' => ['nullable', 'numeric', 'min:0'],
        ], [
            'serial.unique' => 'Ya existe un equipo con ese número de serie y modelo.',
            'decommissioned_at.required' => 'Captura la fecha de la baja.',
            'decommission_reason.required' => 'Captura el motivo de la baja.',
            'manual.mimes' => 'El manual debe ser PDF.',
            'manual.max' => 'El manual pesa más de 100 MB.',
            // "uploaded": PHP rechazó el archivo antes de llegar a Laravel (límite de subida del servidor)
            'manual.uploaded' => 'El manual no se pudo subir: el servidor rechazó el archivo por su tamaño (revisa upload_max_filesize de PHP).',
            'spec.uploaded' => 'El PDF de especificaciones no se pudo subir: el servidor rechazó el archivo por su tamaño (revisa upload_max_filesize de PHP).',
            'spec.mimes' => 'Las especificaciones deben ser PDF.',
            'spec.max' => 'El PDF de especificaciones pesa más de 10 MB.',
            'last_pm2.before_or_equal' => 'La fecha del último PM2 no puede ser futura.',
        ]);

        // Semáforo: el aviso necesita un máximo y debe ser menor
        foreach ([['runs_warn', 'runs_max', 'corridas'], ['hours_warn', 'hours_max', 'horas de uso']] as [$warn, $max, $label]) {
            if (isset($data[$warn]) && ! isset($data[$max])) {
                throw ValidationException::withMessages([$max => "Define el máximo de {$label} para usar el aviso."]);
            }
            if (isset($data[$warn], $data[$max]) && $data[$warn] >= $data[$max]) {
                throw ValidationException::withMessages([$warn => "El aviso de {$label} debe ser menor que el máximo."]);
            }
        }

        $fields = collect($data)->only([
            'category_id', 'name', 'model', 'serial', 'supplier', 'description', 'location',
            'requires_certification', 'runs_max', 'runs_warn', 'hours_max', 'hours_warn', 'pm2_months',
            'max_temp', 'h2s', 'fishing', 'max_pressure',
        ])->all();
        $fields['temp_unit'] = $data['temp_unit'] ?? 'C';
        // El último PM2 solo cambia si se capturó; si no, se respeta el que ya tiene
        if (! empty($data['last_pm2'])) {
            $fields['last_pm2'] = $data['last_pm2'];
        }

        return array_merge($data, ['fields' => $fields]);
    }

    /** Datos de la baja: cuándo, por qué y quién (solo en el Catálogo) */
    private function decommissionFields(string $status, array $data, ?Tool $tool): array
    {
        if ($status !== Tool::STATUS_OUT) {
            return ['decommissioned_at' => null, 'decommission_reason' => null, 'decommissioned_by' => null];
        }

        return [
            'decommissioned_at' => $data['decommissioned_at'] ?? $tool?->decommissioned_at ?? now()->toDateString(),
            'decommission_reason' => $data['decommission_reason'] ?? $tool?->decommission_reason,
            // Quien la dio de baja no cambia al editar otros datos
            'decommissioned_by' => $tool && $tool->status === Tool::STATUS_OUT && $tool->decommissioned_by
                ? $tool->decommissioned_by
                : auth()->id(),
        ];
    }

    private function storeManual(Request $request, Tool $tool): void
    {
        if (! $request->hasFile('manual')) {
            return;
        }

        $tool->loadMissing('category');
        $previous = $tool->manual_path;
        $file = $request->file('manual');

        $tool->update([
            'manual_path' => ToolRoomFiles::store($file, ToolRoomFiles::manualFolder($tool), 'manual'),
            'manual_name' => $file->getClientOriginalName(),
        ]);

        ToolRoomFiles::delete($previous);
    }

    /**
     * Elimina un equipo capturado por error, con sus certificados y documentos (PDF).
     * Si ya tiene solicitudes de mantenimiento NO se elimina (se perdería su historial):
     * en ese caso se marca como "Dado de baja".
     */
    public function destroyTool(Tool $tool): JsonResponse
    {
        abort_unless(PermissionHelper::hasDirectPermission('gestionar_catalogo_toolroom'), 403, 'No tienes permiso para modificar el inventario.');

        $requests = $tool->maintenances()->count();
        if ($requests) {
            throw ValidationException::withMessages([
                'tool' => "Tiene {$requests} solicitud(es) de mantenimiento en su historial y no se puede eliminar. Si ya no se usa, márcalo como Dado de baja.",
            ]);
        }
        if (in_array($tool->status, [Tool::STATUS_IN_USE, Tool::STATUS_IN_OPERATION], true)) {
            throw ValidationException::withMessages([
                'tool' => 'Está En uso o En operación: quítalo primero de su unidad o servicio.',
            ]);
        }

        $files = array_filter(array_merge(
            [$tool->manual_path, $tool->spec_path],
            $tool->certificates()->pluck('file_path')->all(),
        ));
        $label = "{$tool->name} S/N {$tool->serial}";

        // Los certificados y avisos del equipo se borran en cascada (llaves foráneas)
        DB::transaction(fn () => $tool->delete());

        foreach ($files as $path) {
            ToolRoomFiles::delete($path);
        }

        return response()->json(['message' => "Equipo {$label} eliminado"]);
    }

    /** Borra el manual o las especificaciones de un equipo ($type = manual | spec) */
    private function removeDocument(Tool $tool, string $type): void
    {
        $previous = $tool->{"{$type}_path"};
        if (! $previous) {
            return;
        }

        $tool->update(["{$type}_path" => null, "{$type}_name" => null]);
        ToolRoomFiles::delete($previous);
    }

    public function manual(Tool $tool): StreamedResponse
    {
        return ToolRoomFiles::response($tool->manual_path, $tool->manual_name);
    }

    /** PDF de especificaciones: reemplaza al anterior si ya tenía uno */
    private function storeSpec(Request $request, Tool $tool): void
    {
        if (! $request->hasFile('spec')) {
            return;
        }

        $tool->loadMissing('category');
        $previous = $tool->spec_path;
        $file = $request->file('spec');

        $tool->update([
            'spec_path' => ToolRoomFiles::store($file, ToolRoomFiles::specFolder($tool), 'especificaciones'),
            'spec_name' => $file->getClientOriginalName(),
        ]);

        ToolRoomFiles::delete($previous);
    }

    public function spec(Tool $tool): StreamedResponse
    {
        return ToolRoomFiles::response($tool->spec_path, $tool->spec_name);
    }

    // ======================================================
    // CERTIFICADOS
    // ======================================================

    /**
     * Agrega un certificado. Si "renueva" a otro activo, el anterior deja de contar
     * para el estado; si no, los dos quedan activos.
     */
    public function storeCertificate(Request $request, Tool $tool): JsonResponse
    {
        abort_unless(PermissionHelper::hasDirectPermission('gestionar_catalogo_toolroom'), 403, 'No tienes permiso para modificar el inventario.');

        $data = $request->validate([
            'file' => ['required', 'file', 'mimes:pdf', 'max:35840'],   // hasta 35 MB
            'issue_date' => ['required', 'date'],
            'expiry_date' => ['required', 'date', 'after_or_equal:issue_date'],
            'notes' => ['nullable', 'string', 'max:160'],
            'renews_id' => ['nullable', 'integer'],
        ], [
            'file.required' => 'Adjunta el PDF del certificado.',
            'file.mimes' => 'El certificado debe ser PDF.',
            'file.max' => 'El certificado pesa más de 35 MB.',
            'file.uploaded' => 'El certificado no se pudo subir: el servidor rechazó el archivo por su tamaño (revisa upload_max_filesize de PHP).',
            'expiry_date.after_or_equal' => 'El vencimiento no puede ser antes de la fecha del certificado.',
        ]);

        // Solo se renueva un certificado activo que está por vencer o ya venció
        $renewed = null;
        if (! empty($data['renews_id'])) {
            $renewed = $tool->certificates()->whereKey($data['renews_id'])->first();
            if (! $renewed || ! $renewed->isActive()) {
                throw ValidationException::withMessages(['renews_id' => 'Ese certificado ya no está activo.']);
            }
            if (! $renewed->isRenewable()) {
                throw ValidationException::withMessages(['renews_id' => 'Solo se pueden renovar certificados por vencer o vencidos.']);
            }
        }

        $certificate = DB::transaction(function () use ($request, $data, $tool, $renewed) {
            $tool->loadMissing('category');
            $file = $request->file('file');

            $certificate = $tool->certificates()->create([
                'file_path' => ToolRoomFiles::store($file, ToolRoomFiles::certificateFolder($tool), 'certificado'),
                'file_name' => $file->getClientOriginalName(),
                'issue_date' => $data['issue_date'],
                'expiry_date' => $data['expiry_date'],
                'notes' => $data['notes'] ?? null,
                'created_by' => auth()->id(),
            ]);

            $renewed?->update(['renewed_by_id' => $certificate->id]);

            return $certificate;
        });

        return response()->json(['message' => 'Certificado guardado', 'id' => $certificate->id], 201);
    }

    /**
     * Retira un certificado activo que ya no se va a renovar: deja de contar para el
     * estado del equipo y queda en el historial con la fecha, el motivo y quién lo retiró.
     */
    public function retireCertificate(Request $request, ToolCertificate $certificate): JsonResponse
    {
        abort_unless(PermissionHelper::hasDirectPermission('gestionar_catalogo_toolroom'), 403, 'No tienes permiso para modificar el inventario.');

        $data = $request->validate([
            'reason' => ['required', 'string', 'max:200'],
        ], [
            'reason.required' => 'Escribe el motivo por el que se retira.',
        ]);

        if (! $certificate->isActive()) {
            throw ValidationException::withMessages(['certificate' => 'Ese certificado ya no está activo.']);
        }

        $certificate->update([
            'retired_at' => now()->toDateString(),
            'retire_reason' => trim($data['reason']),
            'retired_by' => auth()->id(),
        ]);

        return response()->json(['message' => "Certificado {$certificate->file_name} retirado"]);
    }

    public function certificateFile(ToolCertificate $certificate): StreamedResponse
    {
        return ToolRoomFiles::response($certificate->file_path, $certificate->file_name);
    }

    // ======================================================
    // UBICACIONES (unidades)
    // ======================================================

    /** Agrega una unidad de ves_units a la lista de Ubicaciones */
    public function storeUnit(Request $request): JsonResponse
    {
        abort_unless(PermissionHelper::hasDirectPermission('gestionar_ubicaciones_toolroom'), 403, 'No tienes permiso para gestionar Ubicaciones.');

        $data = $request->validate([
            'vehicle_unit_id' => ['required', 'integer', 'exists:ves_units,id', Rule::unique('toolroom_units', 'vehicle_unit_id')],
        ], [
            'vehicle_unit_id.unique' => 'Esa unidad ya está en Ubicaciones.',
        ]);

        $unit = ToolUnit::create($data + ['added_by' => auth()->id()])->load('vehicleUnit');

        return response()->json(['message' => "Unidad {$unit->name} agregada", 'unit' => $unit->toFrontend()], 201);
    }

    /** Quita una unidad de Ubicaciones (solo si ya no tiene herramientas) */
    public function destroyUnit(ToolUnit $unit): JsonResponse
    {
        abort_unless(PermissionHelper::hasDirectPermission('gestionar_ubicaciones_toolroom'), 403, 'No tienes permiso para gestionar Ubicaciones.');

        if ($unit->tools()->exists()) {
            throw ValidationException::withMessages(['unit' => 'La unidad todavía tiene herramientas: quítalas primero.']);
        }

        $name = $unit->load('vehicleUnit')->name;
        $unit->delete();

        return response()->json(['message' => "Unidad {$name} quitada de Ubicaciones"]);
    }

    /**
     * Asigna la herramienta a una unidad (queda "En uso") o la quita (regresa a Base VES, "Disponible").
     */
    public function updateLocation(Request $request, Tool $tool): JsonResponse
    {
        abort_unless(PermissionHelper::hasDirectPermission('gestionar_ubicaciones_toolroom'), 403, 'No tienes permiso para gestionar Ubicaciones.');

        $data = $request->validate([
            'unit_id' => ['nullable', 'integer', 'exists:toolroom_units,id'],
        ]);

        // Quitar de la unidad
        if (empty($data['unit_id'])) {
            $from = $tool->location;
            $tool->update([
                'toolroom_unit_id' => null,
                'location' => Tool::LOCATION_BASE,
                'status' => $tool->status === Tool::STATUS_IN_USE ? Tool::STATUS_AVAILABLE : $tool->status,
            ]);

            return response()->json(['message' => "{$tool->name} S/N {$tool->serial} salió de {$from} y regresó a Base VES"]);
        }

        // Agregar a una unidad: solo Disponible o En uso (se mueve de otra unidad)
        if (! in_array($tool->status, [Tool::STATUS_AVAILABLE, Tool::STATUS_IN_USE], true)) {
            throw ValidationException::withMessages(['tool' => "La herramienta está {$tool->status}: no se puede asignar a una unidad."]);
        }

        $unit = ToolUnit::with('vehicleUnit')->findOrFail($data['unit_id']);
        $tool->update([
            'toolroom_unit_id' => $unit->id,
            'location' => $unit->name,
            'status' => Tool::STATUS_IN_USE,
        ]);

        return response()->json(['message' => "{$tool->name} S/N {$tool->serial} agregada a {$unit->name}"]);
    }

    /** Permisos del Catálogo para mostrar u ocultar botones en la vista */
    private function permissions(): array
    {
        $names = PermissionHelper::getDirectPermissions();

        return [
            'catalog' => in_array('gestionar_catalogo_toolroom', $names, true),
            'locations' => in_array('gestionar_ubicaciones_toolroom', $names, true),
        ];
    }
}
