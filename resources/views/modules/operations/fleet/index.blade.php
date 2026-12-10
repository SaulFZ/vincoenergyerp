{{-- resources/views/modules/operations/fleet/index.blade.php --}}
@extends('components.layouts.module')

@php
    $moduleTitle = 'VesCore - Flota VES';
    $moduleBase = 'operations/fleet';

    // Colores del módulo (mismos nombres que el :root de module.css)
    $moduleTheme = [
        // ── TONOS PRINCIPALES (Azul acero / marino industrial) ──
        'primary-darker' => '#16233a',
        'primary-dark' => '#1f3350',
        'primary-mid' => '#4a5f80',
        'primary-light' => '#f4f6fa',

        // ── TONOS SECUNDARIOS / NEUTROS ──
        'secondary-dark' => '#26395a',
        'secondary-medium' => '#3e5478',
        'secondary-light' => '#8293ad',
        'secondary-lighter' => '#bcc7d8',

        // ── SUPERFICIES ──
        'surface' => '#ffffff',
        'surface-alt' => '#eef2f8',
        'surface-muted' => '#e1e7f0',
        'surface-dark' => '#1f3350',
    ];

    // Links del nav: route es relativo a $moduleBase
    $moduleNav = [
        ['route' => 'program', 'label' => 'Programa de Mantenimiento', 'icon' => 'fa-truck-moving', 'default' => true],
    ];
@endphp
