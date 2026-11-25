// ==================== GLOBAL HELPER & API CONFIG ====================
export const API_BASE = '/api';
export const csrfToken = document.querySelector('meta[name="csrf-token"]')?.content;

export async function api(endpoint, options = {}) {
  try {
    const config = {
      headers: { 
        'Content-Type': 'application/json', 
        'Accept': 'application/json', 
        'X-CSRF-TOKEN': csrfToken 
      },
      ...options,
    };
    const res = await fetch(`${API_BASE}${endpoint}`, config);
    if (!res.ok) throw new Error("Status " + res.status);
    return await res.json();
  } catch (err) {
    if (endpoint === '/chat') return { success: false, output: 'Layanan AI sedang tidak tersedia. Silakan coba lagi.' };
    console.warn(`API call to ${endpoint} failed, falling back to client mock data.`, err);
    return getMockDataFor(endpoint, options);
  }
}

export function formatRupiah(num) {
  return 'Rp ' + num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function getMockDataFor(endpoint, options) {
  // Educational articles on child health and stunting
  if (endpoint.startsWith('/education')) {
    return [
      { id: 1, judul: 'Mengenal Anemia dan Stunting pada Balita', ringkasan: 'Bagaimana anemia kronis dapat memicu stunting pada tumbuh kembang anak?', konten: 'Anemia defisiensi besi pada balita menghambat pasokan oksigen ke seluruh sel tubuh, termasuk sel otak dan organ pertumbuhan. Akibatnya, anak sering lemas, nafsu makan menurun drastis, dan rentan infeksi. Jika dibiarkan dalam jangka panjang, kondisi ini mengganggu hormon pertumbuhan dan memicu stunting (anak lebih pendek dari usianya). Deteksi dini melalui rona kuku, kelopak mata, dan pengukuran tinggi badan sangat penting.', kategori: 'Gizi & Tumbuh Kembang', tipe: 'artikel' },
      { id: 2, judul: 'Pola Makan Sehat Pencegah Kurang Gizi', ringkasan: 'Asupan nutrisi esensial bagi tumbuh kembang emas anak.', konten: 'Masa 1000 Hari Pertama Kehidupan (HPK) adalah masa emas pertumbuhan anak. Berikan ASI eksklusif selama 6 bulan pertama, dilanjutkan MPASI kaya zat besi, asam folat, zinc, dan protein hewani (telur, ikan, daging). Hindari pemberian makanan manis berlebihan yang dapat menurunkan nafsu makan anak terhadap makanan bergizi seimbang.', kategori: 'Nutrisi Anak', tipe: 'artikel' },
      { id: 3, judul: 'Kuis Edukasi Kesehatan Anak NURA', ringkasan: 'Evaluasi pemahaman Anda seputar stunting, anemia, dan nutrisi si kecil.', tipe: 'kuis', quiz_data: [
        { question: 'Apa dampak utama anemia defisiensi besi kronis pada anak?', options: ['Gigi cepat tumbuh', 'Menurunkan kecerdasan dan memicu stunting', 'Tidak berdampak serius'], correct: 1 },
        { question: 'Bahan makanan apa yang paling tinggi kandungan zat besi hewani untuk balita?', options: ['Sayur bayam rebus', 'Hati ayam dan daging sapi', 'Nasi putih hangat'], correct: 1 },
        { question: 'Berapa lama periode emas 1000 Hari Pertama Kehidupan (HPK) dihitung?', options: ['Sejak konsepsi di rahim hingga anak usia 2 tahun', 'Sejak bayi lahir hingga usia 1 tahun', 'Usia 2 hingga 5 tahun'], correct: 0 }
      ]}
    ];
  }

  return {};
}
