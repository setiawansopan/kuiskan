import { describe, it, expect } from 'vitest';
import { buatPin, dataSesi, kuisDariSesi, susunRiwayat, hasilKeSheet, rekapSemuaSoal } from '../../src/lib/sesi.js';
import { normalKuis } from '../../src/lib/quiz.js';
import { KAIH7 } from '../../src/templates/kaih7.js';

const soal = (o = {}) => ({ t: 'Apa?', type: 'single', o: ['a', 'b', 'c'], time: 20, points: 'normal', key: ['B'], ...o });
const kompetisi = () => normalKuis({ judul: 'Kuis A', mode: 'kompetisi', streak: true, questions: [soal(), soal({ t: 'Dua?', type: 'multi', key: ['A', 'C'] })] });

describe('PIN', () => {
  it('selalu 6 angka dan tidak berawalan 0', () => {
    for (let i = 0; i < 500; i++) expect(buatPin()).toMatch(/^[1-9]\d{5}$/);
  });
});

describe('data sesi', () => {
  it('kompetisi: kunci dipisah dari data publik; status awal lobi', () => {
    const d = dataSesi('guru1', 'q1', kompetisi(), 123);
    expect(d).toMatchObject({ host: 'guru1', quizId: 'q1', createdAt: 123, state: { status: 'lobi', index: 0 }, kunci: ['B', 'A,C'] });
    expect(JSON.stringify(d.quiz)).not.toMatch(/"key"/);
  });
  it('survei: tanpa kunci; tanpa quizId bila tidak diberikan', () => {
    const d = dataSesi('guru1', null, normalKuis({ mode: 'survei', questions: [soal({ key: [] })] }));
    expect(d.kunci).toBeUndefined();
    expect(d.quizId).toBeUndefined();
  });
  it('tidak ada nilai undefined (Firebase menolaknya)', () => {
    const d = dataSesi('g', 'q', normalKuis(KAIH7));
    expect(JSON.stringify(d, (k, v) => (v === undefined ? '__undef' : v))).not.toMatch(/__undef/);
  });
  it('kuis bisa dibaca kembali dari data sesi (dengan atau tanpa kunci), termasuk bila array berubah jadi objek', () => {
    const k = kompetisi();
    const d = dataSesi('g', 'q', k);
    expect(kuisDariSesi(d.quiz, d.kunci)).toEqual(k);
    const sebagaiObjek = { ...d.quiz, questions: { ...d.quiz.questions } };
    expect(kuisDariSesi(sebagaiObjek, { ...d.kunci })).toEqual(k);
    expect(kuisDariSesi(d.quiz, null).questions.every(s => s.key.length === 0)).toBe(true);
  });
  it('template 7 KAIH utuh melewati sesi, termasuk kesimpulan', () => {
    const k = normalKuis(KAIH7);
    const d = dataSesi('g', 'q', k);
    expect(kuisDariSesi(d.quiz, d.kunci)).toEqual(k);
  });
});

describe('riwayat dan hasil', () => {
  const kuis = kompetisi();
  const jadwal = { 0: { mulai: 0, batas: 20000, aktif: false }, 1: { mulai: 30000, batas: 50000, aktif: false } };
  const answers = {
    0: { u1: { p: 'B', t: 0 }, u2: { p: 'A', t: 1000 } },
    1: { u1: { p: 'A,C', t: 30000 } }
  };
  const players = { u1: { nama: 'Budi', skor: 2000, benar: 2 }, u2: { nama: 'Ani', skor: 0, benar: 0 }, u3: { nama: 'Cici' } };
  const hasil = susunRiwayat(kuis, { players, jadwal, answers }, 999);

  it('ringkasan dan peringkat', () => {
    expect(hasil.meta).toEqual({ judul: 'Kuis A', mode: 'kompetisi', selesai: 999, jumlahSoal: 2, jumlahPeserta: 3 });
    expect(hasil.urut.map(x => x.nama)).toEqual(['Budi', 'Ani', 'Cici']);
  });
  it('rincian: peserta, rekap per soal, kunci, dan jumlah yang benar', () => {
    expect(hasil.rinci.peserta.u1).toEqual({ nama: 'Budi', skor: 2000, benar: 2 });
    expect(hasil.rinci.peserta.u3).toEqual({ nama: 'Cici', skor: 0, benar: 0 });
    expect(hasil.rinci.soal[0]).toEqual({ t: 'Apa?', o: ['a', 'b', 'c'], jumlah: [1, 1, 0], total: 2, kunci: 'B', benar: 1 });
    expect(hasil.rinci.soal[1]).toMatchObject({ jumlah: [1, 0, 1], total: 1, kunci: 'A,C', benar: 1 });
    expect(hasil.rinci.kesimpulan).toBeUndefined();
  });
  it('jawaban di luar jendela waktu tidak dihitung dalam rekap', () => {
    const r = rekapSemuaSoal(kuis, jadwal, { 0: { u1: { p: 'A', t: 999999 } } });
    expect(r[0].total).toBe(0);
  });
  it('tanpa jawaban sama sekali tetap menghasilkan rincian utuh', () => {
    const h = susunRiwayat(kuis, { players: {}, jadwal: undefined, answers: undefined }, 1);
    expect(h.meta.jumlahPeserta).toBe(0);
    expect(h.rinci.soal[0]).toMatchObject({ jumlah: [0, 0, 0], total: 0, benar: 0 });
  });
  it('survei: tanpa kunci dan jumlah benar; kesimpulan 7 KAIH ikut tersimpan tanpa nilai undefined', () => {
    const kaih = normalKuis(KAIH7);
    const jw = { 9: { u1: { p: 'A', t: 5 }, u2: { p: 'B', t: 5 }, u3: { p: 'D', t: 5 } }, 0: { u1: { p: 'A,B', t: 5 } } };
    const jd = Object.fromEntries(kaih.questions.map((_, i) => [i, { mulai: 0, batas: 30000 }]));
    const h = susunRiwayat(kaih, { players: { u1: { nama: 'A' } }, jadwal: jd, answers: jw }, 1);
    expect(h.rinci.soal[0].kunci).toBeUndefined();
    expect(h.rinci.kesimpulan).toMatchObject({ status: 'siap', persen: 67, responden: 3, instansi: 'SMAN 1 Sanden', judul: 'SUDAH SIAP' });
    expect(JSON.stringify(h, (k, v) => (v === undefined ? '__undef' : v))).not.toMatch(/__undef/);
    expect(h.rinci.kesimpulan.kartu[0].ringkas).toMatch(/Kebiasaan yang sudah berjalan: Datang tepat waktu dan Berdoa/);
  });
  it('kesimpulan tanpa data: persen tidak ditulis', () => {
    const kaih = normalKuis(KAIH7);
    const h = susunRiwayat(kaih, { players: {}, jadwal: {}, answers: {} }, 1);
    expect(h.rinci.kesimpulan.status).toBe('none');
    expect('persen' in h.rinci.kesimpulan).toBe(false);
  });
  it('sheet Excel kompetisi: peringkat (seri berbagi nomor) dan rekap per opsi', () => {
    const s = hasilKeSheet(hasil.meta, hasil.rinci);
    expect(s.map(x => x.nama)).toEqual(['Peringkat', 'Per soal']);
    expect(s[0].baris[0]).toEqual(['Peringkat', 'Nama', 'Skor', 'Jawaban benar', 'Dari soal']);
    expect(s[0].baris.slice(1)).toEqual([[1, 'Budi', 2000, 2, 2], [2, 'Ani', 0, 0, 2], [2, 'Cici', 0, 0, 2]]);
    expect(s[1].baris[1]).toEqual([1, 'Apa?', 'A', 'a', 1, '50%', '']);
    expect(s[1].baris[2]).toEqual(['', '', 'B', 'b', 1, '50%', 'benar']);
    expect(s[1].baris[4][0]).toBe(2);
  });
  it('sheet Excel survei: daftar peserta dan kesimpulan', () => {
    const kaih = normalKuis(KAIH7);
    const jw = { 9: { u1: { p: 'A', t: 5 } } };
    const jd = Object.fromEntries(kaih.questions.map((_, i) => [i, { mulai: 0, batas: 30000 }]));
    const h = susunRiwayat(kaih, { players: { u1: { nama: 'Budi' } }, jadwal: jd, answers: jw }, 1);
    const s = hasilKeSheet(h.meta, h.rinci);
    expect(s.map(x => x.nama)).toEqual(['Peserta', 'Per soal', 'Kesimpulan']);
    expect(s[0].baris).toEqual([['Nama'], ['Budi']]);
    expect(s[2].baris[0][1]).toBe('SMAN 1 Sanden SUDAH SIAP menjalankan 7 Kebiasaan Anak Indonesia Hebat');
    expect(s[2].baris[2]).toEqual(['Persen positif', '100%']);
  });
  it('rincian dari database (array menjadi objek) tetap bisa dijadikan sheet', () => {
    const dariDb = JSON.parse(JSON.stringify({ ...hasil.rinci, soal: { ...hasil.rinci.soal } }));
    dariDb.soal[0].o = { ...dariDb.soal[0].o };
    expect(hasilKeSheet(hasil.meta, dariDb)[1].baris[1][3]).toBe('a');
  });
});

describe('daftar kelas', () => {
  const kuisS = { judul: 'K', mode: 'survei', questions: [{ t: 'a', type: 'single', o: ['a', 'b'], time: 20, points: 'normal', key: [] }] };
  it('dataSesi memuat kelas yang sudah dirapikan; tanpa kelas tidak ada field kelas', async () => {
    const { dataSesi, namaKelas } = await import('../../src/lib/sesi.js');
    expect(dataSesi('u', null, kuisS, 1, [' Andi ', '', 'Budi  Santoso']).kelas).toEqual(['Andi', 'Budi Santoso']);
    expect('kelas' in dataSesi('u', null, kuisS, 1)).toBe(false);
    expect('kelas' in dataSesi('u', null, kuisS, 1, [])).toBe(false);
    expect(namaKelas({ 0: 'a', 1: 'b' })).toEqual(['a', 'b']);
    expect(namaKelas(null)).toEqual([]);
    expect(namaKelas(Array.from({ length: 250 }, (_, i) => 'N' + i))).toHaveLength(200);
  });
  it('belumMasuk: nama yang nomornya belum dipakai peserta, urutan daftar tetap', async () => {
    const { belumMasuk, nomorTerpakai } = await import('../../src/lib/sesi.js');
    const kelas = ['A', 'B', 'C', 'D'], players = { u1: { nama: 'B', no: 1 }, u2: { nama: 'D', no: 3 }, u3: { nama: 'bebas' } };
    expect([...nomorTerpakai(players)].sort()).toEqual([1, 3]);
    expect(belumMasuk(kelas, players)).toEqual(['A', 'C']);
    expect(belumMasuk(kelas, null)).toEqual(kelas);
    expect(belumMasuk(null, players)).toEqual([]);
  });
  it('susunRiwayat mencatat tidakIkut hanya bila ada daftar kelas dan ada yang absen', async () => {
    const { susunRiwayat, hasilKeSheet } = await import('../../src/lib/sesi.js');
    const k = normalKuis(kuisS);
    const ada = susunRiwayat(k, { players: { u1: { nama: 'A', no: 0 } }, jadwal: {}, answers: {}, kelas: ['A', 'B'] }, 5);
    expect(ada.rinci.tidakIkut).toEqual(['B']);
    expect(susunRiwayat(k, { players: { u1: { nama: 'A', no: 0 } }, jadwal: {}, answers: {}, kelas: ['A'] }, 5).rinci.tidakIkut).toBeUndefined();
    expect(susunRiwayat(k, { players: {}, jadwal: {}, answers: {} }, 5).rinci.tidakIkut).toBeUndefined();
    const sheets = hasilKeSheet(ada.meta, ada.rinci);
    expect(sheets.find(s => s.nama === 'Tidak ikut').baris).toEqual([['Nama'], ['B']]);
    expect(hasilKeSheet(ada.meta, { ...ada.rinci, tidakIkut: undefined }).some(s => s.nama === 'Tidak ikut')).toBe(false);
  });
});
