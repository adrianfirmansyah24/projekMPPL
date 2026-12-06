import React from 'react';
import { Activity, AlertTriangle, ArrowUpRight, Baby, Camera, CheckCircle2, ClipboardList, Download, Eye, HeartPulse, Info, Scale } from 'lucide-react';
import { photoAreas } from './ScreeningPhotos';

const tones = {
  attention: { panel: 'border-amber-200 bg-amber-50', text: 'text-amber-950', icon: AlertTriangle },
  incomplete: { panel: 'border-slate-200 bg-slate-50', text: 'text-slate-700', icon: Info },
  reassuring: { panel: 'border-teal-200 bg-teal-50', text: 'text-teal-950', icon: CheckCircle2 },
};

export default function ExaminationReport({ record }) {
  const report = record.report;
  const photos = Object.entries(report?.photo_findings ?? {});
  const findings = photos.flatMap(([, items]) => items);
  const found = findings.filter(item => item.status === 'Tampak pada foto').length;
  const unknown = findings.filter(item => item.status === 'Tidak dapat dinilai').length;
  const questions = report?.questions ?? [];
  const answered = questions.filter(item => typeof item.answer === 'string' && item.answer.trim() !== '').length;
  const assessed = findings.filter(item => ['Tampak pada foto', 'Tidak tampak pada foto'].includes(item.status)).length;
  const complaints = questions.filter(item => ['Ya', 'Ya, sering', 'Kadang-kadang'].includes(item.answer) && item.key !== 'protein_hewani');
  const growthStatus = report?.growth?.status ?? 'Belum dinilai';
  const growthTone = growthStatus === 'Dalam rentang rujukan' ? 'border-teal-100 bg-teal-50' : ['Pendek', 'Sangat pendek', 'Tinggi'].includes(growthStatus) ? 'border-amber-200 bg-amber-50' : 'border-slate-200 bg-slate-50';
  const referral = report?.referral;
  const urgent = referral?.level === 'urgent';
  const today = referral?.level === 'today';
  const state = found > 0 ? 'attention' : findings.length === 0 || unknown > 0 ? 'incomplete' : 'reassuring';
  const visual = report?.visual_summary ?? {
    title: found ? 'Ada tanda visual yang perlu ditinjau' : findings.length && !unknown ? 'Tidak tampak tanda yang dinilai pada foto ini' : 'Penilaian foto belum lengkap',
    detail: 'Hasil berlaku untuk bagian yang terlihat pada foto. Cocokkan dengan keluhan, jawaban pengasuh, dan pemeriksaan langsung.',
  };
  const date = new Date(record.created_at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' });

  return <article className="space-y-5 break-words">
    <header className="overflow-hidden rounded-2xl bg-gradient-to-br from-[#103c78] via-[#176891] to-[#13877d] p-5 text-white sm:p-7">
      <p className="flex items-center gap-2 text-sm font-semibold text-blue-100"><HeartPulse className="h-5 w-5" />Hasil skrining awal</p>
      <h2 className="mt-3 text-2xl font-extrabold leading-tight sm:text-3xl">Pemeriksaan #{record.id} · {record.nama_anak}</h2>
      <p className="mt-3 text-sm leading-relaxed text-blue-50">{date} WIB · {record.usia_bulan} bulan · {record.jenis_kelamin === 'L' ? 'Laki-laki' : 'Perempuan'}</p>
      <div className="mt-5 grid grid-cols-2 gap-3 border-t border-white/20 pt-4 text-sm">
        <p><span className="block text-xl font-bold">{assessed ? found : '—'}</span>Tanda tampak pada foto</p>
        <p><span className="block text-xl font-bold">{answered}</span>Jawaban terisi</p>
      </div>
    </header>

    <section className={`rounded-2xl border p-5 ${urgent ? 'border-rose-300 bg-rose-50' : today ? 'border-amber-300 bg-amber-50' : 'border-blue-200 bg-blue-50'}`}>
      <h3 className="flex items-center gap-2 font-bold"><HeartPulse className="h-5 w-5 shrink-0" />Langkah berikutnya</h3>
      {referral ? <>
        <p className={`mt-2 text-lg font-bold ${urgent ? 'text-rose-900' : today ? 'text-amber-950' : 'text-[#103c78]'}`}>{referral.action}</p>
        <p className="mt-2 text-sm leading-relaxed">{referral.timing}</p>
        <ul className="ml-5 mt-3 list-disc space-y-1 text-sm">{referral.reasons.map(reason => <li key={reason}>{reason}</li>)}</ul>
        <p className="mt-3 text-xs leading-relaxed text-slate-600">{referral.note}</p>
      </> : <p className="mt-2 text-sm">Belum dinilai. Arahan rujukan tidak tercatat pada pemeriksaan ini.</p>}
    </section>

    {report?.mode === 'balita' && <section className="space-y-3" aria-label="Hasil foto pemeriksaan">
      <h3 className="flex items-center gap-2 text-lg font-bold"><Camera className="h-5 w-5 text-nura-blue" />Temuan visual dari foto</h3>
      <div className={`rounded-2xl border p-4 ${tones[state].panel} ${tones[state].text}`}>
        <p className="font-bold">{visual.title}</p>
        <p className="mt-1 text-sm leading-relaxed">{visual.detail}</p>
      </div>
      {Object.keys({ ...report.photo_quality, ...report.photo_findings }).map(area => {
        const items = report.photo_findings?.[area] ?? [];
        const areaState = items.some(item => item.status === 'Tampak pada foto') ? 'attention'
          : !items.length || items.some(item => item.status === 'Tidak dapat dinilai') ? 'incomplete' : 'reassuring';
        const tone = tones[areaState];
        const StatusIcon = tone.icon;
        return <div key={area} className={`rounded-2xl border p-4 sm:p-5 ${tone.panel}`}>
          <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
            <h4 className={`flex items-center gap-2 text-lg font-bold ${tone.text}`}><StatusIcon className="h-5 w-5" />{photoAreas[area]}</h4>
            <p className="text-sm text-slate-600">{report.photo_quality?.[area] ?? 'Kualitas tidak tercatat'}</p>
          </div>
          {items.length ? <ul className="space-y-3">{items.map(item => <li key={item.key ?? item.label} className="rounded-xl bg-white/75 p-3">
            <div className="flex flex-wrap justify-between gap-2">
              <p className="font-semibold">{item.label}</p>
              <p className={`text-sm font-bold ${item.status === 'Tampak pada foto' ? 'text-amber-800' : item.status === 'Tidak tampak pada foto' ? 'text-teal-800' : 'text-slate-600'}`}>{item.status}</p>
            </div>
            {item.status === 'Tampak pada foto' && <>
              {item.description && <p className="mt-2 text-sm leading-relaxed"><strong>Yang terlihat</strong> · {item.description}</p>}
              {item.explanation && <p className="mt-2 text-sm leading-relaxed"><strong>Artinya</strong> · {item.explanation}</p>}
              {item.source && <a className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-nura-blue underline" href={item.source.url} target="_blank" rel="noopener noreferrer">{item.source.title}<ArrowUpRight className="h-3 w-3" /></a>}
              {!item.description && <p className="mt-2 text-sm text-slate-600">Deskripsi rinci belum tercatat pada pemeriksaan ini.</p>}
            </>}
          </li>)}</ul> : <p className="text-sm">Temuan visual belum tercatat.</p>}
        </div>;
      })}
    </section>}

    <section className="grid gap-3 sm:grid-cols-2">
      <div className="rounded-2xl border border-blue-100 bg-blue-50 p-5">
        <h3 className="flex items-center gap-2 font-bold text-[#103c78]"><Scale className="h-5 w-5" />Pengukuran</h3>
        <p className="mt-3 text-lg font-bold">{report?.height != null ? `${report.weight} kg · ${report.height} cm` : report ? 'Belum dinilai' : `${record.berat_badan} kg · ${record.tinggi_badan} cm`}</p>
        <p className="mt-1 text-sm">{report?.position ? `Posisi ${report.position}` : 'Pengukuran tidak tercatat pada sesi ini.'}</p>
      </div>
      <div className={`rounded-2xl border p-5 ${growthTone}`}>
        <h3 className="flex items-center gap-2 font-bold text-teal-900"><Activity className="h-5 w-5" />Pertumbuhan</h3>
        <p className="mt-3 text-lg font-bold">{growthStatus}</p>
        <p className="mt-1 text-sm leading-relaxed">{report?.growth?.detail ?? 'Metode pemeriksaan lama tidak tercatat.'}</p>
      </div>
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:col-span-2">
        <h3 className="font-bold">Pemeriksaan anemia</h3>
        <p className="mt-1 text-sm leading-relaxed">{report?.anemia ?? 'Belum dinilai. Metode pemeriksaan lama tidak tercatat.'}</p>
      </div>
    </section>

    {complaints.length > 0 && <section className="rounded-2xl border border-amber-100 bg-amber-50 p-5">
      <h3 className="flex items-center gap-2 font-bold text-amber-950"><ClipboardList className="h-5 w-5" />Hal yang dilaporkan pengasuh</h3>
      <ul className="mt-3 space-y-3">{complaints.map(item => <li key={item.key} className="text-sm"><p>{item.text}</p><p className="mt-1 font-bold">{item.answer}</p></li>)}</ul>
    </section>}

    <section className="rounded-2xl border border-teal-200 bg-gradient-to-br from-teal-50 to-blue-50 p-5">
      <h3 className="flex items-center gap-2 text-lg font-bold text-teal-950"><Baby className="h-5 w-5" />Saran untuk pengasuh</h3>
      <p className="mt-3 whitespace-pre-wrap leading-relaxed">{report?.advice ?? 'Saran terverifikasi belum tersedia untuk pemeriksaan lama.'}</p>
    </section>

    <details open className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
      <summary className="cursor-pointer text-lg font-bold">Lihat {questions.length} jawaban kuesioner</summary>
      <p className="mt-2 text-sm text-slate-600">Kuesioner {report?.questionnaire_version} · {report?.age_group}</p>
      <p className="mt-1 text-sm text-slate-600">{report?.questionnaire_status ?? 'Belum dinilai. Jawaban tidak tercatat pada pemeriksaan lama.'}</p>
      <ol className="mt-4 space-y-3">{questions.map((item, index) => <li key={item.key} className="rounded-xl bg-white p-4 text-sm">
        <p>{index + 1}. {item.text}</p><p className="mt-2 whitespace-pre-wrap font-bold text-[#103c78]">{item.answer ?? 'Tidak diisi'}</p>
      </li>)}</ol>
    </details>

    {(record.saved_at || !record.submission_id) && <div className="flex flex-wrap gap-3 border-t border-slate-200 pt-4">
      <a className="inline-flex items-center gap-2 rounded-xl bg-nura-blue px-5 py-3 font-bold text-white" href={`/pemeriksaan/${record.id}/pdf?view=1`} target="_blank" rel="noopener noreferrer"><Eye className="h-4 w-4" />Buka PDF</a>
      <a className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-5 py-3 font-semibold text-[#103c78]" href={`/pemeriksaan/${record.id}/pdf`}><Download className="h-4 w-4" />Unduh PDF</a>
    </div>}
  </article>;
}
