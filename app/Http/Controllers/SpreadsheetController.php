<?php

namespace App\Http\Controllers;

use App\Models\ChildScreening;
use App\Services\ExaminationImportService;
use App\Services\ExaminationSpreadsheet;
use Illuminate\Http\Request;

class SpreadsheetController extends Controller
{
    public function index(Request $request, ExaminationSpreadsheet $spreadsheet)
    {
        $records = ChildScreening::query()
            ->where(fn ($query) => $query->whereNotNull('saved_at')->orWhereNull('submission_id'))
            ->orderBy('id')->get();

        return response()->json([
            'rows' => $spreadsheet->rows($records, $request->getSchemeAndHttpHost()),
            'total' => $records->count(),
            'generated_at' => now()->toIso8601String(),
            'google_sheets_sync_enabled' => false,
        ])->header('Cache-Control', 'private, no-store');
    }

    public function import(Request $request, ExaminationImportService $importer)
    {
        $data = $request->validate(['file' => 'required|file|mimes:csv,txt,xlsx|max:5120']);

        return response()->json($importer->import($data['file']->getRealPath(), $request->user()->id));
    }

    public function export(Request $request, ExaminationSpreadsheet $spreadsheet)
    {
        $records = ChildScreening::query()->where(fn ($query) => $query->whereNotNull('saved_at')->orWhereNull('submission_id'))->orderBy('id')->get();

        return response()->streamDownload(function () use ($records, $spreadsheet, $request) {
            $stream = fopen('php://output', 'w');
            fwrite($stream, "\xEF\xBB\xBF");
            foreach ($spreadsheet->rows($records, $request->getSchemeAndHttpHost()) as $row) {
                // Text from users stays text when CSV is opened in Excel or imported to Sheets.
                $safe = array_map(fn ($value) => preg_match('/^\s*[=+@-]/u', (string) $value) ? "'".$value : $value, $row);
                fputcsv($stream, $safe, escape: '');
            }
            fclose($stream);
        }, 'NURA-pemeriksaan.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }
}
