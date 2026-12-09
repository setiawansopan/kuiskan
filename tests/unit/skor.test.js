import { describe, it, expect } from 'vitest';
import { kodeJawaban, poinSoal, sahkan, rekapOpsi, hitungSkor, peringkat, hitungKesimpulan, TOLERANSI_MS } from '../../src/lib/skor.js';
import { normalKuis } from '../../src/lib/quiz.js';
import { KAIH7 } from '../../src/templates/kaih7.js';

describe('poin satu soal', () => {
  it('secepat kilat 1000, tepat di batas waktu 500, di antaranya menurun linear', () => {
    expect(poinSoal('normal', 20, 0)).toBe(1000);
    expect(poinSoal('normal', 20, 20000)).toBe(500);
    expect(poinSoal('normal', 20, 10000)).toBe(750);
  });
  it('poin ganda dan tanpa poin', () => {
    expect(poinSoal('double', 20, 0)).toBe(2000);
    expect(poinSoal('none', 20, 0)).toBe(0);
  });
  it('lama di luar rentang dibatasi', () => {
    expect(poinSoal('normal', 10, -500)).toBe(1000);
    expect(poinSoal('normal', 10, 99999)).toBe(500);
  });
});

describe('kode jawaban', () => {
  it('terurut, tanpa ganda, hanya huruf A-F', () => {
    expect(kodeJawaban(['C', 'A', 'C', 'Z'])).toBe('A,C');
    expect(kodeJawaban([])).toBe('');
  });
});

describe('jendela waktu jawaban', () => {
  const jd = { mulai: 1000, batas: 21000 };
  it('jawaban di dalam jendela (plus toleransi) sah, di luar tidak', () => {
    const sah = sahkan({
      a: { p: 'A', t: 1500 }, b: { p: 'A', t: 21000 + TOLERANSI_MS }, c: { p: 'A', t: 21000 + TOLERANSI_MS + 1 },
      d: { p: 'A', t: 1000 - TOLERANSI_MS - 1 }, e: { p: 5, t: 2000 }
    }, jd);
    expect(Object.keys(sah).sort()).toEqual(['a', 'b']);
  });
  it('tanpa jadwal tidak ada yang sah', () => {
    expect(sahkan({ a: { p: 'A', t: 1 } }, undefined)).toEqual({});
  });
});

describe('rekap opsi', () => {
  it('menghitung per opsi; soal pilihan banyak menghitung tiap huruf; total = jumlah penjawab', () => {
    const r = rekapOpsi(4, { u1: { p: 'A' }, u2: { p: 'A,C' }, u3: { p: 'B' } });
    expect(r.jumlah).toEqual([2, 1, 1, 0]);
    expect(r.total).toBe(3);
    expect(r.penjawab[0].sort()).toEqual(['u1', 'u2']);
  });
  it('huruf di luar jumlah opsi diabaikan; jawaban semua tak sah tidak dihitung', () => {
    const r = rekapOpsi(2, { u1: { p: 'F' }, u2: { p: 'B' } });
    expect(r.jumlah).toEqual([0, 1]);
    expect(r.total).toBe(1);
  });
  it('tanpa jawaban', () => {
    expect(rekapOpsi(3, undefined)).toEqual({ jumlah: [0, 0, 0], penjawab: [[], [], []], total: 0 });
  });
});

describe('hitung skor', () => {
  const soal = [{ points: 'normal', time: 20 }, { points: 'normal', time: 20 }, { points: 'double', time: 20 }, { points: 'none', time: 20 }];
  const kunci = ['A', 'B', 'A,C', 'D'];
  const jadwal = { 0: { mulai: 0, batas: 20000 }, 1: { mulai: 30000, batas: 50000 }, 2: { mulai: 60000, batas: 80000 }, 3: { mulai: 90000, batas: 110000 } };
  const pemain = ['cepat', 'lambat', 'salah', 'diam'];
  const jawaban = {
    0: { cepat: { p: 'A', t: 0 }, lambat: { p: 'A', t: 20000 }, salah: { p: 'B', t: 1000 } },
    1: { cepat: { p: 'B', t: 30000 }, lambat: { p: 'B', t: 50000 }, salah: { p: 'B', t: 30000 } },
    2: { cepat: { p: 'A,C', t: 60000 }, lambat: { p: 'A', t: 61000 }, salah: { p: 'A,C', t: 80000 } },
    3: { cepat: { p: 'D', t: 90000 } }
  };
  const dasar = { soal, kunci, jadwal, jawaban, pemain };

  it('soal pertama: cepat 1000, lambat 500, salah 0, diam 0', () => {
    const h = hitungSkor({ ...dasar, sampai: 0 });
    expect(h.cepat).toMatchObject({ skor: 1000, benar: 1, terakhir: { benar: true, poin: 1000, jawab: 'A' } });
    expect(h.lambat.skor).toBe(500);
    expect(h.salah).toMatchObject({ skor: 0, benar: 0, terakhir: { benar: false, poin: 0, jawab: 'B' } });
    expect(h.diam).toMatchObject({ skor: 0, terakhir: { benar: false, poin: 0 } });
    expect(h.diam.terakhir.jawab).toBeUndefined();
  });
  it('akumulasi sampai soal tertentu; poin ganda; soal tanpa poin tidak menambah skor', () => {
    const h = hitungSkor({ ...dasar, sampai: 3 });
    expect(h.cepat.skor).toBe(1000 + 1000 + 2000 + 0);
    expect(h.cepat.benar).toBe(4);
    expect(h.lambat.skor).toBe(500 + 500 + 0 + 0); // soal 3 salah (hanya A dari A,C)
    expect(h.salah.skor).toBe(0 + 1000 + 1000 + 0); // soal 2 benar tepat di batas = 500*2, soal 1 benar cepat = 1000
  });
  it('bonus beruntun hanya bila diaktifkan, naik per jawaban benar berturut-turut, dan hanya untuk soal berpoin', () => {
    const tanpa = hitungSkor({ ...dasar, sampai: 3, runtun: false });
    const dengan = hitungSkor({ ...dasar, sampai: 3, runtun: true });
    expect(tanpa.cepat.skor).toBe(4000);
    expect(dengan.cepat.skor).toBe(4000 + 100 + 200); // soal 2 +100, soal 3 +200, soal 4 tanpa poin tanpa bonus
  });
  it('runtun terputus oleh jawaban salah atau tidak menjawab', () => {
    const j = { 0: { u: { p: 'A', t: 0 } }, 1: { u: { p: 'X', t: 30000 } }, 2: { u: { p: 'A,C', t: 60000 } } };
    const h = hitungSkor({ ...dasar, pemain: ['u'], jawaban: j, sampai: 2, runtun: true });
    expect(h.u.skor).toBe(1000 + 0 + 2000); // soal 3 jadi "pertama" lagi: tanpa bonus
  });
  it('bonus beruntun dibatasi maksimum', () => {
    const n = 10;
    const s = Array.from({ length: n }, () => ({ points: 'normal', time: 10 }));
    const k = Array(n).fill('A');
    const jd = {}, jw = {};
    for (let i = 0; i < n; i++) { jd[i] = { mulai: i * 100000, batas: i * 100000 + 10000 }; jw[i] = { u: { p: 'A', t: i * 100000 } }; }
    const h = hitungSkor({ soal: s, kunci: k, jadwal: jd, jawaban: jw, pemain: ['u'], sampai: n - 1, runtun: true });
    // bonus: 0,100,200,300,400,500,500,500,500,500
    expect(h.u.skor).toBe(n * 1000 + 100 + 200 + 300 + 400 + 500 * 5);
  });
  it('jawaban di luar jendela waktu tidak dihitung', () => {
    const j = { 0: { u: { p: 'A', t: 20000 + TOLERANSI_MS + 1 } } };
    expect(hitungSkor({ ...dasar, pemain: ['u'], jawaban: j, sampai: 0 }).u.skor).toBe(0);
  });
  it('hasil sama bila dihitung dua kali (idempoten) dan tidak bergantung urutan pemain', () => {
    const a = hitungSkor({ ...dasar, sampai: 3, runtun: true });
    const b = hitungSkor({ ...dasar, pemain: [...pemain].reverse(), sampai: 3, runtun: true });
    expect(b).toEqual(a);
    expect(hitungSkor({ ...dasar, sampai: 3, runtun: true })).toEqual(a);
  });
  it('tanpa kunci (survei) tidak ada skor', () => {
    const h = hitungSkor({ ...dasar, kunci: null, sampai: 3 });
    expect(Object.values(h).every(x => x.skor === 0 && x.benar === 0)).toBe(true);
  });
  it('kunci kosong tidak membuat jawaban kosong dianggap benar', () => {
    const j = { 0: { u: { p: '', t: 0 } } };
    expect(hitungSkor({ ...dasar, kunci: [''], pemain: ['u'], jawaban: j, sampai: 0 }).u.benar).toBe(0);
  });
});

describe('peringkat', () => {
  it('urut skor tertinggi; skor sama berbagi peringkat; urut nama bila seri', () => {
    const r = peringkat({ a: { nama: 'Budi', skor: 500 }, b: { nama: 'Ani', skor: 900 }, c: { nama: 'Cici', skor: 500 }, d: { nama: 'Dewi', skor: 100 } });
    expect(r.map(x => [x.nama, x.urut])).toEqual([['Ani', 1], ['Budi', 2], ['Cici', 2], ['Dewi', 4]]);
  });
  it('pemain tanpa skor dihitung 0; tanpa pemain kosong', () => {
    expect(peringkat({ a: { nama: 'A' } })[0]).toMatchObject({ skor: 0, urut: 1 });
    expect(peringkat(undefined)).toEqual([]);
  });
});

describe('kesimpulan akhir (template 7 KAIH)', () => {
  const kuis = normalKuis(KAIH7);
  const kosong = () => kuis.questions.map(s => rekapOpsi(s.o.length, {}));
  const dengan = (i, jumlah) => { const r = kosong(); r[i] = { jumlah, penjawab: [], total: jumlah.reduce((a, b) => a + b, 0) }; return r; };

  it('tidak aktif atau tanpa kesimpulan = null', () => {
    expect(hitungKesimpulan({ ...kuis, kesimpulan: null }, kosong())).toBeNull();
    expect(hitungKesimpulan({ ...kuis, kesimpulan: { ...kuis.kesimpulan, aktif: false } }, kosong())).toBeNull();
  });
  it('persentase positif/(positif+negatif), opsi "belum bisa menilai" tidak dihitung', () => {
    const k = hitungKesimpulan(kuis, dengan(9, [6, 3, 1, 2, 1, 5]));
    expect(k).toMatchObject({ positif: 10, negatif: 3, persen: 77, status: 'siap', responden: 18 });
    expect(k.judul).toBe('SUDAH SIAP');
    expect(k.instansi).toBe('SMAN 1 Sanden');
  });
  it('ambang: >= 60 siap, >= 40 hampir, di bawahnya perlu penguatan', () => {
    expect(hitungKesimpulan(kuis, dengan(9, [6, 0, 0, 4, 0, 0])).status).toBe('siap'); // 60
    expect(hitungKesimpulan(kuis, dengan(9, [59, 0, 0, 41, 0, 0])).status).toBe('hampir'); // 59
    expect(hitungKesimpulan(kuis, dengan(9, [4, 0, 0, 6, 0, 0])).status).toBe('hampir'); // 40
    expect(hitungKesimpulan(kuis, dengan(9, [39, 0, 0, 61, 0, 0])).status).toBe('perlu'); // 39
  });
  it('belum ada jawaban pada soal penilaian = data belum cukup', () => {
    const k = hitungKesimpulan(kuis, kosong());
    expect(k).toMatchObject({ status: 'none', persen: null, judul: 'DATA BELUM CUKUP' });
    expect(hitungKesimpulan(kuis, dengan(9, [0, 0, 0, 0, 0, 7])).status).toBe('none'); // hanya "belum bisa menilai"
  });
  it('kartu: opsi teratas per soal dengan persen dan kalimat ringkas', () => {
    const r = dengan(0, [5, 4, 3, 2, 1, 0]);
    const k = hitungKesimpulan(kuis, r);
    const kartu = k.kartu[0];
    expect(kartu.teratas.map(x => x.huruf)).toEqual(['A', 'B', 'C']);
    expect(kartu.teratas[0]).toMatchObject({ teks: 'Datang tepat waktu', jumlah: 5, persen: 33 });
    expect(kartu.ringkas).toBe('Kebiasaan yang sudah berjalan: Datang tepat waktu, Berdoa sebelum dan sesudah belajar, dan Sopan dan menyapa guru.');
  });
  it('nKalimat membatasi jumlah opsi dalam kalimat; kartu tanpa jawaban tidak punya kalimat', () => {
    const k = hitungKesimpulan(kuis, dengan(2, [9, 8, 7, 0, 0, 0]));
    const kartu = k.kartu.find(x => x.judul.includes('Soal 3'));
    expect(kartu.teratas).toHaveLength(3);
    expect(kartu.ringkas).toBe('Kebiasaan siswa yang paling sulit: Bangun pagi dan Berolahraga.');
    expect(k.kartu[0].ringkas).toBe('');
  });
});
