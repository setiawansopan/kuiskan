import { describe, it, expect } from 'vitest';
import { normalProfil, ringkasProfil, BATAS_PROFIL } from '../../src/lib/profil.js';

describe('normalProfil', () => {
  it('merapikan spasi dan membiarkan isian opsional kosong', () => {
    expect(normalProfil({ nama: '  Bu   Sari ', sekolah: '', mapel: '   ' }))
      .toEqual({ data: { nama: 'Bu Sari', sekolah: '', mapel: '' }, galat: '' });
  });
  it('menerima semua isian', () => {
    expect(normalProfil({ nama: 'Pak Budi', sekolah: ' SMPN 1  Contoh', mapel: 'IPA' }).data)
      .toEqual({ nama: 'Pak Budi', sekolah: 'SMPN 1 Contoh', mapel: 'IPA' });
  });
  it('nama kosong ditolak dengan pesan', () => {
    expect(normalProfil({ nama: '   ', sekolah: 'X' }).galat).toBe('Nama tidak boleh kosong.');
    expect(normalProfil().galat).toBe('Nama tidak boleh kosong.');
  });
  it('dipotong sesuai batas', () => {
    const { data } = normalProfil({ nama: 'n'.repeat(200), sekolah: 's'.repeat(200), mapel: 'm'.repeat(200) });
    expect(data.nama).toHaveLength(BATAS_PROFIL.nama);
    expect(data.sekolah).toHaveLength(BATAS_PROFIL.sekolah);
    expect(data.mapel).toHaveLength(BATAS_PROFIL.mapel);
  });
});

describe('ringkasProfil', () => {
  it('menggabungkan sekolah dan mata pelajaran yang terisi', () => {
    expect(ringkasProfil({ sekolah: 'SMPN 1', mapel: 'IPA' })).toBe('SMPN 1 · IPA');
    expect(ringkasProfil({ sekolah: 'SMPN 1' })).toBe('SMPN 1');
    expect(ringkasProfil({ mapel: 'IPA' })).toBe('IPA');
    expect(ringkasProfil({ nama: 'x' })).toBe('');
    expect(ringkasProfil(null)).toBe('');
  });
});
