<?php

namespace App\Services;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class GeminiService
{
    public function chat(array $messages, string $systemPrompt = '', float $temperature = 0.4): string
    {
        $contents = array_map(fn (array $message) => [
            'role' => in_array($message['role'], ['assistant', 'model'], true) ? 'model' : 'user',
            'parts' => [['text' => $message['text']]],
        ], $messages);

        $body = ['contents' => $contents, 'generationConfig' => ['temperature' => $temperature]];
        if ($systemPrompt !== '') {
            $body['systemInstruction'] = ['parts' => [['text' => $systemPrompt]]];
        }

        return $this->generate($body);
    }

    public function structured(string $instruction, array $parts, array $properties): array
    {
        $body = [
            'systemInstruction' => ['parts' => [['text' => $instruction]]],
            'contents' => [['parts' => $parts]],
            'generationConfig' => [
                'responseMimeType' => 'application/json',
                'responseSchema' => [
                    'type' => 'OBJECT', 'properties' => $properties, 'required' => array_keys($properties),
                ],
            ],
        ];
        try {
            $result = json_decode($this->generate($body), true, flags: JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            throw new RuntimeException('Format hasil Gemini tidak valid. Coba lagi.');
        }
        if (! is_array($result)) {
            throw new RuntimeException('Format hasil Gemini tidak valid. Coba lagi.');
        }

        return $result;
    }

    private function generate(array $body): string
    {
        $key = (string) config('services.gemini.key');
        $model = (string) config('services.gemini.model');

        if ($key === '' || ! preg_match('/^gemini-[a-z0-9.-]+$/', $model)) {
            throw new RuntimeException('Konfigurasi Gemini belum lengkap.');
        }

        try {
            $response = Http::acceptJson()
                ->withHeaders(['x-goog-api-key' => $key])
                ->connectTimeout(5)
                ->timeout(25)
                ->post("https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent", $body);
        } catch (ConnectionException) {
            throw new RuntimeException('Koneksi Gemini gagal atau waktu tunggu habis. Coba lagi.');
        }

        if (! $response->successful()) {
            throw new RuntimeException(match ($response->status()) {
                400, 401, 403 => 'Gemini menolak permintaan. Periksa key dan hak akses model.',
                404 => 'Model Gemini tidak tersedia. Periksa GEMINI_MODEL.',
                429 => 'Kuota Gemini habis atau batas permintaan tercapai. Coba lagi nanti.',
                default => 'Gemini sedang tidak tersedia. Coba lagi.',
            });
        }

        $candidate = $response->json('candidates.0');
        $parts = $candidate['content']['parts'] ?? null;
        $text = collect(is_array($parts) ? $parts : [])
            ->filter(fn ($part) => is_array($part) && empty($part['thought']) && is_string($part['text'] ?? null))
            ->pluck('text')->implode('');

        if (($candidate['finishReason'] ?? null) !== 'STOP' || trim($text) === '') {
            throw new RuntimeException('Gemini tidak menghasilkan respons lengkap. Coba lagi.');
        }

        return trim($text);
    }
}
