{{-- resources/views/modules/systems/tickets/index.blade.php --}}
@extends('components.layouts.module')

@php
    $moduleTitle = 'VesCore - Tickets';
    $moduleBase = 'systems/tickets';

    // Colores del módulo (mismos nombres que el :root de module.css)
    // Base: colores institucionales #344955 · #4A6572 · #8EACB8 · #E9EEF0
    $moduleTheme = [
        // ── TONOS PRINCIPALES (azul acero, a partir de #344955) ──
        'primary-darker' => '#263640',
        'primary-dark' => '#344955',
        'primary-mid' => '#4a6572',
        'primary-light' => '#f3f6f7',

        // ── TONOS SECUNDARIOS / NEUTROS ──
        'secondary-dark' => '#2f424c',
        'secondary-medium' => '#5b7682',
        'secondary-light' => '#8eacb8',
        'secondary-lighter' => '#c9d6dc',

        // ── SUPERFICIES ──
        'surface' => '#ffffff',
        'surface-alt' => '#e9eef0',
        'surface-muted' => '#dce4e8',
        'surface-dark' => '#263640',   // header (nav) = primary-darker
    ];

    // Links del nav: route es relativo a $moduleBase
    $moduleNav = [
        ['route' => 'management-tickets', 'label' => 'Gestión de Tickets', 'icon' => 'fa-ticket-alt', 'default' => true],
    ];

    // Links que dependen de permisos (se revisa aquí, así ningún controlador
    // tiene que mandar variables para el menú)
    if (\App\Helpers\PermissionHelper::hasDirectPermission('ver_estadisticas_tickets')) {
        $moduleNav[] = ['route' => 'stats', 'label' => 'Estadísticas', 'icon' => 'fa-chart-bar'];
    }
@endphp
