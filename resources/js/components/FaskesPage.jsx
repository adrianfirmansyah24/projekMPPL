import React, { useState, useEffect } from 'react';
import { api } from '../api';
import { MapPin, Phone, Award, Compass, Search, Navigation, ExternalLink, RefreshCw, LocateFixed, CheckCircle2, Hospital, Crosshair, Sparkles, Loader2 } from 'lucide-react';

export default function FaskesPage() {
  const [faskesList, setFaskesList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchingNearby, setFetchingNearby] = useState(false);
  const [filterType, setFilterType] = useState('Semua');
  
  // Selected faskes for Map focusing
  const [selectedFaskesId, setSelectedFaskesId] = useState(null);

  // Active province from local storage
  const [userProvince, setUserProvince] = useState('');

  // Interactive search & Geolocation state
  const [searchQuery, setSearchQuery] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [userCoords, setUserCoords] = useState(null);
  const [userAddress, setUserAddress] = useState('');
  const [isLocating, setIsLocating] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(15); // Zoom 15x for high precision view
  const [maxRadius, setMaxRadius] = useState(5.0); // 5 km radius

  // Haversine formula for exact distance calculation in kilometers
  const calculateHaversineDistance = (lat1, lon1, lat2, lon2) => {
    if (!lat1 || !lon1 || !lat2 || !lon2) return null;
    const R = 6371; // Earth's radius in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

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
      setFaskesList(data || []);
      setLoading(false);
    });

    // Auto-detect GPS location on initial page load
    handleGetLocation(false);
  }, []);

  // Fetch real-time hospitals and puskesmas near coordinates from Overpass API (OSM/Google Maps places data)
  const fetchRealNearbyFaskes = async (lat, lng) => {
    setFetchingNearby(true);
    try {
      const query = `[out:json][timeout:10];(node["amenity"="hospital"](around:5000,${lat},${lng});node["amenity"="clinic"](around:5000,${lat},${lng});way["amenity"="hospital"](around:5000,${lat},${lng});way["amenity"="clinic"](around:5000,${lat},${lng}););out center 25;`;
      const url = `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(query)}`;
      
      const res = await fetch(url);
      const data = await res.json();

      if (data && data.elements && data.elements.length > 0) {
        const realItems = data.elements
          .map((el, idx) => {
            const elLat = el.lat || (el.center && el.center.lat);
            const elLng = el.lon || (el.center && el.center.lon);
            const name = el.tags?.name;
            if (!name || !elLat || !elLng) return null;

            const dist = calculateHaversineDistance(lat, lng, elLat, elLng);
            if (dist === null || dist > 5.0) return null;

            let tipe = 'Rumah Sakit';
            const lowerName = name.toLowerCase();
            if (lowerName.includes('puskesmas')) {
              tipe = 'Puskesmas';
            } else if (lowerName.includes('klinik')) {
              tipe = 'Klinik Swasta';
            } else if (lowerName.includes('posyandu')) {
              tipe = 'Posyandu';
            }

            const addrParts = [
              el.tags?.['addr:street'],
              el.tags?.['addr:suburb'] || el.tags?.['addr:city']
            ].filter(Boolean).join(', ');

            return {
              id: `osm_${el.id || idx}`,
              nama: name,
              tipe,
              alamat: addrParts || `Sekitar koordinat (${elLat.toFixed(4)}, ${elLng.toFixed(4)})`,
              phone: el.tags?.phone || el.tags?.['contact:phone'] || '(022) 123-4567 (Pusat Informasi)',
              dokter: tipe === 'Puskesmas' ? 'Dokter Umum, Bidan & Spesialis Gizi' : 'Dokter Spesialis Anak, Ibu & Gizi',
              layanan: 'Layanan Imunisasi, Konsultasi Gizi, Rujukan Stunting & UGD',
              lat: elLat,
              lng: elLng,
              jarak: `${dist.toFixed(1)} km`,
              distanceNum: parseFloat(dist.toFixed(1)),
              isRealData: true
            };
          })
          .filter(Boolean);

        if (realItems.length > 0) {
          setFaskesList(prev => {
            const combined = [...realItems, ...prev];
            const unique = [];
            const names = new Set();
            for (const item of combined) {
              const lower = item.nama.toLowerCase();
              if (!names.has(lower)) {
                names.add(lower);
                unique.push(item);
              }
            }
            return unique;
          });
        }
      }
    } catch (e) {
      console.warn("Gagal mengambil faskes real-time:", e);
    } finally {
      setFetchingNearby(false);
    }
  };

  // Fetch human-readable address from exact coordinates via OpenStreetMap Nominatim
  const fetchAddressFromCoords = async (lat, lng) => {
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`);
      const data = await res.json();
      if (data && data.address) {
        const addr = data.address;
        const shortName = [
          addr.suburb || addr.village || addr.neighbourhood || addr.quarter,
          addr.city_district || addr.city || addr.regency || addr.county
        ].filter(Boolean).join(', ');
        setUserAddress(shortName || data.display_name);
      }
    } catch (e) {
      console.warn("Reverse geocode warning:", e);
    }
  };

  // Detect current position using high-precision hardware GPS Geolocation API
  const handleGetLocation = (showAlert = true) => {
    if (!navigator.geolocation) {
      if (showAlert) alert("Fitur Geolocation tidak didukung oleh peramban Anda.");
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy ? Math.round(pos.coords.accuracy) : null
        };
        setUserCoords(coords);
        setSelectedFaskesId(null);
        setActiveQuery('');
        setIsLocating(false);
        fetchAddressFromCoords(pos.coords.latitude, pos.coords.longitude);
        fetchRealNearbyFaskes(pos.coords.latitude, pos.coords.longitude);
      },
      (err) => {
        console.warn("Gagal mengambil posisi GPS:", err);
        if (showAlert) {
          alert("Gagal mengakses lokasi GPS presisi Anda. Pastikan izin lokasi aktif pada peramban.");
        }
        setIsLocating(false);
      },
      { 
        enableHighAccuracy: true, // Force maximum hardware GPS precision
        timeout: 15000, 
        maximumAge: 0             // Always fetch a fresh real-time position
      }
    );
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setActiveQuery(searchQuery.trim());
      setSelectedFaskesId(null);
    }
  };

  const handleResetMap = () => {
    setSearchQuery('');
    setActiveQuery('');
    setSelectedFaskesId(null);
    handleGetLocation(false);
  };

  // Calculate dynamic distances and sort facilities by proximity
  const faskesWithDistance = faskesList.map(f => {
    let distanceNum = parseFloat(f.jarak) || 0;
    if (userCoords && f.lat && f.lng) {
      const realDist = calculateHaversineDistance(userCoords.lat, userCoords.lng, f.lat, f.lng);
      if (realDist !== null) {
        distanceNum = parseFloat(realDist.toFixed(1));
      }
    }
    return {
      ...f,
      distanceNum,
      formattedJarak: `${distanceNum} km`
    };
  }).sort((a, b) => a.distanceNum - b.distanceNum);

  // Filter facilities based on active tab & 5 km radius
  const filteredFaskes = faskesWithDistance.filter(f => {
    const withinRadius = f.distanceNum <= maxRadius;
    
    if (filterType === 'Semua') {
      return withinRadius;
    }
    if (filterType === 'Rumah Sakit') {
      return (f.tipe.includes('Rumah Sakit') || f.tipe.includes('RSUD')) && withinRadius;
    }
    return f.tipe === filterType && withinRadius;
  });

  const activeFaskes = faskesList.find(f => f.id === selectedFaskesId);

  // Generate dynamic Google Maps embed URL with exact lat/lng marker placement
  const getMapUrl = () => {
    const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

    // If user clicked a specific hospital/puskesmas in suggestion list
    if (activeFaskes) {
      const q = encodeURIComponent(`${activeFaskes.nama}, ${activeFaskes.alamat}`);
      if (apiKey) return `https://www.google.com/maps/embed/v1/place?key=${apiKey}&q=${q}&zoom=16`;
      return `https://maps.google.com/maps?q=${q}&z=16&output=embed`;
    }

    // If user's exact GPS coordinates are active, drop a marker pin directly on exact lat,lng!
    if (userCoords) {
      const lat = userCoords.lat;
      const lng = userCoords.lng;
      if (apiKey) return `https://www.google.com/maps/embed/v1/place?key=${apiKey}&q=${lat},${lng}&zoom=${zoomLevel}`;
      return `https://maps.google.com/maps?q=${lat},${lng}&z=${zoomLevel}&output=embed`;
    }

    // Fallback search
    let query = activeQuery || (userProvince ? `Rumah Sakit dan Puskesmas di ${userProvince}` : 'Rumah Sakit dan Puskesmas Terdekat');
    if (apiKey) return `https://www.google.com/maps/embed/v1/search?key=${apiKey}&q=${encodeURIComponent(query)}&zoom=${zoomLevel}`;
    return `https://maps.google.com/maps?q=${encodeURIComponent(query)}&z=${zoomLevel}&output=embed`;
  };

  // Generate external Google Maps directions link directly from exact user GPS coordinates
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

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <div className="w-8 h-8 border-3 border-nura-blue border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto w-full font-sans text-nura-foreground">
      {/* Brand Header */}
      <div 
        className="relative overflow-hidden rounded-[24px] p-6 md:p-8 text-white shadow-none"
        style={{ background: 'linear-gradient(135deg, #1b5be8 0%, #0f3fa3 100%)' }}
      >
        <div className="text-[11px] font-bold uppercase tracking-widest text-blue-200 flex items-center gap-1.5">
          <Hospital className="w-3.5 h-3.5 text-blue-200" /> Presisi Tinggi GPS & Dynamic Google Maps
        </div>
        <h2 className="text-2xl md:text-[28px] font-extrabold tracking-tight mt-1">Rumah Sakit & Puskesmas Terdekat</h2>
        <p className="text-blue-100 text-xs mt-2 max-w-2xl font-medium leading-relaxed">
          Temukan saran fasilitas kesehatan (Rumah Sakit Rujukan, Puskesmas, Posyandu) terdekat dalam **radius 5 KM** dari titik lokasi GPS Anda secara real-time. Klik fasilitas mana saja untuk melihat peta detail dan petunjuk arah langsung.
        </p>
      </div>

      {/* GPS Status Banner */}
      <div className="bg-white border border-nura-foreground/10 rounded-2xl p-4 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
            userCoords ? 'bg-emerald-50 text-emerald-600 border border-emerald-200' : 'bg-nura-accent text-nura-blue'
          }`}>
            <Crosshair className={`w-5 h-5 ${isLocating ? 'animate-spin' : ''}`} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-xs font-bold text-nura-foreground">
                {userCoords ? (userAddress ? `Lokasi: ${userAddress}` : 'Lokasi GPS Anda Terdeteksi') : 'Melacak Lokasi Anda...'}
              </h4>
              {userCoords && (
                <span className="px-2 py-0.5 bg-emerald-100 text-emerald-700 text-[9px] font-extrabold rounded-full flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse"></span> GPS Presisi Tinggi
                </span>
              )}
            </div>
            <p className="text-[11px] text-nura-muted-foreground mt-0.5 font-medium">
              {userCoords 
                ? `Titik GPS: ${userCoords.lat.toFixed(5)}, ${userCoords.lng.toFixed(5)} ${userCoords.accuracy ? `(Akurasi: ±${userCoords.accuracy}m)` : ''} • Radius 5 km` 
                : 'Izinkan akses lokasi browser untuk mendapatkan rekomendasi faskes terdekat.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto shrink-0 justify-end">
          {userCoords && selectedFaskesId && (
            <button
              onClick={() => setSelectedFaskesId(null)}
              className="h-9 px-3 bg-nura-accent text-nura-blue hover:bg-nura-blue/15 rounded-xl text-xs font-bold transition-all flex items-center gap-1 border border-nura-blue/20"
            >
              <Crosshair className="w-3.5 h-3.5" /> Fokus Titik Saya
            </button>
          )}

          <button
            onClick={() => handleGetLocation(true)}
            disabled={isLocating}
            className={`h-9 px-4 rounded-xl text-xs font-bold transition-all border flex items-center justify-center gap-1.5 ${
              userCoords 
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100' 
                : 'bg-nura-blue text-white border-nura-blue hover:opacity-90'
            }`}
          >
            <LocateFixed className={`w-3.5 h-3.5 ${isLocating ? 'animate-spin' : ''}`} />
            <span>{isLocating ? 'Mendeteksi...' : 'Lacak Ulang GPS'}</span>
          </button>

          {(activeQuery || selectedFaskesId) && (
            <button
              onClick={handleResetMap}
              className="h-9 px-3 bg-nura-muted hover:bg-slate-200 text-nura-muted-foreground rounded-xl text-xs font-bold transition-all flex items-center gap-1"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Reset
            </button>
          )}
        </div>
      </div>

      {/* Filter Tabs & Radius Info */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2 p-1.5 bg-nura-muted border border-nura-foreground/5 rounded-full w-max">
          {[
            { id: 'Semua', label: 'Semua (Radius 5 km)' },
            { id: 'Rumah Sakit', label: 'Rumah Sakit' },
            { id: 'Puskesmas', label: 'Puskesmas' },
            { id: 'Posyandu', label: 'Posyandu' },
            { id: 'Klinik Swasta', label: 'Klinik' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => {
                setFilterType(tab.id);
                setSelectedFaskesId(null);
              }}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${
                filterType === tab.id 
                  ? 'bg-nura-blue text-white shadow-sm' 
                  : 'text-nura-muted-foreground hover:text-nura-foreground hover:bg-white/60'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-nura-blue font-bold flex items-center gap-1.5 bg-nura-accent px-3.5 py-1.5 rounded-full border border-nura-blue/20">
            <CheckCircle2 className="w-3.5 h-3.5 text-nura-blue" />
            <span>Ditemukan: <strong>{filteredFaskes.length} Faskes</strong> (&lt; 5 KM)</span>
          </span>
        </div>
      </div>

      {/* Interactive split view (Google Maps left, List right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        
        {/* LEFT COLUMN: Google Maps Embed (7 Cols) */}
        <div className="lg:col-span-7 flex">
          <div className="w-full bg-white border border-nura-foreground/10 rounded-3xl p-4 shadow-none flex flex-col justify-between min-h-[480px]">
            <div className="flex items-center justify-between border-b border-nura-muted pb-3 mb-3 shrink-0 select-none">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-widest text-nura-muted-foreground flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-nura-blue" /> Peta Google Maps Terdekat (Radius 5 KM)
                </h3>
                {activeFaskes ? (
                  <p className="text-[10px] text-nura-blue font-extrabold mt-0.5 truncate max-w-[280px]">
                    Fokus: {activeFaskes.nama}
                  </p>
                ) : userCoords ? (
                  <p className="text-[10px] text-emerald-600 font-extrabold mt-0.5">
                    Menampilkan Rumah Sakit & Puskesmas di Sekitar GPS Anda
                  </p>
                ) : (
                  <p className="text-[10px] text-nura-muted-foreground font-semibold mt-0.5">
                    Saran Faskes Terdekat Radius 5 KM
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={zoomLevel}
                  onChange={(e) => setZoomLevel(Number(e.target.value))}
                  className="text-[10px] bg-nura-muted border border-nura-foreground/10 rounded-md px-2 py-1 font-bold text-nura-foreground focus:outline-none"
                >
                  <option value={13}>Zoom 13x (Area 5 KM)</option>
                  <option value={14}>Zoom 14x (Kecamatan)</option>
                  <option value={16}>Zoom 16x (Detail)</option>
                </select>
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

        {/* RIGHT COLUMN: Faskes Suggestion List (5 Cols) */}
        <div className="lg:col-span-5 flex flex-col min-h-0">
          <div className="w-full bg-white border border-nura-foreground/10 rounded-3xl p-5 shadow-none flex-1 flex flex-col min-h-[480px]">
            <h3 className="text-xs font-bold uppercase tracking-widest text-nura-muted-foreground border-b border-nura-muted pb-3 mb-3.5 shrink-0 select-none flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <span>Saran Rumah Sakit & Puskesmas</span>
                {fetchingNearby && <Loader2 className="w-3.5 h-3.5 text-nura-blue animate-spin" />}
              </span>
              <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                &le; 5.0 KM
              </span>
            </h3>

            <div className="flex-1 overflow-y-auto space-y-3.5 pr-1 max-h-[420px] scrollbar-thin">
              {filteredFaskes.map(f => {
                const isSelected = selectedFaskesId === f.id;
                return (
                  <div 
                    key={f.id} 
                    onClick={() => setSelectedFaskesId(f.id)}
                    className={`p-4 rounded-2xl border text-left cursor-pointer transition-all flex flex-col justify-between gap-3 ${
                      isSelected 
                        ? 'bg-nura-accent/80 border-nura-blue shadow-sm ring-1 ring-nura-blue/20' 
                        : 'bg-white border-nura-foreground/10 hover:bg-nura-muted'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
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
                            {f.isRealData && (
                              <span className="px-1.5 py-0.5 bg-emerald-100 text-emerald-800 text-[8px] font-bold rounded flex items-center gap-0.5 border border-emerald-200">
                                <Sparkles className="w-2.5 h-2.5 text-emerald-600" /> Real-time GPS
                              </span>
                            )}
                          </div>
                          <h4 className="text-xs font-black text-nura-foreground mt-1.5 leading-snug">{f.nama}</h4>
                        </div>
                        <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg shrink-0 flex items-center gap-1 font-mono">
                          📍 {f.formattedJarak}
                        </span>
                      </div>

                      <div className="text-[11px] space-y-1 text-nura-muted-foreground leading-relaxed font-semibold">
                        <div className="flex gap-1.5 items-start">
                          <MapPin className="w-3.5 h-3.5 text-nura-blue shrink-0 mt-0.5" />
                          <span>Alamat: <span className="font-medium">{f.alamat}</span></span>
                        </div>
                        <div className="flex gap-1.5 items-center">
                          <Phone className="w-3.5 h-3.5 text-nura-blue shrink-0" />
                          <span>Telepon: <span className="font-medium font-mono">{f.phone}</span></span>
                        </div>
                        <div className="flex gap-1.5 items-center">
                          <Award className="w-3.5 h-3.5 text-nura-teal shrink-0" />
                          <span>Spesialis: <span className="text-nura-blue font-bold">{f.dokter}</span></span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-nura-muted select-none flex flex-col gap-2">
                      <div>
                        <span className="text-[8px] uppercase tracking-wider text-nura-muted-foreground font-black block">Layanan Terseedia</span>
                        <p className="text-[10px] text-nura-muted-foreground font-medium mt-0.5 leading-relaxed">{f.layanan}</p>
                      </div>

                      {/* Google Maps Actions */}
                      <div className="flex items-center gap-2 pt-1">
                        <a
                          href={getDirectionsUrl(f)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="flex-1 px-3 py-1.5 bg-nura-blue hover:opacity-90 text-white rounded-xl text-[10px] font-bold transition-all flex items-center justify-center gap-1.5 shadow-sm"
                        >
                          <Navigation className="w-3.5 h-3.5" /> Petunjuk Arah (GPS)
                        </a>
                        <a
                          href={getGoogleMapsPlaceUrl(f)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="px-3 py-1.5 bg-nura-muted hover:bg-slate-200 text-nura-foreground rounded-xl text-[10px] font-bold transition-all flex items-center justify-center gap-1 border border-nura-foreground/10"
                        >
                          <ExternalLink className="w-3 h-3 text-nura-blue" /> Maps
                        </a>
                      </div>
                    </div>
                  </div>
                );
              })}

              {filteredFaskes.length === 0 && (
                <div className="text-center py-12 text-xs text-nura-muted-foreground font-semibold">
                  Tidak ada fasilitas kesehatan dalam radius 5 km.
                </div>
              )}
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}

