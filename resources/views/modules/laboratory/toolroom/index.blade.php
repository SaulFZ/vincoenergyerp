{{-- resources/views/modules/laboratory/toolroom/index.blade.php --}}
@extends('components.layouts.module')

@php
    $moduleTitle = 'VesCore - Tool Room';
    $moduleBase = 'laboratory/toolroom';

    // Colores del módulo (mismos nombres que el :root de module.css)
    $moduleTheme = [
        // ── TONOS PRINCIPALES (Gris petróleo / pizarra técnica suave) ──
        'primary-darker' => '#243030',
        'primary-dark' => '#384a49',
        'primary-mid' => '#5a6e6d',
        'primary-light' => '#f4f7f6',

        // ── TONOS SECUNDARIOS / NEUTROS ──
        'secondary-dark' => '#2e3d3c',
        'secondary-medium' => '#4b5e5d',
        'secondary-light' => '#829493',
        'secondary-lighter' => '#b8c6c5',

        // ── SUPERFICIES ──
        'surface' => '#ffffff',
        'surface-alt' => '#edf2f1',
        'surface-muted' => '#e2e9e8',
        'surface-dark' => '#384a49',
    ];

    // Links del nav: route es relativo a $moduleBase
    $moduleNav = [
        ['route' => 'tool-maintenance', 'label' => 'Mantenimientos', 'icon' => 'fa-screwdriver-wrench', 'default' => true],
        ['route' => 'catalog', 'label' => 'Inventario', 'icon' => 'fa-toolbox'],
        ['route' => 'reports', 'label' => 'Reportes', 'icon' => 'fa-chart-column'],
    ];
@endphp
