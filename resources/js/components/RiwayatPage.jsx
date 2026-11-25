import React, { useEffect, useState } from 'react';
import { ArrowLeft, Eye, FileText, Trash2 } from 'lucide-react';
import { ExaminationReport, examinationDate, trackerRequest } from './ScreeningPage';

export default function RiwayatPage({ history, historyError, onHistoryChange }) {
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [notice, setNotice] = useState('');
  const [archive, setArchive] = useState([]);
  const [archiveError, setArchiveError] = useState('');
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [id, setId] = useState(() => new URLSearchParams(location.search).get('pemeriksaan'));

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/mental-scan-list', { headers: { Accept: 'application/json' }, signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then(setArchive)
      .catch(error => {
        if (error.name !== 'AbortError') setArchiveError('Arsip kuesioner lama gagal dimuat.');
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    setError('');
    trackerRequest(`/${encodeURIComponent(id)}`).then(record => {
      if (active) setSelected(record);
    }).catch(cause => {
      if (active) setError(cause.message);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [id]);

  const open = next => {
    const url = new URL(location.href);
    if (next) {
      url.searchParams.set('tab', 'history');
      url.searchParams.set('pemeriksaan', next);
    } else {
      url.searchParams.delete('pemeriksaan');
    }
    window.history.replaceState(null, '', url);
    setSelected(null);
    setId(next);
  };

  const remove = async () => {
    if (deleting || !confirmDelete) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await trackerRequest(`/${confirmDelete.id}`, { method: 'DELETE' });
      setNotice(`Pemeriksaan nomor ${confirmDelete.id} untuk ${confirmDelete.nama_anak} telah dihapus.`);
      setConfirmDelete(null);
      open(null);
      onHistoryChange();
    } catch (cause) {
      setDeleteError(cause.message);
    } finally {
      setDeleting(false);
    }
  };

  return <section className="mx-auto max-w-3xl space-y-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
    <h1 className="text-2xl font-extrabold">Riwayat pemeriksaan</h1>
    {notice && <p role="status" className="rounded-xl bg-teal-50 p-3 text-teal-900">{notice}</p>}
    {confirmDelete && <div role="dialog" aria-modal="true" aria-labelledby="delete-title" className="fixed inset-0 z-50 grid place-items-center bg-slate-900/50 p-4">
      <div className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6">
        <h2 id="delete-title" className="text-xl font-bold">Hapus pemeriksaan?</h2>
        <p>Pemeriksaan nomor {confirmDelete.id} untuk <strong>{confirmDelete.nama_anak}</strong> beserta jawaban dan laporannya akan dihapus dari riwayat.</p>
        {deleteError && <p role="alert" className="text-rose-800">{deleteError}</p>}
        <div className="flex flex-wrap gap-3">
          <button type="button" autoFocus disabled={deleting} className="rounded-xl border border-slate-300 px-4 py-2" onClick={() => setConfirmDelete(null)}>Batal</button>
          <button type="button" disabled={deleting} className="rounded-xl bg-rose-700 px-4 py-2 font-bold text-white disabled:opacity-50" onClick={remove}>{deleting ? 'Menghapus…' : 'Ya, hapus pemeriksaan'}</button>
        </div>
      </div>
    </div>}
    {id && <button type="button" className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 font-semibold text-nura-blue hover:bg-blue-100 focus-visible:outline-2 focus-visible:outline-offset-2" onClick={() => open(null)}><ArrowLeft className="h-4 w-4" aria-hidden="true" />Kembali ke riwayat</button>}
    {id && loading && <p role="status">Memuat pemeriksaan…</p>}
    {id && error && <p role="alert">{error}</p>}
    {id && selected && <>
      <ExaminationReport record={selected} />
      <button type="button" className="rounded-xl border border-rose-300 px-4 py-2 font-semibold text-rose-800" onClick={() => { setDeleteError(''); setConfirmDelete(selected); }}>Hapus pemeriksaan</button>
    </>}
    {!id && (historyError ? <p role="alert">{historyError}</p> : history?.length ? <ul className="space-y-4">
      {history.map(record => <li key={record.id}>
        <article aria-labelledby={`child-${record.id}`} className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
          <h2 id={`child-${record.id}`} className="text-lg font-bold text-nura-foreground">{record.nama_anak}</h2>
          <p className="mt-1 text-sm text-slate-600">{examinationDate(record.created_at)} WIB · {record.usia_bulan} bulan</p>
          <div className="mt-4 flex flex-wrap gap-2 text-sm">
            <button type="button" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-nura-blue px-4 py-2.5 font-bold text-white hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2" aria-label={`Lihat hasil ${record.nama_anak}`} onClick={() => open(String(record.id))}>
              <Eye className="h-4 w-4" aria-hidden="true" />Lihat hasil
            </button>
            <a className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 font-semibold text-nura-blue hover:bg-blue-100 focus-visible:outline-2 focus-visible:outline-offset-2" aria-label={`Buka PDF ${record.nama_anak}`} href={`/pemeriksaan/${record.id}/pdf?view=1`} target="_blank" rel="noopener noreferrer">
              <FileText className="h-4 w-4" aria-hidden="true" />Buka PDF
            </a>
            <button type="button" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 font-semibold text-rose-800 hover:bg-rose-100 focus-visible:outline-2 focus-visible:outline-offset-2" aria-label={`Hapus pemeriksaan ${record.nama_anak}`} onClick={() => { setDeleteError(''); setConfirmDelete(record); }}>
              <Trash2 className="h-4 w-4" aria-hidden="true" />Hapus
            </button>
          </div>
        </article>
      </li>)}
    </ul> : <p>{history ? 'Belum ada pemeriksaan tersimpan.' : 'Memuat riwayat…'}</p>)}
    {!id && archiveError && <p role="alert">{archiveError}</p>}
    {!id && archive.length > 0 && <details className="space-y-2">
      <summary className="font-bold">Arsip kuesioner lama</summary>
      <ul className="mt-3 space-y-3">{archive.map(record => <li key={record.id} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
        <p className="font-bold">{record.nama_pasien}</p>
        <p className="mt-1 text-sm text-slate-600">{examinationDate(record.created_at)} WIB</p>
        <a className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 font-semibold text-nura-blue hover:bg-blue-100" href={`/user/mental-scan/${record.id}/pdf`}>
          <FileText className="h-4 w-4" aria-hidden="true" />Unduh PDF arsip
        </a>
      </li>)}</ul>
    </details>}
  </section>;
}
