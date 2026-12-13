import { describe, it, expect } from 'vitest';
import { susunDetail, formatWaktu, caraDaftar } from '../../src/lib/detailAkun.js';

const nilai = (bagian, judul, label) => bagian.find(b => b.judul === judul).baris.find(r => r[0] === label)[1];

describe('detail akun (admin)', () => {
  it('menyusun profil, akun, dan aktivitas', () => {
    const d = susunDetail(
      { nama: 'Bu Sari', username: 'bu_sari', email: 's@x.id', sekolah: 'SMAN 1', daerah: 'Sleman', createdAt: Date.UTC(2026, 0, 5, 3, 0), perluVerifikasi: true },
      { login: 4, terakhir: Date.UTC(2026, 11, 13, 3, 0), sesi: 7, kuis: 2, polling: 0, roda: 1 }, 'uid123');
    expect(d.map(b => b.judul)).toEqual(['Profil', 'Akun', 'Aktivitas']);
    expect(nilai(d, 'Profil', 'Asal sekolah')).toBe('SMAN 1');
    expect(nilai(d, 'Profil', 'Asal daerah')).toBe('Sleman');
    expect(nilai(d, 'Akun', 'Status')).toMatch(/^Aktif/);
    expect(nilai(d, 'Akun', 'Cara daftar')).toMatch(/formulir/);
    expect(nilai(d, 'Akun', 'ID akun')).toBe('uid123');
    expect(nilai(d, 'Aktivitas', 'Jumlah login')).toBe('4');
    expect(nilai(d, 'Aktivitas', 'Polling dibuat')).toBe('0');   // nol tetap tampil sebagai 0, bukan "–"
  });

  it('data yang belum ada tampil "–" dan akun nonaktif ditandai', () => {
    const d = susunDetail({ nama: 'Pak Budi', email: 'b@x.id', disabled: true }, undefined);
    expect(nilai(d, 'Profil', 'Asal sekolah')).toBe('–');
    expect(nilai(d, 'Profil', 'Username')).toBe('–');
    expect(nilai(d, 'Akun', 'Status')).toMatch(/^Nonaktif/);
    expect(nilai(d, 'Akun', 'Terdaftar')).toBe('–');
    expect(nilai(d, 'Aktivitas', 'Kuis dibuat')).toBe('–');
    expect(nilai(d, 'Aktivitas', 'Terakhir masuk')).toBe('–');
    expect(() => susunDetail(null, null)).not.toThrow();
  });

  it('formatWaktu dan caraDaftar', () => {
    expect(formatWaktu(0)).toBe('–');
    expect(formatWaktu('x')).toBe('–');
    expect(formatWaktu(Date.UTC(2026, 11, 13, 3, 0))).toMatch(/2026/);
    expect(caraDaftar({})).toMatch(/admin/);
    expect(caraDaftar(null)).toMatch(/admin/);
  });
});
