import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, ExternalLink, RefreshCw } from 'lucide-react';

export const CHILD_SPREADSHEET_URL = 'https://docs.google.com/spreadsheets/d/1-dz7qGnbHQHj5GQcmY7ghy_KpTy7cKhzxZXCovzayNQ/edit';

export default function SpreadsheetPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const request = useRef(null);

  const refresh = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    try {
      const response = await fetch('/admin/pemeriksaan', {
        headers: { Accept: 'application/json' }, cache: 'no-store', signal: controller.signal,
      });
      if (!response.ok) throw new Error(response.status === 401 || response.status === 403
        ? 'Masuk sebagai admin untuk melihat spreadsheet pemeriksaan.' : 'Data pemeriksaan gagal dimuat. Coba muat ulang.');
      const result = await response.json();
      if (controller.signal.aborted) return;
      setData(result);
      setError('');
    } catch (cause) {
      if (controller.signal.aborted) return;
      setError(cause.message || 'Data pemeriksaan gagal dimuat.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const reloadWhenVisible = () => { if (!document.hidden) refresh(); };
    const timer = setInterval(reloadWhenVisible, 15000);
    window.addEventListener('focus', reloadWhenVisible);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', reloadWhenVisible);
      request.current?.abort();
    };
  }, [refresh]);

  const headers = data?.rows?.[0]?.slice(0, 19) ?? [];
  const records = data?.rows?.slice(1) ?? [];

  return <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold">Spreadsheet Data Anak</h1>
        <p className="mt-1 text-sm text-slate-600">Seluruh pemeriksaan yang sudah disimpan, termasuk hasil balita dan kuesioner anak.</p>
      </div>
      <button type="button" onClick={refresh} disabled={loading} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 px-4 py-2 font-semibold disabled:opacity-50">
        <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />{loading ? 'Memuat…' : 'Muat ulang'}
      </button>
    </div>
    <div className="flex flex-wrap gap-3">
      <a href="/admin/pemeriksaan/export" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-nura-blue px-4 py-2 font-bold text-white">
        <Download className="h-4 w-4" />Unduh CSV terbaru
      </a>
      <a href={CHILD_SPREADSHEET_URL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-blue-200 px-4 py-2 font-bold text-nura-blue">
        <ExternalLink className="h-4 w-4" />Buka Google Sheets tujuan
      </a>
    </div>
    <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
      Tabel ini membaca data pemeriksaan langsung dan diperbarui setiap 15 detik. Google Sheets belum tersinkron otomatis.
      Untuk memperbaruinya, unduh CSV terbaru lalu pilih File → Impor di Google Sheets tujuan.
    </p>
    {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-rose-800">{error}{data && ' Tabel di bawah menampilkan data dari pemuatan terakhir.'}</p>}
    {data && <p role="status" className="text-sm text-slate-600">
      {data.total} pemeriksaan tersimpan · Diperiksa pada {new Date(data.generated_at).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })} WIB
    </p>}
    {!data && loading && <p role="status">Memuat pemeriksaan…</p>}
    {data && records.length === 0 && <p>Belum ada pemeriksaan yang disimpan.</p>}
    {records.length > 0 && <div className="overflow-x-auto rounded-xl border border-slate-200" tabIndex={0} role="region" aria-label="Tabel seluruh pemeriksaan anak">
      <table className="w-full border-collapse text-left text-sm">
        <caption className="sr-only">Data pemeriksaan tersimpan. Geser tabel untuk melihat jawaban, temuan foto, dan saran lengkap.</caption>
        <thead className="bg-slate-100"><tr>{headers.map(header => <th key={header} scope="col" className="whitespace-nowrap border-b border-slate-200 px-3 py-3">{header}</th>)}</tr></thead>
        <tbody>{records.map(row => <tr key={row[0]} className="align-top even:bg-slate-50">
          {headers.map((header, column) => <td key={header} className="min-w-28 border-b border-slate-200 px-3 py-3">
            {column === 18 ? <a href={row[column]} target="_blank" rel="noopener noreferrer" className="font-bold text-nura-blue underline">Buka PDF #{row[0]}</a>
              : String(row[column] ?? '').length > 180 ? <details className="min-w-64 max-w-md"><summary className="cursor-pointer font-semibold text-nura-blue">Lihat {header.toLowerCase()}</summary><p className="mt-2 whitespace-pre-wrap">{row[column]}</p></details>
                : <span className="whitespace-pre-wrap">{row[column] === '' || row[column] == null ? '—' : row[column]}</span>}
          </td>)}
        </tr>)}</tbody>
      </table>
    </div>}
  </section>;
}
