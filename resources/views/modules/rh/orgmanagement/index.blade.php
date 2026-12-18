{{-- resources/views/modules/rh/orgmanagement/index.blade.php --}}
@extends('components.layouts.module')

@php
    $moduleTitle = 'VesCore - Empleados';
    $moduleBase = 'rh/orgmanagement';

    // Colores del módulo (mismos nombres que el :root de module.css)
    // Base: la paleta que ya tenía el módulo (teal/pizarra de index.css)
    $moduleTheme = [
        // ── TONOS PRINCIPALES (azul acero, a partir de #35506b) ──
        'primary-darker' => '#283d52',
        'primary-dark' => '#35506b',
        'primary-mid' => '#4f6d8a',
        'primary-light' => '#edf4ff',

        // ── TONOS SECUNDARIOS / NEUTROS (pizarra) ──
        'secondary-dark' => '#334155',
        'secondary-medium' => '#64748b',
        'secondary-light' => '#94a3b8',
        'secondary-lighter' => '#cbd5e1',

        // ── SUPERFICIES ──
        'surface' => '#ffffff',
        'surface-alt' => '#f5f7fa',
        'surface-muted' => '#eef2f7',
        'surface-dark' => '#283d52',   // header (nav) = primary-darker
    ];

    // Links del nav: route es relativo a $moduleBase
    $moduleNav = [
        ['route' => '', 'label' => 'Altas Empleados', 'icon' => 'fa-user-plus', 'default' => true],
    ];
@endphp
