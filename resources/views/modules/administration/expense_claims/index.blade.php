{{-- resources/views/modules/administration/expense_claims/index.blade.php --}}
@extends('components.layouts.module')

@php
    $moduleTitle = 'VesCore - Reembolsos';
    $moduleBase = 'administration/expense-claims';

    // Colores del módulo (mismos nombres que el :root de module.css)
    $moduleTheme = [
        // ── TONOS PRINCIPALES ──
        'primary-darker' => '#0c182b',
        'primary-dark' => '#152845',
        'primary-mid' => '#20406d',
        'primary-bright' => '#2d5a9b', // Azul más vivo (focus, enlaces, resaltados)
        'primary-light' => '#e6edf7',
        'primary-soft' => '#20406d1f',

        // ── TONOS SECUNDARIOS / NEUTROS ──
        'secondary-dark' => '#111827',
        'secondary-medium' => '#1f2937',
        'secondary-light' => '#374151',
        'secondary-lighter' => '#4b5563',
        'secondary-soft' => '#1f293714',

        // ── SUPERFICIES ──
        'surface' => '#ffffff',
        'surface-alt' => '#f8fafc',
        'surface-muted' => '#f1f5f9',
        'surface-dark' => '#0c182b',
    ];

    // Ajusta route a como estén definidas en web.php
    $moduleNav = [
        ['route' => 'reimbursements', 'label' => 'Reembolsos', 'icon' => 'fa-hand-holding-dollar', 'default' => true],
        ['route' => 'advances', 'label' => 'Anticipos', 'icon' => 'fa-money-bill-transfer'],
        ['route' => 'accounts-payable', 'label' => 'Cuentas por Pagar', 'icon' => 'fa-file-invoice-dollar'],
        ['route' => 'statistics', 'label' => 'Estadísticas', 'icon' => 'fa-chart-pie'],
        ['route' => 'settings', 'label' => 'Configuración', 'icon' => 'fa-gear'],
    ];
@endphp
