import React, { useState, useEffect } from 'react';
import { api } from '../api';
import { MapPin, Phone, Award, Compass, Search, Navigation, ExternalLink, RefreshCw, LocateFixed } from 'lucide-react';

export default function FaskesPage() {
  const [faskesList, setFaskesList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState('Semua');
  
  // Selected faskes for Map focusing
  const [selectedFaskesId, setSelectedFaskesId] = useState(null);

  // Active province from local storage
  const [userProvince, setUserProvince] = useState('');

  // Interactive search & Geolocation state
  const [searchQuery, setSearchQuery] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [userCoords, setUserCoords] = useState(null);
  const [isLocating, setIsLocating] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(14);

  useEffect(() => {
    // Load location from localStorage if saved
    try {
      const savedLoc = localStorage.getItem('gn_location');
      if (savedLoc) {
        const parsed = JSON.parse(savedLoc);
        if (parsed.province) {
          setUserProvince(parsed.province);
        }
      }
    } catch (e) {
      console.warn("Gagal memuat lokasi", e);
    }

    api('/faskes').then(data => {
      setFaskesList(data);
      if (data && data.length > 0) {
        setSelectedFaskesId(data[0].id);
      }
      setLoading(false);
    });
  }, []);

  // Detect current position using browser Geolocation API
  const handleGetLocation = () => {
    if (!navigator.geolocation) {
      alert("Fitur Geolocation tidak didukung oleh peramban Anda.");
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude
        };
        setUserCoords(coords);
        setSelectedFaskesId(null);
        setActiveQuery('');
        setIsLocating(false);
      },
      (err) => {
        console.warn("Gagal mengambil posisi:", err);
        alert("Gagal mengakses lokasi GPS Anda. Pastikan izin lokasi aktif di browser.");
        setIsLocating(false);
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setActiveQuery(searchQuery.trim());
      setSelectedFaskesId(null);
      setUserCoords(null);
    }
  };

  const handleResetMap = () => {
    setSearchQuery('');
    setActiveQuery('');
    setUserCoords(null);
    if (faskesList.length > 0) {
      setSelectedFaskesId(faskesList[0].id);
    }
  };

  const filtered = filterType === 'Semua' 
    ? faskesList 
    : faskesList.filter(f => f.tipe === filterType);

  const activeFaskes = faskesList.find(f => f.id === selectedFaskesId);

  // Generate dynamic map embed URL (Supports VITE_GOOGLE_MAPS_API_KEY or free standard embed)
  const getMapUrl = () => {
    const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
    let query = '';

    if (userCoords) {
      query = `${userCoords.lat},${userCoords.lng}`;
    } else if (activeQuery) {
      query = activeQuery.includes('Fasilitas Kesehatan') || activeQuery.includes('Puskesmas') 
        ? activeQuery 
        : `Fasilitas Kesehatan Puskesmas ${activeQuery}`;
    } else if (activeFaskes) {
      query = `${activeFaskes.nama}, ${activeFaskes.alamat}`;
    } else if (userProvince) {
      query = `Fasilitas Kesehatan di ${userProvince}`;
    } else {
      query = 'Puskesmas Rumah Sakit Terdekat';
    }

    if (apiKey) {
      return `https://www.google.com/maps/embed/v1/place?key=${apiKey}&q=${encodeURIComponent(query)}&zoom=${zoomLevel}`;
    }
    
    return `https://maps.google.com/maps?q=${encodeURIComponent(query)}&t=&z=${zoomLevel}&ie=UTF8&iwloc=&output=embed`;
  };

  // Generate external Google Maps directions link
  const getDirectionsUrl = (faskes) => {
    const destination = encodeURIComponent(`${faskes.nama}, ${faskes.alamat}`);
    if (userCoords) {
      return `https://www.google.com/maps/dir/?api=1&origin=${userCoords.lat},${userCoords.lng}&destination=${destination}&travelmode=driving`;
    }
    return `https://www.google.com/maps/dir/?api=1&destination=${destination}&travelmode=driving`;
  };

  // Generate full Google Maps place link
  const getGoogleMapsPlaceUrl = (faskes) => {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${faskes.nama}, ${faskes.alamat}`)}`;
  };

  if (loading) return <div className="flex items-center justify-center p-12"><div className="w-8 h-8 border-3 border-nura-blue border-t-transparent rounded-full animate-spin"></div></div>;

  return (
    <div className="space-y-6 max-w-6xl mx-auto w-full font-sans text-nura-foreground">
      {/* Brand Header */}
      <div 
        className="relative overflow-hidden rounded-[24px] p-6 md:p-8 text-white shadow-none"
        style={{ background: 'linear-gradient(135deg, #1b5be8 0%, #0f3fa3 100%)' }}
      >
        <div className="text-[11px] font-bold uppercase tracking-widest text-blue-200">Fasilitas Rujukan & Peta Google Maps</div>
        <h2 className="text-2xl md:text-[28px] font-extrabold tracking-tight mt-1">Jejaring Fasilitas Kesehatan Terdekat</h2>
        <p className="text-blue-100 text-xs mt-2 max-w-2xl font-medium leading-relaxed">
          Temukan jaringan Puskesmas, Rumah Sakit Rujukan, Posyandu, dan Klinik Anak terdekat dengan integrasi Google Maps interaktif. Deteksi lokasi GPS Anda atau klik fasilitas di bawah untuk petunjuk arah langsung.
        </p>
      </div>

      {/* Search Bar & GPS Controls */}
      <div className="bg-white border border-nura-foreground/10 rounded-2xl p-4 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
        <form onSubmit={handleSearchSubmit} className="flex-1 w-full flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-nura-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari lokasi, kota, atau nama faskes (mis: Puskesmas Bandung, RSUD)..."
              className="w-full h-10 pl-10 pr-4 text-xs bg-nura-muted border border-nura-foreground/10 focus:border-nura-blue focus:bg-white focus:outline-none rounded-xl text-nura-foreground font-semibold"
            />
          </div>
          <button
            type="submit"
            className="px-4 h-10 bg-nura-blue hover:opacity-90 text-white font-bold text-xs rounded-xl transition-all shadow-md shrink-0 flex items-center gap-1.5"
          >
            <Search className="w-3.5 h-3.5" /> Cari Peta
          </button>
        </form>

        <div className="flex items-center gap-2 w-full md:w-auto shrink-0">
          <button
            onClick={handleGetLocation}
            disabled={isLocating}
            className={`flex-1 md:flex-none h-10 px-4 rounded-xl text-xs font-bold transition-all border flex items-center justify-center gap-2 ${
              userCoords 
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
                : 'bg-white text-nura-blue border-nura-blue/30 hover:bg-nura-accent'
            }`}
            title="Deteksi Lokasi GPS Saya"
          >
            <LocateFixed className={`w-4 h-4 ${isLocating ? 'animate-spin' : ''}`} />
            <span>{isLocating ? 'Mendeteksi...' : userCoords ? 'GPS Aktif' : 'Lokasi Saya'}</span>
          </button>

          {(activeQuery || userCoords || searchQuery) && (
            <button
              onClick={handleResetMap}
              className="h-10 px-3 bg-nura-muted hover:bg-slate-200 text-nura-muted-foreground rounded-xl text-xs font-bold transition-all flex items-center gap-1"
              title="Reset Peta"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Reset
            </button>
          )}
        </div>
      </div>

      {/* Filter Tabs & Status Info */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2 p-1.5 bg-nura-muted border border-nura-foreground/5 rounded-full w-max">
          {['Semua', 'Puskesmas', 'Rumah Sakit Rujukan', 'Posyandu', 'Klinik Swasta'].map(type => (
            <button
              key={type}
              onClick={() => setFilterType(type)}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${filterType === type ? 'bg-white text-nura-blue shadow-sm' : 'text-nura-muted-foreground hover:text-nura-foreground'}`}
            >
              {type}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {userCoords ? (
            <span className="text-xs text-emerald-600 font-bold flex items-center gap-1 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-100">
              <LocateFixed className="w-3.5 h-3.5 text-emerald-600" /> Koordinat GPS: {userCoords.lat.toFixed(4)}, {userCoords.lng.toFixed(4)}
            </span>
          ) : activeQuery ? (
            <span className="text-xs text-nura-blue font-bold flex items-center gap-1 bg-nura-accent px-3 py-1 rounded-full border border-nura-blue/20">
              <Search className="w-3.5 h-3.5 text-nura-blue" /> Hasil Pencarian: "{activeQuery}"
            </span>
          ) : userProvince ? (
            <span className="text-xs text-nura-muted-foreground font-semibold flex items-center gap-1.5">
              <Compass className="w-4 h-4 text-nura-blue animate-spin" /> Wilayah Aktif: <strong className="text-nura-foreground">{userProvince}</strong>
            </span>
          ) : null}
        </div>
      </div>

      {/* Interactive split view (Google Maps left, List right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        
        {/* LEFT COLUMN: Google Maps Embed (7 Cols) */}
        <div className="lg:col-span-7 flex">
          <div className="w-full bg-white border border-nura-foreground/10 rounded-3xl p-4 shadow-none flex flex-col justify-between min-h-[480px]">
            <div className="flex items-center justify-between border-b border-nura-muted pb-3 mb-3 shrink-0 select-none">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-widest text-nura-muted-foreground">Peta Google Maps Interaktif</h3>
                {userCoords ? (
                  <p className="text-[10px] text-emerald-600 font-extrabold mt-0.5">Menampilkan Sekitar Lokasi GPS Anda</p>
                ) : activeQuery ? (
                  <p className="text-[10px] text-nura-blue font-extrabold mt-0.5">Pencarian: {activeQuery}</p>
                ) : activeFaskes ? (
                  <p className="text-[10px] text-nura-blue font-extrabold mt-0.5">{activeFaskes.nama}</p>
                ) : null}
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={zoomLevel}
                  onChange={(e) => setZoomLevel(Number(e.target.value))}
                  className="text-[10px] bg-nura-muted border border-nura-foreground/10 rounded-md px-2 py-1 font-bold text-nura-foreground focus:outline-none"
                >
                  <option value={12}>Zoom 12x (Kota)</option>
                  <option value={14}>Zoom 14x (Kecamatan)</option>
                  <option value={16}>Zoom 16x (Detail)</option>
                </select>
                <span className="px-2.5 py-1 bg-nura-accent text-nura-blue rounded-md text-[9px] font-black uppercase tracking-wider flex items-center gap-1">
                  <MapPin className="w-3 h-3" /> Google Maps
                </span>
              </div>
            </div>

            <div className="flex-1 rounded-2xl overflow-hidden border border-nura-foreground/10 bg-slate-100 relative min-h-[380px]">
              <iframe
                title="Peta Lokasi Faskes Google Maps"
                width="100%"
                height="100%"
                frameBorder="0"
                style={{ border: 0 }}
                src={getMapUrl()}
                allowFullScreen
                loading="lazy"
              />
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Faskes List (5 Cols) */}
        <div className="lg:col-span-5 flex flex-col min-h-0">
          <div className="w-full bg-white border border-nura-foreground/10 rounded-3xl p-5 shadow-none flex-1 flex flex-col min-h-[480px]">
            <h3 className="text-xs font-bold uppercase tracking-widest text-nura-muted-foreground border-b border-nura-muted pb-3 mb-3.5 shrink-0 select-none flex items-center justify-between">
              <span>Daftar Jejaring Kesehatan</span>
              <span className="text-[10px] font-bold text-nura-blue font-mono">{filtered.length} Faskes</span>
            </h3>

            <div className="flex-1 overflow-y-auto space-y-3.5 pr-1 max-h-[420px] scrollbar-thin">
              {filtered.map(f => {
                const isSelected = selectedFaskesId === f.id && !userCoords && !activeQuery;
                return (
                  <div 
                    key={f.id} 
                    onClick={() => {
                      setSelectedFaskesId(f.id);
                      setActiveQuery('');
                      setUserCoords(null);
                    }}
                    className={`p-4 rounded-2xl border text-left cursor-pointer transition-all flex flex-col justify-between gap-3.5 ${
                      isSelected 
                        ? 'bg-nura-accent/60 border-nura-blue shadow-sm ring-1 ring-nura-blue/20' 
                        : 'bg-white border-nura-foreground/10 hover:bg-nura-muted'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-wider border shadow-inner ${
                            f.tipe === 'Posyandu' 
                              ? 'bg-purple-50 text-purple-600 border-purple-100' 
                              : f.tipe === 'Puskesmas' 
                              ? 'bg-blue-50 text-blue-600 border-blue-100' 
                              : f.tipe === 'Klinik Swasta' 
                              ? 'bg-amber-50 text-amber-600 border-amber-100' 
                              : 'bg-rose-50 text-rose-600 border-rose-100'
                          }`}>
                            {f.tipe}
                          </span>
                          <h4 className="text-xs font-black text-nura-foreground mt-2 leading-snug">{f.nama}</h4>
                        </div>
                        <span className="text-[9px] font-bold text-nura-muted-foreground font-mono bg-nura-muted px-2 py-0.5 rounded-lg shrink-0">📍 {f.jarak}</span>
                      </div>

                      <div className="text-[11px] space-y-1 text-nura-muted-foreground leading-relaxed font-semibold">
                        <div className="flex gap-1 items-start">
                          <MapPin className="w-3.5 h-3.5 text-nura-blue shrink-0 mt-0.5" />
                          <span>Alamat: <span className="font-medium">{f.alamat}</span></span>
                        </div>
                        <div className="flex gap-1 items-center">
                          <Phone className="w-3.5 h-3.5 text-nura-blue shrink-0" />
                          <span>Telepon: <span className="font-medium font-mono">{f.phone}</span></span>
                        </div>
                        <div className="flex gap-1 items-center">
                          <Award className="w-3.5 h-3.5 text-nura-teal shrink-0" />
                          <span>Spesialis/Dokter: <span className="text-nura-blue font-bold">{f.dokter}</span></span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-nura-muted select-none flex flex-col gap-2">
                      <div>
                        <span className="text-[8px] uppercase tracking-wider text-nura-muted-foreground font-black block">Layanan Utama</span>
                        <p className="text-[10px] text-nura-muted-foreground font-medium mt-0.5 leading-relaxed">{f.layanan}</p>
                      </div>

                      {/* Google Maps Actions */}
                      <div className="flex items-center gap-2 pt-1">
                        <a
                          href={getDirectionsUrl(f)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="flex-1 px-2.5 py-1.5 bg-nura-blue hover:opacity-90 text-white rounded-lg text-[10px] font-bold transition-all flex items-center justify-center gap-1 shadow-sm"
                        >
                          <Navigation className="w-3 h-3" /> Petunjuk Arah
                        </a>
                        <a
                          href={getGoogleMapsPlaceUrl(f)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="px-2.5 py-1.5 bg-nura-muted hover:bg-slate-200 text-nura-foreground rounded-lg text-[10px] font-bold transition-all flex items-center justify-center gap-1 border border-nura-foreground/10"
                        >
                          <ExternalLink className="w-3 h-3 text-nura-blue" /> Google Maps
                        </a>
                      </div>
                    </div>
                  </div>
                );
              })}
              {filtered.length === 0 && (
                <div className="text-center py-12 text-xs text-nura-muted-foreground font-semibold">Tidak ada fasilitas kesehatan tipe ini.</div>
              )}
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}

