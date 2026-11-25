import React, { useState, useEffect, useRef } from 'react';
import { 
  MapPin, 
  Baby, 
  AlertCircle, 
  Navigation, 
  RefreshCw, 
  Heart, 
  Sparkles, 
  Plus, 
  ShieldAlert
} from 'lucide-react';
import { csrfToken } from '../api';
import { foodProfiles } from '../foodProfiles';

export default function FoodAiPage({ history = [] }) {
  // 1. Location state
  const [location, setLocation] = useState(() => {
    try {
      const saved = localStorage.getItem('gn_location');
      const parsed = saved ? JSON.parse(saved) : null;
      return typeof parsed?.province === 'string' && parsed.province.trim() ? parsed : null;
    } catch (e) {
      return null;
    }
  });

  const [detectingGps, setDetectingGps] = useState(false);
  const [gpsError, setGpsError] = useState('');
  const [manualProvince, setManualProvince] = useState('');
  const [city, setCity] = useState(() => location?.city ?? '');

  // 2. Active child profile state
  const [children, setChildren] = useState([]);
  const [activeChildId, setActiveChildId] = useState(null);
  
  // Custom child inputs for adding new child
  const [showAddForm, setShowAddForm] = useState(false);
  const [newChild, setNewChild] = useState({
    name: '',
    age: '', // in months
    gender: 'L',
    healthNotes: '',
    conditionNotes: ''
  });

  const [healthNotes, setHealthNotes] = useState('');
  const [conditionNotes, setConditionNotes] = useState('');
  const pendingRequest = useRef(null);
  const gpsRequest = useRef(0);
  const profileNotes = useRef(new Map());

  // 3. AI call states
  const [loading, setLoading] = useState(false);
  const [recommendations, setRecommendations] = useState([]);
  const [error, setError] = useState('');

  const activeChild = children.find(c => c.id === activeChildId);

  useEffect(() => {
    let localChildren = [];
    try {
      localChildren = JSON.parse(localStorage.getItem('gn_children') || '[]');
    } catch { /* Use saved examinations when local profiles are unavailable. */ }
    const list = foodProfiles(history, localChildren);
    setChildren(list);
    setActiveChildId(current => list.some(child => child.id === current) ? current : list[0]?.id ?? null);
  }, [history]);

  useEffect(() => {
    const notes = profileNotes.current.get(activeChildId);
    setHealthNotes(notes?.allergies ?? activeChild?.healthNotes ?? '');
    setConditionNotes(notes?.condition ?? activeChild?.conditionNotes ?? '');
  }, [activeChildId]);

  const updateNotes = (kind, value) => {
    const notes = { allergies: healthNotes, condition: conditionNotes, [kind]: value };
    profileNotes.current.set(activeChildId, notes);
    setHealthNotes(notes.allergies);
    setConditionNotes(notes.condition);
  };

  // Cancel an old request so its result cannot overwrite a changed child or region.
  useEffect(() => {
    pendingRequest.current?.abort();
    setLoading(false);
    setRecommendations([]);
    setError('');
    return () => pendingRequest.current?.abort();
  }, [activeChildId, activeChild?.report, location?.province, city, healthNotes, conditionNotes]);

  // 4. Geolocation handler
  const handleGpsDetect = () => {
    const requestId = ++gpsRequest.current;
    setDetectingGps(true);
    setGpsError('');
    
    if (!navigator.geolocation) {
      setGpsError('Geolokasi tidak didukung oleh browser Anda.');
      setDetectingGps(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        if (requestId !== gpsRequest.current) return;
        const { latitude, longitude } = position.coords;
        try {
          // Fetch reverse geocode via Nominatim OSM
          const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&accept-language=id`, { signal: AbortSignal.timeout(8000) });
          if (!res.ok) throw new Error();
          const data = await res.json();
          if (requestId !== gpsRequest.current) return;
          
          let province = '';
          if (data.address) {
            province = data.address.state || data.address.region || data.address.province || '';
          }

          if (province) {
            // Clean Nominatim state string (e.g. "Daerah Khusus Ibukota Jakarta" -> "DKI Jakarta")
            province = cleanProvinceName(province);
            const city = data.address.city || data.address.regency || data.address.county || '';
            const locationData = { province, city };
            setCity(city);
            localStorage.setItem('gn_location', JSON.stringify(locationData));
            setLocation(locationData);
          } else {
            setGpsError('Provinsi tidak terdeteksi dari GPS. Pilih secara manual.');
          }
        } catch (err) {
          if (requestId === gpsRequest.current) setGpsError('Gagal memproses nama daerah. Silakan pilih secara manual.');
        } finally {
          if (requestId === gpsRequest.current) setDetectingGps(false);
        }
      },
      (err) => {
        if (requestId !== gpsRequest.current) return;
        setGpsError('Akses lokasi ditolak browser. Pilih secara manual.');
        setDetectingGps(false);
      },
      { timeout: 10000 }
    );
  };

  const handleManualSelect = () => {
    if (!manualProvince) return;
    gpsRequest.current++;
    setDetectingGps(false);
    const locationData = { province: manualProvince, city: '' };
    setCity('');
    localStorage.setItem('gn_location', JSON.stringify(locationData));
    setLocation(locationData);
  };

  // Helper to clean province strings from OpenStreetMap
  const cleanProvinceName = (prov) => {
    let p = prov.replace(/Daerah Istimewa/gi, 'D.I.').replace(/Daerah Khusus Ibukota/gi, 'DKI');
    
    // Cross check with the available provinces to find closest match
    const provincesList = Object.values(window.GIZIKU_PROVINCES || {}).map(pr => pr.name);
    const match = provincesList.find(pl => p.toLowerCase().includes(pl.toLowerCase()) || pl.toLowerCase().includes(p.toLowerCase()));
    
    return match || p;
  };

  // 5. Add custom child profile locally
  const handleAddChild = (e) => {
    e.preventDefault();
    if (!newChild.name || !newChild.age) return;

    const childObj = {
      id: `local-${Date.now()}`,
      screeningId: null,
      name: newChild.name,
      age: parseInt(newChild.age),
      gender: newChild.gender,
      healthNotes: newChild.healthNotes,
      conditionNotes: newChild.conditionNotes
    };

    const updated = [childObj, ...children];
    setChildren(updated);
    setActiveChildId(childObj.id);
    setHealthNotes(childObj.healthNotes);
    setConditionNotes(childObj.conditionNotes);
    localStorage.setItem('gn_children', JSON.stringify(updated.filter(c => !history.some(h => h.nama_anak.toLowerCase() === c.name.toLowerCase()))));
    
    setNewChild({
      name: '',
      age: '',
      gender: 'L',
      healthNotes: '',
      conditionNotes: ''
    });
    setShowAddForm(false);
  };

  // Fetch server recommendations
  const fetchRecommendations = async () => {
    if (!activeChild || !location || loading) return;
    const controller = new AbortController();
    pendingRequest.current?.abort();
    pendingRequest.current = controller;
    setShowAddForm(false);

    setLoading(true);
    setError('');
    setRecommendations([]);

    try {
      const response = await fetch('/api/food-recommendations', {
        method: 'POST',
        signal: controller.signal,
        headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrfToken },
        body: JSON.stringify({
          pemeriksaan_id: activeChild.screeningId ?? null,
          usia_bulan: activeChild.age,
          jenis_kelamin: activeChild.gender,
          provinsi: location.province,
          kabupaten_kota: city,
          alergi: healthNotes,
          kondisi_anak: conditionNotes,
        }),
      });
      const data = await response.json();
      if (controller.signal.aborted) return;
      if (!response.ok || !data.success) {
        setError(Object.values(data.errors || {}).flat()[0] || data.message || 'Rekomendasi gagal dimuat.');
        return;
      }
      const saved = { ...location, city };
      localStorage.setItem('gn_location', JSON.stringify(saved));
      setRecommendations(data.result.foods);
    } catch {
      if (controller.signal.aborted) return;
      setError('Layanan rekomendasi tidak dapat dihubungi. Coba lagi.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  };

  const provincesList = Object.values(window.GIZIKU_PROVINCES || {});

  // Render Pintu Gerbang Lokasi (Location Gate)
  if (!location) {
    return (
      <div className="max-w-2xl mx-auto bg-white border border-nura-foreground/10 rounded-3xl p-6 md:p-8 space-y-6 shadow-none animate-fadeIn">
        <div className="text-center space-y-3">
          <div className="w-16 h-16 bg-nura-accent rounded-2xl flex items-center justify-center text-3xl mx-auto text-nura-blue border border-nura-blue/15 animate-bounce">
            📍
          </div>
          <h2 className="text-xl md:text-2xl font-extrabold text-nura-foreground tracking-tight">Gerbang Deteksi Lokasi</h2>
          <p className="text-xs text-nura-muted-foreground max-w-md mx-auto leading-relaxed font-semibold">
            Gizi Nusantara merekomendasikan komoditas pertanian & perikanan khas lokal. Pilih provinsi secara manual atau gunakan GPS untuk mendeteksi provinsi Anda.
          </p>
        </div>

        <div className="space-y-4">
          <button 
            onClick={handleGpsDetect}
            disabled={detectingGps}
            className="w-full h-[56px] bg-nura-blue hover:opacity-90 active:scale-[0.99] text-white font-bold rounded-2xl text-sm transition-all shadow-md shadow-nura-blue/15 flex items-center justify-center gap-2"
          >
            {detectingGps ? (
              <>
                <RefreshCw className="w-5 h-5 animate-spin" />
                Mendeteksi Lokasi GPS...
              </>
            ) : (
              <>
                <Navigation className="w-5 h-5" />
                Izinkan Lokasi & Deteksi Otomatis
              </>
            )}
          </button>

          {gpsError && (
            <div className="p-3 bg-red-50 border border-red-100 rounded-xl text-[11px] text-nura-red font-bold flex gap-2 items-center">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{gpsError}</span>
            </div>
          )}

          <div className="relative flex py-2 items-center text-xs text-nura-muted-foreground select-none">
            <div className="flex-grow border-t border-slate-100"></div>
            <span className="flex-shrink mx-4 font-bold text-[10px] uppercase">Atau Pilih Manual</span>
            <div className="flex-grow border-t border-slate-100"></div>
          </div>

          <div className="flex gap-2">
            <select
              aria-label="Provinsi"
              value={manualProvince}
              onChange={(e) => setManualProvince(e.target.value)}
              className="flex-1 h-[52px] px-4 bg-nura-muted border border-nura-foreground/10 focus:border-nura-blue focus:bg-white focus:outline-none rounded-xl text-xs text-nura-foreground font-semibold"
            >
              <option value="">Pilih Provinsi Anda...</option>
              {provincesList.map(p => (
                <option key={p.name} value={p.name}>{p.name}</option>
              ))}
            </select>
            <button 
              onClick={handleManualSelect}
              disabled={!manualProvince}
              className={`px-6 h-[52px] font-bold text-xs rounded-xl transition-all ${
                !manualProvince 
                  ? 'bg-slate-200 text-slate-400 cursor-not-allowed' 
                  : 'bg-nura-teal text-white hover:opacity-95'
              }`}
            >
              Simpan ➔
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Render Aplikasi Utama (Main Application UI)
  return (
    <div className="space-y-6 max-w-6xl mx-auto w-full">
      {/* Top Banner with location badge */}
      <div 
        className="relative overflow-hidden rounded-[24px] p-6 md:p-8 text-white shadow-none flex flex-col md:flex-row justify-between items-start md:items-center gap-4"
        style={{ background: 'linear-gradient(135deg, #1b5be8 0%, #00a49a 100%)' }}
      >
        <div className="space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-widest text-blue-200">Gizi Nusantara AI</div>
          <h2 className="text-2xl font-extrabold tracking-tight">Rekomendasi Makanan Khas Provinsi</h2>
          <p className="text-blue-100 text-xs font-medium max-w-2xl mt-1">
            Ide menu dari bahan pangan daerah pilihan, disesuaikan dengan usia, hasil pemeriksaan anak, serta alergi atau pantangan yang dicatat.
          </p>
        </div>

        <div className="flex gap-2 shrink-0">
          <div className="px-3.5 py-2 bg-white/10 backdrop-blur-md rounded-xl border border-white/15 flex items-center gap-2 text-xs font-bold text-white select-none">
            <MapPin className="w-4 h-4 text-white" />
            <span>Provinsi: {location.province}</span>
          </div>
          <button 
            onClick={() => {
              gpsRequest.current++;
              setDetectingGps(false);
              localStorage.removeItem('gn_location');
              setManualProvince(location.province);
              setCity('');
              setLocation(null);
            }}
            className="p-2.5 bg-white/10 hover:bg-white/20 rounded-xl border border-white/10 text-white text-[10px] font-bold uppercase"
            title="Ganti Lokasi"
          >
            Ubah
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* PANEL KIRI (Anak & Kondisi) - 5 Columns */}
        <div className="lg:col-span-5 space-y-6">
          
          {/* Child Selection Box */}
          <div className="bg-white border border-nura-foreground/10 rounded-2xl p-5 space-y-4 shadow-none">
            <div className="flex items-center justify-between border-b border-nura-muted pb-3">
              <h3 className="text-xs font-bold uppercase tracking-widest text-nura-muted-foreground flex items-center gap-1.5">
                <Baby className="w-4 h-4 text-nura-blue" /> Pilih Profil Anak
              </h3>
              <button 
                onClick={() => setShowAddForm(!showAddForm)}
                className="text-[11px] font-bold text-nura-blue hover:underline flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> Tambah Baru
              </button>
            </div>

            {/* Quick Add Child Form */}
            {showAddForm && (
              <form onSubmit={handleAddChild} className="p-4 bg-nura-muted rounded-xl border border-nura-foreground/5 space-y-3.5 animate-slideDown">
                <h4 className="text-[10px] uppercase tracking-widest font-black text-nura-foreground">Profil Anak Baru</h4>
                <div className="space-y-2">
                  <input 
                    type="text"
                    required
                    value={newChild.name}
                    onChange={(e) => setNewChild(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="Nama anak..."
                    className="w-full h-[40px] px-3 bg-white border border-nura-foreground/10 focus:border-nura-blue focus:outline-none rounded-lg text-xs font-semibold text-nura-foreground"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input 
                      type="number"
                      required
                      min="6"
                      max="155"
                      value={newChild.age}
                      onChange={(e) => setNewChild(prev => ({ ...prev, age: e.target.value }))}
                      placeholder="Usia (bulan)..."
                      className="h-[40px] px-3 bg-white border border-nura-foreground/10 focus:border-nura-blue focus:outline-none rounded-lg text-xs font-semibold text-nura-foreground"
                    />
                    <select
                      value={newChild.gender}
                      onChange={(e) => setNewChild(prev => ({ ...prev, gender: e.target.value }))}
                      className="h-[40px] px-3 bg-white border border-nura-foreground/10 focus:border-nura-blue focus:outline-none rounded-lg text-xs font-semibold text-nura-foreground"
                    >
                      <option value="L">Laki-laki</option>
                      <option value="P">Perempuan</option>
                    </select>
                  </div>
                  <input 
                    type="text"
                    value={newChild.healthNotes}
                    onChange={(e) => setNewChild(prev => ({ ...prev, healthNotes: e.target.value }))}
                    placeholder="Alergi atau pantangan bahan..."
                    className="w-full h-[40px] px-3 bg-white border border-nura-foreground/10 focus:border-nura-blue focus:outline-none rounded-lg text-xs font-semibold text-nura-foreground"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button 
                    type="button" 
                    onClick={() => setShowAddForm(false)}
                    className="px-3 py-1.5 bg-white border border-nura-foreground/10 rounded-lg text-[10px] font-bold text-nura-muted-foreground"
                  >
                    Batal
                  </button>
                  <button 
                    type="submit"
                    className="px-4.5 py-1.5 bg-nura-blue text-white rounded-lg text-[10px] font-bold"
                  >
                    Simpan
                  </button>
                </div>
              </form>
            )}

            {/* List of children */}
            <div className="space-y-2.5 max-h-48 overflow-y-auto pr-1">
              {children.map(c => {
                const isSelected = activeChildId === c.id;
                return (
                  <div 
                    key={c.id}
                    onClick={() => setActiveChildId(c.id)}
                    className={`p-3 rounded-xl border text-left cursor-pointer transition-all flex items-center justify-between ${
                      isSelected 
                        ? 'bg-nura-accent border-nura-blue shadow-inner' 
                        : 'bg-white border-nura-foreground/10 hover:bg-nura-muted'
                    }`}
                  >
                    <div>
                      <div className="font-extrabold text-xs text-nura-foreground">{c.name}</div>
                      <div className="text-[10px] text-nura-muted-foreground font-semibold mt-0.5">
                        {c.age} bln · {c.gender === 'L' ? 'Laki-laki' : 'Perempuan'}
                      </div>
                    </div>

                  </div>
                );
              })}
              {children.length === 0 && (
                <div className="text-center py-6 text-[11px] text-nura-muted-foreground font-medium">
                  Belum ada profil anak terdaftar. Klik "+ Tambah Baru".
                </div>
              )}
            </div>
          </div>

          {/* Alergi dan lokasi */}
          {activeChild && (
            <div className="bg-white border border-nura-foreground/10 rounded-2xl p-5 space-y-4 shadow-none">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-widest text-nura-muted-foreground">Detail & Kondisi Anak</h3>
                <p className="text-[10px] text-nura-muted-foreground mt-0.5 font-medium">
                  Kustomisasi informasi kesehatan {activeChild.name} saat ini
                </p>
              </div>

              <div className="space-y-3.5">
                <div className="space-y-2 rounded-xl bg-blue-50 p-3 text-xs text-slate-700">
                  <p className="font-bold">Kondisi dari pemeriksaan tersimpan</p>
                  {activeChild.screeningId ? <>
                    <p>Pemeriksaan terbaru untuk nama ini: #{activeChild.screeningId}
                      {activeChild.examinedAt && ` · ${new Date(activeChild.examinedAt).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })} WIB`}
                    </p>
                    <p>Pertumbuhan: {activeChild.report?.growth?.status ?? 'Belum dinilai'}</p>
                    <p>Anemia: {activeChild.report?.anemia ?? 'Belum dinilai'}</p>
                    <p>Jawaban kuesioner dan temuan foto pada pemeriksaan ini ikut digunakan untuk menyesuaikan menu.</p>
                  </> : <p>Belum terhubung ke hasil pemeriksaan. Ide menu menggunakan usia, catatan kondisi, dan pantangan yang Anda isi.</p>}
                </div>
                {['urgent', 'today'].includes(activeChild.report?.referral?.level) && <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  <p className="font-bold">{activeChild.report.referral.action}</p>
                  <p>{activeChild.report.referral.timing}</p>
                </div>}
                <label className="block text-sm font-semibold">Catatan kondisi anak saat ini (opsional)
                  <textarea value={conditionNotes} maxLength={2000} disabled={loading}
                    onChange={event => updateNotes('condition', event.target.value)}
                    className="mt-1 min-h-24 w-full rounded-xl border border-slate-300 px-3 py-2"
                    placeholder="Contoh: sulit makan, lebih mudah menerima makanan lembut, atau arahan dokter" />
                </label>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-nura-muted-foreground mb-1.5">
                    Alergi atau pantangan bahan
                  </label>
                  <input 
                    type="text"
                    disabled={loading}
                    maxLength={255}
                    value={healthNotes}
                    onChange={(e) => updateNotes('allergies', e.target.value)}
                    placeholder="Contoh: telur, kacang tanah"
                    className="w-full h-[48px] px-3.5 py-2.5 text-xs bg-nura-muted border border-transparent focus:border-nura-blue focus:bg-white focus:outline-none rounded-xl text-nura-foreground font-semibold"
                  />
                  <span className="text-[9px] text-nura-muted-foreground mt-1 block leading-relaxed font-semibold">
                    Periksa kembali komposisi bahan dan label alergen sebelum menyiapkan makanan.
                  </span>
                </div>

                <label className="block text-sm font-semibold">Kabupaten atau kota (opsional)
                  <input value={city} maxLength={100} onChange={event => { setCity(event.target.value); setRecommendations([]); }} disabled={loading}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2" placeholder="Contoh: Bandung" />
                </label>
                {(activeChild.age < 6 || activeChild.age > 155) && <p>Ide makanan tersedia untuk usia 6–155 bulan.</p>}
                <button 
                  onClick={() => fetchRecommendations()}
                  disabled={loading || activeChild.age < 6 || activeChild.age > 155}
                  className="w-full h-[48px] bg-nura-blue hover:opacity-90 active:scale-[0.98] text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 transition-all shadow-md shadow-nura-blue/10 mt-2"
                >
                  {loading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Membuat Menu AI...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      Dapatkan Rekomendasi Makanan
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

        </div>

        {/* PANEL KANAN (Rekomendasi) - 7 Columns */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-nura-foreground/10 rounded-2xl p-6 min-h-[400px] flex flex-col justify-between shadow-none">
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-nura-muted pb-3.5">
                <div>
                  <h3 className="text-sm font-extrabold text-nura-foreground">Ide makanan lokal</h3>
                  <p className="text-[10px] text-nura-muted-foreground font-medium mt-0.5">
                    Berdasarkan hasil pemeriksaan yang dipilih, catatan kondisi, usia, provinsi, dan pantangan.
                  </p>
                </div>

              </div>

              {loading ? (
                <div className="py-20 flex flex-col items-center justify-center space-y-4">
                  <div className="w-10 h-10 border-4 border-nura-blue border-t-transparent rounded-full animate-spin"></div>
                  <div className="text-xs text-nura-muted-foreground font-bold">Menganalisis profil anak & memetakan hasil bumi daerah...</div>
                  <p className="text-[10px] text-nura-muted-foreground/80 font-medium max-w-xs text-center leading-relaxed">
                    AI sedang menyaring komoditas khas {location.province} yang tinggi gizi dan ramah untuk {activeChild?.name}.
                  </p>
                </div>
              ) : error ? (
                <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl flex gap-3 text-xs text-amber-800 leading-relaxed font-semibold">
                  <ShieldAlert className="w-5 h-5 shrink-0 text-amber-700" />
                  <div>
                    <h4 className="font-bold text-amber-900">Catatan Sistem AI:</h4>
                    <p className="mt-1 font-medium">{error}</p>
                  </div>
                </div>
              ) : null}

              {/* Display food cards */}
              {!loading && recommendations.length > 0 && (
                <div className="grid grid-cols-1 gap-4 animate-fadeIn">
                  {recommendations.map((food, idx) => (
                    <div 
                      key={idx}
                      className="p-4 bg-white border border-nura-foreground/10 hover:border-nura-blue/20 rounded-2xl shadow-none hover:shadow-md transition-all space-y-3 relative overflow-hidden"
                    >
                      <div className="absolute top-0 left-0 w-1.5 h-full bg-gradient-to-b from-nura-blue to-nura-teal" />
                      
                      <div className="pl-2.5">
                        <div className="flex items-start justify-between gap-3">
                          <h4 className="text-xs font-black text-nura-foreground leading-snug">
                            {food.name}
                          </h4>
                          <span className="px-2.5 py-0.5 bg-nura-accent text-nura-blue rounded-md text-[8px] font-black uppercase tracking-wider shrink-0 select-none border border-nura-blue/10">
                            Komoditas Lokal
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 text-[9px] text-nura-teal font-extrabold mt-1.5">
                          <MapPin className="w-3 h-3" />
                          <span>Wilayah pilihan: {food.origin}</span>
                        </div>

                        <div className="border-t border-slate-50 pt-2.5 mt-2.5 text-[11px] text-nura-muted-foreground leading-relaxed font-medium">
                          {food.why}
                        </div>
                        <dl className="mt-3 space-y-2 text-xs text-slate-700">
                          <div><dt className="font-bold">Bahan</dt><dd>{food.ingredients.join(', ')}</dd></div>
                          <div><dt className="font-bold">Cara mengolah</dt><dd>{food.preparation}</dd></div>
                          <div><dt className="font-bold">Tekstur sesuai usia</dt><dd>{food.texture}</dd></div>
                        </dl>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {!loading && recommendations.length === 0 && (
                <div className="py-20 text-center space-y-3.5 text-nura-muted-foreground">
                  <span className="text-5xl block animate-pulse">🥗</span>
                  <div className="space-y-1">
                    <h4 className="text-xs font-extrabold text-nura-foreground">Siap Memberi Rekomendasi</h4>
                    <p className="text-[10px] font-semibold max-w-sm mx-auto leading-relaxed text-nura-muted-foreground/80">
                      Pilih anak dan provinsi, periksa kondisi anak serta pantangannya, lalu pilih Dapatkan Rekomendasi Makanan.
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Verification & Tip Footer */}
            <div className="p-3 bg-[#e8f5f4] rounded-xl border border-nura-teal/5 flex gap-2.5 text-[10px] text-[#2d6b66] leading-relaxed font-semibold mt-6 select-none shrink-0">
              <Heart className="w-4 h-4 text-nura-teal shrink-0 mt-0.5" />
              <span>
                <strong>Tips Bidan NURA:</strong> Rekomendasi di atas disesuaikan untuk usia anak Anda. Pastikan kebersihan bahan pangan lokal saat pengolahan MPASI mandiri di rumah.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
