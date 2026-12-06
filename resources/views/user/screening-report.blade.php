<!doctype html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <title>Laporan pemeriksaan NURA #{{ $record->id }}</title>
    <style>
        @page { margin: 38pt 40pt 44pt; }
        body { font-family: DejaVu Sans, sans-serif; font-size: 10pt; line-height: 1.55; color: #23374a; }
        .brand { font-size: 24pt; font-weight: bold; color: #155aaa; letter-spacing: 2pt; }
        .heading { border-bottom: 2pt solid #21a49b; padding-bottom: 12pt; margin-bottom: 16pt; }
        h1 { font-size: 17pt; margin: 5pt 0 2pt; }
        h2 { font-size: 12pt; color: #155aaa; margin: 18pt 0 8pt; page-break-after: avoid; }
        h3 { font-size: 10pt; margin: 10pt 0 4pt; page-break-after: avoid; }
        p { margin: 0 0 7pt; overflow-wrap: break-word; word-wrap: break-word; }
        .muted { color: #586b7d; font-size: 9pt; }
        table { width: 100%; border-collapse: collapse; }
        .identity td { background: #f0f5fa; padding: 9pt 12pt; vertical-align: top; width: 50%; }
        .label { font-size: 8pt; color: #586b7d; }
        .referral { background: #eef7f5; border-left: 4pt solid #14877f; padding: 12pt; page-break-inside: avoid; margin: 14pt 0; }
        .urgent { background: #fff1f1; border-color: #b42332; }
        .today { background: #fff7e7; border-color: #a56a10; }
        .question { border-top: 0.6pt solid #dce5ec; padding-top: 7pt; page-break-after: avoid; font-weight: bold; }
        .response { page-break-inside: avoid; }
        .answer { white-space: pre-wrap; margin-left: 12pt; }
        ul { margin: 4pt 0 7pt; padding-left: 18pt; }
        li { margin-bottom: 4pt; }
        .footer { position: fixed; bottom: -27pt; left: 0; right: 0; font-size: 8pt; color: #607285; border-top: 0.5pt solid #dce5ec; padding-top: 6pt; }
        .page { float: right; }
        .page:after { content: counter(page); }
        a { color: #155aaa; text-decoration: none; }
    </style>
</head>
<body>
    @php($report = $record->report)
    <div class="footer">NURA · Pemeriksaan #{{ $record->id }} · Bawa laporan ini saat konsultasi <span class="page">Halaman </span></div>
    <div class="heading">
        <div class="brand">NURA</div>
        <h1>Laporan skrining kesehatan anak</h1>
        <p class="muted">Catatan pengukuran, jawaban pengasuh, pengamatan foto, dan tindak lanjut</p>
    </div>
    <table class="identity">
        <tr>
            <td><span class="label">NAMA ANAK</span><br><strong>{{ $record->nama_anak }}</strong></td>
            <td><span class="label">IDENTITAS PEMERIKSAAN</span><br><strong>#{{ $record->id }}</strong></td>
        </tr>
        <tr>
            <td><span class="label">USIA DAN JENIS KELAMIN</span><br>{{ $record->usia_bulan }} bulan · {{ $record->jenis_kelamin === 'L' ? 'Laki-laki' : 'Perempuan' }}</td>
            <td><span class="label">TANGGAL PEMERIKSAAN</span><br>{{ $record->created_at->timezone('Asia/Jakarta')->format('d/m/Y H:i') }} WIB</td>
        </tr>
    </table>
    <div class="referral {{ $report['referral']['level'] ?? '' }}">
        <strong>Arahan pemeriksaan lanjutan</strong>
        @if(isset($report['referral']))
            <p><strong>{{ $report['referral']['action'] }}</strong></p>
            <p>{{ $report['referral']['timing'] }}</p>
            <ul>@foreach($report['referral']['reasons'] as $reason)<li>{{ $reason }}</li>@endforeach</ul>
            <p class="muted">{{ $report['referral']['note'] }}</p>
        @else
            <p>Belum dinilai. Arahan rujukan tidak tercatat pada pemeriksaan ini.</p>
        @endif
    </div>

    <h2>Pengukuran dan hasil skrining awal</h2>
    @if(isset($report['height']))
        <p><strong>Berat badan</strong> {{ $report['weight'] }} kg · <strong>Panjang/tinggi</strong> {{ $report['height'] }} cm · <strong>Posisi</strong> {{ $report['position'] }}</p>
    @elseif(!$report)
        <p>{{ $record->berat_badan }} kg · {{ $record->tinggi_badan }} cm</p>
    @else
        <p>Belum dinilai. Pengukuran tidak dilakukan pada sesi ini.</p>
    @endif
    <p><strong>Pertumbuhan — {{ $report['growth']['status'] ?? 'Belum dinilai' }}.</strong> {{ $report['growth']['detail'] ?? 'Metode pemeriksaan lama tidak tercatat.' }}</p>
    <p><strong>Anemia</strong> — {{ $report['anemia'] ?? 'Belum dinilai. Metode pemeriksaan lama tidak tercatat.' }}</p>

    <h2>Saran tindak lanjut</h2>
    <p class="answer response">{{ $report['advice'] ?? 'Saran terverifikasi belum tersedia untuk pemeriksaan lama.' }}</p>

    @if(($report['mode'] ?? null) === 'balita')
        <h2>Temuan visual dari foto</h2>
        @if(isset($report['visual_summary']))
            <div class="referral {{ $report['visual_summary']['state'] === 'attention' ? 'today' : '' }}">
                <strong>{{ $report['visual_summary']['title'] }}</strong>
                <p>{{ $report['visual_summary']['detail'] }}</p>
            </div>
        @endif
        <p class="muted">Hasil menggambarkan bagian yang terlihat pada foto. Tunjukkan temuan dan keluhan kepada tenaga kesehatan.</p>
        @forelse(array_unique(array_merge(array_keys($report['photo_quality'] ?? []), array_keys($report['photo_findings'] ?? []))) as $area)
            <h3>{{ ucfirst($area) }} — {{ $report['photo_quality'][$area] ?? 'Kualitas tidak tercatat' }}</h3>
            @forelse($report['photo_findings'][$area] ?? [] as $finding)
                <p>{{ $finding['label'] }} — <strong>{{ $finding['status'] }}</strong></p>
                @if($finding['status'] === 'Tampak pada foto')
                    @if(isset($finding['description']))<p>Yang terlihat · {{ $finding['description'] }}</p>@endif
                    @if(isset($finding['explanation']))<p>Artinya · {{ $finding['explanation'] }}</p>@endif
                    @if(isset($finding['source']))<p class="muted"><a href="{{ $finding['source']['url'] }}">{{ $finding['source']['title'] }}</a></p>@endif
                @endif
            @empty
                <p>Temuan visual belum tercatat.</p>
            @endforelse
        @empty
            <p>Belum dinilai. Foto tidak dikirim.</p>
        @endforelse
    @endif

    <h2>Jawaban kuesioner pengasuh</h2>
    <p class="muted">Versi {{ $report['questionnaire_version'] ?? 'tidak tercatat' }} · {{ $report['age_group'] ?? '' }}</p>
    <p>{{ $report['questionnaire_status'] ?? 'Belum dinilai. Jawaban tidak tercatat pada pemeriksaan lama.' }}</p>
    @foreach($report['questions'] ?? [] as $item)
        <div class="{{ mb_strlen($item['answer'] ?? '') < 400 ? 'response' : '' }}">
        <p class="question">{{ $loop->iteration }}. {{ $item['text'] }}</p>
        <p class="answer">{{ $item['answer'] ?? 'Tidak diisi' }}</p>
        </div>
    @endforeach

    @if(!empty($report['sources']))
        <h2>Acuan pertanyaan dan arahan</h2>
        <p class="muted">Pertanyaan disesuaikan untuk pencatatan pengasuh. Pemeriksaan langsung diperlukan untuk penilaian klinis.</p>
        @foreach($report['sources'] as $source)
            <p class="muted"><a href="{{ $source['url'] }}">{{ $source['title'] }}</a></p>
        @endforeach
    @endif
</body>
</html>
