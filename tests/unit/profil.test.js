import { describe, it, expect } from 'vitest';
import { normalProfil, ringkasProfil, BATAS_PROFIL } from '../../src/lib/profil.js';

describe('normalProfil', () => {
  it('merapikan spasi dan membiarkan isian opsional kosong', () => {
    expect(normalProfil({ nama: '  Bu   Sari ', sekolah: '', daerah: '   ' }))
      .toEqual({ data: { nama: 'Bu Sari', sekolah: '', daerah: '' }, galat: '' });
  });
  it('menerima semua isian', () => {
    expect(normalProfil({ nama: 'Pak Budi', sekolah: ' SMPN 1  Contoh', daerah: 'Bandung' }).data)
      .toEqual({ nama: 'Pak Budi', sekolah: 'SMPN 1 Contoh', daerah: 'Bandung' });
  });
  it('nama kosong ditolak dengan pesan', () => {
    expect(normalProfil({ nama: '   ', sekolah: 'X' }).galat).toBe('Nama tidak boleh kosong.');
    expect(normalProfil().galat).toBe('Nama tidak boleh kosong.');
  });
  it('dipotong sesuai batas', () => {
    const { data } = normalProfil({ nama: 'n'.repeat(200), sekolah: 's'.repeat(200), daerah: 'm'.repeat(200) });
    expect(data.nama).toHaveLength(BATAS_PROFIL.nama);
    expect(data.sekolah).toHaveLength(BATAS_PROFIL.sekolah);
    expect(data.daerah).toHaveLength(BATAS_PROFIL.daerah);
  });
});

describe('ringkasProfil', () => {
  it('menggabungkan sekolah dan asal daerah yang terisi', () => {
    expect(ringkasProfil({ sekolah: 'SMPN 1', daerah: 'Bandung' })).toBe('SMPN 1 · Bandung');
    expect(ringkasProfil({ sekolah: 'SMPN 1' })).toBe('SMPN 1');
    expect(ringkasProfil({ daerah: 'Bandung' })).toBe('Bandung');
    expect(ringkasProfil({ nama: 'x' })).toBe('');
    expect(ringkasProfil(null)).toBe('');
  });
});
