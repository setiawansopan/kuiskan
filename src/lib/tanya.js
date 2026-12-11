// Tanya Jawab anonim: peserta mengirim pertanyaan tanpa nama dan memberi suara pada pertanyaan teman.
// Fungsi di sini murni (tanpa DOM dan Firebase) supaya mudah diuji.
//
// Bentuk data di tanya/<pin>:
//   host, judul, status ('buka' | 'tutup'), createdAt
//   q/<uidPenanya>/<slot 0..4> = { t: teks, at: waktu, s?: 'dijawab' | 'sembunyi' }
//   suara/<uidPenanya>/<slot>/<uidPemilih> = true
// Pertanyaan disimpan per penanya dengan slot 0..4, sehingga batas lima pertanyaan per peserta dijaga langsung oleh aturan database.
export const BATAS_TANYA = { judul: 100, teks: 200, perPeserta: 5 };
export const STATUS_TANYA = { BUKA: 'buka', TUTUP: 'tutup' };
export const STATUS_PERTANYAAN = { BARU: 'baru', DIJAWAB: 'dijawab', SEMBUNYI: 'sembunyi' };

const rapikan = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();

export const teksPertanyaan = s => rapikan(s).slice(0, BATAS_TANYA.teks);
export const judulTanya = s => rapikan(s).slice(0, BATAS_TANYA.judul) || 'Tanya Jawab';

export function dataTanya(uid, judul, sekarang = Date.now()) {
  return { host: uid, judul: judulTanya(judul), status: STATUS_TANYA.BUKA, createdAt: sekarang };
}

const objek = v => (v && typeof v === 'object' ? v : {});

// Daftar pertanyaan datar dari peta q dan suara. `saya` = uid pembaca (untuk tanda milikku dan sudah memberi suara).
export function daftarPertanyaan(q, suara, saya = null) {
  const hasil = [];
  for (const [au, per] of Object.entries(objek(q))) {
    for (const [slot, v] of Object.entries(objek(per))) {
      if (!v || typeof v.t !== 'string' || !v.t.trim()) continue;
      const pemilih = objek(objek(objek(suara)[au])[slot]);
      const s = v.s === STATUS_PERTANYAAN.DIJAWAB || v.s === STATUS_PERTANYAAN.SEMBUNYI ? v.s : STATUS_PERTANYAAN.BARU;
      hasil.push({
        id: `${au}/${slot}`, au, slot, t: teksPertanyaan(v.t), at: typeof v.at === 'number' ? v.at : 0, s,
        suara: Object.values(pemilih).filter(x => x === true).length,
        sudahVote: !!saya && pemilih[saya] === true,
        milikku: !!saya && au === saya
      });
    }
  }
  return hasil;
}

// Suara terbanyak di atas; sama banyak, yang lebih dulu dikirim di atas; lalu id agar urutan stabil.
export const urutkan = list => list.slice().sort((a, b) => b.suara - a.suara || a.at - b.at || (a.id < b.id ? -1 : 1));

// { baru, dijawab, sembunyi }, masing-masing sudah terurut. Peserta tidak diberi yang disembunyikan.
export function kelompokkan(list, { termasukSembunyi = true } = {}) {
  const k = { baru: [], dijawab: [], sembunyi: [] };
  for (const p of urutkan(list)) {
    if (p.s === STATUS_PERTANYAAN.SEMBUNYI && !termasukSembunyi) continue;
    k[p.s].push(p);
  }
  return k;
}

// Slot kosong pertama (0..4) milik uid pada peta q, atau -1 bila sudah mencapai batas.
export function slotKosong(q, uid) {
  const per = objek(objek(q)[uid]);
  for (let i = 0; i < BATAS_TANYA.perPeserta; i++) if (!per[i] || !per[i].t) return i;
  return -1;
}

export const jumlahMilik = (q, uid) => Object.values(objek(objek(q)[uid])).filter(v => v && v.t).length;

const NAMA_STATUS = { baru: 'Belum dijawab', dijawab: 'Sudah dijawab', sembunyi: 'Disembunyikan' };

// Lembar Excel: Pertanyaan (terurut) dan Ringkasan.
export function tanyaKeSheet(judul, list) {
  const urut = urutkan(list);
  const waktu = at => (at ? new Date(at).toLocaleString('id-ID') : '');
  return [
    { nama: 'Pertanyaan', baris: [['No', 'Pertanyaan', 'Suara', 'Status', 'Dikirim'],
      ...urut.map((p, i) => [i + 1, p.t, p.suara, NAMA_STATUS[p.s], waktu(p.at)])] },
    { nama: 'Ringkasan', baris: [['Keterangan', 'Isi'], ['Tanya Jawab', judul], ['Jumlah pertanyaan', list.length],
      ['Sudah dijawab', list.filter(p => p.s === STATUS_PERTANYAAN.DIJAWAB).length]] }
  ];
}
