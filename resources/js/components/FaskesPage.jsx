import React, { useState } from 'react';

export default function FaskesPage() {
  const [area, setArea] = useState('');
  const [type, setType] = useState('Puskesmas');
  const query = area.trim() ? `${type} di ${area.trim()}, Indonesia` : `${type} terdekat`;
  const maps = new URL('https://www.google.com/maps/search/');
  maps.search = new URLSearchParams({ api: '1', query });

  return <section className="mx-auto max-w-xl space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
    <h1 className="text-2xl font-extrabold">Faskes terdekat</h1>
    <p>Gunakan lokasi perangkat di Google Maps atau isi kecamatan, kota, atau kabupaten tujuan.</p>
    <label className="block font-semibold">Jenis fasilitas
      <select value={type} onChange={event => setType(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3">
        {['Puskesmas', 'Posyandu', 'Rumah Sakit', 'Klinik'].map(item => <option key={item}>{item}</option>)}
      </select>
    </label>
    <label className="block font-semibold">Kecamatan, kota, atau kabupaten (opsional)
      <input value={area} onChange={event => setArea(event.target.value)} maxLength={120} className="mt-1 w-full rounded-xl border border-slate-300 p-3" placeholder="Contoh: Coblong, Bandung" />
    </label>
    <a href={maps.href} target="_blank" rel="noopener noreferrer" className="inline-flex rounded-xl bg-nura-blue px-5 py-3 font-bold text-white">
      Cari di Google Maps
    </a>
  </section>;
}
