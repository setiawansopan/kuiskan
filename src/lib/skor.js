// Skor, peringkat, rekap jawaban, dan kesimpulan akhir sesi langsung.
// Semuanya fungsi murni (tanpa Firebase) agar mudah diuji. Skor dihitung di browser guru, bukan di peserta.
import { HURUF } from './quiz.js';

export const POIN_DASAR = 1000;      // jawaban benar secepat kilat; lambat sampai batas waktu = setengahnya
export const BONUS_RUNTUN = 100;     // bonus per jawaban benar berturut-turut sesudah yang pertama
export const BONUS_RUNTUN_MAKS = 500;
export const TOLERANSI_MS = 1500;    // jeda jaringan yang masih diterima setelah batas waktu

// Jawaban disimpan sebagai huruf terurut dipisah koma: "A" atau "A,C". Sama dengan format kunci.
export const kodeJawaban = huruf => [...new Set(huruf)].filter(h => HURUF.includes(h)).sort().join(',');

const batasi = (n, a, b) => Math.min(b, Math.max(a, n));

// Poin satu jawaban benar. lamaMs = selisih waktu jawab dari mulai soal.
export function poinSoal(points, waktuDetik, lamaMs) {
  if (points === 'none') return 0;
  const total = waktuDetik * 1000;
  const dasar = Math.round(POIN_DASAR * (1 - batasi(lamaMs, 0, total) / total / 2));
  return points === 'double' ? dasar * 2 : dasar;
}

// Hanya jawaban yang masuk dalam jendela waktu soal yang dihitung.
export function sahkan(jawabanSoal, jadwal) {
  const out = {};
  if (!jadwal) return out;
  for (const [uid, j] of Object.entries(jawabanSoal || {})) {
    if (j && typeof j.p === 'string' && j.t >= jadwal.mulai - TOLERANSI_MS && j.t <= jadwal.batas + TOLERANSI_MS) out[uid] = j;
  }
  return out;
}

// Rekap jumlah pemilih per opsi. Soal pilihan banyak menghitung tiap huruf yang dipilih.
export function rekapOpsi(jmlOpsi, jawabanSoal) {
  const jumlah = Array(jmlOpsi).fill(0);
  const penjawab = Array.from({ length: jmlOpsi }, () => []);
  let total = 0;
  for (const [uid, j] of Object.entries(jawabanSoal || {})) {
    let sah = false;
    for (const h of String(j.p || '').split(',')) {
      const k = HURUF.indexOf(h);
      if (h && k >= 0 && k < jmlOpsi) { jumlah[k]++; penjawab[k].push(uid); sah = true; }
    }
    if (sah) total++;
  }
  return { jumlah, penjawab, total };
}

// Hitung ulang skor semua pemain dari awal sampai soal ke-`sampai`. Selalu dari data mentah, jadi hasilnya
// sama walau halaman guru dimuat ulang atau dihitung dua kali.
//   soal: [{points, time}]   kunci: ["B", "A,C", ...]   jadwal: {i: {mulai, batas}}   jawaban: {i: {uid: {p, t}}}
export function hitungSkor({ soal, kunci, jadwal, jawaban, pemain, sampai, runtun }) {
  const hasil = {};
  for (const uid of pemain) hasil[uid] = { skor: 0, benar: 0, runtun: 0, terakhir: { benar: false, poin: 0 } };
  for (let i = 0; i <= sampai && i < soal.length; i++) {
    const sah = sahkan(jawaban[i], jadwal[i]);
    for (const uid of pemain) {
      const h = hasil[uid], j = sah[uid];
      const ok = !!j && !!kunci && typeof kunci[i] === 'string' && kunci[i] !== '' && j.p === kunci[i];
      let poin = 0;
      if (ok) {
        h.benar++; h.runtun++;
        const dasar = poinSoal(soal[i].points, soal[i].time, j.t - jadwal[i].mulai);
        const bonus = runtun && dasar > 0 && h.runtun > 1 ? Math.min((h.runtun - 1) * BONUS_RUNTUN, BONUS_RUNTUN_MAKS) : 0;
        poin = dasar + bonus;
      } else h.runtun = 0;
      h.skor += poin;
      h.terakhir = j ? { benar: ok, poin, jawab: j.p } : { benar: false, poin: 0 };
    }
  }
  return hasil;
}

// Peringkat: skor tertinggi dulu. Skor sama berbagi peringkat yang sama (1, 2, 2, 4).
export function peringkat(pemain) {
  const daftar = Object.entries(pemain || {}).map(([uid, p]) => ({ uid, nama: p.nama || '', skor: Number(p.skor) || 0, benar: Number(p.benar) || 0 }));
  daftar.sort((a, b) => b.skor - a.skor || a.nama.localeCompare(b.nama, 'id'));
  return daftar.map(p => ({ ...p, urut: 1 + daftar.filter(x => x.skor > p.skor).length }));
}

// Kesimpulan akhir (survei seperti 7 KAIH): persentase jawaban positif pada soal penilaian, dan opsi teratas
// per soal. rekap[i] = hasil rekapOpsi untuk soal ke-i. Mengembalikan null bila kesimpulan tidak aktif.
export function hitungKesimpulan(kuis, rekap) {
  const c = kuis.kesimpulan;
  if (!c || !c.aktif) return null;
  const jml = (r, huruf) => huruf.reduce((n, h) => n + ((r && r.jumlah[HURUF.indexOf(h)]) || 0), 0);
  const nilai = rekap[c.soalNilai];
  const pos = jml(nilai, c.positif), neg = jml(nilai, c.negatif);
  const persen = pos + neg > 0 ? Math.round((pos / (pos + neg)) * 100) : null;
  const status = persen === null ? 'none' : persen >= c.ambangSiap ? 'siap' : persen >= c.ambangHampir ? 'hampir' : 'perlu';
  const kartu = c.kartu.map(k => {
    const soal = kuis.questions[k.soal], r = rekap[k.soal];
    if (!soal || !r) return { judul: k.judul, kalimat: k.kalimat, teratas: [], ringkas: '' };
    const teratas = soal.o.map((teks, idx) => ({ huruf: HURUF[idx], teks, jumlah: r.jumlah[idx] }))
      .filter(x => x.jumlah > 0)
      .sort((a, b) => b.jumlah - a.jumlah || a.huruf.localeCompare(b.huruf))
      .slice(0, k.n)
      .map(x => ({ ...x, persen: r.total ? Math.round((x.jumlah / r.total) * 100) : 0 }));
    const sebut = teratas.slice(0, k.nKalimat || k.n).map(x => x.teks);
    return { judul: k.judul, kalimat: k.kalimat, teratas, ringkas: sebut.length ? `${k.kalimat}: ${gabungKata(sebut)}.` : '' };
  });
  return {
    status, persen, positif: pos, negatif: neg, responden: nilai ? nilai.total : 0,
    instansi: c.instansi, satuan: c.satuan, judul: c.hasil[status][0], kalimat: c.hasil[status][1], kartu
  };
}

const gabungKata = a => (a.length <= 1 ? a.join('') : a.length === 2 ? `${a[0]} dan ${a[1]}` : `${a.slice(0, -1).join(', ')}, dan ${a[a.length - 1]}`);
