import { describe, it, expect } from 'vitest';
import { dataRodaLive, daftarPeserta, namaPeserta, perluTandai } from '../../src/lib/rodaLive.js';

describe('roda langsung', () => {
  it('data awal memuat host, judul, dan waktu; daftar opsional', () => {
    expect(dataRodaLive('h1', 'd1', ' Kelas   7A ', 5)).toEqual({ host: 'h1', judul: 'Kelas 7A', createdAt: 5, daftar: 'd1' });
    expect(dataRodaLive('h1', null, '', 5)).toEqual({ host: 'h1', judul: 'Roda Putar', createdAt: 5 });
  });
  it('nama peserta dirapikan dan dipotong 40 huruf', () => {
    expect(namaPeserta('  Andi   Pratama ')).toBe('Andi Pratama');
    expect(namaPeserta('x'.repeat(60))).toHaveLength(40);
    expect(namaPeserta(null)).toBe('');
  });
  it('daftar peserta terurut nama, mengabaikan data rusak, dan nama kembar tetap dua', () => {
    const d = daftarPeserta({ u3: { nama: 'Budi' }, u1: { nama: 'Andi' }, u2: { nama: 'Andi' }, x: {}, y: null, z: { nama: '  ' } });
    expect(d).toEqual([{ uid: 'u1', nama: 'Andi' }, { uid: 'u2', nama: 'Andi' }, { uid: 'u3', nama: 'Budi' }]);
    expect(daftarPeserta(null)).toEqual([]);
  });
  it('tanda hanya untuk undian baru yang jatuh ke peserta ini', () => {
    const t = { uid: 'u1', nama: 'Andi', no: 3 };
    expect(perluTandai(t, 'u1', 2)).toBe(true);
    expect(perluTandai(t, 'u1', 3)).toBe(false);   // sudah dilihat
    expect(perluTandai(t, 'u2', 2)).toBe(false);   // orang lain
    expect(perluTandai(null, 'u1', 0)).toBe(false);
    expect(perluTandai({ uid: 'u1', nama: 'A' }, 'u1', 0)).toBe(false);
  });
});
