{{-- resources/views/modules/qhse/management/index.blade.php --}}
@extends('components.layouts.module')

@php
    $moduleTitle = 'VesCore - VesDrive';
    $moduleBase = 'qhse/management';

    // Colores del módulo (mismos nombres que el :root de module.css)
    $moduleTheme = [
        // ── TONOS PRINCIPALES ──
        'primary-darker' => '#111c42',
        'primary-dark' => '#1a2a5f',
        'primary-mid' => '#2c4285',
        'primary-bright' => '#3b57bd',
        'primary-light' => '#f4f7fe',

        // ── TONOS SECUNDARIOS ──
        'secondary-dark' => '#b4641b',
        'secondary-medium' => '#d67e29',
        'secondary-light' => '#e59a50',
        'secondary-lighter' => '#d67e2926',

        // ── SUPERFICIES Y BORDES ──
        'surface' => '#ffffff',
        'surface-alt' => '#f4f7fe',
        'surface-muted' => '#e2e8f0',
        'surface-dark' => '#1a2a5f',
    ];

    // Links del nav: route es relativo a $moduleBase
    $moduleNav = [
        ['route' => 'journey', 'label' => 'Inicio', 'icon' => 'fa-tachometer-alt', 'default' => true],
    ];

    // Links que dependen de permisos
    if (\App\Helpers\PermissionHelper::hasDirectPermission('ver_control_lic_gv')) {
        $moduleNav[] = ['route' => 'driver_licenses', 'label' => 'Control de Licencias', 'icon' => 'fa-id-card-alt'];
    }

    if (\App\Helpers\PermissionHelper::hasDirectPermission('ver_estadisticas_gv')) {
        $moduleNav[] = ['route' => 'stats', 'label' => 'Estadísticas', 'icon' => 'fa-chart-pie'];
    }
@endphp
