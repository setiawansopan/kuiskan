// Bentuk data sesi langsung (tanpa Firebase, agar bisa dipakai bersama oleh aplikasi dan tes).
//
//   sessions/<pin>
//     host, quizId, createdAt
//     quiz      salinan data publik kuis (tanpa kunci jawaban); dibaca peserta
//     kunci     kunci jawaban; hanya guru pemilik sesi yang bisa membaca
//     state     {status: 'lobi' | 'soal' | 'kunci' | 'selesai', index}
//     jadwal/i  {mulai, batas, aktif}  waktu server; aktif = true selama soal i menerima jawaban
//     reveal/i  {kunci, jumlah, total}  hasil soal i, ditulis guru saat soal ditutup
//     kelas     (opsional) daftar nama siswa; bila ada, peserta memilih namanya dari daftar ini
//     kursi/no  uid peserta yang sudah memilih nama ke-no (satu nama hanya bisa dipakai satu peserta)
//     players/uid  {nama, no?, skor, benar, terakhir, urut}  nama dan no ditulis peserta; sisanya hanya oleh guru.
//                  Hanya guru dan pemilik datanya yang bisa membaca (peserta tidak mengunduh daftar seluruh kelas).
//     papan     {jumlah, top:[{nama, skor, urut}]}  tiga teratas dan jumlah pemain, ditulis guru tiap soal ditutup
//     jumlah    banyaknya peserta di lobi, ditulis guru
//     answers/i/uid  {p, t}  jawaban peserta; t = waktu server; hanya bisa ditulis sekali
import { normalKuis, pisahKunci, gabungKunci } from './quiz.js';
import { rekapOpsi, sahkan, peringkat, hitungKesimpulan } from './skor.js';
import { normalRoda } from './roda.js';

export const STATUS = { LOBI: 'lobi', SOAL: 'soal', KUNCI: 'kunci', SELESAI: 'selesai' };

// PIN 6 angka, tidak berawalan 0.
export const buatPin = () => String(100000 + Math.floor(Math.random() * 900000));

// kelas (opsional): larik nama siswa. Peserta lalu memilih namanya dari daftar, bukan mengetik bebas.
export function dataSesi(uid, quizId, kuis, sekarang = Date.now(), kelas = null) {
  const { pub, keys } = pisahKunci(normalKuis(kuis));
  const data = { host: uid, createdAt: sekarang, quiz: pub, state: { status: STATUS.LOBI, index: 0 } };
  if (quizId) data.quizId = quizId;
  if (keys) data.kunci = keys;
  const nama = namaKelas(kelas);
  if (nama.length) data.kelas = nama;
  return data;
}

// Daftar nama kelas yang rapi (maks 200 nama, 40 huruf); larik, objek Firebase, atau kosong.
export const namaKelas = kelas => (kelas ? normalRoda({ judul: 'x', nama: kelas }).nama : []);

// Nomor nama (indeks di kelas) yang sudah dipakai peserta.
export const nomorTerpakai = players => new Set(Object.values(peta(players)).map(p => p && p.no).filter(n => Number.isInteger(n)));

// Nama siswa di kelas yang belum bergabung, dalam urutan daftar.
export function belumMasuk(kelas, players) {
  const nama = namaKelas(kelas), pakai = nomorTerpakai(players);
  return nama.filter((_, i) => !pakai.has(i));
}

// Ringkasan untuk layar peserta dari skor terbaru: papan (jumlah pemain dan tiga teratas) dan urut (peringkat tiap uid).
// pemain: {uid: {nama, skor, benar}}. Peringkat sama untuk skor sama (1, 2, 2, 4).
export function ringkasPapan(pemain) {
  const r = peringkat(pemain);
  return {
    papan: { jumlah: r.length, top: r.slice(0, 3).map(x => ({ nama: String(x.nama || '?').slice(0, 40) || '?', skor: x.skor, urut: x.urut })) },
    urut: Object.fromEntries(r.map(x => [x.uid, x.urut]))
  };
}

// Ubah data sesi dari database (array bisa berupa objek) menjadi kuis biasa; kunci opsional (hanya guru yang punya).
export function kuisDariSesi(quiz, kunci) {
  const questions = Array.isArray(quiz.questions) ? quiz.questions : Object.values(quiz.questions || {});
  const keys = kunci ? (Array.isArray(kunci) ? kunci : Object.values(kunci)) : null;
  return normalKuis(gabungKunci({ ...quiz, questions }, keys));
}

// Objek berindeks angka dari database (jadwal, jawaban, reveal) menjadi peta biasa.
export const peta = v => (v && typeof v === 'object' ? v : {});

/* ---------- Riwayat dan hasil ---------- */
// Rekap jawaban setiap soal (hanya jawaban yang sah menurut jadwalnya).
export function rekapSemuaSoal(kuis, jadwal, jawaban) {
  return kuis.questions.map((s, i) => rekapOpsi(s.o.length, sahkan(peta(jawaban)[i], peta(jadwal)[i])));
}

// Susun ringkasan (riwayat/<uid>/<pin>) dan rincian (riwayatRinci/<uid>/<pin>) dari data sesi yang sudah selesai.
// Tidak ada nilai undefined di hasilnya karena Firebase menolaknya.
export function susunRiwayat(kuis, { players, jadwal, answers, kelas }, sekarang) {
  const rekap = rekapSemuaSoal(kuis, jadwal, answers);
  const urut = peringkat(players);
  const kompetisi = kuis.mode === 'kompetisi';
  const meta = { judul: kuis.judul, mode: kuis.mode, selesai: sekarang, jumlahSoal: kuis.questions.length, jumlahPeserta: urut.length };
  const rinci = {
    peserta: Object.fromEntries(urut.map(x => [x.uid, { nama: x.nama, skor: x.skor, benar: x.benar }])),
    soal: kuis.questions.map((s, i) => {
      const o = { t: s.t, o: s.o, jumlah: rekap[i].jumlah, total: rekap[i].total };
      if (kompetisi && s.key.length) {
        const kunci = s.key.join(',');
        o.kunci = kunci;
        o.benar = Object.values(sahkan(peta(answers)[i], peta(jadwal)[i])).filter(j => j.p === kunci).length;
      }
      return o;
    })
  };
  const absen = belumMasuk(kelas, players);
  if (absen.length) rinci.tidakIkut = absen;
  const kes = hitungKesimpulan(kuis, rekap);
  if (kes) {
    rinci.kesimpulan = {
      status: kes.status, responden: kes.responden, instansi: kes.instansi, satuan: kes.satuan, judul: kes.judul, kalimat: kes.kalimat,
      kartu: kes.kartu.map(k => ({ judul: k.judul, ringkas: k.ringkas }))
    };
    if (kes.persen !== null) rinci.kesimpulan.persen = kes.persen;
  }
  return { meta, rinci, rekap, urut, kesimpulan: kes };
}

// Baris-baris sheet Excel dari rincian riwayat. Mengembalikan [{ nama, baris }].
export function hasilKeSheet(meta, rinci) {
  const kompetisi = meta.mode === 'kompetisi';
  const peserta = Object.values(rinci.peserta || {}).sort((a, b) => b.skor - a.skor || a.nama.localeCompare(b.nama, 'id'));
  const soal = Object.values(rinci.soal || {});
  const sheets = [];
  if (kompetisi) {
    sheets.push({ nama: 'Peringkat', baris: [['Peringkat', 'Nama', 'Skor', 'Jawaban benar', 'Dari soal'],
      ...peserta.map(p => [1 + peserta.filter(x => x.skor > p.skor).length, p.nama, p.skor, p.benar || 0, soal.length])] });
  } else {
    sheets.push({ nama: 'Peserta', baris: [['Nama'], ...peserta.map(p => [p.nama])] });
  }
  const huruf = 'ABCDEF';
  sheets.push({ nama: 'Per soal', baris: [['No', 'Soal', 'Opsi', 'Teks opsi', 'Jumlah memilih', 'Persen', 'Kunci'],
    ...soal.flatMap((s, i) => Object.values(s.o).map((teks, j) => [
      j === 0 ? i + 1 : '', j === 0 ? s.t : '', huruf[j], teks, (s.jumlah && s.jumlah[j]) || 0,
      s.total ? Math.round((((s.jumlah && s.jumlah[j]) || 0) / s.total) * 100) + '%' : '0%',
      s.kunci && s.kunci.split(',').includes(huruf[j]) ? 'benar' : ''
    ]))] });
  const absen = Object.values(rinci.tidakIkut || {});
  if (absen.length) sheets.push({ nama: 'Tidak ikut', baris: [['Nama'], ...absen.map(n => [n])] });
  const k = rinci.kesimpulan;
  if (k) {
    sheets.push({ nama: 'Kesimpulan', baris: [
      ['Kesimpulan', k.status === 'none' ? `${k.judul}: ${k.kalimat}` : `${k.instansi} ${k.judul} ${k.kalimat}`.trim()],
      ['Responden', k.responden], ['Persen positif', k.persen === undefined ? '-' : k.persen + '%'],
      [], ['Ringkasan', ''], ...Object.values(k.kartu || {}).filter(c => c.ringkas).map(c => [c.judul, c.ringkas])] });
  }
  return sheets;
}
