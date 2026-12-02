<?php

namespace App\Mail\Qhse\Management;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Queue\SerializesModels;
use App\Models\Qhse\Management\Journey;

class AnomalyNotificationMail extends Mailable
{
    use Queueable, SerializesModels;

    public $journey;
    public $anomaliesList;

    /**
     * Inyectamos el viaje y la lista de unidades con anomalías
     */
    public function __construct(Journey $journey, array $anomaliesList)
    {
        $this->journey       = $journey;
        $this->anomaliesList = $anomaliesList;
    }

    /**
     * Construye el mensaje y apunta a la vista correspondiente
     */
    public function build()
    {
        return $this->subject('Alerta de Anomalía Vehicular: ' . $this->journey->folio)
                    ->view('emails.qhse.management.anomaly_notification');
    }
}
