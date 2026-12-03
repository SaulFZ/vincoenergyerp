<?php

namespace App\Http\Controllers\Systems\UserManagement;

use App\Http\Controllers\Controller;
use App\Models\Auth\Permission;
use App\Models\Auth\Role;
use App\Models\Auth\User;
use App\Models\Employee;
use App\Models\EmployeeCard;
use App\Models\Systems\UserManagement\UserPermission;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class UserManagementController extends Controller
{
    /**
     * Catálogo único de módulos y submódulos del ERP.
     * - La vista lo usa para pintar las tarjetas de "Accesos por módulo".
     * - El JS lo usa para nombres, íconos y para agrupar los permisos directos
     *   (Permission::system_name debe coincidir con la clave del módulo).
     * Para agregar un módulo/submódulo nuevo, solo se edita aquí.
     */
    public const MODULES = [
        'administration' => [
            'label'       => 'Administración',
            'icon'        => 'fa-cogs',
            'permissions' => [
                'expense-claims' => 'Gestión de reembolsos',
            ],
        ],
        'qhse' => [
            'label'       => 'QHSE',
            'icon'        => 'fa-shield-alt',
            'permissions' => [
                'management' => 'VesDrive (Gerenciamiento de viajes)',
                'vescap'     => 'VESCAP',
                'incidents'  => 'Incidencias',
                'auditorias' => 'Auditorías',
            ],
        ],
        'ventas' => [
            'label'       => 'Ventas',
            'icon'        => 'fa-chart-line',
            'permissions' => [
                'clientes'      => 'Clientes',
                'cotizaciones'  => 'Cotizaciones',
                'oportunidades' => 'Oportunidades',
            ],
        ],
        'rh' => [
            'label'       => 'Recursos Humanos',
            'icon'        => 'fa-users',
            'permissions' => [
                'orgmanagement' => 'Altas de empleados',
                'loadchart'     => 'L&O Chart',
            ],
        ],
        'systems' => [
            'label'       => 'Sistemas',
            'icon'        => 'fa-laptop-code',
            'permissions' => [
                'user-management' => 'Gestión de usuarios',
                'inventory-it'    => 'Inventario TI',
                'tickets'         => 'Gestión de tickets',
            ],
        ],
        'suministro' => [
            'label'       => 'Suministro',
            'icon'        => 'fa-truck',
            'permissions' => [
                'pedidos' => 'Pedidos',
            ],
        ],
        'operations' => [
            'label'       => 'Operaciones',
            'icon'        => 'fa-industry',
            'permissions' => [
                'sgc'   => 'SGC VES',
                'fleet' => 'Flota VES (Unidades y Cabinas)',
            ],
        ],
        'laboratory' => [
            'label'       => 'Laboratorio',
            'icon'        => 'fa-flask',
            'permissions' => [
                'toolroom' => 'Tool Room',
            ],
        ],
        'almacen' => [
            'label'       => 'Almacén',
            'icon'        => 'fa-warehouse',
            'permissions' => [
                'inventario' => 'Inventario',
            ],
        ],
        'geociencias' => [
            'label'       => 'Geociencias',
            'icon'        => 'fa-globe-americas',
            'permissions' => [
                'exploraciones' => 'Exploraciones',
                'analisis'      => 'Análisis',
            ],
        ],
    ];

    // =================================================================
    // VISTA + LISTADO DE USUARIOS
    // =================================================================

    public function index(Request $request)
    {
        if ($request->expectsJson() || $request->ajax()) {
            $users = User::with([
                'permissions',
                'employee',
                'role',
                'directPermissions',
            ])
                ->orderBy('id') // del primer usuario registrado al último
                ->get()
                ->map(function ($user) {
                    return [
                        'id'                 => $user->id,
                        'name'               => $user->name,
                        'username'           => $user->username,
                        'email'              => $user->email,
                        'status'             => $user->status ?? 'inactive',
                        'employee_id'        => $user->employee_id,
                        'employee_name'      => $user->employee?->full_name,
                        'employee_photo'     => $user->employee?->photo,
                        'role_id'            => $user->role_id,
                        'role_name'          => $user->role?->name,
                        'permissions'        => $user->permissions,
                        'direct_permissions' => $user->directPermissions->map(fn ($perm) => [
                            'id'           => $perm->id,
                            'name'         => $perm->name,
                            'display_name' => $perm->display_name,
                            'system_name'  => $perm->system_name,
                        ])->values(),
                        'created_at'         => $user->created_at,
                        'updated_at'         => $user->updated_at,
                    ];
                });

            return response()->json([
                'success' => true,
                'users'   => $users,
            ]);
        }

        // La vista no consulta usuarios: el JS los carga por fetch.
        return view('modules.systems.user-management.users', [
            'roles'   => Role::getRolesForSelect(),
            'modules' => self::MODULES,
        ]);
    }

    public function searchEmployees(Request $request)
    {
        $query = trim((string) $request->input('query'));

        if ($query === '') {
            return response()->json([]);
        }

        $employees = Employee::query()
            ->where(function ($q) use ($query) {
                $q->where('full_name', 'like', '%' . $query . '%')
                  ->orWhere('employee_number', 'like', '%' . $query . '%');
            })
            ->orderBy('full_name')
            ->limit(10)
            ->get(['id', 'full_name', 'employee_number', 'position', 'photo']);

        return response()->json($employees);
    }

    // =================================================================
    // CRUD
    // =================================================================

    public function store(Request $request)
    {
        $validated = validator($request->all(), $this->rules(), $this->messages())->validate();

        DB::beginTransaction();
        try {
            $user = User::create([
                'name'        => $validated['name'],
                'username'    => $validated['username'],
                'email'       => $validated['email'],
                'password'    => Hash::make($validated['password']),
                'status'      => $validated['status'],
                'employee_id' => $validated['employee_id'] ?? null,
                'role_id'     => $validated['role_id'],
            ]);

            $employee = $this->syncEmployeePhoto($request, $user->employee_id);

            UserPermission::updatePermissions(
                $user->id,
                $this->formatPermissionsForStorage($validated['permissions'] ?? [])
            );

            $user->directPermissions()->sync($validated['direct_permissions'] ?? []);

            DB::commit();

            return response()->json([
                'success'        => true,
                'message'        => 'Usuario y permisos guardados correctamente',
                'user'           => $user,
                'employee_photo' => $employee?->photo,
            ]);
        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json([
                'success' => false,
                'message' => 'Error al guardar el usuario: ' . $e->getMessage(),
            ], 500);
        }
    }

    public function update(Request $request, $id)
    {
        $validated = validator($request->all(), $this->rules($id), $this->messages())->validate();

        DB::beginTransaction();
        try {
            $user              = User::findOrFail($id);
            $user->name        = $validated['name'];
            $user->username    = $validated['username'];
            $user->email       = $validated['email'];
            $user->status      = $validated['status'];
            $user->employee_id = $validated['employee_id'] ?? null;
            $user->role_id     = $validated['role_id'];

            if (! empty($validated['password'])) {
                $user->password = Hash::make($validated['password']);
            }

            $user->save();

            $employee = $this->syncEmployeePhoto(
                $request,
                $user->employee_id,
                $request->input('remove_photo') === '1'
            );

            UserPermission::updatePermissions(
                $user->id,
                $this->formatPermissionsForStorage($validated['permissions'] ?? [])
            );

            $user->directPermissions()->sync($validated['direct_permissions'] ?? []);

            DB::commit();

            return response()->json([
                'success'        => true,
                'message'        => 'Usuario y permisos actualizados correctamente',
                'user'           => $user,
                'employee_photo' => $employee?->photo,
            ]);
        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json([
                'success' => false,
                'message' => 'Error al actualizar el usuario: ' . $e->getMessage(),
            ], 500);
        }
    }

    public function destroy($id)
    {
        if ((int) $id === (int) auth()->id()) {
            return response()->json([
                'success' => false,
                'message' => 'No puedes eliminar tu propio usuario.',
            ], 422);
        }

        DB::beginTransaction();
        try {
            $user = User::findOrFail($id);
            UserPermission::where('user_id', $id)->delete();
            $user->directPermissions()->detach();
            $user->delete();
            DB::commit();

            return response()->json([
                'success' => true,
                'message' => 'Usuario eliminado correctamente',
            ]);
        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json([
                'success' => false,
                'message' => 'Error al eliminar el usuario: ' . $e->getMessage(),
            ], 500);
        }
    }

    // =================================================================
    // CATÁLOGOS (AJAX)
    // =================================================================

    /**
     * Permisos directos. Se incluye system_name para que el JS los agrupe por módulo.
     */
    public function getPermissions()
    {
        $permissions = Permission::query()
            ->orderBy('system_name')
            ->orderBy('name')
            ->get()
            ->map(fn ($permission) => [
                'id'           => $permission->id,
                'name'         => $permission->name,
                'display_name' => $permission->display_name,
                'description'  => $permission->description,
                'system_name'  => $permission->system_name,
            ]);

        return response()->json([
            'success'     => true,
            'permissions' => $permissions,
        ]);
    }

    public function getRoles()
    {
        return response()->json([
            'success' => true,
            'roles'   => Role::getRolesForSelect(),
        ]);
    }

    public function getEmployeePhoto($path)
    {
        if (request()->hasSession()) {
            request()->session()->save();
        }

        if (! Storage::disk('public')->exists($path)) {
            abort(404, 'Imagen no encontrada.');
        }

        return response()->file(Storage::disk('public')->path($path), [
            'Cache-Control' => 'public, max-age=2592000',
        ]);
    }

    // =================================================================
    // CREDENCIALES QR DE EMPLEADOS
    // =================================================================

    /**
     * Vista HTML del directorio de credenciales QR.
     * No consulta empleados: el JS los carga desde employeeCardsData().
     */
    public function employeeCards()
    {
        return view('modules.systems.user-management.employee-cards');
    }

    /**
     * JSON del directorio de credenciales QR.
     * Solo lectura: 2 consultas fijas, sin importar cuántos empleados haya.
     */
    public function employeeCardsData()
    {
        $employees = Employee::query()
            ->select(['id', 'full_name', 'employee_number', 'position', 'employment_status'])
            ->orderBy('full_name')
            ->get();

        $cards = EmployeeCard::query()
            ->select(['id', 'employee_id', 'token', 'is_active'])
            ->whereIn('employee_id', $employees->pluck('id'))
            ->get()
            ->keyBy('employee_id');

        $data = $employees->map(function ($employee) use ($cards) {
            $card = $cards->get($employee->id);

            return [
                'id'                => $employee->id,
                'full_name'         => $employee->full_name,
                'employee_number'   => $employee->employee_number,
                'position'          => $employee->position,
                'employment_status' => $employee->employment_status ?? 'active',
                'qr_token'          => $card?->token,
                'qr_enabled'        => (bool) ($card?->is_active ?? false),
            ];
        })->values();

        return response()->json([
            'success'   => true,
            'employees' => $data,
        ]);
    }

    /**
     * Genera (o regenera) el token QR del empleado.
     * Al regenerar, el token anterior deja de funcionar.
     */
    public function generateQr(Employee $employee)
    {
        try {
            $card = EmployeeCard::firstOrNew(['employee_id' => $employee->id]);

            $card->token          = Str::random(40);
            $card->visible_fields = $card->visible_fields ?: EmployeeCard::DEFAULT_FIELDS;
            $card->is_active      = true;
            $card->save();

            return response()->json([
                'success'    => true,
                'message'    => 'Código QR generado correctamente',
                'qr_token'   => $card->token,
                'qr_enabled' => true,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Error al generar el QR: ' . $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Activa o pausa la tarjeta QR del empleado.
     */
    public function toggleQr(Employee $employee)
    {
        $card = EmployeeCard::where('employee_id', $employee->id)->first();

        if (! $card || ! $card->token) {
            return response()->json([
                'success' => false,
                'message' => 'El empleado no tiene QR generado.',
            ], 404);
        }

        try {
            $card->is_active = ! $card->is_active;
            $card->save();

            return response()->json([
                'success'    => true,
                'message'    => $card->is_active ? 'QR activado' : 'QR pausado',
                'qr_token'   => $card->token,
                'qr_enabled' => (bool) $card->is_active,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Error al cambiar el estado del QR: ' . $e->getMessage(),
            ], 500);
        }
    }

    // =================================================================
    // HELPERS PRIVADOS
    // =================================================================

    /**
     * Reglas compartidas entre store y update.
     */
    private function rules($id = null): array
    {
        return [
            'name'                 => 'required|string|max:255',
            'username'             => 'required|string|max:255|unique:users,username' . ($id ? ',' . $id : ''),
            'email'                => 'required|email|max:255|unique:users,email' . ($id ? ',' . $id : ''),
            'password'             => ($id ? 'nullable' : 'required') . '|string|min:8',
            'status'               => 'required|in:active,inactive',
            'employee_id'          => 'nullable|exists:employees,id',
            'role_id'              => 'required|exists:roles,id',
            'permissions'          => 'nullable|array',
            'permissions.*'        => 'array',
            'direct_permissions'   => 'sometimes|array',
            'direct_permissions.*' => 'exists:permissions,id',
            'photo'                => 'nullable|image|mimes:jpeg,png,jpg,webp|max:10240',
        ];
    }

    private function messages(): array
    {
        return [
            'username.unique'   => 'Ese nombre de usuario ya está registrado.',
            'email.unique'      => 'Ese correo ya está registrado.',
            'password.required' => 'La contraseña es obligatoria para usuarios nuevos.',
            'password.min'      => 'La contraseña debe tener al menos 8 caracteres.',
            'role_id.required'  => 'Selecciona un rol.',
            'photo.max'         => 'La foto no debe superar 10 MB.',
        ];
    }

    /**
     * Sube, reemplaza o quita la foto del empleado vinculado.
     */
    private function syncEmployeePhoto(Request $request, $employeeId, bool $remove = false): ?Employee
    {
        if (! $employeeId) {
            return null;
        }

        $employee = Employee::find($employeeId);
        if (! $employee) {
            return null;
        }

        if ($request->hasFile('photo')) {
            $file = $request->file('photo');
            $this->deleteOldPhoto($employee->photo);

            $fileName = Str::slug($employee->employee_number) . '_' . time() . '.' . $file->getClientOriginalExtension();
            $employee->photo = $file->storeAs('rh/employees/photos', $fileName, 'public');
            $employee->save();
        } elseif ($remove) {
            $this->deleteOldPhoto($employee->photo);
            $employee->photo = null;
            $employee->save();
        }

        return $employee;
    }

    /**
     * Convierte permissions[modulo][submodulo]=1 en ['modulo' => ['submodulo', ...]].
     * Solo acepta módulos y submódulos que existen en el catálogo.
     */
    private function formatPermissionsForStorage(array $permissions): array
    {
        $formatted = [];

        foreach ($permissions as $module => $modulePermissions) {
            if (! isset(self::MODULES[$module]) || ! is_array($modulePermissions)) {
                continue;
            }

            $allowed = array_keys(self::MODULES[$module]['permissions']);
            $granted = [];

            foreach ($modulePermissions as $permission => $value) {
                if ($value && in_array($permission, $allowed, true)) {
                    $granted[] = $permission;
                }
            }

            if ($granted) {
                $formatted[$module] = $granted;
            }
        }

        return $formatted;
    }

    private function deleteOldPhoto($photoPath): void
    {
        if ($photoPath && Storage::disk('public')->exists($photoPath)) {
            Storage::disk('public')->delete($photoPath);
        }
    }
}
