<?php

namespace App\Services\Laboratory\ToolRoom;

use App\Models\Laboratory\ToolRoom\Tool;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Archivos de Tool Room en la carpeta privada del proyecto (storage/app/private),
 * igual que los demás sistemas (expense-claims, etc.). En este proyecto el disco
 * "local" apunta a storage/app, por eso la ruta empieza con private/.
 *
 * private/laboratory/toolroom/
 * ├── certificates/{categoria}/{serie}/pdf/   certificados de cada herramienta
 * ├── manuals/{categoria}/{serie}/pdf/        manual de cada herramienta
 * ├── specs/{categoria}/{serie}/pdf/          especificaciones de cada herramienta
 * ├── maintenances/{folio}/pdf/               PDF del mantenimiento (MNT-0001_formato…)
 * └── failure-reports/                         reportes de falla (formato en Excel; también se acepta PDF)
 *     ├── {servicio}/excel/                    los que llegan del módulo de servicios (notificación)
 *     └── {folio}/excel/                       los subidos o reemplazados en una solicitud (MNT-0001…)
 *
 * Cada carpeta final se llama según el tipo de archivo: excel/, pdf/ o word/.
 * No son públicos: se descargan por las rutas del módulo (con sesión y permiso).
 */
class ToolRoomFiles
{
    public const DISK = 'local';
    private const ROOT = 'private/laboratory/toolroom';

    /** Carpeta de una herramienta: {categoria}/{serie} (en minúsculas y sin espacios) */
    private static function toolFolder(Tool $tool): string
    {
        $category = Str::slug($tool->category?->name ?? 'sin-categoria');
        $serial = Str::slug($tool->serial) ?: "herramienta-{$tool->id}";

        return "{$category}/{$serial}";
    }

    public static function certificateFolder(Tool $tool): string
    {
        return self::ROOT . '/certificates/' . self::toolFolder($tool) . '/pdf';
    }

    public static function manualFolder(Tool $tool): string
    {
        return self::ROOT . '/manuals/' . self::toolFolder($tool) . '/pdf';
    }

    public static function specFolder(Tool $tool): string
    {
        return self::ROOT . '/specs/' . self::toolFolder($tool) . '/pdf';
    }

    public static function maintenanceFolder(string $folio): string
    {
        return self::ROOT . '/maintenances/' . $folio . '/pdf';
    }

    /** Evidencias del mantenimiento: maintenances/{folio}/evidencias */
    public static function evidenceFolder(string $folio): string
    {
        return self::ROOT . '/maintenances/' . $folio . '/evidencias';
    }

    /**
     * Reportes de falla: failure-reports/{servicio o folio}/{excel|pdf}
     * $key = código del servicio (notificación) o folio de la solicitud (MNT-0001).
     */
    public static function failureReportFolder(string $key, UploadedFile|string $type = 'excel'): string
    {
        $type = $type instanceof UploadedFile ? self::typeFolder($type) : $type;

        return self::ROOT . '/failure-reports/' . (Str::slug($key) ?: 'sin-servicio') . '/' . $type;
    }

    /** Subcarpeta según el tipo de archivo: excel, word o pdf */
    public static function typeFolder(UploadedFile $file): string
    {
        return match (strtolower($file->getClientOriginalExtension())) {
            'xlsx', 'xls', 'xlsm', 'csv' => 'excel',
            'docx', 'doc' => 'word',
            default => 'pdf',
        };
    }

    /**
     * Guarda el archivo con un nombre único y legible:
     * {prefijo}_{nombre-original}_{fecha-hora}.pdf  →  regresa la ruta relativa al disco.
     */
    public static function store(UploadedFile $file, string $folder, ?string $prefix = null): string
    {
        $base = Str::slug(pathinfo($file->getClientOriginalName(), PATHINFO_FILENAME)) ?: 'archivo';
        $name = collect([$prefix, $base, now()->format('Ymd_His')])->filter()->implode('_');
        $extension = strtolower($file->getClientOriginalExtension() ?: 'pdf');

        return $file->storeAs($folder, "{$name}.{$extension}", self::DISK);
    }

    public static function delete(?string $path): void
    {
        if ($path) {
            Storage::disk(self::DISK)->delete($path);
        }
    }

    /** Abre el PDF en el navegador (inline) con su nombre original */
    public static function response(?string $path, ?string $name): StreamedResponse
    {
        abort_if(! $path || ! Storage::disk(self::DISK)->exists($path), 404, 'El archivo no existe.');

        // Los PDF se abren en el navegador; Excel y Word se descargan con su nombre original
        $inline = strtolower(pathinfo($path, PATHINFO_EXTENSION)) === 'pdf';

        return Storage::disk(self::DISK)->response($path, $name ?: basename($path), [], $inline ? 'inline' : 'attachment');
    }
}
