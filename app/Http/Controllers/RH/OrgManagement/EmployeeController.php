<?php

namespace App\Http\Controllers\RH\OrgManagement;

use App\Http\Controllers\Controller;
use App\Models\Employee;
use App\Models\RH\OrgManagement\Area;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class EmployeeController extends Controller
{
    /** Mensajes en español para los errores que el usuario puede corregir */
    private const MESSAGES = [
        'employee_number.required' => 'El número de empleado es obligatorio.',
        'employee_number.unique'   => 'Ese número de empleado ya está registrado.',
        'employee_number.max'      => 'El número de empleado no puede pasar de 50 caracteres.',
        'birth_date.date_format'   => 'La fecha de nacimiento debe tener el formato dd/mm/aaaa.',
        'hire_date.date_format'    => 'La fecha de ingreso debe tener el formato dd/mm/aaaa.',
        'personal_email.email'     => 'El correo personal no es válido.',
        'photo.image'              => 'La foto debe ser una imagen.',
        'photo.max'                => 'La foto no puede pesar más de 2 MB.',
    ];

    /**
     * Página de Altas de Empleados.
     * Manda la lista y las áreas dentro de la página: la tabla se pinta
     * al abrir, sin esperar una segunda petición.
     */
    public function index()
    {
        return view('modules.rh.orgmanagement.employees', [
            'bootstrap' => [
                'employees' => $this->employeesList(),
                'areas'     => $this->areasList(),
            ],
        ]);
    }

    /** Lista de empleados (se usa para recargar después de guardar) */
    public function getData(Request $request)
    {
        if ($request->query('with') === 'areas') {
            return response()->json([
                'employees' => $this->employeesList(),
                'areas'     => $this->areasList(),
            ]);
        }

        return response()->json($this->employeesList());
    }

    /**
     * Se conserva por compatibilidad. La vista ya no lo pide:
     * jefes, puestos y títulos se sacan de la lista de empleados.
     */
    public function getCreateData()
    {
        return response()->json(['areas' => $this->areasList()]);
    }

    /**
     * Empleados con sus relaciones mínimas.
     * De área, departamento y jefe se trae únicamente id y nombre
     * (antes venía el registro completo de cada uno).
     */
    private function employeesList()
    {
        return Employee::query()
            ->select('employees.*')
            ->with([
                'area:id,name',
                'department:id,name',
                'manager:id,full_name,employee_number',
            ])
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->get();
    }

    /** Áreas activas con sus departamentos (solo id y nombre) */
    private function areasList()
    {
        return Area::query()
            ->select('id', 'name')
            ->where('is_active', true)
            ->with('departments:id,name,area_id')
            ->orderBy('name')
            ->get();
    }

    public function store(Request $request)
    {
        $this->normalizeEmployeeNumber($request);

        $request->validate([
            'employee_number'    => 'required|string|max:50|unique:employees,employee_number',
            'first_name'         => 'required|string|max:255',
            'first_surname'      => 'required|string|max:255',
            'gender'             => 'required|in:Masculino,Femenino,M,F',
            'birth_date'         => 'required|date_format:d/m/Y',
            'nationality'        => 'required|string',
            'second_nationality' => 'nullable|string',
            'position'           => 'required|string|max:255',
            'job_title'          => 'nullable|string|max:255',
            'hire_date'          => 'required|date_format:d/m/Y',
            'employment_status'  => 'required|in:active,inactive',
            'area_id'            => 'required|exists:areas,id',
            'department_id'      => 'nullable|exists:departments,id',
            'manager_id'         => 'nullable|exists:employees,id',
            'phone'              => 'nullable|string|max:20',
            'personal_email'     => 'nullable|email|max:255',
            'photo'              => 'nullable|image|mimes:jpeg,png,jpg,webp|max:2048',
        ], self::MESSAGES);

        try {
            DB::beginTransaction();

            $data = $request->except(['photo', 'birth_date', 'hire_date', 'second_nationality', '_token']);

            $data['gender']      = $this->normalizeGender($request->gender);
            $data['nationality'] = implode(', ', array_filter([$request->nationality, $request->second_nationality]));
            $data['full_name']   = implode(' ', array_filter([
                $request->first_name, $request->second_name,
                $request->first_surname, $request->second_surname,
            ]));
            $data['birth_date'] = Carbon::createFromFormat('d/m/Y', $request->birth_date)->format('Y-m-d');
            $data['hire_date']  = Carbon::createFromFormat('d/m/Y', $request->hire_date)->format('Y-m-d');

            if ($request->hasFile('photo')) {
                $data['photo'] = $this->storePhoto($request, $data['employee_number']);
            }

            $employee = Employee::create($data);
            DB::commit();

            return response()->json([
                'success'  => true,
                'message'  => 'Empleado registrado correctamente.',
                'employee' => $employee->load(['area', 'department', 'manager']),
            ]);
        } catch (\Throwable $e) {
            DB::rollBack();
            Log::error('Error al registrar empleado: ' . $e->getMessage());

            return response()->json(['success' => false, 'message' => 'Error al guardar: ' . $e->getMessage()], 500);
        }
    }

    public function show($id)
    {
        // Si no existe, Laravel responde 404 solo
        return response()->json(Employee::with(['area', 'department', 'manager'])->findOrFail($id));
    }

    public function update(Request $request, $id)
    {
        $employee = Employee::findOrFail($id);

        $this->normalizeEmployeeNumber($request);

        // Va fuera del try: así un error de validación responde 422 con los campos,
        // en lugar de convertirse en un 500 genérico
        $request->validate([
            // Se puede cambiar, pero no a uno que ya tenga otro empleado
            'employee_number'    => [
                'sometimes', 'required', 'string', 'max:50',
                Rule::unique('employees', 'employee_number')->ignore($employee->id),
            ],
            'first_name'         => 'sometimes|required|string|max:255',
            'first_surname'      => 'sometimes|required|string|max:255',
            'gender'             => 'sometimes|required|in:Masculino,Femenino,M,F',
            'birth_date'         => 'sometimes|required|date_format:d/m/Y',
            'nationality'        => 'sometimes|required|string',
            'second_nationality' => 'nullable|string',
            'position'           => 'sometimes|required|string|max:255',
            'job_title'          => 'nullable|string|max:255',
            'hire_date'          => 'sometimes|required|date_format:d/m/Y',
            'employment_status'  => 'sometimes|required|in:active,inactive',
            'area_id'            => 'sometimes|required|exists:areas,id',
            'department_id'      => 'nullable|exists:departments,id',
            'manager_id'         => [
                'nullable', 'exists:employees,id',
                Rule::notIn([$employee->id]), // no puede ser su propio jefe
            ],
            'phone'              => 'nullable|string|max:20',
            'personal_email'     => 'nullable|email|max:255',
            'photo'              => 'nullable|image|mimes:jpeg,png,jpg,webp|max:2048',
        ], self::MESSAGES + ['manager_id.not_in' => 'Un empleado no puede ser su propio jefe directo.']);

        try {
            DB::beginTransaction();

            $data = $request->except(['photo', '_method', '_token', 'second_nationality', 'birth_date', 'hire_date']);

            if ($request->has('gender')) {
                $data['gender'] = $this->normalizeGender($request->gender);
            }

            if ($request->has('nationality')) {
                $data['nationality'] = implode(', ', array_filter([$request->nationality, $request->second_nationality]));
            }

            if ($request->filled('birth_date')) {
                $data['birth_date'] = Carbon::createFromFormat('d/m/Y', $request->birth_date)->format('Y-m-d');
            }

            if ($request->filled('hire_date')) {
                $data['hire_date'] = Carbon::createFromFormat('d/m/Y', $request->hire_date)->format('Y-m-d');
            }

            if ($request->hasAny(['first_name', 'second_name', 'first_surname', 'second_surname'])) {
                $data['full_name'] = implode(' ', array_filter([
                    $request->input('first_name', $employee->first_name),
                    $request->input('second_name', $employee->second_name),
                    $request->input('first_surname', $employee->first_surname),
                    $request->input('second_surname', $employee->second_surname),
                ]));
            }

            if ($request->hasFile('photo')) {
                if ($employee->photo && Storage::disk('public')->exists($employee->photo)) {
                    Storage::disk('public')->delete($employee->photo);
                }

                // El nombre del archivo usa el número nuevo si se cambió
                $data['photo'] = $this->storePhoto($request, $data['employee_number'] ?? $employee->employee_number);
            }

            $employee->update($data);
            DB::commit();

            return response()->json([
                'success'  => true,
                'message'  => 'Empleado actualizado correctamente.',
                'employee' => $employee->load(['area', 'department', 'manager']),
            ]);
        } catch (\Throwable $e) {
            DB::rollBack();
            Log::error('Error al actualizar empleado: ' . $e->getMessage());

            return response()->json(['success' => false, 'message' => 'Error al actualizar: ' . $e->getMessage()], 500);
        }
    }

    public function destroy($id)
    {
        $employee = Employee::findOrFail($id);

        try {
            $employee->update(['employment_status' => 'inactive']);

            return response()->json([
                'success' => true,
                'message' => 'Empleado desactivado correctamente.',
            ]);
        } catch (\Throwable $e) {
            Log::error('Error al desactivar empleado: ' . $e->getMessage());

            return response()->json([
                'success' => false,
                'message' => 'Error al desactivar: ' . $e->getMessage(),
            ], 500);
        }
    }

    /* ------------------------------------------------------------------
       Ayudantes
    ------------------------------------------------------------------ */

    /** Número de empleado sin espacios a los lados y en mayúsculas (VIN-001) */
    private function normalizeEmployeeNumber(Request $request): void
    {
        if ($request->has('employee_number') && is_string($request->employee_number)) {
            $request->merge(['employee_number' => mb_strtoupper(trim($request->employee_number))]);
        }
    }

    private function normalizeGender(?string $gender): ?string
    {
        return match ($gender) {
            'M'     => 'Masculino',
            'F'     => 'Femenino',
            default => $gender,
        };
    }

    private function storePhoto(Request $request, string $employeeNumber): string
    {
        $file        = $request->file('photo');
        $cleanNumber = strtolower(preg_replace('/[^A-Za-z0-9]/', '', $employeeNumber));
        $filename    = $cleanNumber . '_' . time() . '.' . $file->getClientOriginalExtension();

        return $file->storeAs('rh/employees/photos', $filename, 'public');
    }
}
