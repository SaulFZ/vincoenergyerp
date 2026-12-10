<?php

namespace App\Console\Commands\Laboratory\ToolRoom;

use App\Models\Laboratory\ToolRoom\Tool;
use App\Models\Laboratory\ToolRoom\ToolMaintenance;
use App\Models\Laboratory\ToolRoom\ToolNotification;
use Illuminate\Console\Command;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Genera las notificaciones automáticas de Tool Room (se programa la noche anterior):
 *  - PM2 por tiempo: último PM2 + "cada cuántos meses" ya se cumplió o se cumple mañana.
 *  - Avisos de uso: corridas u horas en amarillo (llegaron al aviso pero no al máximo).
 *
 * Cada notificación lleva una referencia única, así no se repite en el mismo ciclo:
 *  - pm2:{herramienta}:{fecha en que le toca}
 *  - warn:{herramienta}:{corridas|horas}:{último PM2 o "inicio"}
 *
 * Programar en routes/console.php:
 *   Schedule::command('toolroom:notifications')->dailyAt('20:00');
 */
class GenerateToolRoomNotifications extends Command
{
    protected $signature = 'toolroom:notifications';

    protected $description = 'Genera las notificaciones de PM2 por tiempo y de avisos de uso de Tool Room';

    public function handle(): int
    {
        $tomorrow = now()->addDay()->startOfDay();
        $created = ['pm2' => 0, 'warn' => 0];

        Tool::query()
            ->where('status', '!=', Tool::STATUS_OUT)
            ->orderBy('id')
            ->chunkById(200, function ($tools) use ($tomorrow, &$created) {
                foreach ($tools as $tool) {
                    $created['pm2'] += $this->pm2($tool, $tomorrow);
                    $created['warn'] += $this->usageWarnings($tool);
                }
            });

        $this->info("PM2 por tiempo: {$created['pm2']} · Avisos de uso: {$created['warn']}");

        return self::SUCCESS;
    }

    /** PM2 por tiempo */
    private function pm2(Tool $tool, Carbon $tomorrow): int
    {
        // Se cuenta desde el último PM2; si nunca ha tenido, desde su fecha de alta
        $due = $tool->nextPm2Date();
        if (! $due || $due->greaterThan($tomorrow)) {
            return 0;
        }

        $base = $tool->pm2BaseDate();
        $since = $tool->last_pm2
            ? "último PM2 el {$base->format('d/m/Y')}"
            : "sin PM2 registrado, desde su alta el {$base->format('d/m/Y')}";
        $months = $tool->pm2_months === 1 ? 'mes' : 'meses';

        return $this->create($tool, [
            'kind' => ToolNotification::KIND_PM2,
            'reference' => "pm2:{$tool->id}:{$due->toDateString()}",
            'title' => 'PM2 por tiempo',
            'detail' => "Cada {$tool->pm2_months} {$months} · {$since} · le toca el {$due->format('d/m/Y')}",
            'notified_at' => $due->toDateString(),
        ], [
            'type' => ToolMaintenance::TYPE_PREVENTIVE,
            'level' => 'PM2',
            'notes' => "PM2 programado: se cumplió el periodo de {$tool->pm2_months} {$months} ({$since}).",
        ]);
    }

    /** Avisos de uso (amarillo del semáforo): uno por ciclo */
    private function usageWarnings(Tool $tool): int
    {
        $cycle = $tool->last_pm2?->toDateString() ?? 'inicio';
        $reasons = [];
        $keys = [];

        foreach ([
            ['runs', 'Corridas', $tool->runs_now, $tool->runs_warn, $tool->runs_max, 'corridas'],
            ['hours', 'Horas de uso', $tool->hours, $tool->hours_warn, $tool->hours_max, 'h'],
        ] as [$key, $label, $now, $warn, $max, $unit]) {
            if ($max && $warn && $now >= $warn && $now < $max) {
                $reasons[] = [
                    'label' => $label,
                    'text' => number_format($now) . " de {$max} {$unit} (aviso en {$warn}).",
                ];
                $keys[] = $key;
            }
        }

        if (! $reasons) {
            return 0;
        }

        return $this->create($tool, [
            'kind' => ToolNotification::KIND_WARN,
            'reference' => "warn:{$tool->id}:" . implode('-', $keys) . ":{$cycle}",
            'title' => 'Aviso de uso · ' . collect($reasons)->pluck('label')->implode(' y '),
            'detail' => 'Llegó al aviso del semáforo (amarillo). Decide si se manda a mantenimiento.',
            'reasons' => $reasons,
            'notified_at' => now()->toDateString(),
        ], [
            'type' => ToolMaintenance::TYPE_PREVENTIVE,
            'level' => null,
            'notes' => collect($reasons)->map(fn ($r) => "{$r['label']}: {$r['text']}")->implode("\n"),
        ]);
    }

    /** Crea la notificación con su herramienta si la referencia no existe */
    private function create(Tool $tool, array $notification, array $item): int
    {
        if (ToolNotification::where('reference', $notification['reference'])->exists()) {
            return 0;
        }

        DB::transaction(function () use ($tool, $notification, $item) {
            ToolNotification::create($notification)->items()->create($item + [
                'tool_id' => $tool->id,
                'location' => $tool->location,
            ]);
        });

        return 1;
    }
}
