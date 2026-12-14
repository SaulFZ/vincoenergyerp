{{-- resources/views/modules/rh/loadchart/index.blade.php --}}
@extends('components.layouts.module')

@php
    $moduleTitle = 'VesCore - Load Chart';
    $moduleBase = 'rh/loadchart';

    // Colores del módulo (mismos nombres que el :root de module.css)
    $moduleTheme = [
        // ── TONOS PRINCIPALES (azul pizarra, a partir de #34495e) ──
        'primary-darker' => '#253443',
        'primary-dark' => '#34495e',
        'primary-mid' => '#5d7186',
        'primary-light' => '#f4f6f9',

        // ── TONOS SECUNDARIOS / NEUTROS ──
        'secondary-dark' => '#2d3e50',
        'secondary-medium' => '#4a6076',
        'secondary-light' => '#8a9bad',
        'secondary-lighter' => '#c3ced9',

        // ── SUPERFICIES ──
        'surface' => '#ffffff',
        'surface-alt' => '#eef2f6',
        'surface-muted' => '#e2e8f0',
        'surface-dark' => '#253443',   // header (nav) = primary-darker
    ];

    // Links del nav: route es relativo a $moduleBase
    $moduleNav = [
        ['route' => 'calendar', 'label' => 'Calendario', 'icon' => 'fa-calendar-alt', 'default' => true],
        ['route' => 'history', 'label' => 'Historial', 'icon' => 'fa-history'],
    ];

    // Links que dependen de permisos
    if (\App\Helpers\PermissionHelper::hasDirectPermission('ver_estadisticas')) {
        $moduleNav[] = ['route' => 'stats', 'label' => 'Estadísticas', 'icon' => 'fa-chart-bar'];
    }

    if (\App\Helpers\PermissionHelper::hasDirectPermission('ver_gestionRyA')) {
        $moduleNav[] = ['route' => 'review_assignments', 'label' => 'Gestión de RyA', 'icon' => 'fa-tasks'];
    }

    if (\App\Helpers\PermissionHelper::hasDirectPermission('ver_gestion_bonos')) {
        $moduleNav[] = ['route' => 'field_bonuses', 'label' => 'Bonos', 'icon' => 'fa-money-bill-wave'];
    }

    if (\App\Helpers\PermissionHelper::hasDirectPermission('ver_gestion_vacaciones')) {
        $moduleNav[] = ['route' => 'employee_vacation_balance', 'label' => 'Vacaciones', 'icon' => 'fa-suitcase-rolling'];
    }
@endphp
