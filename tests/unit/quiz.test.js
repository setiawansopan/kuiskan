import { describe, it, expect } from 'vitest';
import { normalSoal, normalKuis, normalKesimpulan, petaPindah, petaSisip, petaHapus, petakanKesimpulan, periksaKuis, pisahKunci, gabungKunci, soalBaru } from '../../src/lib/quiz.js';
import { keJSON, dariJSON, kuisKeBaris, contohBaris, dariBaris, pastikanLengkap } from '../../src/lib/exchange.js';
import { tulisExcel, bacaExcel } from '../../src/lib/excel.js';
import { KAIH7 } from '../../src/templates/kaih7.js';

describe('normalisasi', () => {
  it('soal benar/salah selalu 2 opsi tetap', () => {
    const s = normalSoal({ t: 'x', type: 'tf', o: ['a', 'b', 'c'], key: ['A'] });
    expect(s.o).toEqual(['Benar', 'Salah']);
  });
  it('kunci di luar jumlah opsi dibuang; soal tunggal hanya satu kunci', () => {
    const s = normalSoal({ t: 'x', type: 'single', o: ['a', 'b', 'c'], key: ['B', 'C', 'F'] });
    expect(s.key).toEqual(['B']);
  });
  it('waktu dan poin tak sah dikembalikan ke bawaan', () => {
    const s = normalSoal({ t: 'x', o: ['a', 'b'], time: 45, points: 'aneh' });
    expect(s.time).toBe(30); expect(s.points).toBe('normal');
  });
  it('gambar harus https', () => {
    expect(normalSoal({ t: 'x', o: ['a', 'b'], img: 'http://x' }).img).toBe('');
    expect(normalSoal({ t: 'x', o: ['a', 'b'], img: 'https://x/y.png' }).img).toBe('https://x/y.png');
  });
  it('streak hanya aktif di mode kompetisi', () => {
    expect(normalKuis({ mode: 'survei', streak: true, questions: [soalBaru()] }).streak).toBe(false);
  });
});

describe('periksa dan kunci', () => {
  it('mode kompetisi menuntut kunci', () => {
    const k = normalKuis({ mode: 'kompetisi', questions: [{ t: 'a', o: ['x', 'y'], type: 'single' }] });
    expect(periksaKuis(k).join()).toMatch(/kunci/);
  });
  it('kunci dipisah dari data publik lalu digabung kembali', () => {
    const k = normalKuis({ mode: 'kompetisi', questions: [{ t: 'a', o: ['x', 'y', 'z'], type: 'multi', key: ['A', 'C'] }] });
    const { pub, keys } = pisahKunci(k);
    expect(JSON.stringify(pub)).not.toMatch(/"key"/);
    expect(keys).toEqual(['A,C']);
    expect(gabungKunci(pub, keys).questions[0].key).toEqual(['A', 'C']);
  });
  it('survei tidak menyimpan kunci', () => {
    expect(pisahKunci(normalKuis({ mode: 'survei', questions: [soalBaru()] })).keys).toBeNull();
  });
});

describe('template 7 KAIH', () => {
  const k = normalKuis(KAIH7);
  it('10 soal, 6 opsi, tanpa poin, soal terakhir pilihan tunggal', () => {
    expect(k.questions).toHaveLength(10);
    expect(k.questions.every(s => s.o.length === 6 && s.points === 'none')).toBe(true);
    expect(k.questions[9].type).toBe('single');
    expect(k.questions[0].type).toBe('multi');
  });
  it('logika kesimpulan ikut terbawa', () => {
    expect(k.kesimpulan.ambangSiap).toBe(60);
    expect(k.kesimpulan.positif).toEqual(['A', 'B', 'C']);
  });
});

describe('impor/ekspor', () => {
  it('JSON bolak-balik tidak mengubah isi', () => {
    const k = normalKuis(KAIH7);
    expect(dariJSON(keJSON(k))).toEqual(k);
  });
  it('JSON rusak ditolak dengan pesan jelas', () => {
    expect(() => dariJSON('{bukan json')).toThrow(/JSON/);
    expect(() => dariJSON('{"questions":[]}')).toThrow(/soal/);
  });
});

describe('impor Excel (baris sheet)', () => {
  const H = ['Soal', 'Jenis', 'A', 'B', 'Kunci', 'Waktu', 'Poin'];
  it('contoh terbaca benar', () => {
    const k = dariBaris(contohBaris());
    expect(k.mode).toBe('kompetisi');
    expect(k.questions).toHaveLength(3);
    expect(k.questions[0].key).toEqual(['B']);
    expect(k.questions[1]).toMatchObject({ type: 'multi', key: ['A', 'C', 'E'], time: 60, points: 'double' });
    expect(k.questions[2]).toMatchObject({ type: 'tf', o: ['Benar', 'Salah'], time: 10 });
  });
  it('sel angka, kosong, dan spasi dari Excel dijadikan teks rapi', () => {
    const k = dariBaris([H, ['  Apa?  ', 'satu', 2, 4.5, 'A', 20, null], [null, null, null, null, null, null, null], ['Kedua', 'satu', 'x', 'y', 'b', 'abc', 'tanpa']]);
    expect(k.questions).toHaveLength(2); // baris kosong dilewati
    expect(k.questions[0]).toMatchObject({ t: 'Apa?', o: ['2', '4.5'], key: ['A'], time: 20, points: 'normal' });
    expect(k.questions[1]).toMatchObject({ key: ['B'], time: 30, points: 'none' });
  });
  it('judul kolom tidak peka huruf besar/kecil dan spasi; urutan kolom bebas', () => {
    const k = dariBaris([[' B ', ' SOAL ', 'a'], ['tidak', 'Apa?', 'ya']]);
    expect(k.questions[0]).toMatchObject({ t: 'Apa?', o: ['ya', 'tidak'] });
  });
  it('mode: ada kunci = kompetisi, tanpa kunci sama sekali = survei', () => {
    expect(dariBaris([['Soal', 'A', 'B'], ['Apa?', 'ya', 'tidak']]).mode).toBe('survei');
    expect(dariBaris([['Soal', 'A', 'B', 'Kunci'], ['Apa?', 'ya', 'tidak', '']]).mode).toBe('survei');
    expect(dariBaris([['Soal', 'A', 'B', 'Kunci'], ['Apa?', 'ya', 'tidak', 'A']]).mode).toBe('kompetisi');
  });
  it('galat memberi nomor baris sesuai sheet, termasuk bila ada baris kosong', () => {
    const baris = [H, ['a', 'satu', 'x', 'y'], [], ['b', 'aneh', 'x', 'y']];
    expect(() => dariBaris(baris)).toThrow(/Baris 4: jenis "aneh"/);
  });
  it('sheet tanpa kolom Soal, tanpa isi, atau tanpa soal ditolak dengan pesan jelas', () => {
    expect(() => dariBaris([['Judul', 'A'], ['x', 'y']])).toThrow(/Kolom "Soal"/);
    expect(() => dariBaris([H])).toThrow(/minimal satu soal/);
    expect(() => dariBaris([])).toThrow(/minimal satu soal/);
    expect(() => dariBaris([H, [], [null, null]])).toThrow(/tidak berisi soal/);
  });
  it('pastikanLengkap menolak isi yang tidak akan bisa disimpan, dengan pesan yang jelas', () => {
    const k = dariBaris([['Soal', 'A', 'B', 'Kunci'], ['Satu', 'a', 'b', 'A'], ['Dua', 'a', 'b', ''], ['', 'a', '', 'A'], ['Empat', 'a', 'b', ''], ['Lima', 'a', 'b', '']]);
    expect(() => pastikanLengkap(k)).toThrow(/Isi file belum lengkap\. Soal 2: kunci jawaban belum dipilih\..*dan \d+ masalah lain/);
    expect(pastikanLengkap(dariBaris(contohBaris()))).toBeTruthy();
  });
});

describe('berkas Excel (.xlsx) sungguhan', () => {
  it('contoh: tulis lalu baca kembali menghasilkan kuis yang sama', async () => {
    const baca = await bacaExcel(await tulisExcel(contohBaris()));
    expect(dariBaris(baca)).toEqual(dariBaris(contohBaris()));
  });
  it('kuis ekspor: tulis lalu impor kembali menghasilkan soal yang sama (template 7 KAIH, 6 opsi, tanpa poin)', async () => {
    const a = normalKuis(KAIH7);
    const b = dariBaris(await bacaExcel(await tulisExcel(kuisKeBaris(a))));
    expect(b.questions).toEqual(a.questions);
    expect(b.mode).toBe('survei');
  });
  it('kuis kompetisi dengan teks berisi koma, kutip, dan baris baru tetap utuh', async () => {
    const a = normalKuis({ mode: 'kompetisi', questions: [{ t: 'Apa, kah "ini"?\nBaris dua', type: 'multi', o: ['2', '7', '=1+1', 'x'], key: ['A', 'B'], time: 60, points: 'double' }] });
    const b = dariBaris(await bacaExcel(await tulisExcel(kuisKeBaris(a))));
    expect(b.mode).toBe('kompetisi');
    expect(b.questions).toEqual(a.questions);
  });
  it('berkas yang bukan .xlsx ditolak dengan pesan jelas', async () => {
    await expect(bacaExcel(new Blob(['Soal,A\nx,y'], { type: 'text/csv' }))).rejects.toThrow(/tidak bisa dibaca.*\.xlsx/);
  });
});

describe('kesimpulan akhir', () => {
  const asli = normalKuis(KAIH7).kesimpulan;
  it('template 7 KAIH lolos normalisasi tanpa berubah', () => {
    expect(normalKesimpulan(asli)).toEqual(asli);
    expect(normalKesimpulan(KAIH7.kesimpulan)).toEqual(asli);
  });
  it('bidang asing dibuang, termasuk di dalam kartu dan hasil', () => {
    const k = normalKesimpulan({ ...KAIH7.kesimpulan, sampah: 'x', hasil: { ...KAIH7.kesimpulan.hasil, lain: ['a', 'b'] }, kartu: [{ soal: 1, n: 3, judul: 'j', kalimat: 'k', iseng: 1 }] });
    expect(k.sampah).toBeUndefined();
    expect(k.hasil.lain).toBeUndefined();
    expect(k.kartu[0]).toEqual({ soal: 1, n: 3, judul: 'j', kalimat: 'k' });
  });
  it('angka dibatasi, teks dipotong, daftar dipangkas', () => {
    const k = normalKesimpulan({ soalNilai: 500, ambangSiap: -5, ambangHampir: 'abc', instansi: 'x'.repeat(200), satuan: 'y'.repeat(99),
      positif: ['a', 'A', 'Z', 'b'], negatif: 'bukan daftar', label: Array(30).fill('l'), kartu: Array(50).fill({ soal: 3, n: 99, judul: 'j', kalimat: 'k' }) });
    expect(k.soalNilai).toBe(98);
    expect(k.ambangSiap).toBe(0);
    expect(k.ambangHampir).toBe(40);
    expect(k.instansi).toHaveLength(60);
    expect(k.satuan).toHaveLength(30);
    expect(k.positif).toEqual(['A', 'B']);
    expect(k.negatif).toEqual([]);
    expect(k.label).toHaveLength(10);
    expect(k.kartu).toHaveLength(20);
    expect(k.kartu[0].n).toBe(6);
  });
  it('bukan objek menjadi null; kuis tanpa kesimpulan tetap null', () => {
    expect(normalKesimpulan(null)).toBeNull();
    expect(normalKesimpulan('teks')).toBeNull();
    expect(normalKesimpulan([1, 2])).toBeNull();
    expect(normalKuis({ judul: 'a', questions: [soalBaru()] }).kesimpulan).toBeNull();
  });
  it('impor JSON tidak membawa data sembarang dari file', () => {
    const k = dariJSON(JSON.stringify({ questions: [{ t: 'a', o: ['x', 'y'] }], kesimpulan: { aktif: true, sampah: 'x'.repeat(50) } }));
    expect(k.kesimpulan.sampah).toBeUndefined();
  });
});

describe('impor JSON yang rusak', () => {
  it('soal null atau bukan objek memberi pesan dengan nomor soal', () => {
    expect(() => dariJSON('{"questions":[null]}')).toThrow(/Soal nomor 1 tidak valid/);
    expect(() => dariJSON('{"questions":[{"t":"a","o":["x","y"]},"teks"]}')).toThrow(/Soal nomor 2 tidak valid/);
    expect(() => dariJSON('{"questions":[[1,2]]}')).toThrow(/Soal nomor 1 tidak valid/);
  });
  it('isi file bukan objek ditolak dengan pesan jelas', () => {
    expect(() => dariJSON('5')).toThrow(/tidak berisi soal/);
    expect(() => dariJSON('null')).toThrow(/tidak berisi soal/);
  });
  it('normalSoal tidak error pada null', () => {
    expect(() => normalSoal(null)).not.toThrow();
  });
});

describe('penunjuk kesimpulan ikut bergeser', () => {
  const kes = () => normalKuis(KAIH7).kesimpulan; // soalNilai 9; kartu menunjuk soal 0,1,2,3,5,7,8
  const soalKartu = c => c.kartu.map(x => x.soal);
  // Terapkan operasi yang sama ke daftar soal dan ke kesimpulan, lalu periksa keduanya masih menunjuk soal yang sama.
  const label = Array.from({ length: 10 }, (_, i) => 'S' + i);
  const tujuan = c => ({ nilai: c.soalNilai, kartu: soalKartu(c) });

  it('pindah soal: setiap penunjuk tetap menunjuk soal yang sama', () => {
    for (const [a, b] of [[0, 5], [5, 0], [9, 0], [0, 9], [3, 4], [4, 3], [2, 2]]) {
      const urut = [...label]; const [x] = urut.splice(a, 1); urut.splice(b, 0, x);
      const { kesimpulan: c } = petakanKesimpulan(kes(), petaPindah(a, b));
      expect(urut[c.soalNilai]).toBe(label[9]);
      expect(soalKartu(c).map(i => urut[i])).toEqual(soalKartu(kes()).map(i => label[i]));
    }
  });
  it('sisip soal baru: penunjuk setelahnya bergeser satu', () => {
    const { kesimpulan: c } = petakanKesimpulan(kes(), petaSisip(2));
    expect(tujuan(c)).toEqual({ nilai: 10, kartu: [0, 1, 3, 4, 6, 8, 9] });
  });
  it('hapus soal biasa: kartunya ikut hilang, sisanya bergeser, kesimpulan tetap aktif', () => {
    const { kesimpulan: c, hilang } = petakanKesimpulan(kes(), petaHapus(3));
    expect(hilang).toBe(false);
    expect(c.aktif).toBe(true);
    expect(tujuan(c)).toEqual({ nilai: 8, kartu: [0, 1, 2, 4, 6, 7] });
  });
  it('hapus soal penilaian: kesimpulan dinonaktifkan', () => {
    const { kesimpulan: c, hilang } = petakanKesimpulan(kes(), petaHapus(9));
    expect(hilang).toBe(true);
    expect(c.aktif).toBe(false);
    expect(c.kartu).toHaveLength(7);
  });
  it('tanpa kesimpulan tidak terjadi apa-apa', () => {
    expect(petakanKesimpulan(null, petaHapus(0))).toEqual({ kesimpulan: null, hilang: false });
  });
  it('periksaKuis menolak kesimpulan aktif yang menunjuk soal yang tidak ada', () => {
    const k = normalKuis({ ...KAIH7, questions: KAIH7.questions.slice(0, 5) });
    const m = periksaKuis(k).join('\n');
    expect(m).toMatch(/soal penilaian \(soal 10\)/);
    expect(m).toMatch(/menunjuk soal 6/);
    expect(periksaKuis(normalKuis(KAIH7))).toEqual([]);
    expect(periksaKuis({ ...k, kesimpulan: { ...k.kesimpulan, aktif: false } })).toEqual([]);
  });
});
