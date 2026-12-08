{{-- resources/views/modules/systems/user-management/index.blade.php --}}
@extends('components.layouts.module')

@php
    $moduleTitle = 'VesCore - Gestión de Usuarios';
    $moduleBase = 'systems/user-management';

    // Colores del módulo (mismos nombres que el :root de module.css)
    $moduleTheme = [
        // ── TONOS PRINCIPALES ──
        'primary-darker' => '#00223f',
        'primary-dark' => '#003563',
        'primary-mid' => '#3f6a93',
        'primary-bright' => '#4f7fae',
        'primary-light' => '#f4f7fa',

        // ── TONOS SECUNDARIOS ──
        'secondary-dark' => '#b4641b',
        'secondary-medium' => '#d67e29',
        'secondary-light' => '#e59a50',
        'secondary-lighter' => '#d67e2926',

        // ── SUPERFICIES Y BORDES ──
        'surface' => '#ffffff',
        'surface-alt' => '#f3f6f9',
        'surface-muted' => '#e8edf3',
        'surface-dark' => '#003563',
    ];

    // Links del nav: route es relativo a $moduleBase
    $moduleNav = [
        ['route' => 'users', 'label' => 'Usuarios', 'icon' => 'fa-users-cog', 'default' => true],
        ['route' => 'employee-cards', 'label' => 'Credenciales QR', 'icon' => 'fa-qrcode'],
    ];
@endphp
