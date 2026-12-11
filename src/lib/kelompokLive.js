// Bagi Kelompok dengan peserta masuk sendiri: kelompok/<pin>. Fungsi di sini murni (tanpa DOM dan Firebase) supaya mudah diuji.
import { BATAS_RODA } from './roda.js';
import { namaPeserta, daftarPeserta } from './rodaLive.js';

export { namaPeserta, daftarPeserta };
export const BATAS_KELOMPOK = { judul: 100, nama: BATAS_RODA.nama, peserta: BATAS_RODA.jumlah };

const rapikan = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();

export function dataKelompok(uid, judul, sekarang = Date.now()) {
  return { host: uid, judul: rapikan(judul).slice(0, BATAS_KELOMPOK.judul) || 'Bagi Kelompok', createdAt: sekarang };
}

// kelompok: [{ nama, anggota: [{uid, nama}] }] -> bentuk yang disimpan guru agar HP peserta bisa menampilkannya.
// `no` naik setiap kali guru membagi (atau mengacak ulang).
export function hasilKelompok(kelompok, no) {
  return {
    no,
    grup: kelompok.map(g => ({ nama: String(g.nama).slice(0, 40), anggota: g.anggota.map(a => ({ uid: String(a.uid), nama: namaPeserta(a.nama) })) }))
  };
}

const larik = v => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : []);

// Hasil dari database (larik bisa kembali sebagai objek) menjadi [{nama, anggota:[{uid,nama}]}]; kosong bila belum dibagi.
export function bacaHasil(hasil) {
  if (!hasil || typeof hasil.no !== 'number') return { no: 0, kelompok: [] };
  const kelompok = larik(hasil.grup).filter(g => g && typeof g.nama === 'string')
    .map(g => ({ nama: g.nama, anggota: larik(g.anggota).filter(a => a && typeof a.nama === 'string').map(a => ({ uid: String(a.uid || ''), nama: a.nama })) }));
  return { no: hasil.no, kelompok };
}

// Kelompok milik peserta ini: { no, indeks, nama, anggota:[nama...], teman:[nama...] } atau null bila belum masuk kelompok mana pun.
export function kelompokSaya(hasil, uid) {
  const { no, kelompok } = bacaHasil(hasil);
  for (let i = 0; i < kelompok.length; i++) {
    const g = kelompok[i];
    if (g.anggota.some(a => a.uid === uid)) {
      return { no, indeks: i, nama: g.nama, anggota: g.anggota.map(a => a.nama), teman: g.anggota.filter(a => a.uid !== uid).map(a => a.nama) };
    }
  }
  return null;
}

// Peserta (hasil daftarPeserta) yang belum tercantum di hasil pembagian terakhir, mis. yang masuk setelah guru membagi.
export function belumDapat(pesertaList, hasil) {
  const sudah = new Set(bacaHasil(hasil).kelompok.flatMap(g => g.anggota.map(a => a.uid)));
  return pesertaList.filter(p => !sudah.has(p.uid));
}
