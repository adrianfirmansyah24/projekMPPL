<?php

namespace App\Services;

use Illuminate\Validation\ValidationException;
use ZipArchive;

class SpreadsheetReader
{
    public function read(string $file): array
    {
        $signature = file_get_contents($file, false, null, 0, 2);
        if ($signature !== 'PK') {
            $stream = fopen($file, 'r');
            $offset = fread($stream, 3) === "\xEF\xBB\xBF" ? 3 : 0;
            fseek($stream, $offset);
            $first = fgets($stream);
            fseek($stream, $offset);
            $delimiter = substr_count($first ?: '', ';') > substr_count($first ?: '', ',') ? ';' : ',';
            $rows = [];
            while (($row = fgetcsv($stream, separator: $delimiter, escape: '')) !== false) {
                $row[0] = preg_replace('/^\x{FEFF}/u', '', $row[0] ?? '');
                $rows[] = $row;
            }
            fclose($stream);

            return $rows;
        }

        $zip = new ZipArchive;
        $rows = [];
        if ($zip->open($file) !== true) {
            return $rows;
        }

        $size = 0;
        for ($entry = 0; $entry < $zip->numFiles; $entry++) {
            $size += $zip->statIndex($entry)['size'];
        }
        if ($size > 20000000) {
            $zip->close();
            throw ValidationException::withMessages(['file' => 'Konten Excel terlalu besar.']);
        }

        $sharedStrings = [];
        $xmlStr = $zip->getFromName('xl/sharedStrings.xml');
        if ($xmlStr !== false) {
            $xml = $this->xml($xmlStr);
            foreach ($xml->si as $si) {
                $sharedStrings[] = implode('', array_map('strval', $si->xpath('.//*[local-name()="t"]') ?: []));
            }
        }

        $sheetStr = $zip->getFromName('xl/worksheets/sheet1.xml');
        if ($sheetStr !== false) {
            $xml = $this->xml($sheetStr);
            foreach ($xml->sheetData->row as $row) {
                $rowData = [];
                foreach ($row->c as $c) {
                    $ref = (string) ($c['r'] ?? '');
                    preg_match('/^[A-Z]+/i', $ref, $matches);
                    $colLetter = $matches[0] ?? '';
                    if ($colLetter === '') {
                        continue;
                    }
                    $colIndex = 0;
                    $len = strlen($colLetter);
                    for ($k = 0; $k < $len; $k++) {
                        $colIndex = $colIndex * 26 + (ord(strtoupper($colLetter[$k])) - 64);
                    }
                    $colIndex--;
                    if ($colIndex > 255) {
                        throw ValidationException::withMessages(['file' => 'Excel memuat terlalu banyak kolom.']);
                    }

                    $val = trim((string) ($c->v ?? ''));
                    if ((string) ($c['t'] ?? '') === 's') {
                        $val = $sharedStrings[(int) $val] ?? $val;
                    }
                    if ((string) ($c['t'] ?? '') === 'inlineStr') {
                        $val = implode('', array_map('strval', $c->xpath('.//*[local-name()="t"]') ?: []));
                    }
                    $rowData[$colIndex] = $val;
                }
                if (! empty($rowData)) {
                    $maxIndex = max(array_keys($rowData));
                    for ($idx = 0; $idx <= $maxIndex; $idx++) {
                        $rowData[$idx] ??= '';
                    }
                    ksort($rowData);
                    $rows[] = array_values($rowData);
                }
            }
        }
        $zip->close();

        return $rows;
    }

    private function xml(string $text): \SimpleXMLElement
    {
        if (stripos($text, '<!DOCTYPE') !== false) {
            throw ValidationException::withMessages(['file' => 'Struktur Excel tidak didukung.']);
        }
        $previous = libxml_use_internal_errors(true);
        try {
            $xml = simplexml_load_string($text, options: LIBXML_NONET);
            if ($xml === false) {
                throw ValidationException::withMessages(['file' => 'Berkas Excel rusak atau tidak dapat dibaca.']);
            }

            return $xml;
        } finally {
            libxml_clear_errors();
            libxml_use_internal_errors($previous);
        }
    }
}
