import React, { useEffect, useRef, useState } from 'react';

export const photoAreas = { kulit: 'Kulit', mata: 'Mata', wajah: 'Wajah' };

export default function ScreeningPhotos({ photos, onChange, onPending, disabled }) {
  const [area, setArea] = useState('kulit');
  const [camera, setCamera] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const video = useRef(null);
  const cameraInput = useRef(null);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (!camera) return;
    if (video.current) video.current.srcObject = camera;
    return () => camera.getTracks().forEach(track => track.stop());
  }, [camera]);

  const startCamera = async () => {
    setError('');
    if (navigator.userAgent.includes('NuraAndroid/')) {
      cameraInput.current?.click();
      return;
    }
    setProcessing(true);
    onPending(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      if (mounted.current) setCamera(stream);
      else stream.getTracks().forEach(track => track.stop());
    } catch {
      setError('Kamera tidak dapat diakses. Coba beri izin kamera atau unggah foto.');
    } finally {
      setProcessing(false);
      onPending(false);
    }
  };

  const saveImage = (image, width, height) => {
    const scale = Math.min(1, 1000 / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    onChange(area, canvas.toDataURL('image/jpeg', 0.8).split(',')[1]);
  };

  const capture = () => {
    const image = video.current;
    if (!image?.videoWidth) {
      setError('Kamera sedang memulai. Coba ambil foto lagi.');
      return;
    }
    saveImage(image, image.videoWidth, image.videoHeight);
    setCamera(null);
    setError('');
  };

  const upload = async event => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10_000_000) {
      setError('Pilih JPEG, PNG, atau WebP dengan ukuran maksimal 10 MB.');
      return;
    }
    setProcessing(true);
    onPending(true);
    try {
      const image = await createImageBitmap(file);
      try { saveImage(image, image.width, image.height); }
      finally { image.close(); }
      setCamera(null);
    } catch {
      setError('Foto tidak dapat dibuka. Pilih berkas lain.');
    } finally {
      setProcessing(false);
      onPending(false);
    }
  };

  return <fieldset disabled={disabled || processing} className="min-w-0 w-full space-y-3">
    <legend className="max-w-full whitespace-normal text-lg font-bold">Foto kulit, mata, dan wajah (opsional)</legend>
    <p className="text-sm">Gunakan cahaya yang cukup dan minta izin orang tua atau pengasuh. Saat skrining dikirim, foto diteruskan ke Gemini untuk memeriksa kualitas gambar dan tanda fisik yang tampak.</p>
    <input ref={cameraInput} type="file" accept="image/*" capture="environment" onChange={upload} className="hidden" aria-label="Ambil foto dengan kamera Android" />
    <div className="flex flex-wrap gap-2">
      {Object.entries(photoAreas).map(([key, label]) => <button key={key} type="button" aria-pressed={area === key}
        className={`rounded-xl border px-4 py-2 font-semibold ${area === key ? 'border-nura-blue bg-nura-muted text-nura-blue' : 'border-slate-300'}`}
        onClick={() => { setArea(key); setError(''); }}>
        {label}{photos[key] ? ' ✓' : ''}
      </button>)}
    </div>
    {error && <p role="alert" className="text-rose-700">{error}</p>}
    {processing && <p role="status">Menyiapkan foto…</p>}
    {camera
      ? <video ref={video} autoPlay playsInline muted className="max-h-64 w-full rounded-xl bg-slate-900" />
      : photos[area] && <img src={`data:image/jpeg;base64,${photos[area]}`} alt={`Pratinjau foto ${photoAreas[area]}`} className="max-h-52 rounded-xl object-contain" />}
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" className="rounded-xl bg-nura-blue px-4 py-2 font-semibold text-white" onClick={camera ? capture : startCamera}>
        {camera ? `Ambil foto ${photoAreas[area].toLowerCase()}` : 'Buka kamera'}
      </button>
      {camera && <button type="button" onClick={() => setCamera(null)}>Tutup kamera</button>}
      {photos[area] && <button type="button" onClick={() => onChange(area, null)} className="text-rose-700 underline">Hapus foto</button>}
    </div>
    <label className="block text-sm font-semibold">Unggah foto {photoAreas[area].toLowerCase()}
      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={upload} className="mt-1 block w-full min-w-0 text-sm" />
    </label>
  </fieldset>;
}
