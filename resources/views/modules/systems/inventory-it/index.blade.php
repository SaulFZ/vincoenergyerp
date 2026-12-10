{{-- resources/views/modules/systems/inventory-it/index.blade.php --}}
@extends('components.layouts.module')

@php
    $moduleTitle = 'VesCore - Inventario TI';
    $moduleBase = 'systems/inventory-it';

    // Colores del módulo (mismos nombres que el :root de module.css)
    $moduleTheme = [
        // ── TONOS PRINCIPALES (Azules grisáceos suaves) ──
        'primary-darker' => '#2a3441',
        'primary-dark' => '#465669',
        'primary-mid' => '#687a8f',
        'primary-light' => '#f3f6f9',

        // ── TONOS SECUNDARIOS / NEUTROS ──
        'secondary-dark' => '#354253',
        'secondary-medium' => '#546578',
        'secondary-light' => '#899ab0',
        'secondary-lighter' => '#b9c6d6',

        // ── SUPERFICIES ──
        'surface' => '#ffffff',
        'surface-alt' => '#eef2f6',
        'surface-muted' => '#e4e9f0',
        'surface-dark' => '#465669',
    ];

    // Links del nav: route es relativo a $moduleBase
    $moduleNav = [
        ['route' => 'equipment', 'label' => 'Equipos', 'icon' => 'fa-laptop', 'default' => true],
    ];
@endphp
