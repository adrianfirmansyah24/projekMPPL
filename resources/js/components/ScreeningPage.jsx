import React, { useRef, useState } from 'react';
import catalog from '../../data/questionnaire.json';
import { csrfToken } from '../api';
import ScreeningPhotos from './ScreeningPhotos';
import ExaminationReport from './ExaminationReport';
export { default as ExaminationReport } from './ExaminationReport';

export const examinationDate = (value) => new Date(value).toLocaleString('id-ID', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta',
});

export async function trackerRequest(path = '', options = {}) {
  const response = await fetch('/api/tracker' + path, {
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrfToken },
    ...options,
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(Object.values(data.errors || {}).flat()[0] || data.message || 'Pemeriksaan gagal diproses.');
  }
  return data;
}

const inputStyle = 'mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base focus:border-nura-blue';
const buttonStyle = 'inline-flex items-center justify-center rounded-xl bg-nura-blue px-5 py-3 text-sm font-bold text-white disabled:opacity-50';
const cardStyle = 'mx-auto max-w-3xl space-y-5 rounded-2xl border border-slate-200 bg-white p-4 text-nura-foreground sm:p-6';

export default function ScreeningPage({ onSaveHistory, mode = 'balita' }) {
  const [patient, setPatient] = useState({ nama_anak: '', usia_bulan: '', jenis_kelamin: 'L', berat_badan: '', tinggi_badan: '', posisi: '' });
  const [answers, setAnswers] = useState({});
  const [photos, setPhotos] = useState({});
  const [photoPending, setPhotoPending] = useState(false);
  const [record, setRecord] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submission = useRef(null);
  const inFlight = useRef(false);

  const ageInYears = mode === 'kuesioner';
  const toMonths = value => Number(value) * (ageInYears ? 12 : 1);
  const age = toMonths(patient.usia_bulan);
  const group = patient.usia_bulan === '' ? undefined : catalog.groups.find(item => age >= item.min && age <= item.max);
  const groupsMax = ageInYears ? 12 : 60;
  const complete = (group?.questions ?? []).every(q => q.optional || Object.hasOwn(q.options ?? catalog.options, answers[q.key]));

  const update = (key, value) => {
    if (key === 'usia_bulan' && group?.key !== catalog.groups.find(item => value !== '' && toMonths(value) >= item.min && toMonths(value) <= item.max)?.key) {
      setAnswers({});
    }
    setPatient(current => ({ ...current, [key]: value }));
  };

  const analyze = async event => {
    event.preventDefault();
    if (inFlight.current || photoPending || !complete) return;
    const payload = { ...patient, usia_bulan: age, mode, answers, ...(mode === 'balita' && { photos }) };
    const input = JSON.stringify(payload);
    if (submission.current?.input !== input) submission.current = { input, id: crypto.randomUUID() };
    inFlight.current = true;
    setBusy(true);
    setError('');
    try {
      const result = await trackerRequest('', {
        method: 'POST',
        body: JSON.stringify({ ...payload, submission_id: submission.current.id }),
      });
      setRecord(result.record);
    } catch (cause) {
      setError(cause.message);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  const save = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError('');
    try {
      const saved = await trackerRequest(`/${record.id}/save`, { method: 'PUT' });
      setRecord(saved);
      onSaveHistory(saved);
    } catch (cause) {
      setError(cause.message);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  return <div className={cardStyle} aria-busy={busy}>
    <h1 className="text-2xl font-extrabold">{mode === 'balita' ? 'Skrining balita' : 'Kuesioner perilaku anak'}</h1>
    {ageInYears && <p>Kuesioner untuk orang tua atau pengasuh anak usia 1–12 tahun. Jawaban mencatat perilaku dan kebiasaan sehari-hari untuk skrining awal.</p>}
    {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-rose-800">{error}</p>}
    {record ? <>
      <ExaminationReport record={record} />
      {record.saved_at
        ? <p role="status" className="font-semibold text-teal-800">Pemeriksaan tersimpan di riwayat.</p>
        : <button type="button" className={buttonStyle} disabled={busy} onClick={save}>{busy ? 'Menyimpan…' : 'Simpan ke riwayat'}</button>}
      <button type="button" className="ml-3 rounded-xl border border-slate-300 px-4 py-2" disabled={busy} onClick={() => {
        setRecord(null);
        setError('');
        submission.current = null;
        if (record.saved_at) {
          setPatient({ nama_anak: '', usia_bulan: '', jenis_kelamin: 'L', berat_badan: '', tinggi_badan: '', posisi: '' });
          setAnswers({});
          setPhotos({});
        }
      }}>{record.saved_at ? 'Pemeriksaan baru' : 'Ubah data'}</button>
    </> : <form onSubmit={analyze} className="space-y-5">
      <section aria-labelledby="child-data" className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
        <h2 id="child-data" className="text-lg font-bold">Data anak</h2>
        <p className="mb-4 text-sm text-slate-600">Isi identitas anak yang diperiksa. Pastikan usia dan jenis kelamin sudah sesuai.</p>
        <fieldset disabled={busy} className="min-w-0 grid gap-4 sm:grid-cols-2">
          <label>Nama pasien
            <input required maxLength={100} className={inputStyle} value={patient.nama_anak} onChange={e => update('nama_anak', e.target.value)} />
          </label>
          <label>Usia ({ageInYears ? 'tahun penuh' : 'bulan penuh'})
            <input required type="number" min={ageInYears ? 1 : 0} max={groupsMax} className={inputStyle} value={patient.usia_bulan} onChange={e => update('usia_bulan', e.target.value)} />
          </label>
          <label>Jenis kelamin
            <select className={inputStyle} value={patient.jenis_kelamin} onChange={e => update('jenis_kelamin', e.target.value)}>
              <option value="L">Laki-laki</option><option value="P">Perempuan</option>
            </select>
          </label>
        </fieldset>
      </section>
      {mode === 'balita' && <section aria-labelledby="child-measurements" className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
        <h2 id="child-measurements" className="text-lg font-bold">Pengukuran anak</h2>
        <p className="mb-4 text-sm text-slate-600">Gunakan hasil timbangan dan pengukuran terbaru.</p>
        <fieldset disabled={busy} className="min-w-0 grid gap-4 sm:grid-cols-2">
          <label>Berat badan (kg)
            <input required type="number" step="0.1" min="0.1" max="100" className={inputStyle} value={patient.berat_badan} onChange={e => update('berat_badan', e.target.value)} />
          </label>
          <label>Panjang atau tinggi (cm)
            <input required type="number" step="0.1" min="20" max="160" className={inputStyle} value={patient.tinggi_badan} onChange={e => update('tinggi_badan', e.target.value)} />
          </label>
          <label>Posisi pengukuran
            <select required className={inputStyle} value={patient.posisi} onChange={e => update('posisi', e.target.value)}>
              <option value="">Pilih posisi</option><option value="telentang">Telentang</option><option value="berdiri">Berdiri</option>
            </select>
          </label>
        </fieldset>
      </section>}
      {mode === 'balita' && <section aria-label="Foto pemeriksaan anak" className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"><ScreeningPhotos photos={photos} disabled={busy} onPending={setPhotoPending} onChange={(area, image) => {
        setPhotos(current => {
          const next = { ...current };
          if (image) next[area] = image;
          else delete next[area];
          return next;
        });
      }} /></section>}
      {patient.usia_bulan !== '' && age >= 0 && age < 12 && <p>Belum dinilai. Pertanyaan untuk usia di bawah satu tahun belum tersedia.</p>}
      {group?.questions.some(q => q.danger && answers[q.key] === 'ya') && <p role="alert" className="rounded-xl border border-rose-400 bg-rose-50 p-4 font-bold text-rose-900">
        Segera ke IGD rumah sakit atau fasilitas kesehatan yang dapat memberi pertolongan segera. Jangan menunggu hasil AI atau menyelesaikan formulir.
      </p>}
      {group && <section aria-labelledby="child-questionnaire" className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
        <h2 id="child-questionnaire" className="text-lg font-bold">Kuesioner · {group.label}</h2>
        <p className="text-sm">Jawab semua pertanyaan wajib. Kuesioner ini belum memiliki penilaian klinis.</p>
        {group.questions.map(question => <fieldset key={question.key} disabled={busy} className="min-w-0 rounded-xl border border-slate-200 px-4 pb-3">
          <legend className="max-w-full whitespace-normal px-1 font-semibold">{question.text}</legend>
          {question.optional
            ? <textarea aria-label={question.text} maxLength={2000} className={inputStyle} value={answers[question.key] ?? ''} onChange={e => setAnswers(current => ({ ...current, [question.key]: e.target.value }))} />
            : <div className="mt-2 flex flex-wrap gap-3">{Object.entries(question.options ?? catalog.options).map(([value, label]) => <label key={value} className="inline-flex items-center gap-2">
              <input type="radio" required name={question.key} value={value} checked={answers[question.key] === value} onChange={() => setAnswers(current => ({ ...current, [question.key]: value }))} />{label}
            </label>)}</div>}
        </fieldset>)}
      </section>}
      <button type="submit" className={buttonStyle} disabled={busy || photoPending}>{busy ? 'Memproses skrining…' : error ? 'Coba lagi' : 'Lihat hasil dan saran'}</button>
    </form>}
  </div>;
}
