<?php

namespace App\Http\Controllers;

use App\Models\MentalHealthScan;
use Barryvdh\DomPDF\Facade\Pdf;

class MentalHealthScanController extends Controller
{
    public function show(int $id)
    {
        $query = MentalHealthScan::with('previousSession');
        if (! auth()->user()->isAdmin()) {
            $query->where('user_id', auth()->id());
        }
        $record = $query->findOrFail($id);

        if ($record->analisis_gabungan_ai) {
            $record->laporan_gabungan_decoded = json_decode($record->analisis_gabungan_ai, true);
        }

        return response()->json($record);
    }

    public function downloadPdf($id)
    {
        $query = MentalHealthScan::query();
        if (! auth()->user()->isAdmin()) {
            $query->where('user_id', auth()->id());
        }
        $scan = $query->findOrFail($id);

        $laporan = [];
        if ($scan->analisis_gabungan_ai) {
            $laporan = json_decode($scan->analisis_gabungan_ai, true);
        }

        $pdf = Pdf::loadView('user.pdf-report', [
            'scan' => $scan,
            'laporan' => $laporan,
        ]);

        return $pdf->download("NURA-arsip-kuesioner-{$scan->id}.pdf");
    }

    /**
     * Get list of mental health scan records as JSON
     */
    public function listScans()
    {
        $query = MentalHealthScan::query()
            ->select(['id', 'nama_pasien', 'usia_pasien', 'created_at'])
            ->latest('id');
        if (! auth()->user()->isAdmin()) {
            $query->where('user_id', auth()->id());
        }

        return response()->json($query->get());
    }
}
