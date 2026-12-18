<?php

use Illuminate\Support\Facades\Route;

/* CONTROLADORES GENERALES Y NÚCLEO (CORE) */
use App\Http\Controllers\Auth\LoginController;
use App\Http\Controllers\Core\MediaController;

/* CONTROLADORES DE ADMINISTRACIÓN */
/* Módulo: Expense Claims */
use App\Http\Controllers\Administration\ExpenseClaims\AccountsPayableController;
use App\Http\Controllers\Administration\ExpenseClaims\CfdiController;
use App\Http\Controllers\Administration\ExpenseClaims\ExpenseAdvanceController;
use App\Http\Controllers\Administration\ExpenseClaims\ExpenseClaimsStatisticsController;
use App\Http\Controllers\Administration\ExpenseClaims\ExpenseSettingsController;
use App\Http\Controllers\Administration\ExpenseClaims\FslNodeController;
use App\Http\Controllers\Administration\ExpenseClaims\ReimbursementController;
use App\Http\Controllers\Administration\ExpenseClaims\ReimbursementQueryController;
use App\Http\Controllers\Administration\ExpenseClaims\ReimbursementStatusController;
use App\Http\Controllers\Administration\ExpenseClaims\ReimbursementStoreController;
use App\Http\Controllers\Administration\ExpenseClaims\SatRequestsController;

/* CONTROLADORES DE OPERACIONES */

/* Módulo: FLEET */
use App\Http\Controllers\Operations\Fleet\FleetController;

/* Módulo: ECP */
use App\Http\Controllers\Operations\Ecp\EcpCertificationController;
// Etapa backend:
// use App\Http\Controllers\Operations\Ecp\EcpCertificationQueryController;
// use App\Http\Controllers\Operations\Ecp\EcpCertificationStoreController;
// use App\Http\Controllers\Operations\Ecp\EcpCertificationStatusController;


/* CONTROLADORES DE LABORATORIO */
/* Módulo: Tool Room */
use App\Http\Controllers\Laboratory\ToolRoom\ToolMaintenanceController;
use App\Http\Controllers\Laboratory\ToolRoom\ToolMaintenanceQueryController;
use App\Http\Controllers\Laboratory\ToolRoom\ToolMaintenanceStatusController;
use App\Http\Controllers\Laboratory\ToolRoom\ToolMaintenanceStoreController;
use App\Http\Controllers\Laboratory\ToolRoom\ToolCatalogController;
use App\Http\Controllers\Laboratory\ToolRoom\ToolReportController;

/* CONTROLADORES DE QHSE */
/* Módulo: Incidents */
use App\Http\Controllers\Qhse\Incidents\IncidentController;

/* Módulo: Management */
use App\Http\Controllers\Qhse\Management\DriverLicenseController;
use App\Http\Controllers\Qhse\Management\JourneyController;
use App\Http\Controllers\Qhse\Management\JourneyQueryController;
use App\Http\Controllers\Qhse\Management\JourneyStatusController;
use App\Http\Controllers\Qhse\Management\JourneyStoreController;
use App\Http\Controllers\Qhse\Management\StatsController;

/* CONTROLADORES DE RECURSOS HUMANOS (RH) */
/* Módulo: Load Chart */
use App\Http\Controllers\RH\LoadChart\ApprovalController;
use App\Http\Controllers\RH\LoadChart\AssignmentController;
use App\Http\Controllers\RH\LoadChart\CalendarController;
use App\Http\Controllers\RH\LoadChart\EmployeeVacationBalanceController;
use App\Http\Controllers\RH\LoadChart\FieldBonusController;
use App\Http\Controllers\RH\LoadChart\FortnightlyConfigController;
use App\Http\Controllers\RH\LoadChart\HistoryController;
use App\Http\Controllers\RH\LoadChart\InfoServicesController;
use App\Http\Controllers\RH\LoadChart\SquadController;
use App\Http\Controllers\RH\LoadChart\StatsLoadController;

/* Módulo: Org Management */
use App\Http\Controllers\RH\OrgManagement\EmployeeController;

/* CONTROLADORES DE SISTEMAS */
/* Módulo: Inventory IT */
use App\Http\Controllers\Systems\InventoryIt\InventoryitController;
use App\Http\Controllers\Systems\InventoryIt\EquipmentController;
use App\Http\Controllers\Systems\InventoryIt\EquipmentAssignmentController;

/* Módulo: Tickets */
use App\Http\Controllers\Systems\Tickets\TicketController;
use App\Http\Controllers\Systems\Tickets\TicketQueryController;
use App\Http\Controllers\Systems\Tickets\TicketStatsQueryController;
use App\Http\Controllers\Systems\Tickets\TicketStatusController;
use App\Http\Controllers\Systems\Tickets\TicketStoreController;

/* Módulo: User Management */
use App\Http\Controllers\Systems\UserManagement\EmployeeCardController;
use App\Http\Controllers\Systems\UserManagement\UserManagementController;


// ===================================================
// RUTAS DE AUTENTICACIÓN
// ===================================================
Route::controller(LoginController::class)->group(function () {

    // ============================
    // LOGIN / LOGOUT
    // ============================
    // 'guest': si ya hay sesión abierta, /login manda al home en lugar de mostrar el formulario
    Route::get('/login', 'showLoginForm')->name('login')->middleware('guest');
    Route::post('/login', 'login');
    Route::post('/logout', 'logout')->name('logout');

    // ============================
    // RESTABLECER CONTRASEÑA
    // Prefijo: /password · Nombres: password.*
    // ============================
    Route::prefix('password')->name('password.')->group(function () {
        // PASO 1: Obtener el correo asociado al nombre de usuario (AJAX desde Login)
        Route::post('/get-email', 'getUserEmail')->name('getUserEmail');

        // PASO 2: Enviar código de 6 dígitos al correo (AJAX desde Login)
        Route::post('/send-code', 'sendResetCode')->name('sendCode');

        // PASO 3: Verificar el código ingresado (AJAX desde Login)
        Route::post('/verify-code', 'verifyResetCode')->name('verifyCode');

        // PASO 4: Mostrar el formulario de restablecimiento, sin parámetros en la URL
        Route::get('/reset', 'showResetForm')->name('resetForm');

        // RUTA FINAL: Actualizar la contraseña (POST desde reset.blade.php)
        Route::post('/update', 'resetPassword')->name('update');
    });
});

// Redirección de la página principal según estado de autenticación
Route::get('/', function () {
    return auth()->check()
        ? redirect()->route('home')
        : redirect()->route('login');
});

// En routes/web.php
// Mantiene viva la sesión y entrega un token CSRF fresco (lo usa sessionTimer.js)
Route::match(['get', 'post'], '/session-ping', function () {
    return response()->json([
        'status'   => 'ok',
        'csrf'     => csrf_token(),
        'lifetime' => (int) config('session.lifetime'),
    ]);
})->middleware('auth')->name('session.ping');

// Cierra la sesión sin redirigir (lo usa sessionTimer.js al vencer por inactividad)
Route::post('/session-end', function () {
    if (auth()->check()) {
        auth()->logout();
    }
    request()->session()->invalidate();
    request()->session()->regenerateToken();

    return response()->json(['status' => 'ok']);
})->name('session.end');

// ===================================================
// RUTAS DE INTERFAZ DE USUARIO
// ===================================================
// Componente de pnatalla de inicio de sesion

Route::get('/splash', function () {
    return view('components.ui.splash');
})->name('splash')->middleware('auth');


// ===================================================
// TARJETAS DE CONTACTO PÚBLICAS (sin login)
// ===================================================
Route::middleware('throttle:30,1')->group(function () {
    Route::get('/tarjeta/{token}', [EmployeeCardController::class, 'show'])
        ->name('employee-card.public');

    Route::get('/tarjeta/{token}/foto', [EmployeeCardController::class, 'photo'])
        ->name('employee-card.photo');

    Route::get('/tarjeta/{token}/contacto.vcf', [EmployeeCardController::class, 'vcard'])
        ->name('employee-card.vcard');
});
// ===================================================
// RUTAS PROTEGIDAS POR VERIFICACIÓN DE SESIÓN
// ===================================================
 Route::middleware(['web', 'auth'])->group(function () {
    // Ruta principal del panel
    Route::get('/home', function () {
        return view('home');
    })->name('home');

    Route::get('/media/public/{path}', [MediaController::class, 'showPublicStorage'])
        ->where('path', '.*')
        ->name('media.file');

    // ===================================================
    // MÓDULO: ADMINISTRACIÓN
    // ===================================================
    Route::prefix('administration')
        ->middleware(['auth'])
        ->group(function () {
            Route::prefix('expense-claims')->group(function () {
                // Redirección
                Route::get('/', function () {
                    return redirect()->route('expense-claims.reimbursements');
                })->name('administration.expense-claims');

                // ============================
                // REEMBOLSOS
                // ============================
                Route::controller(ReimbursementController::class)->group(function () {
                    Route::get('/reimbursements', 'index')->name('expense-claims.reimbursements');
                });

                // ============================
                // ESTADÍSTICAS
                // ============================
                Route::controller(ExpenseClaimsStatisticsController::class)->group(function () {
                    Route::get('/statistics', 'index')->name('expense-claims.statistics');
                });

                // ============================
                // CUENTAS POR PAGAR
                // ============================
                Route::controller(AccountsPayableController::class)->group(function () {
                    Route::get('/accounts-payable', 'index')->name('expense-claims.accounts-payable');
                    Route::get('accounts-payable/{userId}/reembolsos', 'showReembolsos')
                        ->name('expense-claims.accounts-payable.reimbolsos');
                    Route::post('accounts-payable/claims/{id}/mark-paid', 'markReembolsoAsPaid')
                        ->name('expense-claims.accounts-payable.mark-paid');
                    Route::post('accounts-payable/claims/{id}/verify-leftover', 'verifyLeftover')
                        ->name('expense-claims.accounts-payable.verify-leftover');
                    Route::post('accounts-payable/claims/{id}/pay-excess', 'payExcess')
                        ->name('expense-claims.accounts-payable.pay-excess');
                    Route::post('/accounts-payable/balance-adjustment', 'registerBalanceAdjustment')
                        ->name('expense-claims.accounts-payable.adjust-balance');
                    Route::post('/accounts-payable/advances/{id}/settle', 'markAdvanceAsSettled')
                        ->name('expense-claims.accounts-payable.settle-advance');
                });

                // ============================
                // ── GESTIÓN DE ANTICIPOS ──
                // ============================
                Route::controller(ExpenseAdvanceController::class)->group(function () {
                    Route::get('/advances', 'index')->name('expense-claims.advances');
                    Route::post('/advances/store', 'store')->name('expense-claims.advances.store');
                    // NUEVA RUTA PARA EL DRAWER DE NOTIFICACIONES (Debe ir antes del {id})
                    Route::get('/advances/history', 'history')->name('expense-claims.advances.history');
                    Route::get('/advances/user/{userId}', 'getActiveByUser')->name('expense-claims.advances.by-user');
                    Route::get('/advances/{id}', 'show')->name('expense-claims.advances.show');
                    Route::post('/advances/{id}/status', 'updateStatus')->name('expense-claims.advances.status');
                });

                // CONSULTA
                Route::controller(ReimbursementQueryController::class)->group(function () {
                    Route::get('/reimbursements/{id}', 'show')->name('expense-claims.show');
                    // NUEVA: sirve el PDF guardado en /private/… para verlo en el navegador
                    Route::get('/evidence/view', 'viewEvidence')->name('expense-claims.evidence.view');
                });

                // GUARDADO
                Route::controller(ReimbursementStoreController::class)->group(function () {
                    Route::post('/reimbursements/store', 'store')->name('expense-claims.store');
                    Route::post('/reimbursements/{id}/update', 'update')->name('expense-claims.update');
                    Route::post('/reimbursements/{id}/leftover-proof', 'submitLeftoverProof')->name('expense-claims.leftover-proof.upload');

                });

                // ESTATUS
                Route::controller(ReimbursementStatusController::class)->group(function () {
                    Route::post('/reimbursements/{id}/status', 'updateStatus')->name('expense-claims.status');
                });

                // CFDI
                Route::controller(CfdiController::class)->group(function () {
                    Route::get('/cfdi/search', 'searchByUuid')->name('expense-claims.cfdi.search');
                    Route::get('/cfdi/autocomplete', 'autocomplete')->name('expense-claims.cfdi.autocomplete');
                    Route::post('/cfdi/upload', 'uploadXml')->name('expense-claims.cfdi.upload');
                });

                // NODOS
                Route::controller(FslNodeController::class)->group(function () {
                    Route::post('/sys-config-node', 'store')->name('expense-claims.node.store');
                });

                // ============================
                // CONFIGURACIONES Y CATÁLOGOS (NUEVO)
                // ============================
                Route::controller(ExpenseSettingsController::class)->group(function () {
                    // Esta será la vista maestra que carga las pestañas
                    Route::get('/settings', 'index')->name('expense-claims.settings.index');

                    // CRUD Centros de Costo
                    Route::post('/settings/cost-centers', 'storeCostCenter')->name('expense-claims.settings.cc.store');
                    Route::post('/settings/cost-centers/{id}', 'updateCostCenter')->name('expense-claims.settings.cc.update');

                    // CRUD Proyectos
                    Route::post('/settings/projects', 'storeProject')->name('expense-claims.settings.prj.store');
                    Route::post('/settings/projects/{id}', 'updateProject')->name('expense-claims.settings.prj.update');
                });

                // SAT
                Route::controller(SatRequestsController::class)->group(function () {
                    Route::get('/sat-requests', 'index')->name('expense-claims.sat-sync.index');
                    Route::post('/sat-requests/force', 'forceSync')->name('expense-claims.sat-sync.force');
                });
            });
        });

    // ===================================================
    // MÓDULO: SISTEMAS Y SUBSISTEMAS SISTEMAS
    // ===================================================
    Route::prefix('systems')
        ->middleware('check.permission:systems')
        ->group(function () {
            // ===================================================
            // SUBSISTEMA 1: INVENTARIO TI (it-inventory)
            // Prefijo: /systems/inventory-it
            // ===================================================
          Route::prefix('inventory-it')->group(function () {

                Route::get('/', function () {
                    return redirect()->route('systems.inventory-it.equipment');
                })
                    ->name('systems.inventory-it')
                    ->middleware('check.permission:systems,inventory-it');


                Route::controller(EquipmentController::class)->group(function () {
                    Route::get('/equipment', 'index')
                        ->name('systems.inventory-it.equipment');

                    Route::post('/equipment', 'store')
                        ->name('systems.inventory-it.equipment.store');

                    Route::put('/equipment/{id}', 'update')
                        ->name('systems.inventory-it.equipment.update');

                });

                Route::controller(EquipmentAssignmentController::class)->group(function () {
                    Route::get('/assignments', 'index')
                        ->name('systems.inventory-it.assignments');
                });


            });


            // ===================================================
            // SUBSISTEMA 2: GESTIÓN DE TICKETS (SOPORTE TI)
            // Prefijo: /systems/tickets
            // ===================================================
            Route::prefix('tickets')->group(function () {
                // Redirección automática a la vista principal
                Route::get('/', function () {
                    return redirect()->route('systems.tickets.index');
                })
                    ->name('systems.tickets')
                    ->middleware('check.permission:systems,tickets');

                // 1. VISTAS PRINCIPALES
                Route::controller(TicketController::class)->group(function () {
                    Route::get('/management-tickets', 'index')->name('systems.tickets.index');
                    Route::get('/stats', 'stats')->name('systems.tickets.stats');
                });

                // 2. CONSULTAS DE DATOS (AJAX)
                Route::controller(TicketQueryController::class)->group(function () {
                    Route::get('/get-tickets', 'getTickets')->name('systems.tickets.get');
                    Route::get('/show/{id}', 'show')->name('systems.tickets.show');
                });

                // 3. CREACIÓN DE REGISTROS
                Route::controller(TicketStoreController::class)->group(function () {
                    Route::post('/store', 'store')->name('systems.tickets.store');
                });

                // 4. ACTUALIZACIÓN DE ESTADOS
                Route::controller(TicketStatusController::class)->group(function () {
                    Route::put('/update-status/{id}', 'update')->name('systems.tickets.update');
                });

                // 5. CONSULTAS DE ESTADÍSTICAS
                Route::controller(TicketStatsQueryController::class)->group(function () {
                    Route::get('/get-global-stats', 'getGlobalStats')->name('systems.tickets.stats.data');
                });
            });

           // ===================================================
            // SUBSISTEMA 3: GESTIÓN DE USUARIOS (user-management)
            // Prefijo: /systems/user-management
            // Vistas (nav del layout, data-route):
            //   - users           → /systems/user-management/users
            //   - employee-cards  → /systems/user-management/employee-cards
            // ===================================================
            // Fotos de empleados: fuera del permiso del submódulo porque
            // otras vistas (p. ej. el perfil del header) también las muestran.
            Route::get('user-management/photo/{path}', [UserManagementController::class, 'getEmployeePhoto'])
                ->where('path', '.*')
                ->name('systems.users.photo');

            Route::prefix('user-management')
                ->middleware('check.permission:systems,user-management')
                ->group(function () {

                    // Redirección automática a la vista principal
                    Route::get('/', function () {
                        return redirect()->route('systems.users.index');
                    })->name('systems.user-management');

                    Route::controller(UserManagementController::class)->group(function () {
                        // 1. CATÁLOGOS (AJAX)
                        Route::get('get-permissions', 'getPermissions')->name('systems.users.permissions');
                        Route::get('get-roles', 'getRoles')->name('systems.users.list');
                        Route::get('search-employees', 'searchEmployees')->name('systems.users.search');

                        // 2. CREDENCIALES QR
                        // Vista HTML (data-route="employee-cards")
                        Route::get('employee-cards', 'employeeCards')
                            ->name('users.employee-cards');

                        // Datos JSON del directorio (fetch del JS)
                        Route::get('employee-cards/data', 'employeeCardsData')
                            ->name('systems.employee-cards.data');

                        // Generar / regenerar token QR
                        Route::post('employees/{employee}/qr/generate', 'generateQr')
                            ->name('systems.employees.qr.generate');

                        // Activar / pausar QR
                        Route::post('employees/{employee}/qr/toggle', 'toggleQr')
                            ->name('systems.employees.qr.toggle');
                    });

                    // 3. USUARIOS (CRUD) — vista + JSON en index (data-route="users")
                    //    El alta/edición se hace en modal, por eso no hay create/edit/show.
                    Route::resource('users', UserManagementController::class)
                        ->only(['index', 'store', 'update', 'destroy'])
                        ->names([
                            'index'   => 'systems.users.index',
                            'store'   => 'systems.users.store',
                            'update'  => 'systems.users.update',
                            'destroy' => 'systems.users.destroy',
                        ]);
                });});

    // ===================================================
    // MÓDULO: SISTEMAS Y SUBSISTEMAS QHSE
    // ===================================================
    Route::prefix('qhse')
        ->middleware(['auth', 'check.permission:qhse'])  // Agregamos 'auth' aquí por seguridad global
        ->group(function () {
            // ===================================================
            // GRUPO GERENCIAMIENTO DE VIAJES
            // Prefijo: /qhse/gerenciamiento
            // ===================================================
            Route::prefix('management')->group(function () {
                // 1. Redirección automática
                Route::get('/', function () {
                    return redirect()->route('management.journey');
                })
                    ->name('qhse.management')
                    ->middleware('check.permission:qhse,management');

                // ---------------------------------------------------
                // 2. VISTAS Y CARGA DE DATOS (Dropdowns, catálogos)
                // Controlador: JourneyController
                // ---------------------------------------------------
                Route::controller(JourneyController::class)->group(function () {
                    Route::get('/journey', 'index')->name('management.journey');
                    Route::get('/employees', 'getEmployees')->name('management.empleados');
                    Route::get('/get-destinations', 'getDestinations')->name('management.destinations');
                    Route::get('/conductores', 'getConductores')->name('management.conductores');
                    Route::get('/vehicles', 'getVehicles')->name('management.vehicles');
                    Route::get('/autorizadores/{nivel}', 'getAutorizadores')->name('management.autorizadores');
                });

               // ---------------------------------------------------
                // 3. GUARDADO Y EDICIÓN DE VIAJES (Transaccional)
                // Controlador: JourneyStoreController
                // ---------------------------------------------------
                Route::controller(JourneyStoreController::class)->group(function () {
                    // IMPORTANTE: Esta es la ruta que llama el fetch() en JS para crear
                    Route::post('/journeys/store', 'store')->name('management.store');

                    // ✏️ Edición de GV (Pendiente: solicitante/pasajeros | Aprobado: aprobador)
                    Route::put('/journeys/{id}/update', 'update')
                        ->where('id', '[0-9]+')
                        ->name('management.update');

                    Route::post('/journeys/demo/notify', 'demoNotify')
                      ->middleware('throttle:10,1')
                      ->name('management.demo_notify');
                });



                Route::controller(JourneyQueryController::class)->group(function () {
                    Route::get('/journeys', 'index')->name('management.list');
                    Route::get('/journeys/stats', 'getStats')->name('management.journeys.stats');
                    Route::get('/journeys/next-folio', 'getNextFolio')->name('management.next-folio');
                    Route::get('/journeys/last-inspection/{economic_number}', 'getLastInspectionDate')->name('management.last-inspection');

                    // 👇 AQUÍ ESTÁ EL CAMBIO CLAVE:
                    // Restringimos {id} para que solo acepte números.
                    // Así, cualquier palabra como "store", "stats", etc., NO entrará aquí.
                    Route::get('/journeys/{id}', 'show')
                        ->where('id', '[0-9]+')
                        ->name('management.show');

                    Route::get('/journeys/{id}/pdf', 'pdf')
                        ->where('id', '[0-9]+')
                        ->name('management.pdf');


                    Route::get('/destinations', 'getDestinations')->name('management.destinations');
                    Route::get('/evidencia/{path}', 'showEvidence')->where('path', '.*')->name('management.evidencia');
                });



                // ---------------------------------------------------
                // 5. ACTUALIZACIÓN DE ESTADOS Y BITÁCORA EN RUTA
                // Controlador: JourneyStatusController
                // ---------------------------------------------------
                Route::controller(JourneyStatusController::class)->group(function () {
                    Route::put('/journeys/{id}/approval-status', 'updateApprovalStatus')->name('management.approval_status');
                    Route::put('/journeys/{id}/journey-status', 'updateJourneyStatus')->name('management.journey_status');
                    Route::post('/journeys/{id}/log-event', 'logEvent')->name('management.log_event');
                    Route::put('/journeys/{id}/change-approver', 'changeApprover')
                        ->name('management.change_approver');
                });

                // ---------------------------------------------------
                // 6. GESTIÓN DE LICENCIAS Y CREDENCIALES
                // Controlador: DriverLicenseController
                // ---------------------------------------------------
                Route::controller(DriverLicenseController::class)->group(function () {
                    Route::get('/driver_licenses', 'index')->name('management.licenses');
                    Route::post('/empleados/{id}/actualizar-licencias', 'updateLicenses')->name('management.update_licenses');

                    // 👇 NUEVA RUTA PARA SERVIR LAS FOTOS 👇
                    Route::get('/empleados/foto/{path}', 'showPhoto')->name('management.employee.photo');
                });

                // ---------------------------------------------------
                // 7. DASHBOARD Y ESTADÍSTICAS
                // Controlador: StatsController
                // ---------------------------------------------------
                Route::controller(StatsController::class)->group(function () {
                    // Usamos el método 'index' porque es la vista principal de este controlador
                    Route::get('/stats', 'index')->name('management.stats');
                });
            });

            // ===================================================
            // 2. GRUPO GESTIÓN DE INCIDENCIAS (TACIS)
            // Prefijo: /qhse/incidents
            // ===================================================
            Route::prefix('incidents')->group(function () {
                // Redirección automática al listado principal
                Route::get('/', function () {
                    return redirect()->route('incidents.records');
                })->name('qhse.incidents')->middleware('check.permission:qhse,incidents');

                // ---------------------------------------------------
                // VISTAS Y CATÁLOGOS (Dropdowns, categorías, matrices de riesgo)
                // ---------------------------------------------------
                Route::controller(IncidentController::class)->group(function () {
                    Route::get('/records', 'index')->name('incidents.records');  // Listado principal
                });
            });
        });

    // ===================================================
    // MÓDULO: RECURSOS HUMANOS Y SUBSISTEMAS
    // ===================================================
    Route::prefix('rh')
        ->middleware('check.permission:rh')
        ->group(function () {
            // ===================================================
            // GRUPO LOADCHART
            // ===================================================
            Route::prefix('loadchart')->group(function () {
                // Redirigir la ruta principal a calendar
                Route::get('/', function () {
                    return redirect()->route('loadchart.calendar');
                })->name('rh.loadchart')->middleware('check.permission:rh,loadchart');

                // --- RUTAS GESTIONADAS POR CalendarController ---
                Route::controller(CalendarController::class)->group(function () {
                    Route::get('/calendar', 'index')->name('loadchart.calendar');
                    Route::get('/calendar-data', 'getCalendarData');
                    Route::post('/save-activity', 'saveActivity')->name('loadchart.save_activity');
                    Route::get('/monthly-activities', 'getMonthlyActivities')->name('loadchart.monthly_activities');
                    Route::get('/balances-data', 'getEmployeeBalancesAjax')->name('loadchart.balances.data');
                    Route::get('/search-wells', 'searchWells')->name('loadchart.search_wells');
                });

                // --- RUTAS DE APROBACIÓN (ApprovalController) ---
                Route::controller(ApprovalController::class)->group(function () {
                    Route::get('/approval', 'index')->name('loadchart.approval');
                    Route::get('/approval-data/{year}/{month}', 'getApprovalData')
                        ->name('loadchart.approval.data')
                        ->where(['year' => '[0-9]{4}', 'month' => '[0-9]{1,2}']);
                    Route::post('/approval-status', 'updateApprovalStatus')->name('loadchart.approval.status');
                    Route::post('check-updates', 'checkUpdates')->name('loadchart.check-updates');
                    Route::post('/update-approval-status', 'updateApprovalStatus')->name('loadchart.update.approval.status');
                    Route::post('/update-multiple-statuses', 'updateMultipleStatuses')->name('loadchart.update.multiple.statuses');
                });

                // --- RUTAS DE History (HistoryController) ---
                Route::controller(HistoryController::class)->group(function () {
                    Route::get('/history', 'index')->name('loadchart.history');
                    Route::get('/history/data', 'getHistoryData')->name('loadchart.history.data');
                });

                // --- RUTAS GESTIONADAS POR FortnightlyConfigController ---
                Route::controller(FortnightlyConfigController::class)->group(function () {
                    Route::get('fortnightly-config/{year}/{month}', 'getConfig');
                    Route::post('fortnightly-config', 'store');
                    Route::delete('fortnightly-config/{year}/{month}', 'destroy');
                    Route::get('fortnightly-config/year/{year}', 'getYearConfigs');
                    Route::post('fortnightly-config/generate-default', 'generateDefault')->name('loadchart.fortnightly-config.generate-default');
                });

                // --- RUTAS DE SQUADS (SquadController) ---
                Route::controller(SquadController::class)->group(function () {
                    Route::get('/get-operadores', 'getOperadores')->name('squads.get_operadores');
                    Route::get('/get-squads', 'getSquads')->name('squads.get_squads');
                    Route::post('/squads/store', 'store')->name('squads.store');
                    Route::delete('/squads/{squadNumber}', 'destroy')->name('squads.destroy');
                    Route::get('/squads/{squadNumber}', 'show')->name('squads.show');
                });

                // --- RUTAS DE SERVICIOS ADICIONALES ---
                Route::get('/info-services', [InfoServicesController::class, 'getServicesAndBonuses'])->name('info.services.json');

                // --- RUTAS DE ASIGNACIONES (AssignmentController) ---
                Route::controller(AssignmentController::class)->group(function () {
                    Route::get('/review_assignments', 'index')->name('loadchart.review_assignments')->middleware('check.permission:rh,loadchart,review_assignments');
                    Route::get('/review_assignments/employees', 'getEmployees')->name('loadchart.getEmployees')->middleware('check.permission:rh,loadchart,review_assignments');
                    Route::post('/review_assignments/existing', 'getExistingAssignments')->name('loadchart.getExistingAssignments')->middleware('check.permission:rh,loadchart,review_assignments');
                    Route::post('/review_assignments/save', 'saveAssignment')->name('loadchart.saveAssignment')->middleware('check.permission:rh,loadchart,review_assignments');
                });

                // --- RUTAS DE BONOS DE CAMPO (FieldBonusController) ---
                Route::controller(FieldBonusController::class)->group(function () {
                    Route::get('/field_bonuses', 'index')->name('field_bonuses');
                    Route::get('/field-bonuses-data', 'getBonuses');
                    Route::get('/field-bonuses/{id}/edit', 'edit');
                    Route::post('/field-bonuses', 'store');
                    Route::put('/field-bonuses/{id}', 'update');
                    Route::delete('/field-bonuses/{id}', 'destroy');
                    Route::post('/field-bonuses/{id}/toggle-status', 'toggleStatus');
                });

                // --- RUTAS DE BALANCE DE VACACIONES ---
                Route::prefix('employee_vacation_balance')->controller(EmployeeVacationBalanceController::class)->group(function () {
                    Route::get('/', 'index')->name('vacation_balance.index');
                    Route::get('/data', 'getData')->name('vacation_balance.data');
                    Route::post('/', 'store');
                    Route::get('/{id}/edit', 'edit');
                    Route::put('/{id}', 'update');
                    Route::delete('/{id}', 'destroy');
                    Route::post('/force-update-years', 'forceUpdateYears');
                    Route::post('/generate-report', 'generateReport')->name('vacation_balance.generate_report');
                });

                // --- RUTAS DE ESTADÍSTICAS ---
                Route::controller(StatsLoadController::class)->group(function () {
                    Route::get('/stats', 'index')->name('loadchart.stats');
                    Route::get('/stats/data', 'getData')->name('loadchart.stats.data');
                });
            });

            // ===================================================
            // MÓDULO: ORGMANAGEMENT
            // ===================================================
            Route::prefix('orgmanagement')->group(function () {
                Route::get('/', function () {
                    return view('modules.rh.orgmanagement.employees');
                })->middleware('check.permission:rh,orgmanagement')->name('rh.orgmanagement');

                Route::controller(EmployeeController::class)->group(function () {
                    Route::get('/employees/data', 'getData')->name('orgmanagement.employees.data');
                    Route::get('/employees/create-data', 'getCreateData')->name('orgmanagement.employees.create_data');
                    Route::post('/employees', 'store')->name('orgmanagement.employees.store');
                    Route::get('/employees/{id}', 'show')->name('orgmanagement.employees.show');
                    Route::put('/employees/{id}', 'update')->name('orgmanagement.employees.update');
                    Route::post('/employees/{id}', 'update')->name('orgmanagement.employees.update.post');
                    Route::delete('/employees/{id}', 'destroy')->name('orgmanagement.employees.destroy');
                });
            });
        });

    // ===================================================
    // MÓDULO: OPERACIONES Y SUBSISTEMAS
    // ===================================================
    Route::prefix('operations')
        ->middleware(['auth', 'check.permission:operations'])
        ->group(function () {

            // ===================================================
            // SUBSISTEMA 1: SGC VES
            // ===================================================
            Route::prefix('sgc')->group(function () {

                // 1. Redirección / Vista principal del subsistema
                Route::get('/', function () {
                    return redirect()->route('operations.sgc.index');
                })
                    ->name('operations.sgc')
                    ->middleware('check.permission:operations,sgc');

                // 2. Vistas y Dashboard principal
                Route::controller(SgcController::class)->group(function () {
                    Route::get('/dashboard', 'index')
                        ->name('operations.sgc.index');

                    Route::get('/stats', 'stats')
                        ->name('operations.sgc.stats');
                });

                // 3. Servicios
                Route::controller(SgcServicesController::class)->group(function () {
                    Route::get('/services', 'index')
                        ->name('operations.sgc.services');
                });

                // 4. Mantenimientos
                Route::controller(SgcMaintenanceController::class)->group(function () {
                    Route::get('/maintenance', 'index')
                        ->name('operations.sgc.maintenance');
                });

                // 5. Operaciones
                Route::controller(SgcOperationsController::class)->group(function () {
                    Route::get('/operations', 'index')
                        ->name('operations.sgc.operations');
                });
            });


            // ===================================================
    // SUBSISTEMA 2: FLOTA VES (Unidades y Cabinas)
    // ===================================================
    // Va dentro del Route::prefix('operations')->group(...) existente,
    // justo después del bloque de SGC.
    Route::prefix('fleet')->group(function () {

        // 1. Redirección / Vista principal del subsistema
        Route::get('/', function () {
            return redirect()->route('operations.fleet.index');
        })
            ->name('operations.fleet')
            ->middleware('check.permission:operations,fleet');

        // 2. Programa de mantenimiento (vista hija con la tabla)
        Route::controller(FleetController::class)->group(function () {
            Route::get('/program', 'index')
                ->name('operations.fleet.index');

            // 3. Parámetros de Mtt (por unidad / cabina)
            Route::get('/parameters', 'parameters')
                ->name('operations.fleet.parameters');
        });
    });


                // ===================================================
            // SUBSISTEMA 3: CONTROL ECP (Certificación de equipo de control de presión)
            // Prefijo: /operations/ecp
            // ===================================================
            Route::prefix('ecp')->group(function () {

                // 1. Redirección / Vista principal del subsistema
                Route::get('/', function () {
                    return redirect()->route('operations.ecp.certification');
                })
                    ->name('operations.ecp')
                    ->middleware('check.permission:operations,ecp');

                // 2. Control de certificación (vista)
                Route::controller(EcpCertificationController::class)->group(function () {
                    Route::get('/certification', 'index')
                        ->name('operations.ecp.certification');
                });

                // ── Etapa backend (cuando se conecte la vista) ──
                // Route::prefix('certification')->name('operations.ecp.certification.')->group(function () {
                //
                //     // Consultas: datos de la tabla, detalle y PDF del certificado
                //     Route::controller(CertificationQueryController::class)->group(function () {
                //         Route::get('/data', 'data')->name('data');
                //         Route::get('/equipment/{equipment}', 'show')->name('show');
                //         Route::get('/certificates/{certificate}/file', 'file')->name('file');
                //     });
                //
                //     // Altas y edición: equipos y certificaciones
                //     Route::controller(CertificationStoreController::class)->group(function () {
                //         Route::post('/equipment', 'storeEquipment')->name('equipment.store');
                //         Route::post('/equipment/{equipment}', 'updateEquipment')->name('equipment.update');
                //         Route::post('/equipment/{equipment}/certificates', 'storeCertificate')->name('certificates.store');
                //     });
                //
                //     // Estatus: ubicación (base, pozo, mantenimiento, taller externo)
                //     Route::controller(CertificationStatusController::class)->group(function () {
                //         Route::post('/equipment/{equipment}/location', 'location')->name('location');
                //     });
                // });
            });
});




// ===================================================
// MÓDULO: LABORATORIO (LABORATORY)
// ===================================================
Route::prefix('laboratory')
    ->middleware(['auth', 'check.permission:laboratory'])
    ->group(function () {

        // ===================================================
        // SUBSISTEMA: SALA DE HERRAMIENTAS / PAÑOL (Tool Room)
        // Prefijo: /laboratory/toolroom
        // ===================================================
        Route::prefix('toolroom')
            ->middleware('check.permission:laboratory,toolroom')
            ->group(function () {

                // Redirección directa a la vista principal (Mantenimientos)
                Route::get('/', function () {
                    return redirect()->route('laboratory.toolroom.maintenance');
                })->name('laboratory.toolroom');

                // ===================================================
                // 1. MANTENIMIENTOS
                // ===================================================
                Route::controller(ToolMaintenanceController::class)->group(function () {
                    Route::get('/tool-maintenance', 'index')->name('laboratory.toolroom.maintenance');
                });

                Route::prefix('tool-maintenance')
                    ->name('laboratory.toolroom.maintenance.')
                    ->group(function () {

                        // Consultas: datos de la vista y PDFs
                        Route::controller(ToolMaintenanceQueryController::class)->group(function () {
                            Route::get('/data', 'data')->name('data');
                            Route::get('/requests/{maintenance}/report', 'report')->name('report');
                            Route::get('/requests/{maintenance}/failure-report', 'failureReport')->name('failure-report');
                            Route::get('/logs/{log}/file', 'logFile')->name('log-file');
                            Route::get('/notifications/{notification}/file', 'notificationFile')->name('notification-file');
                        });

                        // Altas: nueva solicitud y comentarios
                        Route::controller(ToolMaintenanceStoreController::class)->group(function () {
                            Route::post('/requests', 'store')->name('store');
                            Route::post('/requests/{maintenance}/comments', 'comment')->name('comment');
                        });

                        // Estatus: atender, cerrar y revisar avisos
                        Route::controller(ToolMaintenanceStatusController::class)->group(function () {
                            Route::post('/requests/{maintenance}/open', 'open')->name('open');
                            Route::post('/requests/{maintenance}/status', 'update')->name('status');
                            Route::post('/notification-items/{item}/dismiss', 'dismiss')->name('dismiss');
                        });
                    });

                // ===================================================
                // 2. CATÁLOGO (categorías, equipos, certificados y Ubicaciones)
                // ===================================================
                Route::controller(ToolCatalogController::class)->group(function () {
                    Route::get('/catalog', 'index')->name('laboratory.toolroom.catalog');

                    Route::prefix('catalog')->name('laboratory.toolroom.catalog.')->group(function () {
                        Route::get('/data', 'data')->name('data');

                        Route::post('/categories', 'storeCategory')->name('categories.store');
                        Route::post('/categories/{category}', 'updateCategory')->name('categories.update');
                        Route::delete('/categories/{category}', 'destroyCategory')->name('categories.destroy');

                        Route::post('/tools', 'storeTool')->name('tools.store');
                        Route::post('/tools/{tool}', 'updateTool')->name('tools.update');       // POST: lleva el manual
                        Route::get('/tools/{tool}/manual', 'manual')->name('tools.manual');
                        Route::get('/tools/{tool}/spec', 'spec')->name('tools.spec');
                        Route::delete('/tools/{tool}', 'destroyTool')->name('tools.destroy');
                        Route::post('/tools/{tool}/location', 'updateLocation')->name('tools.location');

                        Route::post('/tools/{tool}/certificates', 'storeCertificate')->name('certificates.store');
                        Route::get('/certificates/{certificate}/file', 'certificateFile')->name('certificates.file');
                        Route::post('/certificates/{certificate}/retire', 'retireCertificate')->name('certificates.retire');

                        Route::post('/units', 'storeUnit')->name('units.store');
                        Route::delete('/units/{unit}', 'destroyUnit')->name('units.destroy');
                    });
                });

                // ===================================================
                // 3. REPORTES
                // ===================================================
                Route::controller(ToolReportController::class)->group(function () {
                    Route::get('/reports', 'index')->name('laboratory.toolroom.reports');
                    Route::get('/reports/data', 'data')->name('laboratory.toolroom.reports.data');
                });
            });
    });    });
