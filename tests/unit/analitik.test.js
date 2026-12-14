import { describe, it, expect } from 'vitest';
import {
  kunciHari, waktuDariKunci, rentangHari, ringkas, hariPertama, selisihBaru, pecah, formatAngka, formatDesimal, formatJam,
  analisisKeSheet, JENIS_SESI, JENIS_DUKUNG, NAMA_DUKUNG, tingkatKlik, BATAS_LAPOR
} from '../../src/lib/analitik.js';
import { batasAtas, grafikBatang } from '../../src/lib/grafik.js';

describe('kunciHari (WIB)', () => {
  it('memakai tanggal WIB, bukan UTC', () => {
    expect(kunciHari(Date.UTC(2026, 0, 31, 16, 59, 59))).toBe('20260131');   // 23:59:59 WIB
    expect(kunciHari(Date.UTC(2026, 0, 31, 17, 0, 0))).toBe('20260201');     // 00:00 WIB hari berikutnya
    expect(kunciHari(Date.UTC(2026, 11, 31, 18, 0, 0))).toBe('20270101');
  });
  it('waktuDariKunci kembali ke tanggal yang sama', () => {
    expect(kunciHari(waktuDariKunci('20260315'))).toBe('20260315');
  });
});

describe('rentangHari', () => {
  it('n hari terakhir, terlama dulu, hari ini terakhir', () => {
    const sekarang = Date.UTC(2026, 2, 2, 5);
    expect(rentangHari(3, sekarang)).toEqual(['20260228', '20260301', '20260302']);
    expect(rentangHari(1, sekarang)).toEqual(['20260302']);
  });
});

describe('ringkas', () => {
  const hari = {
    20260301: { sesi: { kuis: 2, polling: 1 }, peserta: { kuis: 40, polling: 20 }, menit: 30, menitPeserta: 600, alat: { timer: 3, roda: 1 } },
    20260302: { sesi: { kuis: 1, tanya: 2 }, peserta: { kuis: 10, tanya: 6 }, menit: 10, menitPeserta: 120, alat: { timer: 2 } },
    20260101: { sesi: { kuis: 99 } }
  };
  const guru = { 20260301: { a: true, b: true }, 20260302: { a: true, c: true } };
  const r = ringkas(hari, guru, ['20260301', '20260302', '20260303']);
  it('menjumlahkan hanya hari dalam rentang', () => {
    expect(r.sesi).toBe(6); expect(r.peserta).toBe(76); expect(r.menit).toBe(40); expect(r.menitPeserta).toBe(720);
    expect(r.perJenis.kuis).toEqual({ sesi: 3, peserta: 50 }); expect(r.perJenis.tanya).toEqual({ sesi: 2, peserta: 6 });
    expect(r.alat).toEqual({ timer: 5, roda: 1 });
  });
  it('guru aktif dihitung unik lintas hari', () => {
    expect(r.guruAktif).toBe(3);
    expect(r.harian.map(x => x.guruAktif)).toEqual([2, 2, 0]);
  });
  it('rata-rata dan jam belajar', () => {
    expect(r.rataPeserta).toBeCloseTo(76 / 6); expect(r.jamBelajar).toBeCloseTo(12);
  });
  it('tahan data kosong atau rusak', () => {
    const k = ringkas(null, undefined, ['20260301']);
    expect(k.sesi).toBe(0); expect(k.rataPeserta).toBe(0); expect(k.harian).toHaveLength(1);
    const x = ringkas({ 20260301: { sesi: { kuis: -5, polling: 'a' }, menit: NaN } }, {}, ['20260301']);
    expect(x.sesi).toBe(0); expect(x.menit).toBe(0);
    expect(JENIS_SESI.every(j => x.perJenis[j])).toBe(true);
  });
});

describe('hariPertama', () => {
  it('mengambil kunci terawal dari hari dan guru', () => {
    expect(hariPertama({ 20260302: {} }, { 20260228: {} })).toBe('20260228');
    expect(hariPertama({}, {})).toBeNull(); expect(hariPertama(null, null)).toBeNull();
  });
});

describe('pelaporan peserta', () => {
  it('selisihBaru tidak pernah negatif', () => {
    expect(selisihBaru(3, 10)).toBe(7); expect(selisihBaru(10, 3)).toBe(0); expect(selisihBaru(undefined, 4)).toBe(4);
  });
  it('pecah menjadi bagian paling banyak BATAS_LAPOR', () => {
    expect(pecah(0)).toEqual([]); expect(pecah(5)).toEqual([5]);
    expect(pecah(450)).toEqual([BATAS_LAPOR, BATAS_LAPOR, 50]);
    expect(pecah(450).reduce((a, b) => a + b, 0)).toBe(450);
  });
});

describe('format', () => {
  it('formatJam memilih satuan yang enak dibaca', () => {
    expect(formatJam(45)).toBe('45 menit'); expect(formatJam(90)).toBe('1,5 jam'); expect(formatJam(60 * 125)).toBe('125 jam');
  });
  it('formatAngka dan formatDesimal berformat Indonesia', () => {
    expect(formatAngka(12345)).toBe('12.345'); expect(formatDesimal(2.25)).toMatch(/^2,[23]$/); expect(formatDesimal(3)).toBe('3');
  });
});

describe('analisisKeSheet', () => {
  it('membuat lembar Ringkasan dan Harian', () => {
    const kunci = ['20260301', '20260302'];
    const r = ringkas({ 20260301: { sesi: { kuis: 1 }, peserta: { kuis: 5 }, menit: 2, menitPeserta: 10 } }, { 20260301: { a: true } }, kunci);
    const sh = analisisKeSheet(r, kunci, { guruTerdaftar: 12 });
    expect(sh.map(s => s.nama)).toEqual(['Ringkasan', 'Harian']);
    expect(sh[0].baris).toContainEqual(['Guru terdaftar (total)', 12]);
    expect(sh[0].baris).toContainEqual(['Sesi dimainkan', 1]);
    expect(sh[1].baris).toHaveLength(3);
    expect(analisisKeSheet(r, kunci)[0].baris.some(b => b[0] === 'Guru terdaftar (total)')).toBe(false);
  });
});

describe('grafik batang', () => {
  it('batasAtas membulat ke angka rapi', () => {
    expect(batasAtas(0)).toBe(4); expect(batasAtas(7)).toBe(10); expect(batasAtas(23)).toBe(25); expect(batasAtas(101)).toBe(200);
  });
  it('menghasilkan satu batang per hari berdata dan sorotan tiap hari', () => {
    const data = [{ k: '20260301', v: 0 }, { k: '20260302', v: 5 }, { k: '20260303', v: 2 }];
    const h = grafikBatang('g', 'Sesi', data, 'sesi');
    expect(h.match(/class="gf-batang"/g)).toHaveLength(2);
    expect(h.match(/data-teks=/g)).toHaveLength(3);
    expect(h).toContain('total 7 sesi');
  });
});

describe('hitungan dukungan sukarela', () => {
  const kunci = ['20260301', '20260302'];
  const hari = {
    20260301: { dukung: { ajakanTampil: 4, ajakanKlik: 1, ajakanNanti: 2, klikHeader: 3 } },
    20260302: { dukung: { ajakanTampil: 6, ajakanKlik: 1, klikFooter: 2, klikHeader: 1 } }
  };
  it('ringkas menjumlahkan tiap jenis dan mengabaikan nilai tidak sah', () => {
    const r = ringkas(hari, {}, kunci);
    expect(r.dukung).toEqual({ ajakanTampil: 10, ajakanKlik: 2, ajakanNanti: 2, klikHeader: 4, klikFooter: 2 });
    const kosong = ringkas({ 20260301: { dukung: { ajakanTampil: -3, ajakanKlik: 'x', klikHeader: NaN, aneh: 9 } } }, {}, kunci);
    expect(Object.values(kosong.dukung).every(v => v === 0)).toBe(true);
    expect(Object.keys(kosong.dukung)).toEqual(JENIS_DUKUNG);
    expect(ringkas({}, {}, kunci).dukung.ajakanTampil).toBe(0);
  });
  it('tingkatKlik: persen ajakan yang diklik, 0 bila belum ada ajakan, dan tidak lebih dari 100', () => {
    expect(tingkatKlik(10, 2)).toBe(20);
    expect(tingkatKlik(0, 5)).toBe(0);
    expect(tingkatKlik(undefined, 1)).toBe(0);
    expect(tingkatKlik(2, 5)).toBe(100);
  });
  it('lembar Excel memuat semua hitungan dan tingkat klik', () => {
    const r = ringkas(hari, {}, kunci);
    const baris = analisisKeSheet(r, kunci)[0].baris;
    for (const j of JENIS_DUKUNG) expect(baris).toContainEqual([NAMA_DUKUNG[j], r.dukung[j]]);
    expect(baris).toContainEqual(['Tingkat klik ajakan dukungan (%)', 20]);
  });
});
