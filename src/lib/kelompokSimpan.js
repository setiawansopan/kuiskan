// Kelompok yang disimpan guru untuk dipakai lagi di pertemuan berikutnya: kelompokSimpan/<uid>/<id>.
// Fungsi di sini murni (tanpa DOM dan Firebase) supaya mudah diuji.
export const BATAS_SIMPAN = { judul: 100, nama: 40, kelompok: 100, anggota: 200 };

const rapikan = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
const larik = v => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : []);

// Judul bawaan, mis. "Kelompok 13 Des 2026".
export const judulBawaan = (sekarang = Date.now()) =>
  `Kelompok ${new Date(sekarang).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}`;

// kelompok: [{ nama, anggota: [teks | {nama}] }] -> bentuk yang disimpan: nama kelompok dan anggota berupa teks rapi.
// Kelompok kosong dibuang; jumlah kelompok dan nama dibatasi sesuai aturan database.
export function normalSimpan(judul, kelompok) {
  let sisa = BATAS_SIMPAN.anggota;
  const hasil = [];
  for (const g of larik(kelompok)) {
    if (!g || hasil.length >= BATAS_SIMPAN.kelompok || sisa <= 0) break;
    const anggota = larik(g.anggota)
      .map(a => rapikan(a && typeof a === 'object' ? a.nama : a).slice(0, BATAS_SIMPAN.nama)).filter(Boolean).slice(0, sisa);
    if (!anggota.length) continue;
    sisa -= anggota.length;
    hasil.push({ nama: rapikan(g.nama).slice(0, BATAS_SIMPAN.nama) || `Kelompok ${hasil.length + 1}`, anggota });
  }
  return { judul: rapikan(judul).slice(0, BATAS_SIMPAN.judul) || judulBawaan(), kelompok: hasil };
}

// Data dari database (larik bisa kembali sebagai objek) menjadi { judul, kelompok:[{nama, anggota:[teks]}] }.
export function bacaSimpan(v) {
  if (!v || typeof v !== 'object') return { judul: '', kelompok: [] };
  return {
    judul: typeof v.judul === 'string' ? v.judul : '',
    kelompok: larik(v.kelompok).filter(g => g && typeof g.nama === 'string')
      .map(g => ({ nama: g.nama, anggota: larik(g.anggota).filter(a => typeof a === 'string') }))
  };
}

export const jumlahNama = kelompok => kelompok.reduce((n, g) => n + g.anggota.length, 0);

// Mencari nama (tanpa peduli huruf besar/kecil, sebagian kata cukup): [{ nama, kelompok, indeks }].
export function cariNama(kelompok, kata) {
  const q = rapikan(kata).toLowerCase();
  if (!q) return [];
  const hasil = [];
  kelompok.forEach((g, indeks) => g.anggota.forEach(nama => { if (nama.toLowerCase().includes(q)) hasil.push({ nama, kelompok: g.nama, indeks }); }));
  return hasil;
}
