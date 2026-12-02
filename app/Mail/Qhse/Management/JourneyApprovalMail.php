<?php

namespace App\Mail\Qhse\Management;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Queue\SerializesModels;
use App\Models\Qhse\Management\Journey;

class JourneyApprovalMail extends Mailable
{
    use Queueable, SerializesModels;

    public $journey;
    public $hasAnomalies;

    /**
     * Inyectamos el viaje y detectamos si alguna unidad reportó anomalías
     */
    public function __construct(Journey $journey)
    {
        $this->journey = $journey;

        // Cargamos las unidades y sus inspecciones para poder leerlas
        $this->journey->loadMissing(['units.lightInspection', 'units.heavyInspection']);

        $this->hasAnomalies = false;
        foreach ($this->journey->units as $unit) {
            if (($unit->lightInspection && $unit->lightInspection->has_anomalies) ||
                ($unit->heavyInspection && $unit->heavyInspection->has_anomalies)) {
                $this->hasAnomalies = true;
                break; // Con una unidad con anomalía es suficiente
            }
        }
    }

    /**
     * Construye el mensaje y apunta a la vista correspondiente
     */
    public function build()
    {
        return $this->subject('Solicitud de Viaje por Autorizar: ' . $this->journey->folio)
                    ->view('emails.qhse.management.journey_approval');
    }
}
